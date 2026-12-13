import axios from 'axios';

const BRAVE_SEARCH_URL = 'https://api.search.brave.com/res/v1/web/search';

export class SearchProviderConfigurationError extends Error {
  constructor() {
    super('Brave Search is not configured. Add BRAVE_SEARCH_API_KEY to the API server environment.');
    this.name = 'SearchProviderConfigurationError';
    this.statusCode = 503;
    this.code = 'SEARCH_PROVIDER_NOT_CONFIGURED';
  }
}

export async function searchWeb(query, count = 5) {
  const apiKey = process.env.BRAVE_SEARCH_API_KEY;
  if (!apiKey) throw new SearchProviderConfigurationError();

  const response = await axios.get(BRAVE_SEARCH_URL, {
    params: { q: query, count },
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey
    },
    timeout: 15000
  });

  return (response.data?.web?.results || []).map(result => ({
    title: result.title || '',
    url: result.url || '',
    description: result.description || '',
    publishedAt: result.page_age || result.age || null
  })).filter(result => result.url);
}
