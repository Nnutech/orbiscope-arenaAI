import * as cheerio from 'cheerio';
import { chromium } from 'playwright';
import { fetchPublicPage } from './safeUrl.js';

const cleanText = value => String(value || '').replace(/\s+/g, ' ').trim();

const opportunityTerms = [
  'call for applications', 'call for entries', 'call for proposals', 'competition',
  'challenge', 'grant', 'fellowship', 'internship', 'scholarship', 'accelerator',
  'incubator', 'funding', 'prize', 'hackathon', 'award', 'programme', 'program',
  'conference', 'exchange', 'research'
];

const AGGREGATOR_DOMAINS = [
  'opportunitydesk.org', 'opportunitiesforafricans.com', 'afterschoolafrica.com',
  'globalsouthopportunities.com', 'creatingopportunities.org', 'scholarshipscorner.com',
  'youthop.com', 'oyaschool.com', 'myschoolgist.com', 'scholars4dev.com', 'weareafricayouth.com'
];

const SOCIAL_HOSTS = [
  'facebook.com', 'twitter.com', 'x.com', 'instagram.com', 'linkedin.com',
  'youtube.com', 'tiktok.com', 'whatsapp.com', 't.me', 'wa.me', 'pinterest.com'
];

const NOISE_TITLE_PATTERNS = [
  /^\s*top\s+\d+/i, /^\s*\d+\s+best\b/i, /\bbest\s+(websites|hackathons|scholarships)\b/i,
  /\blist of\b/i, /\bhow to (apply|win|find)\b/i, /\bwhat is a\b/i
];

const LOW_VALUE_GENERIC_TERMS = [
  'tailoring', 'barbing', 'catering', 'hairdressing', 'makeup training',
  'petty trader', 'youth empowerment training', 'basic computer literacy',
  'free digital skills for beginners', 'micro-grant for artisans'
];

const PROFILE_BOOST_TERMS = [
  'robotics', 'mechatronics', 'autonomous', 'drone', 'uav', 'embedded', 'iot',
  'arduino', 'esp32', 'hardware', 'automation', 'artificial intelligence', 'machine learning',
  'software engineering', 'deep tech', 'hackathon', 'fellowship', 'fully funded',
  'travel grant', 'accelerator', 'prototype', 'research', 'undergraduate', 'engineering'
];

export function normalizeOpportunityFingerprint(title) {
  return cleanText(title)
    .toLowerCase()
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, ' ')
    .replace(/\b(call for applications|call for entries|call for proposals|apply now|open for applications|applications open)\b[:\s-]*/gi, '')
    .replace(/\b20\d{2}\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|for|and|in|of|to|on|a|an|with|up)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function areTitlesDuplicate(titleA, titleB) {
  const fpA = normalizeOpportunityFingerprint(titleA);
  const fpB = normalizeOpportunityFingerprint(titleB);
  if (!fpA || !fpB) return false;
  if (fpA === fpB || (fpA.length > 15 && (fpA.includes(fpB) || fpB.includes(fpA)))) return true;
  const setA = new Set(fpA.split(' ').filter(w => w.length > 2));
  const setB = new Set(fpB.split(' ').filter(w => w.length > 2));
  if (!setA.size || !setB.size) return false;
  let overlap = 0;
  for (const token of setA) if (setB.has(token)) overlap += 1;
  const jaccard = overlap / (setA.size + setB.size - overlap);
  return jaccard >= 0.62;
}

function parseValidDate(raw) {
  if (!raw) return null;
  const cleaned = cleanText(raw)
    .replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, '$1')
    .replace(/^(on|by|until|before)\s+/i, '');
  const parsed = new Date(cleaned);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getUTCFullYear();
  if (year < 2024 || year > 2032) return null;
  return parsed;
}

