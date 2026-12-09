import Opportunity from '../models/Opportunity.js';
import Source from '../models/Source.js';
import ScrapeLog from '../models/ScrapeLog.js';
import UserProfile from '../models/UserProfile.js';
import RecurringSeries from '../models/RecurringSeries.js';

export const getOpportunities = async (req, res) => {
  try {
    const opportunities = await Opportunity.find().sort({ dateDiscovered: -1 });
    res.json(opportunities);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const createOpportunity = async (req, res) => {
  try {
    const newOpportunity = new Opportunity(req.body);
    const saved = await newOpportunity.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const getSources = async (req, res) => {
  try {
    const sources = await Source.find();
    res.json(sources);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const createSource = async (req, res) => {
  try {
    const newSource = new Source(req.body);
    const saved = await newSource.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const getAnalyticsSummary = async (req, res) => {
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
};
