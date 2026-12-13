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

## Bulk Search Setup and Use
1. Create a Brave Search API key and set `BRAVE_SEARCH_API_KEY` in the **server** environment. Never put it in client-side code.
2. Ensure `MONGODB_URI` is configured and the API reports `dbConnected: true` at `/api/health`.
3. Open **Discovery → Bulk Internet Search**. Enter comma- or line-separated keywords and geographic scopes. Optionally set categories, date bounds, allowed/excluded domains, query count and result limits.
4. Start the search. The API generates multiple queries, searches with Brave, inspects up to 12 public result pages and saves only pages with extracted opportunity evidence. The progress appears in Discovery Logs over SSE.
5. If the search key is missing, the API returns a configuration error; it does not fabricate search results.

Bulk search currently requires a Brave API key and a connected MongoDB. PDF extraction is not configured. Search-provider costs and request limits depend on the Brave API plan.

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
