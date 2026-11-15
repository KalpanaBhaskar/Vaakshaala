<div align="center">

<img src="https://img.shields.io/badge/VaakShaala-AI%20Voice%20Tutor-F4A223?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHBhdGggZD0iTTEyIDJhOSA5IDAgMSAwIDkgOUE5IDkgMCAwIDAgMTIgMnptMCAxNmE3IDcgMCAxIDEgNy03IDcgNyAwIDAgMS03IDd6bTEtMTFoLTJ2NWwtMy40NiAyLjA4LjkgMS42IDQuNTYtMi43NnoiIGZpbGw9IndoaXRlIi8+PC9zdmc+" alt="VaakShaala"/>

# VaakShaala — वाकशाला

### AI Voice Tutor for Indian School Students

*Speak your question in any Indian language. Get a human-sounding answer back.*

<br/>

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Gnani STT](https://img.shields.io/badge/Gnani-Prisma%20v3.0-5B4FCF?style=flat-square)](https://docs.gnani.ai)
[![Gnani TTS](https://img.shields.io/badge/Gnani-Timbre%20v3.0-BE185D?style=flat-square)](https://docs.gnani.ai)
[![License](https://img.shields.io/badge/License-MIT-3DAE6E?style=flat-square)](LICENSE)

<br/>

> 🏆 Built for the **[Great Indian AI Internship Challenge 2026](https://gnani.ai)** — Build Sovereign AI for India  
> Target awards: **Main Character** · **Real Deal** · **Mixed Vibes** · **Jugaad Genius**

<br/>

[**Live Demo**](https://vaakshaala.vercel.app) · [**Architecture**](#architecture) · [**Quick Start**](#quick-start) · [**Gnani API Usage**](#gnani-api-usage)

</div>

---

## What is VaakShaala?

**VaakShaala** (Sanskrit: *Vaak* = speech · *Shaala* = school) is a voice-first tutoring companion for Indian school students (Class 6–12). A student asks any subject question out loud — in Hindi, Tamil, Hinglish, Tanglish, or any Indian language — and VaakShaala speaks back a grade-appropriate explanation in an expressive, emotionally resonant voice.

No typing. No language picker. No app to install. Just speak.

```
Student  ──► "Photosynthesis mein light reaction kya hota hai, thoda simple batao?"
              [Hinglish, Class 9, Science, 9 PM at home]

VaakShaala ──► <excited>Yahi sabse important part hai!
               <slow>Chlorophyll sunlight absorb karta hai aur ATP banata hai.
               <pauses>Kya samjhe? Batao.
               [Teacher's cloned voice, 1.6s round-trip]
```

---

## Why It's Technically Distinct

| Feature | Gnani API | Impact |
|---|---|---|
| Zero-friction language detection | Prisma v3.0 `indic-auto` | No language picker — works for any Indian student |
| Real code-mixed speech (Hinglish / Tanglish) | Prisma v3.0 `codemix` format | Transcribes how students actually speak |
| Expressive TTS — not robotic | Timbre v3.0 inline audio tags | `<excited>` on insights, `<slow>` on steps, `<pauses>` before questions |
| Teacher's cloned voice | VC Embeddings + VC SSE | Student hears their own teacher — 5–30s of reference audio |
| Adaptive confusion routing | Agent Chain (Python) | "samajh nahi aaya" → simpler re-explanation automatically |
| Sub-2s voice loop | STT WebSocket + TTS SSE | First spoken word back within ~1.6 seconds |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     React Frontend (Vite)                   │
│  MicButton · LiveCaption · ResponseCard · VoiceCloneUpload  │
└───────────────────────────┬─────────────────────────────────┘
                            │  WebSocket  (PCM audio ↑  /  events ↓)
┌───────────────────────────▼─────────────────────────────────┐
│                   FastAPI Backend (Python 3.11)             │
│                                                             │
│  ┌─────────────┐   ┌──────────────┐   ┌─────────────────┐  │
│  │ stt_client  │   │ agent_brain  │   │   tts_client    │  │
│  │ Prisma v3.0 │──►│ Confusion    │──►│ Timbre v3.0 SSE │  │
│  │ WebSocket   │   │ Detector +   │   │ + Tag Injector  │  │
│  │ indic-auto  │   │ LLM (Groq)   │   │ + Voice Clone   │  │
│  └─────────────┘   └──────────────┘   └─────────────────┘  │
└──────────┬──────────────────────────────────────┬───────────┘
           │                                      │
  ┌────────▼────────┐                   ┌─────────▼────────┐
  │  Gnani Vachana  │                   │  Gnani Vachana   │
  │  STT Realtime   │                   │  TTS SSE +       │
  │  Prisma v3.0    │                   │  Timbre v3.0     │
  │  api.vachana.ai │                   │  Voice Clone VC  │
  └─────────────────┘                   └──────────────────┘
```

**Full round-trip latency budget:**

| Step | Time |
|---|---|
| Gnani VAD + Prisma v3.0 transcript | ~400ms |
| Confusion detect + prompt build | ~5ms |
| Groq LLM (llama-3.3-70b) | ~500ms |
| Timbre v3.0 SSE — first audio chunk | ~300ms |
| Browser MediaSource playback start | ~100ms |
| **Total to first spoken word** | **~1.6s ✅** |

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- [Gnani API key](https://docs.gnani.ai) (5,000 free credits on registration)
- [Groq API key](https://console.groq.com) (free tier)

### 1. Clone the repo

```bash
git clone https://github.com/your-username/vaakshaala.git
cd vaakshaala
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and add your keys:
#   GNANI_API_KEY=...
#   GROQ_API_KEY=...
```

### 3. Start the backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 4. Start the frontend

```bash
# From repo root
npm install
npm run dev
```

Open `http://localhost:5173`, pick a grade and subject, and speak.

---

## Gnani API Usage

VaakShaala uses four Gnani Vachana APIs. Here is exactly how each is configured.

### STT — Prisma v3.0 Realtime WebSocket

```python
# stt_client.py
async with GnaniSTTStreamClient(
    api_key=GNANI_API_KEY,
    language_code="indic-auto",   # auto-detects Hindi, Tamil, Telugu, Kannada, Bengali, ...
    model="prisma-v3.0",
    format="codemix",             # preserves English words in Latin script mid-sentence
    sample_rate=16000,
    keyterms=["photosynthesis", "mitochondria", "Newton"],  # loaded per subject/grade
) as stream:
    ...
```

> `indic-auto` + `codemix` is the key combination. The student never selects a language — the model detects it and returns script-correct mixed output automatically.

**Audio framing:** 1024-byte PCM frames at exactly 32ms intervals. The `asyncio.sleep(0.032)` is non-negotiable — bursting frames degrades Gnani's VAD and breaks transcription.

---

### TTS — Timbre v3.0 Streaming SSE

```python
# tts_client.py
payload = {
    "text": tagged_text,          # LLM output with inline audio tags injected
    "voice": "Shivani",           # auto-selected per detected_language_code
    "model": "timbre-v3.0",       # required — older models ignore audio tags
    "language": detected_language,
    "audio_config": {
        "sample_rate": 24000,
        "encoding": "linear_pcm",
        "container": "wav",
    },
}
```

**Audio tag injection** — the `tag_injector.py` module maps LLM output segments to Timbre v3.0 inline tags:

```python
TAG_MAP = {
    "insight":     "<excited>",   # energised delivery on "aha" moments
    "step":        "<slow>",      # paced delivery on formulas / procedures
    "question":    "<pauses>",    # inserts silence before comprehension checks
    "whisper_tip": "<whispers>",  # exam tips in a conspiratorial whisper
    "analogy":     "",            # neutral, conversational tone
}
```

Result: `<excited>Yahi sabse important part hai! <slow>ATP synthesis yahan hoti hai. <pauses>Kya samjhe?`

---

### Voice Cloning — VC Embeddings + VC SSE

```python
# Step 1: generate embedding from teacher's reference audio (once per teacher)
resp = await client.post(
    "https://api.vachana.ai/api/v1/tts/voice-clone/embeddings",
    headers={"X-API-Key-ID": GNANI_API_KEY},
    files={"audio_file": ("reference.wav", audio_bytes, "audio/wav")},
)
embedding = resp.json()["data"]["voice_clone_embedding"]  # cached in session

# Step 2: use embedding in every TTS call
payload = {
    "text": tagged_text,
    "speaker_embedding": embedding,   # replaces the "voice" field
    "model": "timbre-v3.0",
    "language": detected_language,
    "audio_config": {"sample_rate": 24000, "encoding": "linear_pcm", "container": "wav"},
}
```

> **Ethical note:** VaakShaala displays a consent banner before voice upload. The consent timestamp is stored alongside the embedding. Only teachers who have provided written consent should be recorded.

---

### STT — Prisma v3.0 Batch (bonus feature)

Used by NGO field workers to upload multi-speaker recordings and get structured, speaker-labelled transcripts — turning oral testimonies into a searchable database.

---

## Project Structure

```
vaakshaala/
├── backend/
│   ├── main.py           # FastAPI app — WebSocket hub, /setup/clone route
│   ├── session.py        # SessionManager dataclass
│   ├── stt_client.py     # Gnani Prisma v3.0 WebSocket wrapper
│   ├── tts_client.py     # Gnani Timbre v3.0 SSE client
│   ├── vc_client.py      # Voice Clone embeddings + VC SSE
│   ├── agent_brain.py    # Confusion Detector + Prompt Builder
│   ├── tag_injector.py   # LLM segments → Timbre v3.0 audio tags
│   ├── llm_client.py     # Groq async client, JSON output enforced
│   └── data/
│       ├── keyterms.json             # subject vocabulary by grade
│       └── prompts/
│           ├── explain.txt           # full explanation system prompt
│           └── simplify.txt         # simplified re-explanation prompt
│
├── frontend/
│   └── src/
│       ├── App.jsx
│       ├── views/
│       │   ├── SetupView.jsx         # grade · subject · voice clone upload
│       │   └── SessionView.jsx       # live tutor screen
│       ├── components/
│       │   ├── MicButton.jsx         # hold-to-speak, animated ring
│       │   ├── LiveCaption.jsx       # real-time partial transcript
│       │   ├── ResponseCard.jsx      # tutor response with insight highlights
│       │   └── VoiceCloneUpload.jsx  # drag-drop WAV, waveform preview
│       ├── hooks/
│       │   ├── useAudioCapture.js    # MediaRecorder → 1024B PCM → WebSocket
│       │   └── useSession.js         # WebSocket state machine
│       └── styles/
│           └── tokens.css            # CSS custom properties
│
├── .env.example
├── requirements.txt
└── README.md
```

---

## Frontend UI

**SetupView** — zero-friction setup. Grade and subject as pill buttons (no dropdowns). Optional voice clone upload with waveform preview.

**SessionView** — three zones:

```
┌──────────────────────────────────────┐
│  Science · Class 9 · हिन्दी          │  ← header
├──────────────────────────────────────┤
│                                      │
│  LiveCaption                         │  ← live transcript (native script)
│  "Photosynthesis mein light…"        │
│                                      │
├──────────────────────────────────────┤
│                                      │
│  ResponseCard                        │  ← tutor's answer (fades in)
│  "Yahi sabse important part hai!…"   │
│                                      │
├──────────────────────────────────────┤
│          ◉  Hold to ask              │  ← mic button (hold-to-speak)
└──────────────────────────────────────┘
```

**State labels:** `Hold to ask` → `Listening…` → `Thinking…` → `Speaking…` → `Hold to ask`

**Font:** [Noto Sans](https://fonts.google.com/noto/specimen/Noto+Sans) — the only single font family that correctly renders Devanagari, Tamil, Telugu, Kannada, Bengali, and Gujarati. This is a functional requirement, not aesthetic.

**Palette:** Deep indigo `#1A1033` · Saffron `#F4A223` · Parchment `#F7F4EE`

---

## Confusion Detection

The agent brain detects when a student didn't understand and automatically simplifies:

```python
CONFUSION_PHRASES = [
    "samajh nahi", "phir se", "dobara", "ek baar aur",
    "i don't understand", "didn't get", "explain again",
    "புரியலை",          # Tamil
    "అర్థం కాలేదు",     # Telugu
    "समजले नाही",       # Marathi
    "বুঝলাম না",        # Bengali
]
```

| Turn | Student says | VaakShaala does |
|---|---|---|
| 1 | "Photosynthesis kya hota hai?" | Full explanation, 120 words, excited + slow tags |
| 2 | "Samajh nahi aaya yaar" | Simplified, 80 words + real-life solar panel analogy |
| 3 | "Okay, aur stages kya hain?" | Back to full explanation (new question detected) |

After 2 consecutive confusions on the same topic, the prompt shifts to analogy-only mode.

---

## Environment Variables

```env
# .env.example

# Gnani Vachana API
GNANI_API_KEY=your_gnani_api_key_here

# LLM — Groq (free tier, fast)
GROQ_API_KEY=your_groq_api_key_here
LLM_MODEL=llama-3.3-70b-versatile

# App
PORT=8000
FRONTEND_URL=http://localhost:5173
LOG_LEVEL=info
```

---

## Deployment

| Service | Platform | Notes |
|---|---|---|
| Backend | [Railway](https://railway.app) | Free tier · WebSocket support · instant deploy |
| Frontend | [Vercel](https://vercel.com) | Free tier · CDN edge · auto-deploy from GitHub |

> ⚠️ HTTPS is required in production — browsers block microphone access on plain HTTP. Both Railway and Vercel provide automatic TLS.

```bash
# Deploy backend (Railway CLI)
railway up

# Deploy frontend (Vercel CLI)
vercel --prod
```

---

## Languages Supported

| Language | Code | STT | TTS Voice |
|---|---|---|---|
| Hindi | `hi-IN` | ✅ | Shivani |
| Tamil | `ta-IN` | ✅ | Priya |
| Telugu | `te-IN` | ✅ | Kavya |
| Kannada | `kn-IN` | ✅ | Deepa |
| Bengali | `bn-IN` | ✅ | Riya |
| Marathi | `mr-IN` | ✅ | Priya |
| Gujarati | `gu-IN` | ✅ | Shivani |
| Punjabi | `pa-IN` | ✅ | Avinash |
| Malayalam | `ml-IN` | ✅ | Kavya |
| English (Indian) | `en-IN` | ✅ | Avinash |
| Hinglish / Tanglish | auto | ✅ `codemix` | matched to base language |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.11 · FastAPI · uvicorn · asyncio |
| Speech-to-Text | Gnani Vachana · Prisma v3.0 · WebSocket Realtime |
| Text-to-Speech | Gnani Vachana · Timbre v3.0 · SSE Streaming |
| Voice Cloning | Gnani VC Embeddings API + VC SSE |
| LLM | Groq · llama-3.3-70b-versatile · JSON output mode |
| Frontend | React 18 · Vite · plain CSS custom properties |
| Audio capture | Web Audio API · MediaRecorder · PCM 16-bit 16kHz |
| Audio playback | MediaSource Extensions · SourceBuffer |

---

## Acknowledgements

Built with [Gnani Vachana APIs](https://docs.gnani.ai) — Prisma v3.0 STT, Timbre v3.0 TTS, and Voice Clone Embeddings. Gnani.ai is building sovereign AI for Indian languages, and VaakShaala is a demonstration of what that stack makes possible for education.

---

<div align="center">

**VaakShaala** · Great Indian AI Internship Challenge 2026 · Build Sovereign AI for India

Made with ❤️ for every Indian student who thinks in their mother tongue

</div>
