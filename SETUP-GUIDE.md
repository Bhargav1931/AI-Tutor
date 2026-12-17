# Bookspark AI Tutor — Easy Step-by-Step Setup & Connection Guide

No manual SQL, no multiple mismatched Supabase keys, no Edge Functions, and no Docker or Ollama required.

## The New Simple Tool Stack (Only 3 Easy Tools)

| Job | Old Complex Tool (Removed) | New Easy Tool | Cost |
|---|---|---|---|
| **Database** | Supabase REST (3 keys + manual SQL Editor + `pgvector`) | **Neon Postgres** (1 URL, tables & data auto-create!) | Free tier |
| **AI Model** | Ollama (Docker + 2 GB download + tunnel) | **Groq** (Llama 3.3 70B) or **Google Gemini** (1 key) | Free tier |
| **Search / RAG** | Supabase `embed` Edge Function + Qdrant | **Built-in Hybrid Search** (already inside the app) | Free / 0 setup |
| **Hosting** | Manual server setup | **Vercel** (or **Render** 1-click Blueprint) | Free tier |

> **Need to run on your laptop right now with ZERO accounts?**
> Skip straight to **Part 5** — just run `npm install && npm run dev`.

---

## Part 1 — Deploy the App on Vercel (No Terminal Needed)

1. First, merge any open pull request on GitHub (`https://github.com/Bhargav1931/AI-Tutor/pulls`) so `main` has the latest code.
2. Open **https://vercel.com** and sign in with GitHub.
3. Click **Add New… → Project**, select **`Bhargav1931/AI-Tutor`**, and click **Deploy**.
   *(If you already have a Vercel project for `AI-Tutor`, merging to `main` automatically deploys it!)*
4. Even before adding any keys, your app will open and work in **Demo Mode** with the built-in Textbook AI.

---

## Part 2 — Connect the Database: Neon Postgres (2 Minutes, 0 SQL)

> *Note: If you had an old Supabase integration attached in Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, etc.), go to **Vercel → Settings → Environment Variables** and remove those old variables first so your project stays clean.*

### Method A — Directly inside Vercel (1 click, easiest)
1. Open your project in **Vercel Dashboard**.
2. Click the **Storage** tab at the top.
3. Click **Create Database** → choose **Neon (Serverless Postgres)** → click **Continue**.
4. Pick the free plan and a region close to you (e.g. **Singapore** or **Mumbai**), give it a name like `bookspark-db`, and click **Create**.
5. Click **Connect** to link it to your project (Vercel automatically adds `DATABASE_URL` and `POSTGRES_URL` for you!).
6. Go to **Deployments → `...` (three dots) → Redeploy**.

### Method B — From neon.tech directly
1. Sign up free at **https://console.neon.tech** (using GitHub or Google).
2. Click **Create Project**, name it `bookspark`, and pick a nearby region.
3. Click **Connect** and copy the **Connection string** (it starts with `postgresql://...`).
4. Paste it into Vercel **Settings → Environment Variables** as:
   - **Key:** `DATABASE_URL`
   - **Value:** `postgresql://...your-neon-string...`
5. Click **Save**, then **Deployments → `...` → Redeploy**.

### Verify it worked
Open `https://your-app.vercel.app/dev/login`, sign in (`dev@bookspark.edu` / `dev12345` or your custom password).
On `/dev`, the Database card will show **`LIVE · Neon Postgres · auto-migrated ✓`** — all tables, 4 demo accounts, 52 curated study chapters, 129 NCERT catalog books, and 102 search chunks are created automatically! *(You can also click **Run Auto-Setup & Sync** anytime.)*

---

## Part 3 — Connect a Free AI Model (Pick **ONE** — 1 Minute)

The app already answers textbook questions with **zero** AI keys. To unlock natural LLM explanations:

### Option A — Groq (Free, ultra-fast open-source Llama 3.3 70B)
1. Go to **https://console.groq.com/keys** and sign in (Google or GitHub).
2. Click **Create API Key**, type `bookspark`, and click **Submit**.
3. Copy the key (starts with `gsk_...`).
4. Add it in **Vercel → Settings → Environment Variables**:
   - **Key:** `GROQ_API_KEY`
   - **Value:** `gsk_...`
   - *(Or test it immediately in your app at `/dev/models` → Groq → **Save** → **Test**!)*

### Option B — Google Gemini (Free tier + reads photos, videos & voice)
1. Go to **https://aistudio.google.com/apikey** and sign in with Google.
2. Click **Create API key** → copy the key (starts with `AIzaSy...`).
3. Add it in **Vercel → Settings → Environment Variables**:
   - **Key:** `GEMINI_API_KEY`
   - **Value:** `AIzaSy...`
   - *(Or test it at `/dev/models` → Google Gemini → **Save** → **Test**!)*

*(You can also add `SESSION_SECRET` = any random 32+ character string, and change `DEVELOPER_DEFAULT_PASSWORD` to your own password. Then click **Deployments → `...` → Redeploy**.)*

---

## Part 4 — Alternative: 1-Click Deploy on Render (Web + Postgres Together)

Prefer an all-in-one setup without linking Neon separately?
1. Open **https://dashboard.render.com/blueprints** and sign in with GitHub.
2. Click **New Blueprint Instance** → select **`Bhargav1931/AI-Tutor`**.
3. Click **Apply** — Render reads `render.yaml` and automatically creates:
   - a free **PostgreSQL** database,
   - the **Bookspark** web app,
   - `DATABASE_URL`, `SESSION_SECRET`, and `DEVELOPER_DEFAULT_PASSWORD` (view your generated dev password inside Render → **Environment**).
4. *(Optional)* Add `GROQ_API_KEY` or `GEMINI_API_KEY` under Render → **Environment**.

---

## Part 5 — Run on Your Own Computer (Windows / Mac / Linux)

### Simplest way (no Docker, no database, no keys needed)
Install [Node.js 20+](https://nodejs.org/) and open **PowerShell** (Windows) or **Terminal** (Mac/Linux):

```bash
git clone https://github.com/Bhargav1931/AI-Tutor.git
cd AI-Tutor
npm install
npm run dev
```

Open **http://localhost:3000** (Developer Console: **http://localhost:3000/dev/login**).

### To add your API keys / Neon URL on your computer
1. Open **`API-KEYS-TEMPLATE.txt`** (or **`.env.example`**) in Notepad / VS Code.
2. Fill in your keys (remove the `# ` in front of lines you use).
3. Save the file as **`.env.local`** (or **`.env`**) inside the `AI-Tutor` folder:
   - Windows PowerShell: `copy API-KEYS-TEMPLATE.txt .env.local` then `notepad .env.local`
   - Mac/Linux: `cp API-KEYS-TEMPLATE.txt .env.local` then edit it
4. Restart `npm run dev` (press `Ctrl + C`, then run `npm run dev` again).

### Why `.env` is NOT committed to GitHub
`Bhargav1931/AI-Tutor` is a **public** repository. If real API keys were stored in a tracked `.env` file on GitHub, anyone could see them and Google/Groq/Neon would automatically disable the leaked keys.
That is why GitHub stores the **blank templates** (`.env.example` and `API-KEYS-TEMPLATE.txt`), while your filled `.env` and `.env.local` files stay safely on your computer (and inside Vercel/Render's encrypted Environment Variables).

### Optional: Run locally with Docker + Postgres
```bash
docker compose up --build
```
Starts the app + PostgreSQL 17 with zero `.env.local` needed.
