# StockSaathi — Smart Inventory & Billing System

A full-stack **Smart Inventory and Billing System** tailored for small retail and kirana shops in India, built as a final-year B.Tech CSE project.

## Tech Stack
- **Frontend:** React (Vite), Tailwind CSS (dark-only teal & amber theme), Recharts, jsPDF
- **Backend:** Node.js, Express, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Zod validation
- **Database:** MongoDB
- **Analytics Service:** Python FastAPI + `pandas` (moving-average 7-day & 30-day demand forecasting)
- **AI Assistant:** Google Gemini API (called strictly from backend, zero customer PII, TTL-cached, rate-limited, bilingual English/Hindi Q&A)

---

## Architecture

```text
React (Vite + Tailwind + Recharts)
        │  REST + JWT
        ▼
Node.js / Express API ───────► MongoDB (Users, Products, Bills, StockMovements, AiCache)
   │            │
   │            └──► Google Gemini API (non-PII aggregated summary JSON -> Insights & EN/HI Q&A)
   │
   └──► Python FastAPI + pandas (Moving-average 7d/30d forecast & reorder suggestions)
```

### Key Safeguards
- **Role-Based Access Control (RBAC):**
  - `owner`: full access (dashboard, profit/margin analytics, products CRUD, stock-in/adjustments, forecasts, AI assistant, staff & shop settings).
  - `cashier`: POS billing, invoice history (today/own), and read-only stock view (`costPrice` and profit fields are stripped at the API layer).
- **Deterministic Calculations:** Discounts, Indian GST (`0/5/12/18/28%` split into CGST + SGST), gross profit, stock deductions, and demand forecasts are computed strictly in Node.js/MongoDB and Python `pandas`. Gemini only interprets pre-computed metrics.
- **Zero PII to AI:** Customer names and phone numbers are never sent to FastAPI or Gemini.
- **Resilient Billing:** Atomic conditional stock updates (`stock >= qty`) with rollback protect against concurrent overselling. Billing continues working even if FastAPI or Gemini is down.

---

## Prerequisites
- **Node.js** `>= 20` (tested on `v22.14.0`)
- **Python** `>= 3.11` (tested on `3.13.7`)
- **MongoDB** (local Community Server `mongodb://127.0.0.1:27017` or MongoDB Atlas URI)
- **Google Gemini API Key** (optional for fallback mode; required for live AI insights & Q&A)

---

## Local Setup & Run Instructions

### 1. Backend (`backend/`)
```powershell
cd backend
npm install
copy .env.example .env
```
Edit `backend/.env` and set:
- `MONGODB_URI` (default `mongodb://127.0.0.1:27017/stocksaathi`)
- `JWT_SECRET` (a strong random string)
- `GEMINI_API_KEY` (your Gemini key) and `GEMINI_MODEL=gemini-2.5-flash`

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
When `ENABLE_DEMO_LOGIN=true` (development default), you can click **Demo Owner** or **Demo Cashier** on `/login`, or sign in manually after running `npm run seed:demo`:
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

## Deployment Steps

1. **Database (MongoDB Atlas):**
   - Create a free M0 cluster on MongoDB Atlas, whitelist backend egress IPs (or `0.0.0.0/0` for PaaS), and copy the `mongodb+srv://...` connection string.
2. **Python Analytics Service (`analytics/` on Render / Railway):**
   - Root directory: `analytics`
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
3. **Node.js Backend (`backend/` on Render / Railway):**
   - Root directory: `backend`
   - Build command: `npm install`
   - Start command: `npm start`
   - Set environment variables:
     - `NODE_ENV=production`
     - `MONGODB_URI=<Atlas URI>`
     - `JWT_SECRET=<64-char random secret>`
     - `CORS_ORIGIN=<https://your-frontend-domain.vercel.app>`
     - `ANALYTICS_URL=<https://your-analytics-service.onrender.com>`
     - `GEMINI_API_KEY=<your Gemini key>`
     - `GEMINI_MODEL=gemini-2.5-flash`
     - `ENABLE_DEMO_LOGIN=false` (recommended for real shop deployments)
4. **React Frontend (`frontend/` on Vercel / Netlify):**
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Environment variable: `VITE_API_URL=<https://your-backend-api.onrender.com/api>`
   - Configure SPA rewrite (`/* -> /index.html`) so direct routes like `/billing` and `/dashboard` reload cleanly.
