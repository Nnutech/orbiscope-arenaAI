const DEFAULT_LOCATIONS = ['Nigeria', 'Nigerian universities', 'West Africa', 'Africa'];
const OPPORTUNITY_INTENTS = [
  'call for applications',
  'competition OR challenge',
  'grant OR fellowship OR internship',
  'innovation award OR hackathon'
];
const RELATED_TERMS = {
  engineering: ['robotics', 'electronics', 'embedded systems', 'mechanical design', 'student engineering award'],
  robotics: ['robotics competition', 'student design challenge'],
  technology: ['AI innovation challenge', 'technology fellowship', 'startup accelerator'],
  innovation: ['prototype funding', 'young innovators award', 'innovation challenge']
};

const list = value => (Array.isArray(value) ? value : String(value || '').split(/[\n,]+/))
  .map(item => String(item).trim())
  .filter(Boolean);

const safeDomain = value => {
  const candidate = String(value).trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(candidate)) {
    throw new Error(`Invalid domain filter: ${value}`);
  }
  return candidate;
};

const validateDate = (value, fieldName) => {
  if (!value) return '';
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`${fieldName} must be a valid date in YYYY-MM-DD format`);
  }
  return value;
};

function expandKeywords(keywords) {
  const expanded = new Set(keywords);
  for (const keyword of keywords) {
    const lower = keyword.toLowerCase();
    for (const [key, related] of Object.entries(RELATED_TERMS)) {
      if (lower.includes(key)) related.forEach(term => expanded.add(term));
    }
  }
  return [...expanded].slice(0, 16);
}

export function generateSearchQueries(input = {}) {
  const keywords = list(input.keywords).slice(0, 8);
  if (!keywords.length) throw new Error('Enter at least one search keyword.');

  const locations = list(input.geographicScope).slice(0, 6);
  const scopes = locations.length ? locations : DEFAULT_LOCATIONS;
  const categories = list(input.categories).slice(0, 6);
  const includeDomains = list(input.includeDomains).slice(0, 8).map(safeDomain);
  const excludeDomains = list(input.excludeDomains).slice(0, 8).map(safeDomain);
  const dateFrom = validateDate(input.dateFrom, 'Start date');
  const dateTo = validateDate(input.dateTo, 'End date');
  if (dateFrom && dateTo && dateFrom > dateTo) throw new Error('Start date must be before or equal to end date.');

  const terms = expandKeywords([...keywords, ...categories]);
  const maxQueries = Math.max(1, Math.min(12, Number(input.maxQueries) || 8));
  const variants = includeDomains.length ? includeDomains : [''];
  const queries = [];
  const queryLimit = Math.min(maxQueries, terms.length * scopes.length * OPPORTUNITY_INTENTS.length * variants.length);
  let round = 0;
  while (queries.length < queryLimit) {
    const termIndex = round % terms.length;
    const intentIndex = Math.floor(round / terms.length) % OPPORTUNITY_INTENTS.length;
    const scopeIndex = Math.floor(round / (terms.length * OPPORTUNITY_INTENTS.length)) % scopes.length;
    const domainIndex = Math.floor(round / (terms.length * OPPORTUNITY_INTENTS.length * scopes.length)) % variants.length;
    const term = terms[termIndex];
    const intent = OPPORTUNITY_INTENTS[intentIndex];
    const scope = scopes[scopeIndex];
    const domain = variants[domainIndex];
    const parts = [term, intent, scope];
    if (domain) parts.push(`site:${domain}`);
    excludeDomains.forEach(excluded => parts.push(`-site:${excluded}`));
    if (dateFrom) parts.push(`after:${dateFrom}`);
    if (dateTo) parts.push(`before:${dateTo}`);
    const query = parts.join(' ');
    if (!queries.includes(query)) queries.push(query);
    round += 1;
  }
  return queries;
}

export function normalizeSearchUrl(value) {
  try {
    const url = new URL(value);
    url.hash = '';
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'].forEach(key => url.searchParams.delete(key));
    return url.href.replace(/\/$/, '');
  } catch {
    return '';
  }
}
