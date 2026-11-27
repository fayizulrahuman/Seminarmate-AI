# 🎓 SeminarMate AI

### Your AI-Powered Presentation & Viva Coach

**Practice • Improve • Present with Confidence ✨**

SeminarMate AI is an AI-powered web application designed to help students prepare for academic seminars, project presentations, and viva examinations.

The platform transforms PDF presentation slides into easy-to-understand speaking scripts, helps students practice their delivery, generates viva questions, and provides speech feedback.

Its primary goal is to help students who struggle with public speaking, presentation preparation, and explaining technical concepts in simple English.

---

## ✨ Features

### 📄 1. PDF Presentation Upload

- Upload presentation slides in PDF format.
- Extract text and content from individual slides.
- Navigate through slides using Previous and Next controls.
- Preview the original PDF slide design.
- View slide titles and important points.
- Supports PDF uploads up to 20 MB.

### 🤖 2. AI Speaking Script Generator

Generate presentation scripts using AI.

**Speaking styles:**
- Beginner — Simple English for students who are new to presentations.
- Normal — Balanced and natural explanations.
- Confident — Professional presentation delivery.

**Capabilities:**
- Generate speaking scripts for individual slides.
- Generate scripts for an entire presentation.
- Choose the target presentation duration.
- Save and edit generated scripts.
- Listen to scripts using browser text-to-speech.
- View estimated speaking time and word count.

### 🧠 3. AI Coach Explanation

An AI-powered assistant that helps students understand their presentation content.

- Generate explanations for individual slides.
- View full speaking scripts.
- Generate presentation cues.
- Explain difficult technical terms.
- Use relevant content from uploaded slides.
- Help students understand concepts before presenting.

### 🎤 4. Presentation Practice

Practice speaking before the actual presentation.

- Record presentation practice.
- Use browser speech recognition where supported.
- Review recognized speech.
- Compare speech with the prepared script.
- Repeat practice sessions.
- Improve presentation confidence.

### 📊 5. Speech Feedback

Analyze presentation delivery and identify areas for improvement.

Feedback can include:

- Speaking speed
- Words per minute
- Speech duration
- Pauses
- Script coverage
- Speaking clarity indicators
- Suggestions for improvement

Speech feedback is based on available transcripts and speech-analysis data. It is not a clinical assessment of pronunciation or speaking ability.

### 🎓 6. AI Viva Mock Test

Prepare for academic viva examinations with AI-generated questions.

- Generate 10 viva questions based on presentation content.
- Answer questions interactively.
- Receive AI-generated scores and feedback.
- View expected answers.
- Identify missing points.
- Review weak topics.

### 🔊 7. AI Audio Assistant

Listen to generated presentation scripts using browser text-to-speech.

Features include:

- Play
- Pause
- Resume
- Stop
- Playback speed adjustment
- Browser voice selection
- Speech language preferences

Audio playback uses supported browser speech-synthesis capabilities and does not require AI-generated audio.

### 🗣️ 8. Voice Commands

Control supported presentation actions using voice commands.

Examples:

- Next slide
- Previous slide
- Read this slide
- Start viva
- Repeat

Voice recognition availability depends on the browser and microphone permissions.

### ⚙️ 9. Settings

Customize the presentation experience.

- Adjust speech playback speed.
- Select speech language.
- Choose available browser voices.
- View help and privacy information.

---

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, FastAPI |
| PDF Processing | PyMuPDF |
| AI Integration | OpenRouter, Groq, Google Gemini |
| Database | Supabase PostgreSQL |
| Database Driver | Psycopg |
| Semantic Retrieval | ChromaDB / RAG components |
| Voice Commands | Browser Speech Recognition, scikit-learn intent classification |
| Speech Playback | Web Speech API |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git and GitHub |

---

## 🏗️ System Architecture

