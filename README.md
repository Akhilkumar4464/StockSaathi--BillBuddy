# StockSaathi — Smart Inventory & Billing System

A full-stack **Smart Inventory and Billing System** tailored for small retail and kirana shops in India, built as a final-year B.Tech CSE project.

## Tech Stack
- **Frontend:** React (Vite), Tailwind CSS (dark-only teal & amber theme), Recharts, jsPDF
- **Backend:** Node.js, Express, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Zod validation
- **Database:** MongoDB (MongoDB Atlas in production)
- **Analytics Service:** Python FastAPI + `pandas` (moving-average 7-day & 30-day demand forecasting)
- **AI Assistant:** Google Gemini API (called strictly from backend, zero customer PII, TTL-cached, rate-limited, bilingual English/Hindi Q&A)

---

## Architecture

```text
React (Vite on Vercel)
        │  REST + JWT (VITE_API_URL)
        ▼
Node.js / Express API (Render) ───────► MongoDB Atlas (Users, Products, Bills, StockMovements, AiCache)
   │            │
   │            └──► Google Gemini API (non-PII aggregated summary JSON -> Insights & EN/HI Q&A)
   │
   └──► Python FastAPI + pandas (Render) (Moving-average 7d/30d forecast & reorder suggestions)
```

### Key Safeguards
- **Role-Based Access Control (RBAC):**
  - `owner`: full access (dashboard, profit/margin analytics, products CRUD, stock-in/adjustments, forecasts, AI assistant, staff & shop settings).
  - `cashier`: POS billing, invoice history (today/own), and read-only stock view (`costPrice` and profit fields are stripped at the API layer).
- **Deterministic Calculations:** Discounts, Indian GST (`0/5/12/18/28%` split into CGST + SGST), gross profit, stock deductions, and demand forecasts are computed strictly in Node.js/MongoDB and Python `pandas`. Gemini only interprets pre-computed metrics.
- **Zero PII to AI:** Customer names and phone numbers are never sent to FastAPI or Gemini.
- **Resilient Billing:** Atomic conditional stock updates (`stock >= qty`) with rollback protect against concurrent overselling. Billing continues working even if FastAPI or Gemini is down.

---

## Prerequisites (Local Development)
- **Node.js** `>= 20` (tested on `v22.14.0`)
- **Python** `>= 3.11` (tested on `3.13.7`)
- **MongoDB** (local Community Server `mongodb://127.0.0.1:27017` or MongoDB Atlas URI)
- **Google Gemini API Key** (from Google AI Studio)

---

## Local Setup & Run Instructions

### 1. Backend (`backend/`)
```powershell
cd backend
npm install
copy .env.example .env
```
Edit `backend/.env` and set `MONGODB_URI`, `JWT_SECRET`, and `GEMINI_API_KEY`.

Seed 6 months of clearly labelled demo data (`isDemo: true`) and demo accounts:
```powershell
npm run seed:demo
```
Start the Express API:
```powershell
npm run dev
```
API runs at `http://localhost:5000` (`GET /api/health`).

### 2. Python FastAPI Analytics (`analytics/`)
```powershell
cd analytics
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\uvicorn app.main:app --reload --port 8000
```
Analytics service runs at `http://127.0.0.1:8000` (`GET /health`).

### 3. Frontend (`frontend/`)
```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```
Frontend opens at `http://localhost:5173`.

---

## Demo Credentials
When `ENABLE_DEMO_LOGIN=true`, you can click **Demo Owner** or **Demo Cashier** on `/login`, or sign in manually after running `npm run seed:demo`:
- **Demo Owner:** `owner.demo@stocksaathi.in` / `Demo@123`
- **Demo Cashier:** `cashier.demo@stocksaathi.in` / `Demo@123`

To clear demo records later without deleting real shop bills:
```powershell
cd backend
npm run seed:demo:clear
```

---

## Automated Tests

**Backend (Node.js built-in test runner):**
```powershell
cd backend
npm test
```

