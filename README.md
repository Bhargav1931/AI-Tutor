# Bookspark — Adaptive AI Textbook Tutor (RAG)

Bookspark is a full-stack, textbook-grounded RAG (Retrieval-Augmented Generation) learning studio for **Class 1–12** students. Students sign up with their standard, browse textbook material **subject-wise**, **upload textbooks** (PDF, TXT, MD) or **import them directly from a URL** (PDFs, web pages, Markdown), and ask doubts using **text, image, video, or voice** — receiving standard-adapted explanations with clickable page citations in **7 interactive formats**.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FBhargav1931%2FAI-Tutor&project-name=bookspark-ai-tutor&env=SESSION_SECRET&envDescription=Generate%20a%20random%2032%2B%20char%20secret%20for%20signing%20student%20sessions.&envLink=https%3A%2F%2Fgithub.com%2FBhargav1931%2FAI-Tutor%2Fblob%2Fmain%2F.env.example)

## Features

- **Student Accounts & Standard-Aware Auth** — Dedicated `/login` and `/signup` pages capturing **Class 1–12**, board/curriculum, default answer style, and default AI model. Secure `scrypt` password hashing + `HS256` JWT sessions (`HttpOnly`, `SameSite=None; Secure; Partitioned` over HTTPS) with an automatic strict-iframe fallback (`sessionStorage` Bearer token) so login reliably opens `/dashboard` inside embedded preview iframes, standalone browsers, and Vercel.
  - Auto-seeded demo accounts (password: `study123`):
    - `kabir@bookspark.edu` — Class 4 (Primary · Story mode)
    - `aarav@bookspark.edu` — Class 8 (Middle · Balanced)
    - `ananya@bookspark.edu` — Class 10 (High · Board prep)
- **Subject-Wise Textbook Catalog (Class 1–12)** — 52 curated textbook chapters across Science, Physics, Chemistry, Biology, Mathematics, English, Social Science, and Computer Science, with a clean editorial reader, section bookmarks, mark-as-read tracking, and cross-standard revision switching.
- **Upload or Import Textbooks from URL** (`/library`) — Add chapters via:
  1. **File Upload** — `.pdf` (parsed page-by-page via `unpdf`), `.txt`, or `.md` with drag-and-drop.
  2. **Import from URL** — Paste any public PDF, webpage (HTML), Markdown, or plain-text link (`POST /api/textbooks/import-url` with SSRF/private-IP validation, redirect re-checking, and 14 MB cap).
  3. **Paste Notes** — Paste class notes directly.
- **Multimodal Prompting & Multi-Model AI** (`/tutor` & `/profile#models`) — Ask doubts with **text, image** (drag/drop, paste, camera snapshot, or bundled sample diagrams), **video** (upload/record with automatic 3-keyframe extraction), and **voice** (microphone recording with live waveform, Web Speech dictation, and audio upload).
  - **Two-stage multimodal RAG**: transcribes un-transcribed voice clips (Gemini native audio or **OpenAI Whisper**) and runs a quick vision OCR/topic pass on uncaptioned images/video *before* retrieval so the right textbook chapter is fetched automatically.
  - **Supported providers & model selector**:
    - **Auto** (best connected provider)
    - **Google Gemini** (`gemini-2.5-flash`, `gemini-2.5-pro` — native text, image, video & audio)
    - **OpenAI** (`gpt-4o-mini`, `gpt-4o` — vision, keyframes + Whisper voice)
    - **Anthropic Claude** (`claude-sonnet-4-5` — vision & keyframes)
    - **OpenRouter** (multi-model gateway via `OPENROUTER_MODEL`)
    - **Local Textbook RAG** (always-available offline hybrid BM25 + TF-IDF engine, zero API key required)
  - Configure keys either via environment variables (`.env.local` / Vercel) or directly in **Profile → AI Models & Keys** (stored in an AES-256-GCM encrypted `HttpOnly` cookie, with a live **Test** button).
- **7 Interactive Answer Formats** — **Explain Clearly**, **Story Mode**, **Step-by-Step**, **Visual Diagram** (SVG), **Flashcards**, **Quick Quiz**, and **Real-Life & Analogy**, plus browser **read-aloud (TTS)**, inline **click-to-inspect textbook citations**, and instant **re-explanation switching**.
- **Saved Notes & Revision Deck** (`/notes`) — Bookmark any tutor answer or flashcard deck.

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Copy `.env.example` to `.env.local` to add optional AI provider keys or Supabase credentials. All core features work out of the box with **zero** environment variables.

## Deploying to Vercel

1. Import `Bhargav1931/AI-Tutor` on [vercel.com/new](https://vercel.com/new) (or use the button above).
2. Add environment variable `SESSION_SECRET` (any random 32+ character string).
3. Optionally add any of `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `OPENROUTER_API_KEY` for cloud multimodal AI.
4. For **permanent cross-instance storage** on Vercel, create a Supabase project, run `supabase/migrations/001_init.sql` in its SQL Editor, and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. (Without Supabase, Bookspark automatically runs on Vercel's `/tmp` store with signed JWT session rehydration across cold starts.)

## Verification

```bash
npm run test:rag
npm run typecheck
npm run lint
npm run build
```
