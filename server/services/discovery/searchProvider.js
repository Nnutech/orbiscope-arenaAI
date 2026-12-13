import axios from 'axios';

const TAVILY_SEARCH_URL = 'https://api.tavily.com/search';

// Keyless mode is free and requires no account or API key. Tavily rate-limits
// this access mode; callers should report limits rather than retrying endlessly.
export function getTavilySearchHeaders() {
  return {
    'Content-Type': 'application/json',
    'X-Tavily-Access-Mode': 'keyless'
  };
}

export async function searchWeb(query, count = 5) {
  const response = await axios.post(TAVILY_SEARCH_URL, {
    query,
    search_depth: 'basic',
    max_results: Math.max(1, Math.min(10, count)),
    include_answer: false,
    include_raw_content: false
  }, {
    headers: getTavilySearchHeaders(),
    timeout: 15000
  });

  return (response.data?.results || []).map(result => ({
    title: result.title || '',
    url: result.url || '',
    description: result.content || '',
    publishedAt: result.published_date || null,
    score: result.score ?? null
  })).filter(result => result.url);
}
