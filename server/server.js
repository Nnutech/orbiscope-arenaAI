import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { chromium } from 'playwright';
import { Opportunity, Source, ScrapeLog, UserProfile, RecurringSeries } from './models/index.js';
import * as discoveryEngine from './services/discovery/engine.js';
import { searchWeb, SearchProviderConfigurationError } from './services/discovery/searchProvider.js';
import { generateSearchQueries, normalizeSearchUrl } from './services/discovery/queryGenerator.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// MongoDB Connection (graceful fallback for dev without DB)
let dbConnected = false;
mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 })
  .then(() => { dbConnected = true; console.log('Connected to MongoDB'); })
  .catch((err) => console.error('MongoDB connection error (running in fallback mode):', err.message));

app.get('/api/health', (req, res) => res.json({ status: 'ok', dbConnected, dataMode: dbConnected ? 'database' : 'unavailable' }));

// --- ROUTES ---\\

// 1. Opportunities API
app.get('/api/opportunities', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; no opportunity records can be served.', dataMode: 'unavailable' });
  try {
    const opportunities = await Opportunity.find().sort({ dateDiscovered: -1 });
    res.json(opportunities);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/opportunities', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; opportunity was not saved.', dataMode: 'unavailable' });
  try {
    const newOpportunity = new Opportunity(req.body);
    const saved = await newOpportunity.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 2. Sources API
app.get('/api/sources', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; no source records can be served.', dataMode: 'unavailable' });
  try {
    const sources = await Source.find();
    res.json(sources);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sources', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; source was not saved.', dataMode: 'unavailable' });
  try {
    const newSource = new Source(req.body);
    const saved = await newSource.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 3. Discovery Engine API
app.post('/api/discovery/run/:sourceId', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; discovery was not run.', dataMode: 'unavailable' });
  let source;
  let log;
  try {
    source = await Source.findById(req.params.sourceId);
    if (!source) return res.status(404).json({ error: 'Source not found' });
    log = await ScrapeLog.create({ source: source._id, status: 'Started', message: `Discovery started for ${source.name}` });

    const result = await discoveryEngine.runDiscovery(source);
    if (!result.success) {
      await ScrapeLog.updateOne({ _id: log._id }, { status: 'Failed', message: result.error, timestamp: new Date() });
      sendSSEUpdate([{ ...log.toObject(), status: 'Failed', message: result.error, timestamp: new Date() }]);
      return res.status(502).json({ success: false, error: result.error, count: 0, opportunities: [] });
    }

    const savedOpps = [];
    for (const extracted of result.data) {
      // Persist only records containing source-linked extraction evidence.
      if (!extracted.title || !extracted.description || !extracted.sourceUrl || !extracted.evidence?.title || !extracted.evidence?.description) continue;
      const opportunity = new Opportunity({ ...extracted, source: source._id });
      savedOpps.push(await opportunity.save());
    }

    const message = savedOpps.length
      ? `Discovered and saved ${savedOpps.length} evidence-backed opportunities`
      : 'Discovery completed; no opportunities with sufficient source evidence were found';
    await ScrapeLog.updateOne({ _id: log._id }, { status: 'Success', message, timestamp: new Date() });
    await Source.updateOne({ _id: source._id }, { lastScraped: new Date() });
    sendSSEUpdate([{ ...log.toObject(), status: 'Success', message, timestamp: new Date() }]);
    res.json({ success: true, count: savedOpps.length, message, opportunities: savedOpps });
  } catch (err) {
    if (log) await ScrapeLog.updateOne({ _id: log._id }, { status: 'Failed', message: err.message, timestamp: new Date() }).catch(() => {});
    if (log) sendSSEUpdate([{ ...log.toObject(), status: 'Failed', message: err.message, timestamp: new Date() }]);
    res.status(500).json({ success: false, error: err.message });
  }
});

// SSE Stream Helper
let sseClients = [];
const sendSSEUpdate = (logs) => {
  sseClients.forEach(client => {
    client.res.write(`data: ${JSON.stringify(logs)}\n\n`);
  });
};

const mapWithConcurrency = async (items, concurrency, mapper) => {
  const output = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      output[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return output;
};

// No-provider bulk crawl across the user's active, explicitly configured sources.
app.post('/api/discovery/run-all', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; bulk source scan cannot run.' });
  try {
    const sources = await Source.find({ isActive: true }).sort({ name: 1 }).limit(12);
    if (!sources.length) return res.status(400).json({ error: 'Add and activate at least one source before running a bulk source scan.' });

    const totals = { sourcesScanned: 0, opportunitiesSaved: 0, duplicatesSkipped: 0, failedSources: 0 };
    const perSource = await mapWithConcurrency(sources, 3, async source => {
      totals.sourcesScanned += 1;
      const startedAt = new Date();
      const log = await ScrapeLog.create({ source: source._id, status: 'Started', message: `Bulk scan started for ${source.name}` });
      sendSSEUpdate([{ status: 'Crawling', activityType: 'crawl', message: `Bulk scan: inspecting source ${source.name} (${source.url})`, timestamp: startedAt.toISOString() }]);
      const result = await discoveryEngine.runDiscovery(source);
      if (!result.success) {
        totals.failedSources += 1;
        await ScrapeLog.updateOne({ _id: log._id }, { status: 'Failed', message: result.error, timestamp: new Date() });
        sendSSEUpdate([{ status: 'Failed', activityType: 'crawl', message: `Bulk scan failed for ${source.name}: ${result.error}`, timestamp: new Date().toISOString() }]);
        return { sourceId: source._id, sourceName: source.name, status: 'Failed', error: result.error, saved: 0, duplicates: 0, opportunities: [] };
      }

      const saved = [];
      let duplicates = 0;
      for (const extracted of result.data) {
        if (!extracted.title || !extracted.description || !extracted.sourceUrl || !extracted.evidence?.title || !extracted.evidence?.description) continue;
        const duplicate = await Opportunity.exists({ title: extracted.title, sourceUrl: extracted.sourceUrl });
        if (duplicate) {
          duplicates += 1;
          continue;
        }
        saved.push(await new Opportunity({ ...extracted, source: source._id }).save());
      }
      totals.opportunitiesSaved += saved.length;
      totals.duplicatesSkipped += duplicates;
      await Source.updateOne({ _id: source._id }, { lastScraped: new Date() });
      const message = `Bulk scan completed for ${source.name}: saved ${saved.length}, skipped ${duplicates} duplicates`;
      await ScrapeLog.updateOne({ _id: log._id }, { status: 'Success', message, timestamp: new Date() });
      sendSSEUpdate([{ status: 'Success', activityType: 'extract', message, timestamp: new Date().toISOString() }]);
      return { sourceId: source._id, sourceName: source.name, status: 'Success', saved: saved.length, duplicates, opportunities: saved };
    });

    const opportunities = perSource.flatMap(item => item.opportunities);
    res.json({ success: true, totals, perSource, opportunities });
  } catch (err) {
    sendSSEUpdate([{ status: 'Failed', activityType: 'error', message: `Bulk source scan failed: ${err.message}`, timestamp: new Date().toISOString() }]);
    res.status(500).json({ error: err.message });
  }
});

// Bulk internet search: generate multiple provider queries, crawl the returned
// public pages, and persist only records with extracted source evidence.
app.post('/api/discovery/search', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; bulk discovery cannot save results.' });

  const config = req.body || {};
  let queries;
  try {
    queries = generateSearchQueries(config);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const resultsPerQuery = Math.max(1, Math.min(10, Number(config.resultsPerQuery) || 5));
  const pageLimit = Math.max(1, Math.min(12, Number(config.maxPages) || 12));
  const searchLog = await ScrapeLog.create({ status: 'Started', message: `Bulk discovery started (${queries.length} generated queries)` });
  const stats = { queriesGenerated: queries.length, queriesExecuted: 0, searchResults: 0, pagesVisited: 0, opportunitiesSaved: 0, duplicatesSkipped: 0, pagesWithNoOpportunity: 0 };
  const searchErrors = [];

  try {
    sendSSEUpdate([{ status: 'Searching', activityType: 'search', message: `Generated ${queries.length} search queries`, timestamp: new Date().toISOString() }]);
    const discoveredResults = [];

    const queryResponses = await mapWithConcurrency(queries, 3, async query => {
      sendSSEUpdate([{ status: 'Searching', activityType: 'search', message: `Searching the web for: ${query}`, timestamp: new Date().toISOString() }]);
      stats.queriesExecuted += 1;
      try {
        const results = await searchWeb(query, resultsPerQuery);
        stats.searchResults += results.length;
        sendSSEUpdate([{ status: 'Searching', activityType: 'search', message: `Search returned ${results.length} results`, timestamp: new Date().toISOString() }]);
        return { query, results };
      } catch (err) {
        if (err instanceof SearchProviderConfigurationError) throw err;
        searchErrors.push({ query, message: err.response?.status ? `Search provider returned HTTP ${err.response.status}` : 'Search provider request failed' });
        sendSSEUpdate([{ status: 'Failed', activityType: 'search', message: `Search failed for query: ${query}`, timestamp: new Date().toISOString() }]);
        return { query, results: [] };
      }
    });
    queryResponses.forEach(({ query, results }) => discoveredResults.push(...results.map(result => ({ ...result, query }))));

    if (stats.queriesExecuted > 0 && stats.queriesExecuted === searchErrors.length) {
      const searchFailure = new Error('Every web search query failed. Check the search provider configuration and API quota.');
      searchFailure.statusCode = 502;
      throw searchFailure;
    }

    const uniqueResults = [];
    const seenUrls = new Set();
    for (const result of discoveredResults) {
      const canonical = normalizeSearchUrl(result.url);
      if (!canonical || seenUrls.has(canonical)) continue;
      seenUrls.add(canonical);
      uniqueResults.push({ ...result, canonicalUrl: canonical });
    }
    const pagesToVisit = uniqueResults.slice(0, pageLimit);
    const extractedBatches = await mapWithConcurrency(pagesToVisit, 3, async result => {
      stats.pagesVisited += 1;
      sendSSEUpdate([{ status: 'Crawling', activityType: 'crawl', message: `Inspecting search result: ${result.url}`, timestamp: new Date().toISOString() }]);
      const extraction = await discoveryEngine.crawlStatic(result.url);
      if (!extraction.success) {
        searchErrors.push({ url: result.url, message: extraction.error });
        sendSSEUpdate([{ status: 'Failed', activityType: 'crawl', message: `Could not fetch ${result.url}: ${extraction.error}`, timestamp: new Date().toISOString() }]);
        return [];
      }
      if (!extraction.data.length) {
        stats.pagesWithNoOpportunity += 1;
        sendSSEUpdate([{ status: 'Extracting', activityType: 'extract', message: `No evidence-backed opportunity found at ${result.url}`, timestamp: new Date().toISOString() }]);
        return [];
      }
      sendSSEUpdate([{ status: 'Extracting', activityType: 'extract', message: `Extracted ${extraction.data.length} evidence-backed candidate(s) from ${result.url}`, timestamp: new Date().toISOString() }]);
      return extraction.data.map(item => ({ ...item, opportunityUrl: item.opportunityUrl || result.url, discoveryQuery: result.query }));
    });

    const saved = [];
    for (const opportunityData of extractedBatches.flat()) {
      const canonicalOpportunityUrl = normalizeSearchUrl(opportunityData.opportunityUrl || opportunityData.sourceUrl);
      const duplicate = await Opportunity.exists({
        $or: [
          ...(canonicalOpportunityUrl ? [{ opportunityUrl: canonicalOpportunityUrl }, { sourceUrl: canonicalOpportunityUrl }] : []),
          { title: opportunityData.title, sourceUrl: opportunityData.sourceUrl }
        ]
      });
      if (duplicate) {
        stats.duplicatesSkipped += 1;
        continue;
      }
      const opportunity = await new Opportunity(opportunityData).save();
      saved.push(opportunity);
      stats.opportunitiesSaved += 1;
      sendSSEUpdate([{ status: 'Saving', activityType: 'save', message: `Saved evidence-backed opportunity: ${opportunity.title}`, timestamp: new Date().toISOString() }]);
    }

    const message = `Bulk discovery finished: searched ${stats.queriesExecuted} queries, inspected ${stats.pagesVisited} pages, saved ${stats.opportunitiesSaved} opportunities`;
    await ScrapeLog.updateOne({ _id: searchLog._id }, { status: 'Success', message, timestamp: new Date() });
    sendSSEUpdate([{ status: 'Success', activityType: 'complete', message, timestamp: new Date().toISOString() }]);
    res.json({ success: true, message, stats, opportunities: saved, errors: searchErrors.slice(0, 20) });
  } catch (err) {
    const statusCode = err instanceof SearchProviderConfigurationError ? err.statusCode : (err.statusCode || 500);
    await ScrapeLog.updateOne({ _id: searchLog._id }, { status: 'Failed', message: err.message, timestamp: new Date() }).catch(() => {});
    sendSSEUpdate([{ status: 'Failed', activityType: 'error', message: err.message, timestamp: new Date().toISOString() }]);
    res.status(statusCode).json({ error: err.message, code: err.code || 'BULK_DISCOVERY_FAILED', stats });
  }
});

// 4. Live Scraper Activity (SSE)
app.get('/api/sse/activity', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const client = { req, res };
  sseClients.push(client);

  // Initial data
  const fetchInitial = async () => {
    if (!dbConnected) {
      res.write(`data: ${JSON.stringify([{ status: 'Idle', message: 'Scraper idle — DB not connected, running in fallback mode', timestamp: new Date().toISOString() }])}\n\n`);
      return;
    }
    try {
      const latestLogs = await ScrapeLog.find().sort({ timestamp: -1 }).limit(5);
      res.write(`data: ${JSON.stringify(latestLogs)}\n\n`);
    } catch (err) {
      res.write(`data: {"error": "${err.message}"}\n\n`);
    }
  };
  fetchInitial();

  req.on('close', () => {
    sseClients = sseClients.filter(c => c !== client);
  });
});

