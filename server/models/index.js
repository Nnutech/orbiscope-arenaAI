import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const modelsMap = {
  Opportunity: model('Opportunity', new Schema({
    title: { type: String, required: true },
    description: String,
    shortDescription: String,
    sourceUrl: String,
    opportunityUrl: String,
    evidence: { type: Schema.Types.Mixed },
    discoveryQuery: String,
    status: { type: String, enum: ['Open', 'Closed', 'Expired', 'Applied', 'Unknown'], default: 'Unknown' },
    applicationDeadline: Date,
    category: String,
    geographicScope: String,
    nigerianEligibility: {
      status: { type: String, enum: ['Verified Eligible', 'Potentially Eligible', 'Requires Manual Verification', 'Ineligible'], default: 'Requires Manual Verification' },
      reason: String
    },
    source: { type: Schema.Types.ObjectId, ref: 'Source' },
    dateDiscovered: { type: Date, default: Date.now }
  }, { timestamps: true })),

  Source: model('Source', new Schema({
    name: { type: String, required: true },
    url: { type: String, required: true },
    type: { type: String, enum: ['Static', 'JS', 'PDF', 'RSS'], default: 'Static' },
    lastScraped: Date,
    isActive: { type: Boolean, default: true }
  }, { timestamps: true })),

  ScrapeLog: model('ScrapeLog', new Schema({
    source: { type: Schema.Types.ObjectId, ref: 'Source' },
    status: { type: String, enum: ['Started', 'Success', 'Failed', 'Pending'] },
    message: String,
    timestamp: { type: Date, default: Date.now }
  }, { timestamps: true })),

  UserProfile: model('UserProfile', new Schema({
    name: String,
    email: { type: String, unique: true },
    preferences: {
      eligibilityFocus: String,
      categories: [String]
    }
  }, { timestamps: true })),

  RecurringSeries: model('RecurringSeries', new Schema({
    source: { type: Schema.Types.ObjectId, ref: 'Source' },
    schedule: String,
    isActive: { type: Boolean, default: true }
  }, { timestamps: true }))
};

export const Opportunity = modelsMap.Opportunity;
export const Source = modelsMap.Source;
export const ScrapeLog = modelsMap.ScrapeLog;
export const UserProfile = modelsMap.UserProfile;
export const RecurringSeries = modelsMap.RecurringSeries;
