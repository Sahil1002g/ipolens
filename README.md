# IPOLens

A **single Next.js (App Router) full-stack app** — frontend UI + `/api/v1/*` backend API + live IPO scrapers + hosted PostgreSQL — giving Indian retail investors a complete, plain-language factual picture of any IPO in one place. **It describes data — it never predicts, rates, or recommends.**

> **Disclaimer:** Information only, not investment advice. We are not a SEBI registered research analyst.

## Stack

- **One App (`frontend/`):** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Recharts, PWA, English/Hindi i18n, Light/Dark mode, and all `/api/v1/*` backend route handlers.
- **Database:** **Hosted PostgreSQL** (`pg` with automatic SSL for Neon, Supabase, Render, Railway, RDS, Aiven) — schema auto-initializes on first request from [frontend/sql/schema.sql](frontend/sql/schema.sql). Built-in SQLite fallback for local dev/tests.
- **Live Data Sync:** Respectful `robots.txt`-compliant Cheerio scrapers for Zerodha IPO Hub, SEBI RHP filings, and IPOWatch listed outcomes, plus a free scheduled GitHub Actions workflow ([.github/workflows/live-sync.yml](.github/workflows/live-sync.yml)) that refreshes your hosted DB every 30 minutes without serverless timeouts.

## Quick Start (One App!)

### 1. Connect your hosted PostgreSQL DB (optional locally)
Create `d:\ipolens\frontend\.env.local`:
```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require
AUTH_SECRET_KEY=replace-with-a-long-random-secret
```
*(Without `DATABASE_URL`, it falls back locally to `sqlite:./ipolens_node.db`.)*

### 2. Initialize tables & pull live Indian IPO data
```powershell
cd d:\ipolens\frontend
npm install
npm run db:init
npm run sync:live
```

### 3. Run Next.js (frontend + backend in one!)
```powershell
cd d:\ipolens\frontend
npm run dev
```

Open:
- App: http://localhost:3000
- API health: http://localhost:3000/api/v1/health
- Live IPOs JSON: http://localhost:3000/api/v1/ipos
- Compare: http://localhost:3000/compare
- Past IPOs: http://localhost:3000/past-ipos
- Watchlist & Alerts: http://localhost:3000/watchlist
- Glossary: http://localhost:3000/glossary
- RHP Review Queue: http://localhost:3000/review
- Terms & Disclaimer: http://localhost:3000/terms

## Deploy to Vercel (1 Service)

1. Import the repo in Vercel and set **Root Directory** to `frontend`.
2. Add environment variables: `DATABASE_URL` (your hosted Postgres URL) and `AUTH_SECRET_KEY`.
3. Add `DATABASE_URL` as a GitHub Repository Secret so `.github/workflows/live-sync.yml` refreshes live IPO data every 30 minutes automatically.

## Verification

```powershell
cd d:\ipolens\frontend
npm run lint
npm test
npm run build
```
