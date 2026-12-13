# orbiscope-arenaAI

## Project Overview
Intelligent Opportunity Discovery & Analysis Platform for Students/Innovators in Nigeria.

## Features
- Bulk web discovery using generated queries and the Brave Search API
- Source-based discovery (static HTML, JavaScript-rendered pages, RSS; PDF extraction reports unavailable until configured)
- Evidence-backed extraction with source URLs and duplicate checks
- Nigerian eligibility analysis
- Live scraper activity (SSE)
- Application tracker
- Control panel & database-backed analytics

## Tech Stack
- Frontend: Next.js/React/CSS Modules (White/Soft-Green palette)
- Backend: Node.js/Express/MongoDB
- UI/Icons: Lucide, Recharts
- Scraping: Axios/Cheerio/Playwright

## Bulk Discovery
The Discovery page offers two modes:

- **Bulk Scan Saved Sources (no search-provider subscription):** add and activate public website or RSS sources first, then scan up to 12 at once. This finds opportunities on those configured sources; it does not search for unknown domains. MongoDB must be connected to save results.
- **Keyword Web Search (optional provider):** generates multiple queries from keywords, geography, categories, dates and domain filters, then inspects up to 12 public result pages. This mode uses Brave Search and requires `BRAVE_SEARCH_API_KEY` on the server; review Brave's current plan and costs before enabling it.

Both modes save only evidence-backed records and report crawl errors instead of fabricating results. The search provider key is never used or exposed by the frontend. PDF extraction is not configured.

## Installation & Development
1. Install dependencies:
   - `cd server && npm ci`
   - `cd client && npm ci`
2. Environment:
   - Copy `.env.example` to `server/.env` and set `MONGODB_URI` and `BRAVE_SEARCH_API_KEY`.
3. Start the backend:
   - `cd server && npm start` (default port 3001)
4. Start the frontend:
   - `cd client && npm run dev` (Next.js default port 3000)
