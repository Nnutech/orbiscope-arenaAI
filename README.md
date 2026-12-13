# orbiscope-arenaAI

## Project Overview
Intelligent Opportunity Discovery & Analysis Platform for Students/Innovators in Nigeria.

## Features
- Multi-query web discovery using Tavily keyless search
- No-provider bulk crawl of configured public sources
- Evidence-backed extraction with source URLs and duplicate checks
- Nigerian eligibility analysis
- Live scraper activity (SSE)
- Application tracker
- Control panel and database-backed analytics

## Tech Stack
- Frontend: Next.js/React with a central CSS design system
- Backend: Node.js/Express/MongoDB
- UI/icons: Lucide and Recharts
- Scraping: Axios/Cheerio/Playwright

## Bulk Discovery
The Discovery page offers two modes:

- **Bulk Scan Saved Sources:** add and activate public websites or RSS feeds first, then scan up to 12 at once. This scans known sources and does not find unknown domains. MongoDB must be connected to save results.
- **Free Keyword Web Search:** generates queries from keywords, geographic scope, categories, date bounds and domain filters, searches with Tavily, then inspects up to 12 public result pages. It uses Tavily's keyless access mode: no account, API key, or payment card is required. Keyless use is rate-limited, so reduce query counts or wait if Tavily reports a limit.

Both modes save only evidence-backed records and report crawl errors instead of fabricating results. The search provider key is not exposed or required. PDF extraction is not configured.

## Installation & Development
1. Install dependencies:
   - `cd server && npm ci`
   - `cd client && npm ci`
2. Environment:
   - Copy `.env.example` to `server/.env` and set `MONGODB_URI`.
3. Start the backend:
   - `cd server && npm start` (default port 3001)
4. Start the frontend:
   - `cd client && npm run dev` (Next.js default port 3000)
5. Run backend tests:
   - `cd server && npm test`
