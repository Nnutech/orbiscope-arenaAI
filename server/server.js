import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import { Opportunity, Source, ScrapeLog } from './models/index.js';
import * as discoveryEngine from './services/discovery/engine.js';
import { areTitlesDuplicate } from './services/discovery/engine.js';
import { searchWeb, discoverFromPublicTechFeeds, getSearchStatus } from './services/discovery/searchProvider.js';
import { generateSearchQueries, normalizeSearchUrl, PROFILE_PRESET_CONFIG } from './services/discovery/queryGenerator.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

let dbConnected = false;
mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 })
  .then(() => { dbConnected = true; console.log('Connected to MongoDB'); })
  .catch((err) => console.error('MongoDB connection error (running in fallback mode):', err.message));

app.get('/api/health', (req, res) => res.json({ status: 'ok', dbConnected, dataMode: dbConnected ? 'database' : 'unavailable' }));

// 1. Opportunities API
app.get('/api/opportunities', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; no opportunity records can be served.', dataMode: 'unavailable' });
  try {
    const query = {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.category) query.category = req.query.category;
    if (req.query.excludeExpired === 'true') query.status = { $nin: ['Expired', 'Closed'] };
    const opportunities = await Opportunity.find(query).sort({ dateDiscovered: -1 });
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

// Provider health, usage & cache stats endpoint
app.get('/api/discovery/providers', (req, res) => {
  res.json(getSearchStatus());
});

let sseClients = [];
const sendSSEUpdate = (logs) => {
  const payload = `data: ${JSON.stringify(logs)}\n\n`;
  sseClients = sseClients.filter(client => {
    if (!client?.res || client.res.writableEnded || client.res.destroyed) return false;
    try {
      client.res.write(payload);
      return true;
    } catch {
      return false;
    }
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

async function loadExistingFingerprints() {
  const existing = await Opportunity.find().select('title opportunityUrl sourceUrl').lean();
  const urls = new Set();
  const titles = [];
  for (const item of existing) {
    const u1 = normalizeSearchUrl(item.opportunityUrl);
    const u2 = normalizeSearchUrl(item.sourceUrl);
    if (u1) urls.add(u1);
    if (u2) urls.add(u2);
    if (item.title) titles.push(item.title);
  }
  return { urls, titles };
}

function isDuplicateOpportunity(candidate, existing) {
  const u1 = normalizeSearchUrl(candidate.opportunityUrl);
  const u2 = normalizeSearchUrl(candidate.sourceUrl);
  if ((u1 && existing.urls.has(u1)) || (u2 && existing.urls.has(u2))) return true;
  return existing.titles.some(prevTitle => areTitlesDuplicate(candidate.title, prevTitle));
}

function registerSavedOpportunity(candidate, existing) {
  const u1 = normalizeSearchUrl(candidate.opportunityUrl);
  const u2 = normalizeSearchUrl(candidate.sourceUrl);
  if (u1) existing.urls.add(u1);
  if (u2) existing.urls.add(u2);
  if (candidate.title) existing.titles.push(candidate.title);
}

// 3. Discovery Engine API (Single Source)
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

    const existing = await loadExistingFingerprints();
    const savedOpps = [];
    for (const extracted of result.data) {
      if (!extracted.title || !extracted.description || !extracted.sourceUrl || !extracted.evidence?.title || !extracted.evidence?.description) continue;
      if (['Expired', 'Closed'].includes(extracted.status)) continue;
      if (extracted.nigerianEligibility?.status === 'Ineligible') continue;
      if (isDuplicateOpportunity(extracted, existing)) continue;
      try {
        const opportunity = await new Opportunity({ ...extracted, source: source._id }).save();
        savedOpps.push(opportunity);
        registerSavedOpportunity(extracted, existing);
      } catch { /* skip invalid record */ }
    }

    const message = savedOpps.length
      ? `Discovered and saved ${savedOpps.length} clean opportunities`
      : 'Discovery completed; no new open opportunities were found';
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

// Bulk crawl across configured sources
app.post('/api/discovery/run-all', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; bulk source scan cannot run.' });
  try {
    const sources = await Source.find({ isActive: true }).sort({ name: 1 }).limit(12);
    if (!sources.length) return res.status(400).json({ error: 'Add and activate at least one source before running a bulk source scan.' });

    const existing = await loadExistingFingerprints();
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
        if (['Expired', 'Closed'].includes(extracted.status) || extracted.nigerianEligibility?.status === 'Ineligible') continue;
        if (isDuplicateOpportunity(extracted, existing)) {
          duplicates += 1;
          continue;
        }
        try {
          saved.push(await new Opportunity({ ...extracted, source: source._id }).save());
          registerSavedOpportunity(extracted, existing);
        } catch { /* skip invalid record */ }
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

// Bulk internet search + public tech feeds + relevance & freshness filtering
app.post('/api/discovery/search', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; bulk discovery cannot save results.' });

  const incoming = req.body || {};
  const config = incoming.useProfilePreset ? { ...PROFILE_PRESET_CONFIG, ...incoming } : incoming;

  let queries;
  try {
    queries = generateSearchQueries(config);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const keywordList = (Array.isArray(config.keywords) ? config.keywords : String(config.keywords || '').split(/[\n,]+/))
    .map(k => String(k).trim())
    .filter(Boolean);

  // If the UI only searched Nigeria, add 2 global/remote queries so international STEM/tech opportunities aren't missed
  const allQueriesHaveNigeria = queries.every(q => /\bnigeria\b/i.test(q));
  if (allQueriesHaveNigeria && config.includeGlobal !== false && keywordList.length) {
    const primary = keywordList.slice(0, 2).join(' OR ');
    queries.push(
      `(${primary}) (hackathon OR "remote internship" OR fellowship) (worldwide OR remote) (2026 OR 2027)`,
      `(${primary}) ("fully funded" OR scholarship OR accelerator OR grant) ("international applicants" OR global) (2026 OR 2027)`
    );
  }

  const resultsPerQuery = Math.max(5, Math.min(20, Number(config.resultsPerQuery) || 12));
  const pageLimit = Math.max(28, Math.min(45, Number(config.maxPages) || 35));
  const minRelevance = Number.isFinite(Number(config.minRelevance)) ? Number(config.minRelevance) : 35;

  const stats = {
    queriesGenerated: queries.length,
    queriesExecuted: 0,
    searchResults: 0,
    pagesVisited: 0,
    opportunitiesSaved: 0,
    duplicatesSkipped: 0,
    filteredExpired: 0,
    filteredIneligible: 0,
    filteredNoise: 0,
    pagesWithNoOpportunity: 0
  };
  const searchErrors = [];
  let searchLog = null;

  try {
    searchLog = await ScrapeLog.create({ status: 'Started', message: `Bulk discovery started (${queries.length} queries)` }).catch(() => null);
    sendSSEUpdate([{ status: 'Searching', activityType: 'search', message: `Generated ${queries.length} targeted discovery queries`, timestamp: new Date().toISOString() }]);

    const [queryResponses, feedResults] = await Promise.all([
      mapWithConcurrency(queries, 4, async query => {
        sendSSEUpdate([{ status: 'Searching', activityType: 'search', message: `Searching: ${query}`, timestamp: new Date().toISOString() }]);
        stats.queriesExecuted += 1;
        try {
          const results = await searchWeb(query, resultsPerQuery);
          stats.searchResults += results.length;
          return { query, results };
        } catch (err) {
          searchErrors.push({ query, message: err.message });
          sendSSEUpdate([{ status: 'Failed', activityType: 'search', message: `Search warning for "${query}": ${err.message}`, timestamp: new Date().toISOString() }]);
          return { query, results: [] };
        }
      }),
      discoverFromPublicTechFeeds(keywordList)
    ]);

    // Round-robin interleave across all queries so every topic gets top results inspected
    const interleavedWeb = [];
    const maxLen = Math.max(0, ...queryResponses.map(q => q.results.length));
    for (let i = 0; i < maxLen; i += 1) {
      for (const { query, results } of queryResponses) {
        if (results[i]) interleavedWeb.push({ ...results[i], query });
      }
    }

    const discoveredResults = [...interleavedWeb, ...feedResults];
    stats.searchResults += feedResults.length;

    if (!discoveredResults.length && stats.queriesExecuted > 0 && stats.queriesExecuted === searchErrors.length) {
      const searchFailure = new Error('Every search provider failed or returned no results. Check provider status at /api/discovery/providers.');
      searchFailure.statusCode = 502;
      throw searchFailure;
    }

    const uniqueResults = [];
    const seenUrls = new Set();
    const preExtractedItems = [];
    for (const result of discoveredResults) {
      const canonical = normalizeSearchUrl(result.url);
      if (!canonical || seenUrls.has(canonical)) continue;
      seenUrls.add(canonical);
      if (result.skipCrawl && result.preExtracted && typeof discoveryEngine.createOpportunity === 'function') {
        const built = discoveryEngine.createOpportunity(result.preExtracted);
        if (built) preExtractedItems.push({ ...built, discoveryQuery: result.query });
        continue;
      }
      uniqueResults.push({ ...result, canonicalUrl: canonical });
    }

    const pagesToVisit = uniqueResults.slice(0, pageLimit);
    const crawlDeadline = Date.now() + 35000;
    const extractedBatches = await mapWithConcurrency(pagesToVisit, 6, async result => {
      if (Date.now() > crawlDeadline) return [];
      stats.pagesVisited += 1;
      sendSSEUpdate([{ status: 'Crawling', activityType: 'crawl', message: `Inspecting: ${result.url}`, timestamp: new Date().toISOString() }]);
      const extraction = await discoveryEngine.crawlStatic(result.url);
      if (!extraction.success) {
        searchErrors.push({ url: result.url, message: extraction.error });
        return [];
      }
      if (!extraction.data.length) {
        stats.pagesWithNoOpportunity += 1;
        return [];
      }
      return extraction.data.map(item => ({
        ...item,
        opportunityUrl: item.opportunityUrl || result.url,
        discoveryQuery: result.query
      }));
    });

    extractedBatches.push(preExtractedItems);
    const existing = await loadExistingFingerprints();
    const candidates = extractedBatches
      .flat()
      .sort((a, b) => (b.evidence?.relevanceScore || 0) - (a.evidence?.relevanceScore || 0));

    const saved = [];
    for (const opportunityData of candidates) {
      if (['Expired', 'Closed'].includes(opportunityData.status)) {
        stats.filteredExpired += 1;
        continue;
      }
      if (opportunityData.nigerianEligibility?.status === 'Ineligible') {
        stats.filteredIneligible += 1;
        continue;
      }
      if ((opportunityData.evidence?.relevanceScore ?? 50) < minRelevance) {
        stats.filteredNoise += 1;
        continue;
      }
      if (isDuplicateOpportunity(opportunityData, existing)) {
        stats.duplicatesSkipped += 1;
        continue;
      }

      try {
        const opportunity = await new Opportunity(opportunityData).save();
        registerSavedOpportunity(opportunityData, existing);
        saved.push(opportunity);
        stats.opportunitiesSaved += 1;
        sendSSEUpdate([{ status: 'Saving', activityType: 'save', message: `Saved (${opportunity.category}): ${opportunity.title}`, timestamp: new Date().toISOString() }]);
      } catch (saveErr) {
        searchErrors.push({ url: opportunityData.opportunityUrl, message: saveErr.message });
      }
    }

    const message = `Discovery finished: ${stats.opportunitiesSaved} clean opportunities saved (skipped ${stats.duplicatesSkipped} duplicates, ${stats.filteredExpired} expired, ${stats.filteredIneligible} ineligible, ${stats.filteredNoise} low-relevance).`;
    if (searchLog) await ScrapeLog.updateOne({ _id: searchLog._id }, { status: 'Success', message, timestamp: new Date() }).catch(() => {});
    sendSSEUpdate([{ status: 'Success', activityType: 'complete', message, timestamp: new Date().toISOString() }]);
    res.json({ success: true, message, stats, opportunities: saved, errors: searchErrors.slice(0, 20) });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    if (searchLog) await ScrapeLog.updateOne({ _id: searchLog._id }, { status: 'Failed', message: err.message, timestamp: new Date() }).catch(() => {});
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

  const fetchInitial = async () => {
    if (!dbConnected) {
      res.write(`data: ${JSON.stringify([{ status: 'Idle', message: 'Scraper idle - DB not connected', timestamp: new Date().toISOString() }])}\n\n`);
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

// 5. Analytics API
app.get('/api/analytics/summary', async (req, res) => {
  if (!dbConnected) return res.status(503).json({ error: 'Database unavailable; analytics cannot be calculated.', dataMode: 'unavailable' });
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
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$dateDiscovered', timezone: 'UTC' } }, count: { $sum: 1 } } },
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

app.listen(port, () => {
  console.log(`Opportunity Radar Server running on http://0.0.0.0:${port}`);
});
