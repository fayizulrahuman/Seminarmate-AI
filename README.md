# SeminarMate AI — Vercel frontend + Render backend

## Folder layout

- `frontend/index.html` — one-file app UI
- `frontend/config.js` — **public** Render backend URL, no keys
- `frontend/vercel.json` — Vercel static hosting
- `backend/main.py` — FastAPI endpoints
- `backend/storage.py` — PostgreSQL on Render, SQLite locally
- `backend/rag.py` — ephemeral Chroma search rebuilt from stored slides
- `backend/llm_router.py` — OpenRouter / Groq / Gemini fallback
- `backend/render.yaml` — optional Render blueprint

## 1. Supabase database (free plan)

1. Create a project at https://supabase.com/dashboard.
2. Open **Connect** and select the **Session pooler** connection string (PostgreSQL URI). This supports IPv4 clients.
3. Replace `[YOUR-PASSWORD]` with your database password. URL-encode special characters in the password.
4. Copy the URI into Render's secret environment variable `DATABASE_URL` (never into Git or Vercel).
5. No SQL editor setup is needed: the app creates its own `sessions` table on startup.

This simple demo stores presentations under random UUIDs. There is no user login. Do not upload confidential slides. Add authentication, rate limiting, file/session expiry, and abuse controls before a public launch.

## 2. GitHub

From the `seminarmate_deploy` root:

```powershell
git init
git branch -M main
git add .
git commit -m "Prepare SeminarMate AI for Vercel and Render"
git remote add origin https://github.com/YOUR_USERNAME/seminarmate-ai.git
git push -u origin main
```

Create an empty GitHub repository first. If you already have a repository, use it rather than adding a second remote.

## 3. Render backend

1. Visit https://dashboard.render.com/ and choose **New > Web Service**.
2. Connect your GitHub repository.
3. Set **Root Directory** to `backend`.
4. Runtime: **Python**; instance: **Free** (if offered).
5. Build command: `pip install -r requirements.txt`
6. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
7. Set `PYTHON_VERSION=3.12.8` if Python version is configurable.
8. Add environment variables from `backend/.env.example`:
   - `DATABASE_URL` — Supabase pooler URI
   - `FRONTEND_ORIGINS` — exact Vercel origin, e.g. `https://seminarmate-ai.vercel.app`
   - `LLM_PROVIDER_ORDER=openrouter,groq,gemini`
   - `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY` — any keys you use
   - `OPENROUTER_MODEL=openrouter/free`
   - `GROQ_MODEL=openai/gpt-oss-120b`
   - `GEMINI_MODEL` — valid model ID available in your account's free tier
9. Deploy. Test `https://YOUR-SERVICE.onrender.com/health`.

Render Free sleeps when idle and can have cold-start delays. A free instance is not guaranteed to be available forever. API providers have free-tier quotas and rate limits.

## 4. Vercel frontend

1. Change `frontend/config.js` to your exact Render service URL (no trailing slash).
2. Commit and push that change.
3. Visit https://vercel.com/new and import the same GitHub repository.
4. Framework Preset: **Other**.
5. Root Directory: `frontend`.
6. Build command: leave empty / override to none; output directory: `.` if asked.
7. Deploy and note the public `https://...vercel.app` domain.
8. Back in Render, set `FRONTEND_ORIGINS` to the exact Vercel domain and redeploy/restart.

If you use custom domains or preview URLs, explicitly list each origin in `FRONTEND_ORIGINS`, separated by commas. Do not set `*` for public production use.

## 5. Local VS Code test (Windows PowerShell)

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
code .env
python -m uvicorn main:app --reload
```

In another terminal, from the project root:

```powershell
cd frontend
py -m http.server 5500
```

Open `http://localhost:5500`. For local testing, set `window.SEMINARMATE_API` in `frontend/config.js` to `http://127.0.0.1:8000` and include `http://localhost:5500` in `FRONTEND_ORIGINS`.

## 6. Test all features

1. `/health` responds with `status: ok`.
2. Upload a text-based PDF under 20 MB (scanned PDFs require OCR).
3. Generate scripts; the UI requests one slide at a time.
4. Edit and save a script, refresh, and reload the presentation via its session ID API.
5. Listen using browser speech synthesis.
6. Create ten viva questions, answer them, and view scoring.
7. Record and transcribe practice in Chrome over HTTPS.
8. Request speech analysis and check WPM, fillers, pauses, coverage, and tips.
9. Try voice commands and switch themes.
10. Temporarily remove a provider key to test fallback.

## Limitations

- This is a small public-demo architecture, not a production multi-user service. Session IDs act as bearer secrets; there is no authentication, quota enforcement, or deletion policy.
- The existing RAG uses a lightweight deterministic hash embedding rather than a learned semantic embedding model. The index is reconstructed for viva requests; slide data remains in PostgreSQL.
- Generating 50 slides requires many AI requests and can exceed free quotas. Completed scripts are reused until changed.
- Web Speech recognition depends on browser and platform support. Pause counts are estimates.
- The Render free service and Supabase free database have usage/storage limits. Free APIs are **not unlimited**.
