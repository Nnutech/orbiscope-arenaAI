import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSearchQueries, normalizeSearchUrl } from '../services/discovery/queryGenerator.js';
import { searchWeb, SearchProviderConfigurationError } from '../services/discovery/searchProvider.js';
import { assertPublicHttpUrl } from '../services/discovery/safeUrl.js';
import { extractData } from '../services/discovery/engine.js';

test('generates bounded multi-keyword queries with geography and domain filters', () => {
  const queries = generateSearchQueries({
    keywords: ['engineering', 'robotics'],
    geographicScope: ['Nigeria', 'West Africa'],
    categories: ['scholarships'],
    maxQueries: 8,
    includeDomains: ['university.edu.ng'],
    excludeDomains: ['example.com'],
    dateFrom: '2026-01-01',
    dateTo: '2026-12-31'
  });
  assert.equal(queries.length, 8);
  assert(queries.some(query => query.includes('site:university.edu.ng')));
  assert(queries.every(query => query.includes('-site:example.com')));
  assert(queries.every(query => query.includes('after:2026-01-01') && query.includes('before:2026-12-31')));
});

test('rejects missing keywords, malformed domains and inverted date ranges', () => {
  assert.throws(() => generateSearchQueries({ keywords: [] }), /at least one search keyword/i);
  assert.throws(() => generateSearchQueries({ keywords: ['robotics'], includeDomains: ['not a domain'] }), /Invalid domain/);
  assert.throws(() => generateSearchQueries({ keywords: ['robotics'], dateFrom: '2026-12-31', dateTo: '2026-01-01' }), /before or equal/i);
  assert.throws(() => generateSearchQueries({ keywords: ['robotics'], dateFrom: '2026-02-31' }), /valid date/i);
});

test('normalizes tracking parameters from duplicate search result URLs', () => {
  assert.equal(normalizeSearchUrl('https://example.org/grant/?utm_source=brave#details'), 'https://example.org/grant');
});

test('rejects loopback URLs before any HTTP request', async () => {
  await assert.rejects(() => assertPublicHttpUrl('http://127.0.0.1/admin'), /non-public|Local network/i);
  await assert.rejects(() => assertPublicHttpUrl('file:///etc/passwd'), /Only HTTP and HTTPS/i);
});

test('returns no extracted opportunity without evidence or opportunity indicators', () => {
  assert.equal(extractData('<html><body><h1>About us</h1><p>A company profile.</p></body></html>', 'https://public.example/about'), null);
  const result = extractData('<html><head><meta name="description" content="Applications are open for a robotics challenge in Nigeria."></head><body><h1>Robotics Innovation Challenge</h1></body></html>', 'https://public.example/opportunity');
  assert.equal(result.title, 'Robotics Innovation Challenge');
  assert.equal(result.sourceUrl, 'https://public.example/opportunity');
  assert.match(result.evidence.description, /robotics challenge/i);
});

test('reports missing Brave credentials without making a provider request', async () => {
  const previousKey = process.env.BRAVE_SEARCH_API_KEY;
  delete process.env.BRAVE_SEARCH_API_KEY;
  try {
    await assert.rejects(() => searchWeb('robotics Nigeria'), SearchProviderConfigurationError);
  } finally {
    if (previousKey === undefined) delete process.env.BRAVE_SEARCH_API_KEY;
    else process.env.BRAVE_SEARCH_API_KEY = previousKey;
  }
});
