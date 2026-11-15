# VaakShaala — AI Voice Tutor for Regional-Language Students

> **Great Indian AI Internship Challenge 2026 · Build Sovereign AI for India**  
> Target awards: **Main Character** · **Real Deal** · **Mixed Vibes** · **Jugaad Genius**

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture Diagram](#2-architecture-diagram)
3. [Gnani API Usage Map](#3-gnani-api-usage-map)
4. [Folder Structure](#4-folder-structure)
5. [Tech Stack](#5-tech-stack)
6. [Environment Setup](#6-environment-setup)
7. [Module-by-Module Build Plan](#7-module-by-module-build-plan)
8. [Frontend Specification](#8-frontend-specification)
9. [Backend Specification](#9-backend-specification)
10. [Latency Budget & Optimisation](#10-latency-budget--optimisation)
11. [Voice Clone Flow](#11-voice-clone-flow)
12. [Agent Chain Logic](#12-agent-chain-logic)
13. [Week-by-Week Execution Plan](#13-week-by-week-execution-plan)
14. [Testing Checklist](#14-testing-checklist)
15. [Demo Script (60 seconds)](#15-demo-script-60-seconds)
16. [Submission Checklist](#16-submission-checklist)

---

## 1. Project Overview

**VaakShaala** (Sanskrit: *Vaak* = speech, *Shaala* = school) is a spoken tutoring companion for Indian school students. A student speaks a subject question in any Indian language or code-mixed dialect (Hinglish, Tanglish, Benglish). VaakShaala understands it, generates a grade-appropriate explanation, and speaks it back in an expressive regional voice — optionally in a teacher's cloned voice.

### Core User Story

> Anjali, Class 9, Lucknow. She's studying photosynthesis at 9 PM. She can't type her confusion in English. She picks up her phone and says:  
> *"Yaar photosynthesis mein light reaction aur dark reaction ka difference kya hota hai exactly?"*  
> VaakShaala transcribes it, identifies Hinglish, generates a simple explanation at Class 9 level, and speaks it back — excited on the "aha" point, slow on the formula, with a pause before asking if she understood.

### What Makes It Technically Distinct

| Feature | Gnani API Used | Why It Matters |
|---|---|---|
| Speaks any Indian language, auto-detected | Prisma v3.0 `indic-auto` | No language picker needed — zero friction |
| Understands mid-sentence code-mixing | Prisma v3.0 `codemix` format | Real students speak this way |
| Expressive voice response | Timbre v3.0 audio tags | `<excited>` on insights, `<slow>` on steps, `<pauses>` before questions |
| Teacher voice cloning | VC Embeddings + VC REST | Emotionally bonded to a known voice |
| Adaptive re-explanation | Agent Chain Decision nodes | Routes "didn't understand" to simpler version |
| Low-latency live loop | STT WebSocket + TTS Streaming SSE | Full round-trip under 2.5 seconds |

---

## 2. Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                              BROWSER / PWA                                   │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                        React Frontend (Vite)                        │    │
│  │                                                                     │    │
│  │   ┌──────────────┐    ┌─────────────────┐    ┌──────────────────┐  │    │
│  │   │  MicButton   │    │  TranscriptBox  │    │  AudioPlayer     │  │    │
│  │   │  (hold/tap)  │    │  (live partial) │    │  (streams TTS)   │  │    │
│  │   └──────┬───────┘    └────────┬────────┘    └────────┬─────────┘  │    │
│  │          │                     │                      │            │    │
│  │          └────────WebSocket────┘──────────────────────┘            │    │
│  │                       ws://localhost:8000/ws/session               │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬─────────────────────────────────────────┘
                                     │  WebSocket (PCM audio up / events down)
┌────────────────────────────────────▼─────────────────────────────────────────┐
│                           FastAPI Backend (Python)                            │
│                                                                               │
│  ┌─────────────────────────────────────────────────────────────────────────┐ │
│  │                        Session Manager                                  │ │
│  │  - Holds: session_id, language_code, subject, grade, voice_embedding   │ │
│  │  - Tracks: turn_count, confusion_count, last_transcript                │ │
│  └────────┬───────────────────────────────────────────────┬───────────────┘ │
│           │                                               │                 │
│  ┌────────▼────────────────┐             ┌───────────────▼───────────────┐  │
│  │   STT PIPELINE          │             │   TTS + RESPONSE PIPELINE     │  │
│  │                         │             │                               │  │
│  │  Audio chunks (1024B)   │             │  LLM Response Text            │  │
│  │        │                │             │        │                      │  │
│  │  ┌─────▼──────────┐     │             │  ┌─────▼──────────────────┐   │  │
│  │  │ Gnani Prisma   │     │             │  │  Tag Injector          │   │  │
│  │  │ v3.0 WebSocket │     │             │  │  (adds <excited> etc.) │   │  │
│  │  │ STT Realtime   │     │             │  └─────┬──────────────────┘   │  │
│  │  │ wss://api.     │     │             │        │                      │  │
│  │  │ vachana.ai/    │     │             │  ┌─────▼──────────────────┐   │  │
│  │  │ stt/v3/stream  │     │             │  │  Gnani Timbre v3.0     │   │  │
│  │  └─────┬──────────┘     │             │  │  TTS Streaming SSE     │   │  │
│  │        │                │             │  │  api.vachana.ai/       │   │  │
│  │  transcript event       │             │  │  api/v1/tts/sse        │   │  │
│  │  + detected_language    │             │  └─────┬──────────────────┘   │  │
│  └────────┬────────────────┘             │        │ audio chunks (SSE)   │  │
│           │                             └───────────────┬───────────────┘  │
│           │ (transcript + lang)                         │                  │
│  ┌────────▼────────────────────────────────────────┐    │                  │
│  │              AGENT BRAIN                        │    │                  │
│  │                                                 │    │                  │
│  │  ┌───────────────────────────────────────────┐  │    │                  │
│  │  │  Confusion Detector                       │  │    │                  │
│  │  │  - "samajh nahi aaya", "phir se bolo"     │  │    │                  │
│  │  │  - "I don't understand", "ek baar aur"    │  │    │                  │
│  │  └──────────────┬───────────────┬────────────┘  │    │                  │
│  │                 │ confused       │ new question  │    │                  │
│  │  ┌──────────────▼──────┐  ┌─────▼─────────────┐ │    │                  │
│  │  │ Simplify Prompt     │  │ Full Explain       │ │    │                  │
│  │  │ (grade - 1 level)   │  │ Prompt             │ │    │                  │
│  │  │ shorter + analogy   │  │ (grade-appropriate)│ │    │                  │
│  │  └──────────────┬──────┘  └─────┬─────────────┘ │    │                  │
│  │                 └───────┬────────┘               │    │                  │
│  │                         │                        │    │                  │
│  │  ┌──────────────────────▼──────────────────────┐ │    │                  │
│  │  │  LLM Call (Groq/OpenAI/Evon v3.3)           │ │    │                  │
│  │  │  - System: subject tutor, grade, language   │ │    │                  │
│  │  │  - User: transcript                         │ │    │                  │
│  │  │  - Output: explanation + tag hints JSON     │ │    │                  │
│  │  └──────────────────────┬──────────────────────┘ │    │                  │
│  └─────────────────────────┼────────────────────────┘    │                  │
│                            │ explanation text             │                  │
│                            └─────────────────────────────┘                  │
│                                                                               │
│  ┌─────────────────────────────────────────────────────────────────────────┐ │
│  │                     VOICE CLONE STORE                                   │ │
│  │  POST /setup/clone  → VC Embeddings API → store embedding in session   │ │
│  │  Used in TTS call as speaker_embedding override                         │ │
│  └─────────────────────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────────────────────┘
                    │                           │
         ┌──────────▼──────────┐    ┌───────────▼──────────┐
         │  Gnani Vachana STT  │    │  Gnani Vachana TTS   │
         │  api.vachana.ai     │    │  api.vachana.ai      │
         │  /stt/v3/stream     │    │  /api/v1/tts/sse     │
         │  Prisma v3.0        │    │  Timbre v3.0         │
         │  indic-auto         │    │  + Voice Clone VC    │
         └─────────────────────┘    └──────────────────────┘
```

### Data Flow (one full turn)

```
Student speaks
      │
      ▼ [PCM 16-bit, 16kHz, 1024B frames via WebSocket]
Gnani STT WebSocket  ──► partial transcripts ──► frontend LiveCaption
      │
      ▼ [committed transcript + detected_language_code]
Confusion Detector
      │
      ├─ confused?  ──► Simplify Prompt  ──► LLM  ──► TagInjector ──► Gnani TTS SSE ──► audio stream ──► browser plays
      │
      └─ new question ──► Full Explain Prompt ──► LLM ──► TagInjector ──► Gnani TTS SSE ──► audio stream ──► browser plays
```

---

## 3. Gnani API Usage Map

### A. Prisma v3.0 STT — Realtime WebSocket

**Endpoint:** `wss://api.vachana.ai/stt/v3/stream`

```python
HEADERS = {
    "x-api-key-id": GNANI_API_KEY,
    "x-model": "prisma-v3.0",
    "lang_code": "indic-auto",        # auto-detect: Hindi, Tamil, Telugu, Kannada, Bengali, etc.
    "x-format": "codemix",            # keeps English words Latin, native words in native script
    "x-sample-rate": "16000",
    "x-keyterms": json.dumps([        # subject-specific vocabulary hints
        "photosynthesis", "mitochondria", "Newton", "CBSE", "प्रकाशसंश्लेषण"
    ])
}
```

**Why these settings:**
- `indic-auto`: student picks no language — zero friction, any Indian language works
- `codemix`: matches how real students actually speak (Tanglish, Hinglish)
- `x-keyterms`: subject/chapter keywords improve transcription of technical terms

**Events handled:**

| Event | Action |
|---|---|
| `connected` | Confirm session started, enable mic button |
| `processing` | Log that VAD closed a speech segment and transcription started |
| `transcript` | Handle the committed transcript; extract `detected_language_code`; run Confusion Detector |
| `error` | Surface the Gnani error to the session UI |

---

### B. Timbre v3.0 TTS — Streaming SSE

**Endpoint:** `POST https://api.vachana.ai/api/v1/tts/sse`

```python
payload = {
    "text": tagged_explanation,       # LLM output with injected audio tags
    "voice": "Shivani",               # or "Avinash" — matched to detected language
    "model": "timbre-v3.0",           # required for audio tags
    "language": detected_language,    # from STT detected_language_code
    "audio_config": {
        "sample_rate": 24000,
        "encoding": "linear_pcm",
        "container": "wav"
    }
}
```

**Audio tag injection rules (TagInjector module):**

| LLM hint in JSON | Injected tag | Example |
|---|---|---|
| `type: "insight"` | `<excited>` | `<excited>Yahi asli trick hai!` |
| `type: "step"` | `<slow>` | `<slow>Pehle chlorophyll light absorb karta hai.` |
| `type: "question"` | `<pauses>` | `Kya samjhe? <pauses> Batao.` |
| `type: "analogy"` | neutral | No tag — conversational tone |
| `type: "whisper_tip"` | `<whispers>` | `<whispers>Exam mein yeh zaroor aata hai.` |

---

### C. Voice Clone Embeddings + VC REST

**Endpoint 1:** `POST https://api.vachana.ai/api/v1/tts/voice-clone/embeddings`

Upload teacher audio (5–30s WAV) → receive `speaker_embedding` JSON → cache in session.

**Endpoint 2:** `POST https://api.vachana.ai/api/v1/tts/voice-clone/inference` (or VC SSE for streaming)

Pass `speaker_embedding` instead of `voice` field. Everything else identical to Timbre v3.0 call.

```python
# When a voice clone is active, replace voice with embedding:
payload = {
    "text": tagged_explanation,
    "speaker_embedding": session.voice_embedding,   # from /embeddings endpoint
    "model": "timbre-v3.0",
    "language": detected_language,
    "audio_config": { "sample_rate": 24000, "encoding": "linear_pcm", "container": "wav" }
}
```

---

### D. Prisma v3.0 — Keyterms Context per Subject

Before starting a session, the frontend sends `subject` + `grade`. Backend loads a `keyterms.json` and passes relevant terms as `x-keyterms` to the STT WebSocket. This improves recognition of chapter-specific vocabulary.

```json
{
  "science_9": ["photosynthesis", "mitochondria", "diffusion", "osmosis", "Newton"],
  "maths_10": ["trigonometry", "quadratic", "Pythagoras", "polynomial"],
  "history_8": ["partition", "colonialism", "swadeshi", "Dandi March"]
}
```

---

## 4. Folder Structure

```
vaakshaala/
├── README.md                        ← this file
├── .env.example
├── requirements.txt
├── package.json                     ← frontend
│
├── backend/
│   ├── main.py                      ← FastAPI app, WebSocket endpoint
│   ├── session.py                   ← SessionManager dataclass
│   ├── stt_client.py                ← Gnani Prisma v3.0 WebSocket wrapper
│   ├── tts_client.py                ← Gnani Timbre v3.0 SSE client
│   ├── vc_client.py                 ← Voice Clone embeddings + inference
│   ├── agent_brain.py               ← Confusion Detector + Prompt Builder
│   ├── tag_injector.py              ← Injects Timbre v3.0 audio tags into LLM output
│   ├── llm_client.py                ← LLM abstraction (Groq / OpenAI / Evon)
│   └── data/
│       ├── keyterms.json            ← subject-specific vocabulary by grade
│       └── prompts/
│           ├── explain.txt          ← Full explanation system prompt
│           └── simplify.txt        ← Simplified re-explanation prompt
│
├── frontend/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx                  ← Root: SetupView or SessionView
│       ├── views/
│       │   ├── SetupView.jsx        ← Grade / subject / language / voice clone
│       │   └── SessionView.jsx      ← Main tutor screen
│       ├── components/
│       │   ├── MicButton.jsx        ← Hold-to-speak, animated ring
│       │   ├── LiveCaption.jsx      ← Partial transcript display
│       │   ├── ResponseCard.jsx     ← Tutor's answer, highlighted language
│       │   └── VoiceCloneUpload.jsx ← Drag-drop audio upload
│       ├── hooks/
│       │   ├── useAudioCapture.js   ← MediaRecorder → PCM 1024B frames
│       │   └── useSession.js        ← WebSocket state machine
│       └── styles/
│           └── tokens.css           ← CSS custom properties (palette, type)
│
└── docs/
    ├── ARCHITECTURE.md              ← Extended technical notes
    └── DEMO_SCRIPT.md               ← 60-second demo walkthrough
```

---

## 5. Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Backend runtime | Python 3.11 + FastAPI + uvicorn | Async-native, clean WebSocket support |
| STT integration | `gnani-vachana` Python SDK | Official SDK, handles framing and backoff |
| LLM | Groq (`openai/gpt-oss-120b`) | Structured JSON Schema output for the tutor response |
| Frontend | React 18 + Vite | Fast HMR, minimal setup |
| Styling | Plain CSS with custom properties | No build overhead, full control |
| Audio capture | Web Audio API + MediaRecorder | Native browser, no library needed |
| State management | React `useReducer` + WebSocket hook | No Redux overhead for this scale |
| Deployment | Railway (backend) + Vercel (frontend) | Free tier, deploys in minutes |

---

## 6. Environment Setup

### .env.example

```env
# Gnani API
GNANI_API_KEY=your_gnani_api_key_here

# LLM (Groq recommended — fast + free)
GROQ_API_KEY=your_groq_api_key_here
LLM_MODEL=openai/gpt-oss-120b

# App
PORT=8000
FRONTEND_URL=http://localhost:5173
LOG_LEVEL=info
```

### Backend install

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install fastapi uvicorn websockets httpx python-dotenv gnani-vachana groq
```

### Frontend install

```bash
# From the repository root
npm install
```

### Run (dev)

```bash
# Terminal 1 — backend
cd backend && uvicorn main:app --reload --port 8000

# Terminal 2 — frontend (from the repository root)
npm run dev
```

---

## 7. Module-by-Module Build Plan

### Module 1 — `stt_client.py`

**Purpose:** Wraps Gnani Prisma v3.0 WebSocket. Accepts an async audio queue, yields transcript events.

```python
# stt_client.py  —  skeleton

import asyncio, json, os
from gnani.stt import GnaniSTTStreamClient

class PrismaV3Client:
    """
    Usage:
        async for event in PrismaV3Client(api_key, subject_keyterms):
            if event.type == "transcript":
                yield event.text, event.detected_language_code
    """

    def __init__(self, api_key: str, keyterms: list[str] = []):
        self.api_key   = api_key
        self.keyterms  = keyterms
        self._audio_q  = asyncio.Queue()

    async def send_audio(self, chunk: bytes):
        await self._audio_q.put(chunk)

    async def __aiter__(self):
        async with GnaniSTTStreamClient(
            api_key=self.api_key,
            language_code="indic-auto",
            model="prisma-v3.0",
            format="codemix",
            sample_rate=16000,
            keyterms=self.keyterms,
        ) as stream:
            producer = asyncio.create_task(self._produce(stream))
            async for event in stream:
                yield event
            await producer

    async def _produce(self, stream):
        FRAME = 1024
        interval = 0.032   # 32ms @ 16kHz — real-time cadence
        buf = bytearray()
        while True:
            chunk = await self._audio_q.get()
            if chunk is None: break
            buf.extend(chunk)
            while len(buf) >= FRAME:
                await stream.send_audio(bytes(buf[:FRAME]))
                buf = buf[FRAME:]
                await asyncio.sleep(interval)
```

**Key implementation notes:**
- Enforce `asyncio.sleep(0.032)` between frames — bursting degrades VAD
- Call `send_audio(None)` as sentinel to end the producer loop
- On `StreamClosedError`, reconnect up to 5 times with exponential backoff

---

### Module 2 — `agent_brain.py`

**Purpose:** Decides the prompt path and builds LLM input.

```python
# agent_brain.py  —  skeleton

CONFUSION_PHRASES = [
    "samajh nahi", "phir se", "dobara", "ek baar aur",
    "i don't understand", "didn't get", "explain again",
    "புரியலை", "అర్థం కాలేదు", "समजले नाही", "বুঝলাম না"
]

def is_confused(transcript: str) -> bool:
    t = transcript.lower()
    return any(phrase in t for phrase in CONFUSION_PHRASES)

def build_prompt(transcript: str, session) -> dict:
    """
    Returns {"system": str, "user": str, "mode": "explain"|"simplify"}
    """
    confused = is_confused(transcript)
    mode = "simplify" if confused and session.last_explanation else "explain"

    base = f"""You are a warm, encouraging tutor for Indian school students.
Subject: {session.subject}. Grade: {session.grade}.
Respond ONLY in {session.detected_language or 'the same language the student used'}.
Keep the explanation under 180 words.

Return JSON with this exact shape:
{{
  "explanation": "...",
  "segments": [
    {{"type": "insight|step|analogy|question|whisper_tip", "text": "..."}}
  ]
}}
No markdown, no preamble. Only the JSON object."""

    if mode == "simplify":
        system = base.replace("under 180 words", "under 120 words")
        user   = f"The student said: '{transcript}'\nPrevious explanation was: '{session.last_explanation}'\nSimplify it with a real-life analogy."
    else:
        system = base
        user   = f"The student asked: '{transcript}'"

    return {"system": system, "user": user, "mode": mode}
```

---

### Module 3 — `tag_injector.py`

**Purpose:** Converts LLM JSON segments into Timbre v3.0 tagged text string.

```python
# tag_injector.py

TAG_MAP = {
    "insight":     "<excited>",
    "step":        "<slow>",
    "question":    "<pauses>",
    "whisper_tip": "<whispers>",
    "analogy":     "",   # neutral
}

def inject_tags(segments: list[dict]) -> str:
    """
    Input:  [{"type": "insight", "text": "Yahi trick hai!"},
              {"type": "step",    "text": "Pehle light absorb hoti hai."}]
    Output: "<excited>Yahi trick hai! <slow>Pehle light absorb hoti hai."
    """
    parts = []
    for seg in segments:
        tag  = TAG_MAP.get(seg["type"], "")
        text = seg["text"].strip()
        parts.append(f"{tag}{text}" if tag else text)
    return " ".join(parts)
```

---

### Module 4 — `tts_client.py`

**Purpose:** Calls Timbre v3.0 SSE endpoint. Yields audio chunks as they arrive.

```python
# tts_client.py  —  skeleton

import httpx, os

VOICES_BY_LANG = {
    "hi-IN": "Shivani", "ta-IN": "Priya", "te-IN": "Kavya",
    "kn-IN": "Deepa",   "bn-IN": "Riya",  "en-IN": "Avinash",
    "mr-IN": "Priya",   "gu-IN": "Shivani", "pa-IN": "Avinash",
    "ml-IN": "Kavya",
}

async def stream_tts(tagged_text: str, language: str, voice_embedding=None):
    """
    Yields raw WAV audio bytes progressively.
    Uses voice clone if embedding provided, else picks voice by language.
    """
    headers = {
        "Content-Type": "application/json",
        "X-API-Key-ID": os.getenv("GNANI_API_KEY"),
    }

    if voice_embedding:
        endpoint = "https://api.vachana.ai/api/v1/tts/voice-clone/sse"
        payload  = {
            "text": tagged_text,
            "speaker_embedding": voice_embedding,
            "model": "timbre-v3.0",
            "language": language,
            "audio_config": {"sample_rate": 24000, "encoding": "linear_pcm", "container": "wav"},
        }
    else:
        endpoint = "https://api.vachana.ai/api/v1/tts/sse"
        payload  = {
            "text": tagged_text,
            "voice": VOICES_BY_LANG.get(language, "Shivani"),
            "model": "timbre-v3.0",
            "language": language,
            "audio_config": {"sample_rate": 24000, "encoding": "linear_pcm", "container": "wav"},
        }

    timeout = httpx.Timeout(
        120.0,
        connect=10.0,
        read=120.0,
        write=30.0,
        pool=10.0,
    )
    async with httpx.AsyncClient(timeout=timeout) as client:
        async with client.stream("POST", endpoint, json=payload, headers=headers) as resp:
            async for chunk in resp.aiter_bytes(chunk_size=4096):
                if chunk:
                    yield chunk
```

---

### Module 5 — `main.py` (FastAPI WebSocket hub)

```python
# main.py  —  skeleton

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import asyncio, json, base64

from session     import SessionManager
from stt_client  import PrismaV3Client
from agent_brain import build_prompt
from tag_injector import inject_tags
from tts_client  import stream_tts
from llm_client  import ask_llm
from vc_client   import generate_embedding

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

sessions: dict[str, SessionManager] = {}

@app.websocket("/ws/session")
async def tutor_session(ws: WebSocket):
    await ws.accept()
    session = None

    try:
        # 1. Receive setup message first
        init = json.loads(await ws.receive_text())
        session = SessionManager(
            subject=init["subject"],
            grade=init["grade"],
            voice_embedding=init.get("voice_embedding"),
        )
        await ws.send_json({"type": "ready"})

        # 2. Create STT client
        stt = PrismaV3Client(
            api_key=os.getenv("GNANI_API_KEY"),
            keyterms=session.get_keyterms()
        )

        # 3. Main loop
        async def receive_audio():
            async for msg in ws.iter_bytes():
                await stt.send_audio(msg)
            await stt.send_audio(None)

        async def process_transcripts():
            async for event in stt:
                if event.type != "transcript": continue

                transcript = event.text
                lang       = event.detected_language_code or "hi-IN"
                session.detected_language = lang

                # Send live caption to frontend
                await ws.send_json({"type": "caption", "text": transcript, "lang": lang})

                # Build LLM prompt
                prompt = build_prompt(transcript, session)
                llm_response = await ask_llm(prompt["system"], prompt["user"])
                data = json.loads(llm_response)

                session.last_explanation = data["explanation"]

                # Inject audio tags
                tagged_text = inject_tags(data["segments"])

                # Send explanation text to frontend
                await ws.send_json({"type": "explanation", "text": data["explanation"], "mode": prompt["mode"]})

                # Stream TTS back as base64 audio chunks
                await ws.send_json({"type": "audio_start"})
                async for audio_chunk in stream_tts(tagged_text, lang, session.voice_embedding):
                    await ws.send_bytes(audio_chunk)
                await ws.send_json({"type": "audio_end"})

        await asyncio.gather(receive_audio(), process_transcripts())

    except WebSocketDisconnect:
        pass

@app.post("/setup/clone")
async def upload_voice_clone(request: Request):
    form   = await request.form()
    audio  = await form["audio"].read()
    result = await generate_embedding(audio)
    return {"speaker_embedding": result}
```

---

### Module 6 — `vc_client.py`

```python
# vc_client.py

import httpx, os

async def generate_embedding(audio_bytes: bytes) -> dict:
    """
    POST to Gnani VC Embeddings endpoint.
    Returns the speaker_embedding dict to cache in session.
    """
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            "https://api.vachana.ai/api/v1/tts/voice-clone/embeddings",
            headers={"X-API-Key-ID": os.getenv("GNANI_API_KEY")},
            files={"audio_file": ("reference.wav", audio_bytes, "audio/wav")},
        )
    data = resp.json()
    return data["data"]["voice_clone_embedding"]
```

---

## 8. Frontend Specification

### SetupView (`/setup`)

A clean single-page form. No tabs, no sidebars.

**Fields:**
- Grade selector (Class 6–12) — pill buttons, not a dropdown
- Subject selector (Science / Maths / History / Geography / Hindi) — pill buttons
- Language preference (Auto-detect / Hindi / Tamil / Telugu / Kannada / Bengali / Marathi) — optional override
- Voice Clone section: `[Upload Teacher Voice]` drag-drop zone, accepts `.wav`/`.mp3`, max 30s
  - Shows waveform preview after upload
  - Sends to `POST /setup/clone`, shows "Voice ready ✓" on success
- `[Start Session]` button

### SessionView (`/session`)

**Layout:** Three horizontal zones.

```
┌────────────────────────────────────────────────┐
│  HEADER: subject · grade · language badge      │
├────────────────────────────────────────────────┤
│                                                │
│  TRANSCRIPT ZONE (top 40%)                     │
│  LiveCaption — partial transcript appears here │
│  as the student speaks, in native script       │
│                                                │
├────────────────────────────────────────────────┤
│                                                │
│  RESPONSE ZONE (middle 40%)                    │
│  ResponseCard — tutor's last response text     │
│  Soft highlight on "insight" sentences         │
│  Fade-in on new response (single motion event) │
│                                                │
├────────────────────────────────────────────────┤
│                                                │
│  MIC BUTTON ZONE (bottom 20%)                  │
│  Large circular button, hold to speak          │
│  Animated ring pulses while STT is streaming   │
│  Label changes: "Hold to ask" / "Listening…"   │
│               / "Thinking…" / "Speaking…"      │
│                                                │
└────────────────────────────────────────────────┘
```

**Audio playback:** `AudioContext` + `SourceBuffer`. Chunks from WebSocket go into a `MediaSource` buffer and play immediately as they arrive. This gives progressive playback — first audio plays ~400ms after TTS starts, not after full download.

**State machine (simple):**

```
IDLE → LISTENING (mic held) → TRANSCRIBING → THINKING → SPEAKING → IDLE
```

---

### Design Tokens (tokens.css)

```css
:root {
  /* Palette — deep indigo/ink, warm saffron, soft parchment */
  --ink:        #1A1033;
  --accent:     #F4A223;      /* saffron — culturally resonant, not generic */
  --surface:    #F7F4EE;
  --muted:      #9B8FB0;
  --success:    #3DAE6E;

  /* Type */
  --font-body:  'Noto Sans', system-ui, sans-serif;    /* covers Devanagari, Tamil, Telugu etc. */
  --font-mono:  'JetBrains Mono', monospace;

  /* Scale */
  --text-xs:  0.75rem;
  --text-sm:  0.875rem;
  --text-md:  1rem;
  --text-lg:  1.25rem;
  --text-xl:  1.75rem;

  /* Spacing */
  --sp-xs: 4px; --sp-sm: 8px; --sp-md: 16px;
  --sp-lg: 24px; --sp-xl: 40px;

  /* Radius */
  --r-sm: 6px; --r-md: 12px; --r-full: 9999px;
}
```

**Why Noto Sans:** It is the only font family that renders Devanagari, Tamil, Telugu, Kannada, Bengali, and Gujarati correctly in a single font. Load `Noto Sans` from Google Fonts. This is not aesthetic — it is functional correctness for a multilingual app.

---

## 9. Backend Specification

### Session dataclass

```python
# session.py

import json
from dataclasses import dataclass, field
from pathlib import Path

@dataclass
class SessionManager:
    subject:            str
    grade:              int
    voice_embedding:    dict | None = None
    detected_language:  str         = "hi-IN"
    last_explanation:   str         = ""
    turn_count:         int         = 0
    confusion_count:    int         = 0

    def get_keyterms(self) -> list[str]:
        try:
            data = json.loads(Path("data/keyterms.json").read_text())
            key  = f"{self.subject.lower()}_{self.grade}"
            return data.get(key, [])
        except Exception:
            return []
```

### LLM Client (Groq)

```python
# llm_client.py

from groq import AsyncGroq
import os, json

client = AsyncGroq(api_key=os.getenv("GROQ_API_KEY"))
model = os.getenv("LLM_MODEL", "llama-3.3-70b-versatile")
request_options = {"max_completion_tokens": 400}
if model.lower() in {"openai/gpt-oss-20b", "openai/gpt-oss-120b"}:
    request_options = {
        "max_completion_tokens": 1200,
        "reasoning_effort": "low",
    }

async def ask_llm(system: str, user: str) -> str:
    resp = await client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system},
            {"role": "user",   "content": user},
        ],
        temperature=0.4,
        **request_options,
        response_format=_response_format_for(model),  # Strict schema for GPT-OSS.
    )
    return resp.choices[0].message.content
```

---

## 10. Latency Budget & Optimisation

### Target: Full round-trip ≤ 2.5 seconds

```
Student stops speaking
        │
        ▼ [Browser sends 640ms of silence; Gnani's default VAD requires 500ms]
Prisma v3.0 transcript event arrives        ~840ms  (VAD silence + estimated STT)
        │
        ▼
Confusion detection + prompt build          ~5ms    (string ops)
        │
        ▼
Groq LLM call (llama-3.3-70b)               ~500ms  (Groq p50)
        │
        ▼
TagInjector                                 ~1ms
        │
        ▼
Gnani TTS SSE — FIRST audio chunk arrives   ~300ms  (Timbre v3.0 streaming)
        │
        ▼
Browser plays first audio                   ~100ms  (audio playback startup)
                                      ─────────────
Estimated time to first audible response    ~1.75s  (provider and network dependent)
```

### Optimisation techniques implemented

**1. Overlap STT exit and LLM start:**  
When a `transcript` event arrives, start the LLM call immediately — do not wait for a WebSocket round-trip to the frontend first.

**2. Stream TTS directly:**  
Use SSE streaming endpoint, not REST. First audio chunk arrives ~300ms after TTS call, before full synthesis completes.

**3. Progressive audio playback:**  
Use `MediaSource` + `SourceBuffer` in the browser. Append chunks as they arrive. First sound plays before the full response is synthesised.

**4. Pre-warm connections:**  
On session start, open the STT WebSocket immediately (before the student speaks). Gnani connection setup takes ~200ms — absorb this during setup, not during the first question.

**5. Subject keyterms loaded at session start:**  
Never compute keyterms mid-turn. Load them once into the STT WebSocket `x-keyterms` header at connection time.

**6. LLM max_tokens=400:**  
Tutoring responses are intentionally short. Capping tokens prevents long generations that increase latency and hurt voice listenability.

---

## 11. Voice Clone Flow

### User experience

```
SetupView → "Upload a teacher's voice (5–30 seconds)"
         → Drag-drop audio file
         → POST /setup/clone
         → Backend calls Gnani VC Embeddings API
         → Returns speaker_embedding JSON (~768-dim tensor)
         → Frontend caches embedding, shows "Voice ready ✓"
         → Passes embedding to backend in WebSocket init message
         → All TTS calls now use VC SSE instead of Timbre v3.0 SSE
```

### Ethical note (include in submission)

> "Voice cloning requires explicit consent from the voice's owner. In VaakShaala, schools or NGOs upload recordings of teachers who have provided written consent. We recommend displaying a consent banner during upload and storing a consent timestamp alongside the embedding."

### Fallback

If no voice clone is uploaded, the app falls back to Timbre v3.0 with a language-matched voice. The clone is a bonus feature — the app works fully without it.

---

## 12. Agent Chain Logic

The confusion detection + re-explanation is implemented in Python (Module 2), not in Gnani Agent Builder GUI. This keeps it code-reviewable and testable. If time permits, the same flow can be replicated in Agent Builder for the demo — showing both paths is a bonus.

```
Turn 1: "Photosynthesis kya hota hai?"
         → Full explanation (120 words, excited + slow tags)

Turn 2: "Samajh nahi aaya yaar"
         → Simplify mode: 80 words + real-life analogy
         → Example: "Jaise ghar mein solar panel sunlight se bijli banata hai..."

Turn 3: "Okay aur iske stages kya hain?"
         → Back to Full explanation mode (new question detected)
```

The `confusion_count` in `SessionManager` tracks how many times a student has asked for re-explanation on the same topic. After 2 confusions, the prompt shifts to pure analogy mode.

---

## 13. Week-by-Week Execution Plan

### Week 1 (Days 1–7): Core audio loop

**Goal:** Student speaks → transcript appears on screen.

- [ ] Clone repo, set up backend virtualenv
- [ ] Add `.env` with Gnani + Groq keys
- [ ] Implement `stt_client.py` — connect Prisma v3.0 WebSocket
- [ ] Implement `main.py` — basic WebSocket that accepts audio and echoes transcript
- [ ] Implement `useAudioCapture.js` — browser mic → 1024B PCM frames → WebSocket
- [ ] Implement `LiveCaption.jsx` — renders transcript text
- [ ] **Milestone:** Speak Hindi/Tamil into browser → see transcript within 500ms

---

### Week 2 (Days 8–14): Full response pipeline

**Goal:** Transcript → LLM → tagged TTS → browser plays audio.

- [ ] Implement `agent_brain.py` — build_prompt, is_confused
- [ ] Implement `llm_client.py` — Groq call with JSON output
- [ ] Implement `tag_injector.py` — convert segments to Timbre v3.0 tagged text
- [ ] Implement `tts_client.py` — Timbre v3.0 SSE streaming
- [ ] Wire `main.py` — full pipeline
- [ ] Implement `ResponseCard.jsx` — shows explanation text
- [ ] Implement `AudioPlayer` — MediaSource buffer playback
- [ ] **Milestone:** Full round-trip works, audio plays back in Indian language

---

### Week 3 (Days 15–21): Voice cloning + polish

**Goal:** Upload teacher voice, clone works. UI is polished.

- [ ] Implement `vc_client.py` — VC Embeddings + VC SSE
- [ ] Add `POST /setup/clone` route
- [ ] Implement `VoiceCloneUpload.jsx` — drag-drop, waveform preview
- [ ] Wire voice_embedding into TTS path
- [ ] Implement confusion detection (turn 2+ handling)
- [ ] Load `keyterms.json`, pass to STT at session start
- [ ] Implement STT reconnect with backoff
- [ ] Apply `tokens.css` — Noto Sans, saffron/indigo palette
- [ ] **Milestone:** Full demo flow works, teacher voice clone plays, confusion re-routes

---

### Week 4 (Days 22–28): Testing + demo

**Goal:** Polished, tested, submitted.

- [ ] Test with 5 real students (or friends/family), different languages
- [ ] Measure and document round-trip latency per turn
- [ ] Test noisy audio (play background noise from YouTube while speaking)
- [ ] Record 60-second demo video (see Demo Script below)
- [ ] Deploy backend to Railway, frontend to Vercel
- [ ] Write submission description: problem, models used, what you built
- [ ] Post on LinkedIn + X with both hashtags
- [ ] Submit before Nov 10 11:59 PM IST

---

## 14. Testing Checklist

### Language coverage

- [ ] Hindi (`hi-IN`) — full session
- [ ] Tamil (`ta-IN`) — full session
- [ ] Hinglish (mixed) — `codemix` output correct
- [ ] Tanglish (Tamil + English) — auto-detected, `codemix` output
- [ ] Bengali (`bn-IN`) — basic session

### Confusion detection

- [ ] "samajh nahi aaya" triggers simplify mode
- [ ] "phir se batao" triggers simplify mode
- [ ] "okay got it, next question" does NOT trigger simplify mode

### Audio tags

- [ ] `<excited>` sentence sounds energised
- [ ] `<slow>` sentence is paced correctly
- [ ] `<pauses>` inserts silence (not spoken)
- [ ] `<whispers>` works for exam tips

### Voice clone

- [ ] 10s reference audio → embedding generated
- [ ] Cloned voice sounds like reference
- [ ] Fallback to Timbre v3.0 if no embedding

### Latency

- [ ] First audio plays within 2.5s of end-of-speech
- [ ] STT partial transcript appears within 500ms of speaking
- [ ] WebSocket reconnects within 5s on network drop

### Edge cases

- [ ] Empty audio sent (silence) — no crash
- [ ] Very long student question (>30s) — STT handles via streaming
- [ ] Language switches mid-session — `detected_language_code` updates voice

---

## 15. Demo Script (60 seconds)

```
[0:00–0:05]
Screen: VaakShaala setup screen. Grade 9, Science selected.
Narration: "VaakShaala is a voice tutor for Indian students — speak your question in any language."

[0:05–0:08]
Action: Teacher voice WAV dragged in. "Voice ready ✓" appears.
Narration: "We've loaded a teacher's voice using Gnani's voice cloning API."

[0:08–0:15]
Action: Session starts. Student speaks:
"Photosynthesis mein light dependent reaction exactly kya hota hai? Thoda simple batao."
(Hinglish — the transcript appears live on screen, in Devanagari+English)
Narration: "Gnani Prisma v3.0 transcribes Hinglish in real-time, auto-detects the language."

[0:15–0:30]
Action: Response appears as text, then audio plays in teacher's cloned voice.
"Yahi sabse important part hai! <excited> Dekho, chlorophyll sunlight absorb karta hai..."
(Voice is expressive — excited on the insight, slow on the formula)
Narration: "Timbre v3.0 with audio tags makes the response feel like a real, engaged teacher."

[0:30–0:40]
Action: Student says "Yaar samajh nahi aaya, aur simple batao."
Transcript appears. Response shifts to simpler analogy.
"Jaise ek solar panel hota hai ghar mein..."
Narration: "VaakShaala detects confusion and simplifies — routing to a different explanation path."

[0:40–0:55]
Screen: Split — STT WebSocket transcript on left, TTS audio waveform on right.
Show round-trip latency: ~1.3s end-to-end.
Narration: "Full round-trip under 1.5 seconds. All Gnani APIs — Prisma v3.0 STT, Timbre v3.0 TTS, Voice Cloning."

[0:55–1:00]
VaakShaala logo. GitHub link.
"Built for the Great Indian AI Internship Challenge 2026."
```

---

## 16. Submission Checklist

- [ ] Public GitHub repo with this README at root
- [ ] `.env.example` committed (never commit real keys)
- [ ] Live demo URL in repo description
- [ ] Submission form: title, problem, target users, models used listed explicitly:
  - `Prisma v3.0 (STT Realtime WebSocket, indic-auto, codemix format)`
  - `Timbre v3.0 (TTS SSE with audio tags: excited, slow, pauses, whispers)`
  - `Voice Clone Embeddings API + VC SSE`
- [ ] 60-second demo video posted on LinkedIn + X
- [ ] Both hashtags: `#GreatIndianAIInternshipChallenge` `#GnaniAI`
- [ ] Posts nominated on submission form
- [ ] Read programme terms on registration page (IP/ownership section)
- [ ] Only synthetic/consented data — no real student audio, no real phone numbers

---

## Notes for the Coding Agent

1. **Start from Module 1 (`stt_client.py`) only.** Do not build frontend before the core audio loop works.
2. **Never hardcode API keys.** Always load from `os.getenv()`.
3. **The STT frame interval `asyncio.sleep(0.032)` is non-negotiable.** Removing it degrades VAD and breaks transcription.
4. **LLM must return the tutor response schema.** Use Groq strict JSON Schema for GPT-OSS models; retain JSON Object Mode for models without strict schema support.
5. **Use `Noto Sans` for all UI text.** It's the only font that covers all 10 Indian scripts correctly.
6. **TTS voice selection is automatic** via `VOICES_BY_LANG` dict keyed on `detected_language_code`. Do not ask the student to pick a voice.
7. **Voice clone is opt-in.** The app must work fully without it. Never block session start on clone upload.
8. **For the demo video**, use a real speaker (yourself) saying a real school question. A synthetic demo is explicitly discouraged by Gnani's rules.

---

*VaakShaala · Great Indian AI Internship Challenge 2026 · Build Sovereign AI for India*