function extractDeadlineFromDocument($, fullText) {
  // 1. JSON-LD schema.org
  const ldScripts = $('script[type="application/ld+json"]');
  for (let i = 0; i < ldScripts.length; i += 1) {
    try {
      const json = JSON.parse($(ldScripts[i]).text());
      const items = Array.isArray(json) ? json : [json];
      for (const obj of items) {
        const raw = obj?.applicationDeadline || obj?.validThrough || obj?.endDate;
        const parsed = parseValidDate(raw);
        if (parsed) return { date: parsed, rawText: String(raw) };
      }
    } catch { /* ignore malformed JSON-LD */ }
  }

  // 2. <time datetime> near deadline wording
  let foundTime = null;
  $('time[datetime]').each((_, el) => {
    if (foundTime) return;
    const context = cleanText($(el).parent().text()).toLowerCase();
    if (/deadline|close|due|apply|end/.test(context)) {
      const parsed = parseValidDate($(el).attr('datetime'));
      if (parsed) foundTime = { date: parsed, rawText: $(el).attr('datetime') };
    }
  });
  if (foundTime) return foundTime;

  // 3. Regex near deadline keywords
  const patterns = [
    /(?:application\s+deadline|deadline|closing\s+date|applications\s+close|entries\s+close|apply\s+by|due\s+date|submission\s+deadline|last\s+date\s+to\s+apply|closes\s+on)\s*[:\-–]?\s*([A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+20\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9},?\s+20\d{2}|20\d{2}-\d{2}-\d{2})/i
  ];
  for (const regex of patterns) {
    const match = fullText.match(regex);
    if (match?.[1]) {
      const parsed = parseValidDate(match[1]);
      if (parsed) return { date: parsed, rawText: match[1] };
    }
  }
  return { date: null, rawText: '' };
}

function classifyCategory(title, text) {
  const combined = `${title} ${text}`.toLowerCase();
  if (/\b(hackathon|hack|datathon|robotics competition|ai challenge|design challenge|coding competition|building competition|imagine cup)\b/.test(combined)) {
    return 'Hackathon & Competition';
  }
  if (/\b(scholarship|erasmus|fully funded|phd|masters|undergraduate funding|research grant|research programme|research fellowship)\b/.test(combined)) {
    return 'Scholarship & Research';
  }
  if (/\b(accelerator|incubator|venture|seed grant|pitch competition|prototype funding|startup grant|founder)\b/.test(combined)) {
    return 'Startup & Accelerator';
  }
  if (/\b(internship|fellowship|gsoc|outreachy|trainee engineer|r&d intern)\b/.test(combined)) {
    return 'Internship & Fellowship';
  }
  if (/\b(conference|summit|symposium|exchange programme|exchange program|travel grant)\b/.test(combined)) {
    return 'Conference & Exchange';
  }
  return 'Engineering & Tech Grant';
}

function determineStatus(title, text, deadlineDate) {
  const now = new Date();
  now.setUTCHours(0, 0, 0, 0);
  if (deadlineDate) {
    return deadlineDate < now ? 'Expired' : 'Open';
  }
  const combined = `${title} ${text}`.toLowerCase();
  if (/\b(applications are closed|registration is closed|applications have closed|submission closed|now closed|no longer accepting)\b/.test(combined)) {
    return 'Closed';
  }
  // Reject obvious past editions (2023-2025) if no 2026/2027 signals exist
  if (/\b(2023|2024|2025)\b/.test(title) && !/\b(2026|2027)\b/.test(combined)) {
    return 'Expired';
  }
  if (/\b(apply now|applications are open|now accepting|open for applications|register now|submit your project)\b/.test(combined)) {
    return 'Open';
  }
  return 'Unknown';
}