**Python Analytics (`unittest`):**
```powershell
cd analytics
.venv\Scripts\python -m unittest discover -s tests -v
```

**Frontend production build check:**
```powershell
cd frontend
npm run build
```

---

## Production Deployment Guide

You can deploy StockSaathi **100% on Vercel** (as 3 separate Vercel projects from the same GitHub repo) **or** use **Vercel (Frontend) + Render (Backend & Python Analytics)**.

> **Important Note on Deploying Python `pandas` on Vercel:**
> Vercel Serverless Functions enforce a **250 MB unzipped size limit**. Because `pandas` + `numpy` + `fastapi` are heavy libraries, if the `analytics` Vercel build ever fails with `exceeded the unzipped maximum size of 250 MB`, deploy **just `analytics/` on Render** (Option B Step 3) while keeping `frontend/` and `backend/` on Vercel!

### Prerequisites (Both Options)
1. **Push this repo to GitHub.**
2. **MongoDB Atlas:** Create a free **M0 Cluster** in [MongoDB Atlas](https://www.mongodb.com/cloud/atlas), create a DB user, go to **Network Access -> Add IP Address -> Allow Access from Anywhere (`0.0.0.0/0`)**, and copy your `mongodb+srv://...` URI.
3. **Google Gemini API Key:** Create a key at [Google AI Studio](https://aistudio.google.com/apikey).

---

## Option A: Deploy Everything on Vercel (3 Projects)

This repo already includes the serverless entrypoints needed for Vercel:
- `analytics/api/index.py` + `analytics/vercel.json`
- `backend/api/index.js` + `backend/vercel.json`
- `frontend/vercel.json`

### A1. Deploy `analytics` on Vercel (Python FastAPI)
1. Go to [Vercel Dashboard](https://vercel.com/new) -> **Add New Project** -> import your GitHub repo.
2. Set **Project Name:** `stocksaathi-analytics`.
3. Set **Root Directory:** `analytics` *(click Edit and choose `analytics`)*.
4. Leave Framework Preset as `Other` (Vercel auto-detects `requirements.txt` and `api/index.py`).
5. Click **Deploy**.
6. Open `https://<your-analytics>.vercel.app/health` and verify `{"status":"ok","service":"stocksaathi-analytics"}`.
   *(If Vercel reports a 250 MB bundle size error for `pandas`, deploy `analytics/` on Render using Option B Step 3 instead, and copy that Render URL.)*

### A2. Deploy `backend` on Vercel (Node.js / Express)
1. In Vercel Dashboard, click **Add New Project** -> import the **same GitHub repo** again.
2. Set **Project Name:** `stocksaathi-api`.
3. Set **Root Directory:** `backend`.
4. Leave Framework Preset as `Other` (`backend/api/index.js` + `backend/vercel.json` handle all `/api/*` routes).
5. Add these **Environment Variables** in Vercel before clicking Deploy:
   | Key | Value / Example | Required |
   |---|---|---|
   | `NODE_ENV` | `production` | Yes |
   | `MONGODB_URI` | `mongodb+srv://user:pass@cluster.mongodb.net/stocksaathi?retryWrites=true&w=majority` | Yes |
   | `JWT_SECRET` | `<64-char-random-secret>` | Yes |
   | `JWT_EXPIRES_IN` | `7d` | Optional |
   | `CORS_ORIGIN` | `http://localhost:5173` *(update in Step A4)* | Yes |
   | `ANALYTICS_URL` | `https://<your-analytics>.vercel.app` *(no trailing slash)* | Yes |
   | `GEMINI_API_KEY` | `AIzaSy...` | Yes (for AI) |
   | `GEMINI_MODEL` | `gemini-2.5-flash` | Yes |
   | `AI_CACHE_TTL_MINUTES` | `30` | Optional |
   | `ENABLE_DEMO_LOGIN` | `true` *(or `false` in real store)* | Yes |
6. Click **Deploy**, then open `https://<your-backend>.vercel.app/api/health` and verify `{"status":"ok","service":"stocksaathi-api"}`.

### A3. Deploy `frontend` on Vercel (React + Vite)
1. In Vercel Dashboard, click **Add New Project** -> import the **same GitHub repo** a third time.
2. Set **Project Name:** `stocksaathi-web`.
3. Set **Root Directory:** `frontend`.
4. Framework Preset: **Vite** (`npm run build`, Output Directory: `dist`).
5. Add **Environment Variable**:
   | Key | Value / Example | Required |
   |---|---|---|
   | `VITE_API_URL` | `https://<your-backend>.vercel.app/api` *(must end with `/api`, no trailing slash)* | Yes |
6. Click **Deploy** and copy your frontend URL, e.g. `https://stocksaathi-web.vercel.app`.

### A4. Update `CORS_ORIGIN` on `stocksaathi-api`
1. Open your **`stocksaathi-api`** project on Vercel -> **Settings -> Environment Variables**.
2. Edit `CORS_ORIGIN` to `https://stocksaathi-web.vercel.app` *(no trailing slash)*.
3. Go to **Deployments -> Redeploy** so the updated `CORS_ORIGIN` takes effect.

---

## Option B: Deploy Frontend on Vercel + Backend & Analytics on Render

Follow these steps **in exact order** if you prefer Render for the Express & Python servers.

### Step 1: Set Up MongoDB Atlas & Gemini Key
Use the same Atlas `MONGODB_URI` (`0.0.0.0/0` whitelisted) and `GEMINI_API_KEY` from **Prerequisites** above.

---

### Step 3: Deploy Python FastAPI Analytics Service on Render
1. Push this repository to GitHub.
2. In [Render Dashboard](https://dashboard.render.com/), click **New +** -> **Web Service** and select your GitHub repo.
3. Configure the service:
   - **Name:** `stocksaathi-analytics`
   - **Root Directory:** `analytics`
   - **Runtime:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Optional Environment Variables for Analytics:
   | Key | Value | Required | Notes |
   |---|---|---|---|
   | `PYTHON_VERSION` | `3.12.8` | Optional | Recommended stable Python version on Render |
5. Click **Create Web Service**.
6. Wait for deploy to succeed, open `https://<your-analytics-service>.onrender.com/health`, and confirm:
   ```json
   {"status":"ok","service":"stocksaathi-analytics"}
   ```
7. Copy your Analytics URL (without trailing slash), e.g. `https://stocksaathi-analytics.onrender.com`.

---

### Step 4: Deploy Node.js + Express Backend on Render
1. In Render Dashboard, click **New +** -> **Web Service** and select the **same GitHub repo**.
2. Configure the service:
   - **Name:** `stocksaathi-api`
   - **Root Directory:** `backend`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Add **all** required Backend Environment Variables in Render:
   | Key | Example / Value | Required | Description |
   |---|---|---|---|
   | `NODE_ENV` | `production` | Yes | Enables production mode |
   | `MONGODB_URI` | `mongodb+srv://user:pass@cluster.mongodb.net/stocksaathi?retryWrites=true&w=majority` | Yes | MongoDB Atlas connection URI |
   | `JWT_SECRET` | `<64-char-random-secret>` | Yes | Long random secret for signing JWTs (server exits if missing) |
   | `JWT_EXPIRES_IN` | `7d` | Optional | JWT lifetime (defaults to `7d`) |
   | `CORS_ORIGIN` | `https://your-app.vercel.app` | Yes | Your Vercel frontend URL (no trailing slash; comma-separate if multiple) |
   | `ANALYTICS_URL` | `https://stocksaathi-analytics.onrender.com` | Yes | Render FastAPI URL from Step 3 (no trailing slash) |
   | `GEMINI_API_KEY` | `AIzaSy...` | Yes (for AI) | Google Gemini API key (if omitted, AI falls back to code summary) |
   | `GEMINI_MODEL` | `gemini-2.5-flash` | Yes | Gemini model name |
   | `AI_CACHE_TTL_MINUTES` | `30` | Optional | Cache duration in MongoDB `AiCache` (defaults to `30`) |
   | `ENABLE_DEMO_LOGIN` | `true` or `false` | Yes | Set `true` for B.Tech viva / project demo buttons; set `false` for real shops |
   > **Note:** Do **not** hardcode `PORT` on Render — Render injects `PORT` automatically and `backend/src/config/env.js` reads `process.env.PORT`.
   > *(You can temporarily set `CORS_ORIGIN=http://localhost:5173` during Step 4 and update it immediately after Step 5 gives you your Vercel URL.)*
4. Click **Create Web Service**.
5. Once live, open `https://<your-backend-service>.onrender.com/api/health` and confirm:
   ```json
   {"status":"ok","service":"stocksaathi-api"}
   ```

---

### Step 5: Deploy React (Vite) Frontend on Vercel
1. Go to [Vercel Dashboard](https://vercel.com/new) -> **Add New Project** -> import your GitHub repo.
2. Configure **Project Settings**:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend` *(important — click Edit and select `frontend`)*
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   > Note: `frontend/vercel.json` is already included in this repo so refreshing routes like `/dashboard`, `/billing`, or `/products` works without `404` errors.
3. Add the **Frontend Environment Variable** in Vercel (**Settings -> Environment Variables**):
   | Key | Value | Required | Notes |
   |---|---|---|---|
   | `VITE_API_URL` | `https://stocksaathi-api.onrender.com/api` | Yes | Must end with `/api` and have **no trailing slash** |
4. Click **Deploy**.
5. Copy your live Vercel URL, e.g. `https://stocksaathi.vercel.app`.

---

### Step 6: Connect Frontend & Backend (Final CORS Update)
1. Go back to **Render -> `stocksaathi-api` -> Environment**.
2. Update `CORS_ORIGIN` to your exact Vercel URL (no trailing slash):
   ```text
   https://stocksaathi.vercel.app
   ```
   *(If you also want local dev to hit it or have a custom domain, separate with commas: `https://stocksaathi.vercel.app,http://localhost:5173`)*
3. Save changes — Render will automatically redeploy the backend.

---

### Step 7: Seed Demo Data (Optional for Project Demo / Viva)
If your MongoDB Atlas database is empty and you want the 6 months of demo data live on your deployed app:
1. Make sure `backend/.env` locally has your production Atlas `MONGODB_URI`, then run once from your machine:
   ```powershell
   cd backend
   npm run seed:demo
   ```
2. Ensure `ENABLE_DEMO_LOGIN=true` on Render if you want the 1-click **Demo Owner** and **Demo Cashier** buttons visible on the live Vercel login page.

---

### Post-Deployment Verification Checklist
1. Open your Vercel URL (`https://stocksaathi.vercel.app`) -> `/login`.
2. Sign in as **Demo Owner** (or register your Owner account).
3. Open **Dashboard & AI** -> verify KPIs, Recharts charts, **Demand Forecast** (from Render FastAPI), and **AI Insights / Hindi Q&A** (from Gemini).
4. Open **POS Billing**, create a bill, and test **Download PDF**.
5. Sign out, sign in as **Demo Cashier**, and verify `/dashboard` redirects to `/billing` and cost/profit fields stay hidden.

### Troubleshooting Common Deployment Issues
- **CORS error in browser console:** Check `CORS_ORIGIN` in Render Backend matches your exact Vercel `https://...` URL with **no trailing slash** (`/`).
- **404 when refreshing `/dashboard` on Vercel:** Confirm **Root Directory** in Vercel is set to `frontend` so `frontend/vercel.json` is applied.
- **First API call takes 30–50 seconds:** Render's free tier spins down idle web services after 15 minutes; wait ~45 seconds on the first load after inactivity.
- **Forecast shows "Python analytics service unavailable":** Verify `ANALYTICS_URL` in Render Backend matches your `stocksaathi-analytics` Render URL (`https://...onrender.com`, no trailing slash) and wake the analytics service by visiting `/health`.
- **AI shows "Code Fallback":** Check `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-2.5-flash` are set in Render Backend. Billing and Dashboard continue working normally either way.