```text
                   STUDENT
                      |
                      v
              SEMINARMATE AI
               (Vercel)
                      |
                      v
              FastAPI Backend
                 (Render)
                      |
          +-----------+-----------+
          |           |           |
          v           v           v
     PDF Processing  AI Router  Speech Analysis
          |           |
          v           v
     Slide Content   OpenRouter
          |          Groq
          v          Gemini
     Retrieval/RAG
          |
          v
     Supabase PostgreSQL
     (Presentation Data)
```

The backend manages presentation processing, script generation, viva preparation, and speech analysis.

External AI providers are used for language-generation tasks, while browser APIs handle supported speech features.

---

## 📁 Project Structure

```text
seminarmate/
│
├── backend/
│   ├── main.py
│   ├── llm_router.py
│   ├── pdf_utils.py
│   ├── rag.py
│   ├── storage.py
│   ├── intent_model.py
│   ├── intents.json
│   ├── speech_analysis.py
│   ├── prompts.py
│   ├── requirements.txt
│   ├── .env.example
│   └── .env
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── assets/
│
├── .gitignore
└── README.md
```

**Note:** The exact structure may vary depending on the current version.

Never commit `.env`, virtual environments, private credentials, or API keys.

---

## 💻 Local Installation

### Prerequisites

Install:

- Python 3.12
- Visual Studio Code
- Git
- A modern web browser
- Supabase account
- At least one supported AI provider API key

### Step 1 — Clone the Repository

```powershell
git clone https://github.com/fayizulrahuman/Seminarmate-AI.git

cd Seminarmate-AI
```

### Step 2 — Set Up the Backend

```powershell
cd backend

py -3.12 -m venv .venv

.\.venv\Scripts\Activate.ps1

python -m pip install --upgrade pip

pip install -r requirements.txt
```

### Step 3 — Configure Environment Variables

Create a file named `.env` inside the `backend` folder.

Example configuration:

```dotenv
DATABASE_URL=your_supabase_postgresql_connection_string

OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=openrouter/free

GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=your_available_groq_model

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_available_gemini_model

LLM_PROVIDER_ORDER=openrouter,groq,gemini

FRONTEND_ORIGINS=http://127.0.0.1:5500,http://localhost:5500
```

Use model identifiers supported by the installed AI router and currently available from each provider.

The environment variable names must match the configuration expected by the backend.

**Security:** Never share or commit real API keys.

### Step 4 — Configure Supabase

1. Visit https://supabase.com/dashboard.
2. Create or open a Supabase project.
3. Open the project's connection settings.
4. Copy the appropriate PostgreSQL connection string.
5. Set it as `DATABASE_URL` in `backend/.env`.
6. Ensure the database is active.

The backend's storage module is responsible for initializing and accessing the required database tables.

### Step 5 — Start the Backend

Open a VS Code terminal:

```powershell
cd backend

.\.venv\Scripts\Activate.ps1

python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Backend:

http://127.0.0.1:8000

API documentation:

http://127.0.0.1:8000/docs

Health check:

http://127.0.0.1:8000/health

### Step 6 — Start the Frontend

Open a second VS Code terminal from the repository root:

```powershell
cd frontend