export const analyzeNigerianEligibilityInternal = (title, description, sourceUrl) => {
  const text = `${title} ${description} ${sourceUrl}`.toLowerCase();
  const ineligiblePatterns = [
    /\b(us citizens only|united states citizens only|u\.s\. citizens and permanent residents only|must be a u\.s\. citizen|us residents only)\b/i,
    /\b(eu citizens only|european union residents only|uk residents only|canadian citizens only|australian citizens only)\b/i,
    /\b(domestic students only|not open to international applicants)\b/i
  ];
  const explicitNigeriaIndicators = ['nigeria', 'lagos', 'abuja', 'kano', 'ibadan', 'benin', 'nigerian', 'naira', 'ngn', '.ng', 'ecowas'];
  const africaIndicators = ['africa', 'african', 'west africa', 'sub-saharan africa', 'global south', 'developing countries', 'commonwealth'];
  const globalIndicators = ['worldwide', 'global', 'open to all nationalities', 'all nationalities', 'all countries', 'international applicants', 'international students', 'anyone anywhere', 'remote', 'virtual hackathon', 'online hackathon'];
  const audienceIndicators = ['student', 'undergraduate', 'scholarship', 'university', 'education', 'youth', 'graduate', 'innovation', 'startup', 'incubator', 'accelerator', 'tech', 'engineering', 'robotics', 'ai', 'developer', 'research', 'entrepreneur'];

  const nigeriaFound = explicitNigeriaIndicators.filter(term => text.includes(term));
  const africaFound = africaIndicators.filter(term => text.includes(term));
  const globalFound = globalIndicators.filter(term => text.includes(term));
  const audienceFound = audienceIndicators.filter(term => text.includes(term));

  const isIneligible = ineligiblePatterns.some(rx => rx.test(text)) && !nigeriaFound.length && !africaFound.length;
  if (isIneligible) {
    return {
      status: 'Ineligible',
      geographicScope: 'Restricted (Non-Nigerian)',
      reason: 'Source text restricts eligibility to domestic citizens/residents of another country.',
      evidence: { nigerianIndicatorsFound: [], audienceIndicatorsFound: audienceFound }
    };
  }

  if (nigeriaFound.length && audienceFound.length) {
    return {
      status: 'Verified Eligible',
      geographicScope: 'Nigeria',
      reason: `Explicit Nigerian/location evidence (${nigeriaFound.join(', ')}) and target audience (${audienceFound.slice(0, 4).join(', ')}).`,
      evidence: { nigerianIndicatorsFound: nigeriaFound, audienceIndicatorsFound: audienceFound }
    };
  }
  if (nigeriaFound.length || africaFound.length) {
    const scope = nigeriaFound.length ? 'Nigeria' : 'Africa / Commonwealth';
    return {
      status: 'Potentially Eligible',
      geographicScope: scope,
      reason: `Location/region evidence found (${[...nigeriaFound, ...africaFound].join(', ')}); confirm specific requirements on page.`,
      evidence: { nigerianIndicatorsFound: [...nigeriaFound, ...africaFound], audienceIndicatorsFound: audienceFound }
    };
  }
  if (globalFound.length) {
    return {
      status: 'Potentially Eligible',
      geographicScope: 'Global / Remote',
      reason: `Appears open globally or remotely (${globalFound.slice(0, 3).join(', ')}); verify country restrictions before applying.`,
      evidence: { nigerianIndicatorsFound: globalFound, audienceIndicatorsFound: audienceFound }
    };
  }

  return {
    status: 'Requires Manual Verification',
    geographicScope: 'Unspecified',
    reason: audienceFound.length
      ? `Audience indicators found (${audienceFound.slice(0, 4).join(', ')}) but geographic eligibility is not stated.`
      : 'Geographic and audience eligibility could not be confirmed from extracted text.',
    evidence: { nigerianIndicatorsFound: [], audienceIndicatorsFound: audienceFound }
  };
};

export function scoreOpportunityRelevance(title, fullText, url = '') {
  const combined = `${title} ${fullText} ${url}`.toLowerCase();
  if (NOISE_TITLE_PATTERNS.some(rx => rx.test(title))) return 0;

  let score = 35;
  for (const term of PROFILE_BOOST_TERMS) {
    if (combined.includes(term)) score += 7;
  }
  if (/\b(nigeria|africa|worldwide|remote|international)\b/.test(combined)) score += 10;
  if (/\b(2026|2027)\b/.test(combined)) score += 8;

  const hasDeepTech = /\b(robotics|mechatronics|embedded|iot|autonomous|drone|ai|machine learning|software|hardware|engineering|research)\b/.test(combined);
  if (!hasDeepTech && LOW_VALUE_GENERIC_TERMS.some(term => combined.includes(term))) {
    score -= 45;
  }
  return Math.max(0, Math.min(100, score));
}

