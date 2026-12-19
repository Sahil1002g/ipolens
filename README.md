# IPOLens

Plain-language, mobile-first web platform that gives Indian retail investors a complete factual picture of any IPO in one place. **It describes data — it never predicts, rates, or recommends.**

> **Disclaimer:** Information only, not investment advice. We are not a SEBI registered research analyst.

## Stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS v4, Recharts, PWA, English/Hindi i18n, Light/Dark mode.
- **Backend:** **Node.js + TypeScript + Fastify**, Zod validation, Cheerio live scrapers (`robots.txt`-compliant), `node-cron` scheduler, `scrypt` + HMAC auth, optional Redis cache with in-memory fallback.
- **Database:** **Hosted PostgreSQL** (`pg` with automatic SSL for Neon, Supabase, Render, Railway, RDS, Aiven) — schema auto-initialized from [backend/sql/schema.sql](backend/sql/schema.sql). Built-in SQLite fallback for quick local dev/tests.

## Connect Your Hosted PostgreSQL Database

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Set your hosting provider's PostgreSQL connection string in `.env`:
   ```env
   DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require
   AUTH_SECRET_KEY=replace-with-a-long-random-secret
   ```
   *(SSL is enabled automatically for non-localhost Postgres hosts. You can also force `DATABASE_SSL=true|false`.)*
3. Initialize tables & pull live December 2026 Indian IPO data into your hosted DB:
   ```powershell
   cd d:\ipolens\backend
   npm install
   npm run db:init
   npm run sync:live
   ```

## Run Locally

### Backend (Terminal 1)
```powershell
cd d:\ipolens\backend
npm run dev
```
- API root: `http://localhost:8000`
- Health check: `http://localhost:8000/v1/health`
- IPOs: `http://localhost:8000/v1/ipos`

### Frontend (Terminal 2)
```powershell
cd d:\ipolens\frontend
npm run dev
```
- App: `http://localhost:3000`
- Compare: `http://localhost:3000/compare`
- Past IPOs: `http://localhost:3000/past-ipos`
- Watchlist & Alerts: `http://localhost:3000/watchlist`
- Glossary: `http://localhost:3000/glossary`
- RHP Review Queue: `http://localhost:3000/review`
- Terms & Disclaimer: `http://localhost:3000/terms`

## Verification

```powershell
# Backend lint, tests, and build
cd d:\ipolens\backend
npm run lint
npm test
npm run build

# Frontend lint, typecheck, and build
cd d:\ipolens\frontend
npm run lint
npm run build
```

## Live Data Refresh

- **UI button:** Click **Sync live data** on the Home page.
- **CLI:** `npm run sync:live` inside `backend/`.
- **API:** `POST http://localhost:8000/v1/sync/live?max_details=12&clear_sample=true`
- **Auto-schedule:** Set `ENABLE_CRON=true` in `.env` to run live sync every 30 minutes inside the Node.js server.
