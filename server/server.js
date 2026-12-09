import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';
import cheerio from 'cheerio';
import { chromium } from 'playwright';
import { Opportunity, Source, ScrapeLog, UserProfile, RecurringSeries } from './models/index.js';
import { engine } from './services/discovery/engine.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch((err) => console.error('MongoDB connection error:', err));

// --- ROUTES ---\\

// 1. Opportunities API
app.get('/api/opportunities', async (req, res) => {
  try {
    const opportunities = await Opportunity.find().sort({ dateDiscovered: -1 });
    res.json(opportunities);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/opportunities', async (req, res) => {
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
  try {
    const sources = await Source.find();
    res.json(sources);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sources', async (req, res) => {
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
  try {
    const source = await Source.findById(req.params.sourceId);
    if (!source) return res.status(404).json({ error: 'Source not found' });

    // Log start
    const log = await ScrapeLog.create({
      source: source._id,
      status: 'Started',
      message: `Discovery started for ${source.name}`
    });

    // Trigger discovery engine (in production, this would be async/background)
    // For now, simulate extraction
    const result = await engine.runDiscovery(source);
    
    // Simulate extraction and save opportunities
    const mockOpportunities = [
      {
        title: `Innovation Grant ${source.name}`,
        description: `Opportunity for Nigerian innovators in ${source.type} sector.`,
        shortDescription: `Grant for ${source.name} innovation projects.`,
        status: 'Open',
        applicationDeadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        category: 'Innovation',
        geographicScope: 'Nigeria',
        nigerianEligibility: {
          status: 'Verified Eligible',
          reason: 'Based on location and category'
        },
        source: source._id
      }
    ];

    const savedOpps = [];
    for (const oppData of mockOpportunities) {
      const opp = new Opportunity(oppData);
      savedOpps.push(await opp.save());
    }

    // Update log
    await ScrapeLog.updateOne(
      { _id: log._id },
      { status: 'Success', message: `Discovered ${savedOpps.length} opportunities`, timestamp: new Date() }
    );

    // Send SSE update
    sendSSEUpdate([{ ...log._doc, status: 'Success', message: `Discovered ${savedOpps.length} opportunities` }]);

    res.json({ success: true, count: savedOpps.length, opportunities: savedOpps });
  } catch (err) {
    // Log failure
    await ScrapeLog.create({
      source: req.params.sourceId,
      status: 'Failed',
      message: err.message,
      timestamp: new Date()
    });
    sendSSEUpdate([{ status: 'Failed', message: err.message, timestamp: new Date() }]);
    res.status(500).json({ error: err.message });
  }
});

// SSE Stream Helper
let sseClients = [];
const sendSSEUpdate = (logs) => {
  sseClients.forEach(client => {
    client.res.write(`data: ${JSON.stringify(logs)}\n\n`);
  });
};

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

// Start Server
app.listen(port, () => {
  console.log(`Opportunity Radar Server running on http://0.0.0.0:${port}`);
});