function findOfficialOutboundLink($, sourceUrl) {
  let host = '';
  try { host = new URL(sourceUrl).hostname.toLowerCase(); } catch { return ''; }
  const isAggregator = AGGREGATOR_DOMAINS.some(d => host.includes(d));

  let candidate = '';
  $('a[href]').each((_, el) => {
    if (candidate) return;
    const label = cleanText($(el).text()).toLowerCase();
    const href = $(el).attr('href');
    if (!href) return;
    if (!/\b(apply here|apply now|official website|official page|official link|visit website|application portal|register here)\b/.test(label) && !isAggregator) {
      return;
    }
    try {
      const parsed = new URL(href, sourceUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) return;
      const targetHost = parsed.hostname.toLowerCase();
      if (targetHost === host || SOCIAL_HOSTS.some(s => targetHost.includes(s))) return;
      if (/\b(apply|official|register|portal|form|challenge|hackathon|fellowship|scholarship)\b/.test(`${label} ${parsed.href.toLowerCase()}`)) {
        candidate = parsed.href;
      }
    } catch { /* ignore invalid link */ }
  });
  return candidate;
}

const createOpportunity = ({ title, description, fullText = '', deadlineDate = null, deadlineText = '', category = '', sourceUrl, link }) => {
  const safeTitle = cleanText(title);
  const safeDescription = cleanText(description);
  if (!safeTitle || safeTitle.length < 4 || !safeDescription) return null;

  const analysisText = cleanText(`${safeTitle} ${safeDescription} ${fullText}`);
  const lowerCombined = analysisText.toLowerCase();
  if (!opportunityTerms.some(term => lowerCombined.includes(term))) return null;

  const resolvedDeadline = deadlineDate || (deadlineText ? parseValidDate(deadlineText) : null);
  const eligibility = analyzeNigerianEligibilityInternal(safeTitle, analysisText, sourceUrl);
  const status = determineStatus(safeTitle, analysisText, resolvedDeadline);
  const resolvedCategory = category ? cleanText(category) : classifyCategory(safeTitle, analysisText);
  const relevanceScore = scoreOpportunityRelevance(safeTitle, analysisText, link || sourceUrl);

  return {
    title: safeTitle,
    description: safeDescription.slice(0, 800),
    shortDescription: safeDescription.slice(0, 180),
    status,
    ...(resolvedDeadline ? { applicationDeadline: resolvedDeadline } : {}),
    category: resolvedCategory,
    geographicScope: eligibility.geographicScope,
    ...(link ? { opportunityUrl: link } : {}),
    sourceUrl,
    evidence: {
      title: safeTitle,
      description: safeDescription.slice(0, 500),
      relevanceScore,
      ...(deadlineText ? { deadline: cleanText(deadlineText) } : {})
    },
    nigerianEligibility: {
      status: eligibility.status,
      reason: eligibility.reason,
      evidence: eligibility.evidence
    }
  };
};

const extractOpportunityElements = ($, sourceUrl) => {
  const opportunities = [];
  $('.opportunity, .grant, .job, .scholarship, .challenge-tile, .hackathon-tile').each((_, element) => {
    const item = $(element);
    const title = cleanText(item.find('.title, h2, h3').first().text());
    const description = cleanText(item.find('.description, p').first().text());
    const deadline = cleanText(item.find('.deadline').first().text());
    const category = cleanText(item.find('.category').first().text());
    let link = item.find('a[href]').first().attr('href');
    if (link) {
      try {
        const parsedLink = new URL(link, sourceUrl);
        link = ['http:', 'https:'].includes(parsedLink.protocol) && !parsedLink.username && !parsedLink.password ? parsedLink.href : undefined;
      } catch { link = undefined; }
    }
    const opportunity = createOpportunity({ title, description, deadlineText: deadline, category, sourceUrl, link });
    if (opportunity) opportunities.push(opportunity);
  });
  return opportunities;
};

