import axios from 'axios';
import * as cheerio from 'cheerio';
import { normalizeSearchUrl } from './queryGenerator.js';

const TAVILY_SEARCH_URL = 'https://api.tavily.com/search';
const DUCKDUCKGO_HTML_URL = 'https://html.duckduckgo.com/html/';
const BING_SEARCH_RSS_URL = 'https://www.bing.com/search';
const BING_NEWS_RSS_URL = 'https://www.bing.com/news/search';
const HN_ALGOLIA_URL = 'https://hn.algolia.com/api/v1/search_by_date';
const GITHUB_REPOS_URL = 'https://api.github.com/search/repositories';
const DEVPOST_HACKATHONS_URL = 'https://devpost.com/api/hackathons';

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const queryCache = new Map();
const searchHistory = [];

export function getTavilySearchHeaders() {
  return {
    'Content-Type': 'application/json',
    'X-Tavily-Access-Mode': 'keyless'
  };
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const stripDateOperators = q => q.replace(/\b(?:after|before):\d{4}-\d{2}-\d{2}\b/gi, '').replace(/\s+/g, ' ').trim();

const unwrapRedirectUrl = rawUrl => {
  if (!rawUrl) return '';
  try {
    const full = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
    const parsed = new URL(full, 'https://duckduckgo.com');
    if (parsed.hostname.includes('duckduckgo.com') && parsed.searchParams.has('uddg')) {
      return parsed.searchParams.get('uddg') || '';
    }
    return parsed.href;
  } catch {
    return '';
  }
};

export class SearchProvider {
  constructor(name, { minIntervalMs = 500, cooldownMs = 15 * 60 * 1000 } = {}) {
    this.name = name;
    this.minIntervalMs = minIntervalMs;
    this.cooldownMs = cooldownMs;
    this.lastRequestAt = 0;
    this.cooldownUntil = 0;
    this.stats = { requestsUsed: 0, successes: 0, failures: 0, lastError: null, lastUsedAt: null };
  }

  isAvailable() {
    return Date.now() >= this.cooldownUntil;
  }

  async waitRateLimit() {
    const elapsed = Date.now() - this.lastRequestAt;
    if (elapsed < this.minIntervalMs) await sleep(this.minIntervalMs - elapsed);
    this.lastRequestAt = Date.now();
  }

  recordSuccess() {
    this.stats.requestsUsed += 1;
    this.stats.successes += 1;
    this.stats.lastUsedAt = new Date().toISOString();
    this.stats.lastError = null;
  }

  recordFailure(err, triggerCooldown = false) {
    this.stats.requestsUsed += 1;
    this.stats.failures += 1;
    this.stats.lastUsedAt = new Date().toISOString();
    this.stats.lastError = err.message;
    if (triggerCooldown) this.cooldownUntil = Date.now() + this.cooldownMs;
  }

  async search() {
    throw new Error('Not implemented');
  }
}

export class SearXNGProvider extends SearchProvider {
  constructor(baseUrl) {
    super('searxng', { minIntervalMs: 300, cooldownMs: 5 * 60 * 1000 });
    this.baseUrl = String(baseUrl || '').replace(/\/$/, '');
  }

  isAvailable() {
    return Boolean(this.baseUrl) && super.isAvailable();
  }

  async search(query, options = {}) {
    await this.waitRateLimit();
    const count = Math.max(5, Math.min(30, options.count || 15));
    try {
      const response = await axios.get(`${this.baseUrl}/search`, {
        params: { q: query, format: 'json', language: options.language || 'en', time_range: 'year' },
        timeout: 8000
      });
      this.recordSuccess();
      return (response.data?.results || []).slice(0, count).map(r => ({
        title: r.title || '',
        url: r.url || '',
        description: r.content || '',
        publishedAt: r.publishedDate || null,
        score: r.score ?? null,
        provider: this.name
      })).filter(r => r.url);
    } catch (err) {
      const status = err.response?.status;
      this.recordFailure(err, status === 429 || status === 403 || !status);
      throw err;
    }
  }
}

export class BingRssProvider extends SearchProvider {
  constructor() {
    super('bing-rss', { minIntervalMs: 350, cooldownMs: 10 * 60 * 1000 });
  }

  async search(query, options = {}) {
    await this.waitRateLimit();
    const count = Math.max(5, Math.min(25, options.count || 15));
    try {
      const response = await axios.get(BING_SEARCH_RSS_URL, {
        params: { q: stripDateOperators(query), format: 'rss', count },
        timeout: 8000,
        headers: { 'User-Agent': BROWSER_UA, 'Accept': 'application/rss+xml,application/xml,text/xml' }
      });
      const xml = String(response.data || '');
      if (!xml.includes('<item')) {
        this.recordSuccess();
        return [];
      }
      const $ = cheerio.load(xml, { xmlMode: true });
      const results = [];
      $('item').each((_, el) => {
        const title = $(el).find('title').first().text().trim();
        const url = $(el).find('link').first().text().trim();
        const description = $(el).find('description').first().text().trim();
        const publishedAt = $(el).find('pubDate').first().text().trim() || null;
        if (url.startsWith('http') && title) {
          results.push({ title, url, description, publishedAt, score: null, provider: this.name });
        }
      });
      this.recordSuccess();
      return results.slice(0, count);
    } catch (err) {
      this.recordFailure(err, !err.response || err.response?.status === 429 || err.response?.status === 403);
      throw err;
    }
  }
}

export class BingNewsRssProvider extends SearchProvider {
  constructor() {
    super('bing-news-rss', { minIntervalMs: 350, cooldownMs: 10 * 60 * 1000 });
  }

  async search(query, options = {}) {
    await this.waitRateLimit();
    const count = Math.max(5, Math.min(20, options.count || 12));
    try {
      const response = await axios.get(BING_NEWS_RSS_URL, {
        params: { q: stripDateOperators(query), format: 'rss', count },
        timeout: 8000,
        headers: { 'User-Agent': BROWSER_UA, 'Accept': 'application/rss+xml,application/xml,text/xml' }
      });
      const xml = String(response.data || '');
      if (!xml.includes('<item')) {
        this.recordSuccess();
        return [];
      }
      const $ = cheerio.load(xml, { xmlMode: true });
      const results = [];
      $('item').each((_, el) => {
        const title = $(el).find('title').first().text().trim();
        const rawLink = $(el).find('link').first().text().trim();
        let url = rawLink;
        try {
          const parsed = new URL(rawLink);
          if (parsed.hostname.includes('bing.com') && parsed.searchParams.has('url')) {
            url = parsed.searchParams.get('url') || rawLink;
          }
        } catch { /* keep rawLink */ }
        const description = $(el).find('description').first().text().trim();
        const publishedAt = $(el).find('pubDate').first().text().trim() || null;
        if (url.startsWith('http') && title) {
          results.push({ title, url, description, publishedAt, score: null, provider: this.name });
        }
      });
      this.recordSuccess();
      return results.slice(0, count);
    } catch (err) {
      this.recordFailure(err, !err.response || err.response?.status === 429 || err.response?.status === 403);
      throw err;
    }
  }
}

export class DuckDuckGoHtmlProvider extends SearchProvider {
  constructor() {
    super('duckduckgo', { minIntervalMs: 1000, cooldownMs: 30 * 60 * 1000 });
  }

  async search(query, options = {}) {
    await this.waitRateLimit();
    const count = Math.max(5, Math.min(25, options.count || 15));
    try {
      const body = new URLSearchParams({ q: query, kl: options.region || 'wt-wt' });
      const response = await axios.post(DUCKDUCKGO_HTML_URL, body.toString(), {
        timeout: 4500,
        headers: {
          'User-Agent': BROWSER_UA,
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'text/html,application/xhtml+xml'
        }
      });
      const html = String(response.data || '');
      if (html.includes('anomaly-modal') || response.status === 202) {
        throw Object.assign(new Error('DuckDuckGo rate-limited or challenged request'), { rateLimited: true });
      }
      const $ = cheerio.load(html);
      const results = [];
      $('.result').each((_, el) => {
        const anchor = $(el).find('.result__a').first();
        const url = unwrapRedirectUrl(anchor.attr('href'));
        const title = anchor.text().replace(/\s+/g, ' ').trim();
        const description = $(el).find('.result__snippet').first().text().replace(/\s+/g, ' ').trim();
        if (url && title && url.startsWith('http')) {
          results.push({ title, url, description, publishedAt: null, score: null, provider: this.name });
        }
      });
      this.recordSuccess();
      return results.slice(0, count);
    } catch (err) {
      const isNetworkOrTimeout = !err.response || err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT';
      this.recordFailure(err, Boolean(isNetworkOrTimeout || err.rateLimited || err.response?.status === 429 || err.response?.status === 403));
      throw err;
    }
  }
}

export class SerperProvider extends SearchProvider {
  constructor(apiKey) {
    super('serper', { minIntervalMs: 300, cooldownMs: 60 * 60 * 1000 });
    this.apiKey = apiKey;
  }

  isAvailable() {
    return Boolean(this.apiKey) && super.isAvailable();
  }

  async search(query, options = {}) {
    await this.waitRateLimit();
    try {
      const response = await axios.post('https://google.serper.dev/search', {
        q: query,
        num: Math.max(5, Math.min(20, options.count || 15))
      }, {
        headers: { 'X-API-KEY': this.apiKey, 'Content-Type': 'application/json' },
        timeout: 8000
      });
      this.recordSuccess();
      return (response.data?.organic || []).map(r => ({
        title: r.title || '',
        url: r.link || '',
        description: r.snippet || '',
        publishedAt: r.date || null,
        score: null,
        provider: this.name
      })).filter(r => r.url);
    } catch (err) {
      this.recordFailure(err, !err.response || err.response?.status === 429 || err.response?.status === 401);
      throw err;
    }
  }
}

export class TavilyProvider extends SearchProvider {
  constructor(apiKey = '') {
    super('tavily', { minIntervalMs: 1200, cooldownMs: 20 * 60 * 1000 });
    this.apiKey = apiKey;
  }

  async search(query, options = {}) {
    await this.waitRateLimit();
    const headers = this.apiKey
      ? { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` }
      : getTavilySearchHeaders();
    try {
      const response = await axios.post(TAVILY_SEARCH_URL, {
        query,
        search_depth: 'basic',
        max_results: Math.max(1, Math.min(10, options.count || 8)),
        include_answer: false,
        include_raw_content: false
      }, { headers, timeout: 8000 });
      this.recordSuccess();
      return (response.data?.results || []).map(result => ({
        title: result.title || '',
        url: result.url || '',
        description: result.content || '',
        publishedAt: result.published_date || null,
        score: result.score ?? null,
        provider: this.name
      })).filter(result => result.url);
    } catch (err) {
      const status = err.response?.status;
      this.recordFailure(err, !err.response || status === 429 || status === 403 || status === 401);
      throw err;
    }
  }
}

export async function discoverFromPublicTechFeeds(keywords = []) {
  const results = [];
  const focus = keywords.slice(0, 3).join(' ') || 'robotics AI embedded hackathon fellowship';

  await Promise.allSettled([
    // 1. Open Devpost Hackathons
    axios.get(DEVPOST_HACKATHONS_URL, {
      params: { 'status[]': 'open', 'challenge_type[]': 'online', order_by: 'recently-added' },
      timeout: 5000,
      headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' }
    }).then(resp => {
      for (const h of (resp.data?.hackathons || []).slice(0, 12)) {
        if (h.url && h.title) {
          results.push({
            title: h.title,
            url: h.url,
            description: `${h.title} — ${h.submission_period_dates || ''} (${h.prize_amount || 'Hackathon'})`,
            publishedAt: null,
            provider: 'devpost-api',
            query: 'devpost-open-hackathons'
          });
        }
      }
    }),

    // 2. Hacker News Algolia (fellowships, grants, robotics/hardware)
    axios.get(HN_ALGOLIA_URL, {
      params: { query: `${focus} fellowship OR internship OR grant`, tags: 'story', hitsPerPage: 8 },
      timeout: 5000
    }).then(resp => {
      for (const hit of resp.data?.hits || []) {
        if (hit.url && hit.title) {
          results.push({
            title: hit.title,
            url: hit.url,
            description: hit.story_text || hit.title,
            publishedAt: hit.created_at || null,
            provider: 'hn-algolia',
            query: focus
          });
        }
      }
    }),

    // 3. GitHub Public Opportunity Trackers
    axios.get(GITHUB_REPOS_URL, {
      params: { q: '(hackathon OR fellowship OR scholarship OR internships) (2026 OR 2027)', sort: 'updated', order: 'desc', per_page: 6 },
      timeout: 5000,
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'orbiscope-arenaAI',
        ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {})
      }
    }).then(resp => {
      for (const repo of resp.data?.items || []) {
        if (repo.html_url) {
          results.push({
            title: repo.full_name,
            url: repo.html_url,
            description: repo.description || repo.full_name,
            publishedAt: repo.updated_at || null,
            provider: 'github-search',
            query: 'github-opportunity-repos'
          });
        }
      }
    })
  ]);

  return results;
}

function buildProviderChain() {
  return [
    new SearXNGProvider(process.env.SEARXNG_URL),
    new SerperProvider(process.env.SERPER_API_KEY),
    new BingRssProvider(),
    new BingNewsRssProvider(),
    new DuckDuckGoHtmlProvider(),
    new TavilyProvider(process.env.TAVILY_API_KEY)
  ];
}

let providers = buildProviderChain();
let cacheHits = 0;
let cacheMisses = 0;

export function resetProviders() {
  providers = buildProviderChain();
  queryCache.clear();
  cacheHits = 0;
  cacheMisses = 0;
}

export function getSearchStatus() {
  return {
    cacheSize: queryCache.size,
    cacheHits,
    cacheMisses,
    providers: providers.map(p => ({
      name: p.name,
      available: p.isAvailable(),
      cooldownUntil: p.cooldownUntil > Date.now() ? new Date(p.cooldownUntil).toISOString() : null,
      ...p.stats
    })),
    recentHistory: searchHistory.slice(-25).reverse()
  };
}

export async function searchWeb(query, count = 15, options = {}) {
  const cleanQuery = String(query || '').trim();
  const cacheKey = `${cleanQuery.toLowerCase()}::${count}`;
  const cached = queryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    cacheHits += 1;
    return cached.results;
  }
  cacheMisses += 1;

  const errors = [];
  for (const provider of providers) {
    if (!provider.isAvailable()) continue;
    try {
      const rawResults = await provider.search(cleanQuery, { ...options, count });
      const deduped = [];
      const seen = new Set();
      for (const item of rawResults) {
        const canonical = normalizeSearchUrl(item.url);
        if (!canonical || seen.has(canonical)) continue;
        seen.add(canonical);
        deduped.push({ ...item, url: canonical });
      }
      if (deduped.length > 0) {
        queryCache.set(cacheKey, { results: deduped, expiresAt: Date.now() + CACHE_TTL_MS });
        searchHistory.push({ query: cleanQuery, provider: provider.name, count: deduped.length, ok: true, at: new Date().toISOString() });
        if (searchHistory.length > 100) searchHistory.shift();
        return deduped;
      }
    } catch (err) {
      errors.push(`${provider.name}: ${err.message}`);
      searchHistory.push({ query: cleanQuery, provider: provider.name, count: 0, ok: false, error: err.message, at: new Date().toISOString() });
      if (searchHistory.length > 100) searchHistory.shift();
    }
  }

  if (errors.length) {
    throw new Error(`All search providers failed (${errors.join('; ')})`);
  }
  return [];
}
