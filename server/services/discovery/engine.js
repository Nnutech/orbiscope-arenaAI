import * as cheerio from 'cheerio';
import { chromium } from 'playwright';
import { fetchPublicPage } from './safeUrl.js';

const analyzeNigerianEligibilityInternal = (title, description, sourceUrl) => {
  const text = `${title} ${description} ${sourceUrl}`.toLowerCase();
  const indicators = ['nigeria', 'lagos', 'abuja', 'kano', 'ibadan', 'nigerian', 'naira', 'ngn', '.ng', 'federal republic of nigeria'];
  const audienceIndicators = ['student', 'scholarship', 'university', 'polytechnic', 'education', 'youth', 'graduate', 'innovation', 'startup', 'incubator', 'accelerator', 'tech', 'inventor', 'entrepreneur'];
  const nigerianIndicatorsFound = indicators.filter(term => text.includes(term));
  const audienceIndicatorsFound = audienceIndicators.filter(term => text.includes(term));

  let status = 'Requires Manual Verification';
  let reason = 'The extracted source text does not establish Nigerian eligibility; manual verification is required.';
  if (nigerianIndicatorsFound.length && audienceIndicatorsFound.length) {
    status = 'Potentially Eligible';
    reason = `Source text contains location evidence (${nigerianIndicatorsFound.join(', ')}) and audience evidence (${audienceIndicatorsFound.join(', ')}); confirm eligibility on the source page.`;
  } else if (nigerianIndicatorsFound.length) {
    status = 'Potentially Eligible';
    reason = `Source text contains location evidence (${nigerianIndicatorsFound.join(', ')}); target audience needs verification.`;
  } else if (audienceIndicatorsFound.length) {
    reason = `Source text contains audience evidence (${audienceIndicatorsFound.join(', ')}) but no Nigerian location evidence.`;
  }

  return {
    status,
    reason,
    evidence: { nigerianIndicatorsFound, audienceIndicatorsFound }
  };
};

const cleanText = (value) => String(value || '').replace(/\s+/g, ' ').trim();
const opportunityTerms = ['call for applications', 'call for entries', 'competition', 'challenge', 'grant', 'fellowship', 'internship', 'scholarship', 'accelerator', 'funding', 'prize', 'hackathon', 'award', 'programme', 'program'];

const createOpportunity = ({ title, description, deadlineText, category, sourceUrl, link }) => {
  const safeTitle = cleanText(title);
  const safeDescription = cleanText(description);
  if (!safeTitle || safeTitle.length < 4 || !safeDescription) return null;
  const combinedText = `${safeTitle} ${safeDescription}`.toLowerCase();
  if (!opportunityTerms.some(term => combinedText.includes(term))) return null;

  const deadlineDate = deadlineText ? new Date(cleanText(deadlineText)) : null;
  const eligibility = analyzeNigerianEligibilityInternal(safeTitle, safeDescription, sourceUrl);
  return {
    title: safeTitle,
    description: safeDescription,
    shortDescription: safeDescription.slice(0, 150),
    ...(deadlineDate && !Number.isNaN(deadlineDate.getTime()) ? { applicationDeadline: deadlineDate } : {}),
    ...(category ? { category: cleanText(category) } : {}),
    ...(link ? { opportunityUrl: link } : {}),
    sourceUrl,
    evidence: {
      title: safeTitle,
      description: safeDescription,
      ...(deadlineText ? { deadline: cleanText(deadlineText) } : {})
    },
    nigerianEligibility: eligibility
  };
};

const extractOpportunityElements = ($, sourceUrl) => {
  const opportunities = [];
  $('.opportunity, .grant, .job, .scholarship').each((_, element) => {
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

const crawlStatic = async (url) => {
  try {
    const { response, finalUrl } = await fetchPublicPage(url, { timeout: 20000 });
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
    return { success: true, data: extractOpportunityElements($, url) };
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

const extractData = (html, sourceUrl) => {
  const $ = cheerio.load(html);
  const title = cleanText($('h1').first().text() || $('title').first().text());
  const metaDescription = cleanText($('meta[name="description"]').attr('content') || $('meta[property="og:description"]').attr('content'));
  const pageText = cleanText($('main, article').first().text()).slice(0, 1200);
  const description = metaDescription || (pageText.length >= 80 ? pageText : '');
  return createOpportunity({ title, description, sourceUrl, link: sourceUrl });
};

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
  analyzeNigerianEligibilityInternal as analyzeNigerianEligibility
};
