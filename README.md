# Bookspark AI Tutor

An NCERT/CBSE **Class 1–12 AI Study Companion** built with Next.js 15, grounded hybrid textbook search (BM25 + 384-dim cosine RRF), an interactive Concept Board, YouTube study video recommendations, PDF/URL chapter uploads, and a separate Developer Console (`/dev`).

**Zero-friction setup:** No manual SQL migrations, no multi-key API juggling, no Edge Functions, and no required API keys or Docker to get started.

- **Step-by-step connection guide:** [SETUP-GUIDE.md](./SETUP-GUIDE.md)
- **Fillable API keys text template:** [API-KEYS-TEMPLATE.txt](./API-KEYS-TEMPLATE.txt) (or [`.env.example`](./.env.example))

---

## Easiest Ways to Build & Deploy

### 1. Run Locally (0 config, ~30 seconds)
Requires only [Node.js 20+](https://nodejs.org/). No database, no Docker, and no `.env.local` needed:

```bash
git clone https://github.com/Bhargav1931/AI-Tutor.git
cd AI-Tutor
npm install
npm run dev
```

Open **http://localhost:3000** (or **http://localhost:3000/dev/login** for the Developer Console).
Data is saved automatically in `.data/aitutor.json` and `.data/vector-store.json`.

### 2. Deploy on Vercel (1 click, no terminal)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/Bhargav1931/AI-Tutor)

1. Import `Bhargav1931/AI-Tutor` in [vercel.com/new](https://vercel.com/new) and click **Deploy** (works immediately in Demo Mode!).
2. **For permanent database storage (1 click, zero SQL):**
   - In your Vercel project, go to **Storage → Create Database → Neon (Serverless Postgres) → Connect**.
   - Click **Redeploy**.
   - On the very first request, Bookspark **automatically creates every table** and seeds the demo accounts, 52 curated study chapters, 129 NCERT catalog books, and 102 search chunks.
   *(Already have `POSTGRES_URL` / `DATABASE_URL` from Neon, Render, Railway, or Supabase Postgres? It is detected and auto-migrated automatically — no SQL Editor needed.)*
3. **Optional — upgrade from Built-in Textbook AI to a free LLM (1 key):**
   - Add **`GROQ_API_KEY`** (free ultra-fast open-source **Llama 3.3 70B** from [console.groq.com/keys](https://console.groq.com/keys)) **or** **`GEMINI_API_KEY`** (free multimodal text/image/video/audio from [aistudio.google.com/apikey](https://aistudio.google.com/apikey)) in Vercel **Settings → Environment Variables** (or paste it inside `/dev/models`).

### 3. Deploy on Render (1-click Blueprint with Postgres included)
1. Go to [dashboard.render.com/blueprints](https://dashboard.render.com/blueprints) → **New Blueprint Instance** → select `Bhargav1931/AI-Tutor`.
2. Render reads `render.yaml`, provisions a free **PostgreSQL** database + **Next.js** web service, wires `DATABASE_URL` automatically, and generates `SESSION_SECRET` for you.

### 4. Run with Docker (App + Auto-Migrating PostgreSQL)
```bash
docker compose up --build
```
Starts `app` (`http://localhost:3000`) and `db` (`postgres:17-alpine`) with zero `.env.local` required.
*(Optional: add `--profile ollama` only if you want a local Ollama container and set `OLLAMA_BASE_URL=http://ollama:11434` inside `/dev/models`.)*

---

## Demo Accounts (auto-seeded)
| Role | Email | Password | Class |
|---|---|---|---|
| Developer | `dev@bookspark.edu` | `dev12345` *(or `DEVELOPER_DEFAULT_PASSWORD`)* | — (`/dev/login`) |
| Student | `kabir@bookspark.edu` | `study123` | Class 4 |
| Student | `aarav@bookspark.edu` | `study123` | Class 8 |
| Student | `ananya@bookspark.edu` | `study123` | Class 10 |

---

## Simple Stack
- **Framework:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **Database:** Standard PostgreSQL via `pg` (single `DATABASE_URL` / `POSTGRES_URL`, **auto-migrating** on boot) — zero-config `.data/aitutor.json` fallback when unset
- **Search / RAG:** Built-in hybrid BM25 + 384-dim `Float32Array` cosine search (Reciprocal Rank Fusion) — no Edge Functions, no `pgvector` extension, no external vector DB required
- **AI Engine:** Built-in zero-key Textbook Engine by default; optional **Groq (free Llama 3.3 70B)**, **Google Gemini**, **OpenAI**, **Anthropic**, **OpenRouter**, or local **Ollama**
- **Auth:** `scrypt` password hashing + `HS256` JWT session cookies (`jose`) + `AES-256-GCM` encrypted dev API-key cookie

## Scripts
```bash
npm run dev           # Start local dev server (0.0.0.0:3000)
npm run build         # Production build
npm run start         # Start production server
npm run typecheck     # TypeScript check
npm run lint          # ESLint check
npm run test:rag      # Verify hybrid RAG pipeline (6 checks)
npm run seed:vectors  # Rebuild .data/vector-store.json (and sync Postgres if DATABASE_URL is set)
```