// 5. Analytics API (Dashboard Stats)
app.get('/api/analytics/summary', async (req, res) => {
  if (!dbConnected) {
    return res.status(503).json({ error: 'Database unavailable; analytics cannot be calculated.', dataMode: 'unavailable' });
  }
  try {
    const total = await Opportunity.countDocuments();
    const open = await Opportunity.countDocuments({ status: 'Open' });
    const nigerianPotentially = await Opportunity.countDocuments({ 'nigerianEligibility.status': { $in: ['Verified Eligible', 'Potentially Eligible'] } });
    const nigerianVerified = await Opportunity.countDocuments({ 'nigerianEligibility.status': 'Verified Eligible' });
    const closingSoon = await Opportunity.countDocuments({ applicationDeadline: { $gte: new Date(), $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } });
    const sources = await Source.countDocuments();
    const pending = await Opportunity.countDocuments({ 'nigerianEligibility.status': 'Requires Manual Verification' });

    res.json({ total, open, nigerianPotentially, nigerianVerified, closingSoon, sources, pending });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Historical discovery counts based on persisted opportunity discovery timestamps.
// Fallback/sample records are not presented as historical analytics.
app.get('/api/analytics/trends', async (req, res) => {
  const allowedRanges = { '7d': 7, '30d': 30, '90d': 90 };
  const range = req.query.range || '7d';
  const days = allowedRanges[range];
  if (!days && range !== 'All') return res.status(400).json({ error: 'range must be one of: 7d, 30d, 90d, All' });
  if (!dbConnected) return res.json({ available: false, range, points: [] });

  try {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    if (days) start.setUTCDate(start.getUTCDate() - (days - 1));
    const match = days ? { dateDiscovered: { $gte: start, $lte: new Date() } } : { dateDiscovered: { $lte: new Date() } };
    const grouped = await Opportunity.aggregate([
      { $match: match },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$dateDiscovered', timezone: 'UTC' } },
        count: { $sum: 1 }
      } },
      { $sort: { _id: 1 } }
    ]);
    let points;
    if (days) {
      const counts = new Map(grouped.map(item => [item._id, item.count]));
      points = Array.from({ length: days }, (_, index) => {
        const date = new Date(start);
        date.setUTCDate(start.getUTCDate() + index);
        const key = date.toISOString().slice(0, 10);
        return { date: key, count: counts.get(key) || 0 };
      });
    } else {
      points = grouped.map(item => ({ date: item._id, count: item.count }));
    }
    res.json({ available: true, range, points });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Per-source opportunity totals derived from persisted source references.
app.get('/api/analytics/source-performance', async (req, res) => {
  if (!dbConnected) return res.json({ available: false, sources: [] });

  try {
    const sources = await Source.find().select('name type isActive lastScraped').lean();
    const counts = await Opportunity.aggregate([
      { $match: { source: { $ne: null } } },
      { $group: { _id: '$source', opportunitiesFound: { $sum: 1 } } }
    ]);
    const countBySource = new Map(counts.map(item => [String(item._id), item.opportunitiesFound]));
    res.json({
      available: true,
      sources: sources.map(source => ({
        _id: source._id,
        name: source.name,
        type: source.type,
        isActive: source.isActive,
        lastScraped: source.lastScraped || null,
        opportunitiesFound: countBySource.get(String(source._id)) || 0
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start Server
app.listen(port, () => {
  console.log(`Opportunity Radar Server running on http://0.0.0.0:${port}`);
});