python -m http.server 5500 --bind 127.0.0.1
```

Open:

http://127.0.0.1:5500

Keep both terminals running while using the application.

---

## ☁️ Deployment

SeminarMate AI uses two hosting platforms:

- **Vercel:** Frontend
- **Render:** Backend

Supabase provides the external PostgreSQL database.

### Deploy the Backend on Render

1. Visit https://dashboard.render.com.
2. Create a new Web Service.
3. Connect the GitHub repository.
4. Configure the service.

| Setting | Value |
|---|---|
| Language | Python |
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Health Check | `/health` |

Add the required environment variables in Render's Environment settings.

Deploy the service and copy the assigned HTTPS URL.

Example:

```text
https://your-backend.onrender.com
```

This is a placeholder URL.

### Deploy the Frontend on Vercel

1. Visit https://vercel.com.
2. Import the GitHub repository.
3. Select the `frontend` directory as the project root.
4. Choose the **Other** framework preset.
5. Configure the project for static deployment without a build step.
6. Deploy.

Example frontend URL:

```text
https://your-frontend.vercel.app
```

### Connect Frontend and Backend

Configure the frontend API base URL to use the actual Render URL rather than localhost.

Then update the backend's `FRONTEND_ORIGINS` environment variable to include the actual Vercel domain.

Example:

```dotenv
FRONTEND_ORIGINS=https://your-frontend.vercel.app,http://127.0.0.1:5500
```

Save the environment configuration and redeploy the backend.

---

## 🔑 Free AI Provider Configuration

SeminarMate AI is designed to work with free-tier AI APIs.

| Provider | Purpose |
|---|---|
| OpenRouter | AI script generation and explanations |
| Groq | Alternative language-model provider |
| Google Gemini | Additional AI provider |

The backend AI router can attempt alternative configured providers when the primary provider is unavailable, subject to the implementation.

**Important:** Free tiers have rate limits, model restrictions, and usage quotas. Unlimited free generation is not guaranteed.

For large presentations, generate scripts only when needed and reuse saved results to reduce token usage.

---

## 🔒 Privacy & Security

- API keys are stored in backend environment variables.
- Private credentials must not be committed to GitHub.
- Presentation content may be processed by configured external AI providers.
- Uploaded presentation data may be stored in Supabase.
- Browser microphone permissions are required for supported speech-recognition features.
- CORS restricts browser access to configured frontend origins.
- Students should avoid uploading confidential documents without authorization.

The application should not be considered a production-grade confidential-document storage system without additional security review, authentication, access controls, and retention policies.

---

## ⚠️ Free Hosting Limitations

### Render

Free web services may sleep after inactivity, causing slower initial requests.

### Supabase

Free projects may be paused after extended inactivity.

### AI Providers

Free AI APIs impose request and token limits.

### Browser Speech Recognition

Speech recognition support varies by browser and may require an internet connection.

### Large Presentations

Generating scripts for many slides may take time and consume significant AI tokens.

---

## 🧪 Troubleshooting

| Problem | Possible Solution |
|---|---|
| Backend does not start | Check Python dependencies and server logs |
| PDF upload fails | Check file size and backend connectivity |
| AI generation fails | Verify API keys, model availability, and provider quotas |
| Database connection fails | Check Supabase status and `DATABASE_URL` |
| CORS error | Add the frontend domain to `FRONTEND_ORIGINS` |
| Website loads without styling | Check CSS and asset paths |
| Speech recognition fails | Check browser compatibility and microphone permission |
| Render takes time to respond | Free service may be waking from inactivity |
| GitHub blocks a push | Remove exposed secrets from Git history and rotate keys |

---

## 🎯 Project Objectives

SeminarMate AI aims to:

1. Help students understand their presentation topics.
2. Reduce the difficulty of preparing seminar speaking scripts.
3. Improve confidence during academic presentations.
4. Support viva examination preparation.
5. Provide accessible speaking practice and feedback.
6. Make AI-assisted presentation preparation more affordable.

---

## 🚀 Future Improvements

Potential future enhancements include:

- Student accounts and authentication
- Presentation history and cloud synchronization
- Improved pronunciation feedback
- Interactive AI viva conversations
- Multilingual presentation coaching
- Presentation progress analytics
- Exportable feedback reports
- Mobile-friendly practice workflows
- More efficient AI token usage
- Additional accessibility features

---

## 👨‍💻 Developer

**Fayizul Rahuman S**

B.Tech — Artificial Intelligence and Machine Learning

College of Engineering Attingal, Kerala, India

**GitHub:** https://github.com/fayizulrahuman

**Repository:** https://github.com/fayizulrahuman/Seminarmate-AI

---

## 📜 License

No open-source license has been specified for this repository.

All rights are reserved unless a license is added.

---

**SeminarMate AI — Practice • Improve • Present with Confidence ✨**