const extractData = (html, sourceUrl) => {
  const $ = cheerio.load(html);
  const title = cleanText($('h1').first().text() || $('meta[property="og:title"]').attr('content') || $('title').first().text());
  const metaDescription = cleanText($('meta[name="description"]').attr('content') || $('meta[property="og:description"]').attr('content'));

  const cloned = cheerio.load(html);
  cloned('script, style, noscript, nav, footer').remove();
  const fullText = cleanText(cloned('main, article, body').first().text()).slice(0, 8000);

  const description = metaDescription || (fullText.length >= 80 ? fullText.slice(0, 800) : '');
  const { date: deadlineDate, rawText: deadlineText } = extractDeadlineFromDocument($, fullText);
  const officialLink = findOfficialOutboundLink($, sourceUrl);

  return createOpportunity({
    title,
    description,
    fullText,
    deadlineDate,
    deadlineText,
    sourceUrl,
    link: officialLink || sourceUrl
  });
};

const crawlStatic = async (url) => {
  try {
    const { response, finalUrl } = await fetchPublicPage(url, { timeout: 7500 });
    const $ = cheerio.load(response.data);
    const extracted = extractOpportunityElements($, finalUrl);
    const pageOpportunity = extracted.length ? null : extractData(response.data, finalUrl);
    return { success: true, data: extracted.length ? extracted : (pageOpportunity ? [pageOpportunity] : []) };
  } catch (err) {
    return { success: false, error: err.message };
  }
};

const crawlJS = async (url) => {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const html = await page.content();
    const $ = cheerio.load(html);
    const extracted = extractOpportunityElements($, url);
    if (extracted.length) return { success: true, data: extracted };
    const pageOpportunity = extractData(html, url);
    return { success: true, data: pageOpportunity ? [pageOpportunity] : [] };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    if (browser) await browser.close();
  }
};

const crawlRSS = async (url) => {
  try {
    const { response, finalUrl } = await fetchPublicPage(url, { timeout: 20000 });
    const $ = cheerio.load(response.data, { xmlMode: true });
    const opportunities = [];
    $('item, entry').each((_, element) => {
      const item = $(element);
      const title = cleanText(item.find('title').first().text());
      const description = cleanText(item.find('description, summary, content\\:encoded, content').first().text());
      const deadline = cleanText(item.find('deadline, applicationDeadline').first().text());
      let link = item.find('link').first().attr('href') || item.find('link').first().text();
      if (link) {
        try {
          const parsedLink = new URL(link, finalUrl);
          link = ['http:', 'https:'].includes(parsedLink.protocol) && !parsedLink.username && !parsedLink.password ? parsedLink.href : undefined;
        } catch { link = undefined; }
      }
      const opportunity = createOpportunity({ title, description, deadlineText: deadline, sourceUrl: finalUrl, link });
      if (opportunity) opportunities.push(opportunity);
    });
    return { success: true, data: opportunities };
  } catch (err) {
    return { success: false, error: err.message };
  }
};

const crawlPDF = async () => ({
  success: false,
  error: 'PDF extraction is not configured. No opportunity data was created.'
});

const generateQueries = (keywords, locations) => keywords.flatMap(keyword => locations.map(location => `${keyword} ${location} Nigeria`));

const runDiscovery = async (source) => {
  try {
    let result;
    if (source.type === 'Static') result = await crawlStatic(source.url);
    else if (source.type === 'JS') result = await crawlJS(source.url);
    else if (source.type === 'PDF') result = await crawlPDF(source.url);
    else if (source.type === 'RSS') result = await crawlRSS(source.url);
    else return { success: false, error: `Unknown source type: ${source.type}` };

    if (!result.success) return { success: false, error: result.error };
    return { success: true, count: result.data.length, data: result.data };
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export {
  generateQueries,
  crawlStatic,
  crawlJS,
  crawlPDF,
  crawlRSS,
  extractData,
  runDiscovery,
  createOpportunity,
  analyzeNigerianEligibilityInternal as analyzeNigerianEligibility
};
