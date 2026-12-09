# orbiscope-arenaAI

## Project Overview
Intelligent Opportunity Discovery & Analysis Platform for Students/Innovators in Nigeria.

## Features
- Discovery engine (static/JS/PDF/RSS scraping)
- Nigerian eligibility analysis
- Live scraper activity (SSE)
- Individual analysis dashboards
- Application tracker
- Control panel & analytics

## Tech Stack
- Frontend: Next.js/React/CSS Modules (White/Soft-Green palette)
- Backend: Node.js/Express/MongoDB
- UI/Icons: Lucide, Recharts
- Scraping: Axios/Cheerio/Playwright

## Development Stages
1. **Foundation Stage** (Completed/Restoring): Backend API, Frontend Layouts, Design System, Core Controllers, SSE Stream.
2. **Scraping & Search Integration** (Next): Engine implementation, source management, extraction.
3. **Analytics & Tracking** (Future): Application tracker, control panel, analytics.

## Installation & Development
1. Install dependencies:
   - `cd server && npm install`
   - `cd client && npm install`
2. Environment:
   - Copy `.env.example` to `server/.env` and fill MongoDB URI.
3. Start Backend:
   - `cd server && npm start` (Port 3001)
4. Start Frontend:
   - `cd client && npm run dev` (Port 3002)
