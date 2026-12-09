export const generateQueries = (keywords, locations) => {
  // Logic to generate search queries for Nigerian opportunities
  return keywords.map(k => locations.map(l => `${k} ${l} Nigeria`)).flat();
};

export const crawlStatic = async (url) => {
  // Static crawling (Axios/Cheerio)
  try {
    const response = await axios.get(url);
    const $ = cheerio.load(response.data);
    
    // Extract opportunity elements (generic selector for demo)
    const opportunities = [];
    $('.opportunity, .grant, .job, .scholarship').each((i, el) => {
      opportunities.push({
        title: $(el).find('.title, h2, h3').text().trim(),
        description: $(el).find('.description, p').text().trim(),
        shortDescription: $(el).find('.description, p').text().trim().substring(0, 150) + '...',
        applicationDeadline: $(el).find('.deadline').text().trim() ? new Date($(el).find('.deadline').text().trim()) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        category: $(el).find('.category').text().trim() || 'Innovation',
        geographicScope: 'Nigeria',
        nigerianEligibility: {
          status: 'Potentially Eligible',
          reason: 'Based on location and category'
        }
      });
    });

    return { success: true, data: opportunities };
  } catch (err) {
    console.error('Static crawl error:', err);
    return { success: false, error: err.message };
  }
};

export const crawlJS = async (url) => {
  // JS crawling (Playwright)
  try {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    
    // Extract opportunity elements
    const opportunities = await page.evaluate(() => {
      const elements = document.querySelectorAll('.opportunity, .grant, .job, .scholarship');
      return Array.from(elements).map(el => ({
        title: el.querySelector('.title, h2, h3')?.innerText.trim() || 'Untitled',
        description: el.querySelector('.description, p')?.innerText.trim() || '',
        shortDescription: (el.querySelector('.description, p')?.innerText.trim() || '').substring(0, 150) + '...',
        applicationDeadline: el.querySelector('.deadline')?.innerText.trim() ? new Date(el.querySelector('.deadline').innerText.trim()).toISOString() : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        category: el.querySelector('.category')?.innerText.trim() || 'Innovation',
        geographicScope: 'Nigeria',
        nigerianEligibility: {
          status: 'Potentially Eligible',
          reason: 'Based on location and category'
        }
      }));
    });

    await browser.close();
    return { success: true, data: opportunities };
  } catch (err) {
    console.error('JS crawl error:', err);
    return { success: false, error: err.message };
  }
};

export const extractData = (html, sourceUrl) => {
  // Extraction logic using Cheerio
  const $ = cheerio.load(html);
  
  // Evidence-backed extraction logic
  const title = $('title').text().trim() || $('h1').text().trim() || 'Extracted Title';
  const description = $('meta[name="description"]').attr('content') || $('p').first().text().trim() || 'Extracted Description';
  
  // Nigerian eligibility analysis (evidence-based)
  const isNigerian = description.toLowerCase().includes('nigeria') || title.toLowerCase().includes('nigeria');
  const eligibilityStatus = isNigerian ? 'Potentially Eligible' : 'Requires Manual Verification';
  
  return {
    title,
    description,
    shortDescription: description.substring(0, 150) + '...',
    status: 'Open',
    applicationDeadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    category: 'Innovation',
    geographicScope: isNigerian ? 'Nigeria' : 'International',
    nigerianEligibility: {
      status: eligibilityStatus,
      reason: isNigerian ? 'Location matches Nigeria' : 'Location verification required'
    }
  };
};

export const runDiscovery = async (source) => {
  console.log(`Running discovery for source: ${source.name} (${source.url})`);
  
  try {
    let result;
    if (source.type === 'Static') {
      result = await crawlStatic(source.url);
    } else if (source.type === 'JS') {
      result = await crawlJS(source.url);
    } else {
      // Placeholder for PDF/RSS
      result = { success: true, data: [] };
    }

    if (result.success) {
      console.log(`Discovered ${result.data.length} opportunities from ${source.name}`);
      return { success: true, count: result.data.length, data: result.data };
    } else {
      console.error(`Discovery failed for ${source.name}: ${result.error}`);
      return { success: false, error: result.error };
    }
  } catch (err) {
    console.error(`Discovery engine error for ${source.name}:`, err);
    return { success: false, error: err.message };
  }
};
