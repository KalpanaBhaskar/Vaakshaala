# VaakShaala — Architecture (Extended Technical Notes)

Companion to README.md and architecture.html. This document expands on the
data flow, module responsibilities, Gnani API contracts, latency budget, and
deployment topology.

---

## 1. System overview

VaakShaala is a spoken AI tutor for Indian school students. A student speaks a
subject question in any Indian language or code-mixed dialect (Hinglish,
Tanglish, Benglish). The backend transcribes it (Gnani Prisma v3.0), routes it
through an agent chain (confusion detection → LLM), generates a grade-appropriate
explanation with inline audio tags (Timbre v3.0), and streams it back as audio.
Optionally, a teacher's voice can be cloned via Gnani Voice Clone embeddings.

### Core user story

> Anjali, Class 9, Lucknow. She's studying photosynthesis at 9 PM. She can't type
> her confusion in English. She says: "Yaar photosynthesis mein light reaction aur
> dark reaction ka difference kya hota hai exactly?" VaakShaala transcribes it,
> identifies Hinglish, generates a simple Class 9 explanation, and speaks it back
> — excited on the "aha" point, slow on the formula, with a pause before asking if
> she understood.

---

## 2. Data flow (one full turn)

```
Student speaks
      │
      ▼ [PCM 16-bit, 16kHz, 1024B frames via WebSocket]
Gnani STT WebSocket ──► partial transcripts ──► frontend LiveCaption
      │
      ▼ [committed transcript + detected_language_code]
Confusion Detector
      │
      ├─ confused? ──► Simplify Prompt ──► LLM ──► TagInjector ──► Gnani TTS SSE ──► audio stream ──► browser plays
      │
      └─ new question ──► Full Explain Prompt ──► LLM ──► TagInjector ──► Gnani TTS SSE ──► audio stream ──► browser plays
```

### Per-turn latency budget (target ≤ 2.5s)

| Stage | Budget | Notes |
|---|---|---|
| VAD fires after end-of-speech | ~300ms | Gnani server-side VAD |
| Prisma v3.0 transcript event | ~400ms | p95 ~200ms + VAD |
| Confusion detect + prompt build | ~5ms | String ops |
| Groq LLM (llama-3.3-70b) | ~500ms | p50, max_tokens=400 |
| Tag injection | ~1ms | TAG_MAP lookup |
| Timbre v3.0 SSE first chunk | ~300ms | Streaming, not REST |
| Browser MediaSource playback | ~100ms | Chunk-progressive |
| **Total to first audible word** | **~1.3–1.6s** | ✅ under 2.5s |

### Optimisation techniques

1. **Overlap STT exit and LLM start** — LLM call begins the instant a transcript
   event arrives, before notifying the frontend.
2. **Stream TTS via SSE** — first audio chunk arrives ~300ms after the TTS call,
   before synthesis completes.
3. **Progressive playback** — `MediaSource` + `SourceBuffer` append chunks as they
   arrive; first sound plays before full synthesis.
4. **Pre-warm STT WebSocket** — opened at session start (absorb ~200ms connect
   time during setup, not during the first question).
5. **Subject keyterms at connect time** — loaded once into `x-keyterms`, never mid-turn.
6. **LLM max_tokens=400** — short tutoring responses keep generation latency low.

---

## 3. Module responsibilities (backend)

| Module | Purpose |
|---|---|
| `main.py` | FastAPI app; WebSocket hub `/ws/session`; orchestrates the pipeline per session; `POST /setup/clone` |
| `session.py` | `SessionManager` dataclass: subject, grade, voice_embedding, detected_language, last_explanation, turn_count, confusion_count |
| `stt_client.py` | `PrismaV3Client` — Gnani Prisma v3.0 WebSocket wrapper; frame pacing (32ms), 1024B frames, reconnect w/ backoff |
| `llm_client.py` | Groq async client; JSON output enforced via `response_format: json_object` |
| `agent_brain.py` | Confusion detector + prompt builder; routes explain vs simplify |
| `tag_injector.py` | Maps LLM JSON segments → Timbre v3.0 inline audio tags (`<excited>`, `<slow>`, `<pauses>`, `<whispers>`) |
| `tts_client.py` | Gnani Timbre v3.0 SSE client; yields audio chunks; auto-selects voice by language |
| `vc_client.py` | VC Embeddings API + VC inference; generates/caches `speaker_embedding` |
| `data/keyterms.json` | Subject-specific vocabulary per grade, passed as `x-keyterms` |
| `data/prompts/explain.txt` | Full explanation system prompt |
| `data/prompts/simplify.txt` | Simplified re-explanation prompt |

---

## 4. Module responsibilities (frontend)

| Module | Purpose |
|---|---|
| `App.jsx` | Root; mounts `SetupView` or `SessionView` |
| `views/SetupView.jsx` | Grade/subject/language pill selectors + voice clone upload + Start Session |
| `views/SessionView.jsx` | 3-zone tutor screen; wires `useSession` + `useAudioCapture` |
| `components/MicButton.jsx` | Hold-to-speak; animated ring; state-driven label |
| `components/LiveCaption.jsx` | Live partial transcript in native script |
| `components/ResponseCard.jsx` | Tutor answer text; mode + language badges; fade-in |
| `components/VoiceCloneUpload.jsx` | Drag-drop teacher voice; waveform preview; `POST /setup/clone` |
| `hooks/useAudioCapture.js` | Mic → PCM 16-bit 16kHz → 1024B frames → WebSocket at 32ms |
| `hooks/useSession.js` | WebSocket state machine IDLE→LISTENING→TRANSCRIBING→THINKING→SPEAKING→IDLE; MediaSource progressive playback |
| `styles/tokens.css` | Design tokens: indigo/saffron/parchment palette, Noto Sans typography |

---

## 5. Gnani API contracts

### A. Prisma v3.0 STT — Realtime WebSocket

Endpoint: `wss://api.vachana.ai/stt/v3/stream`

Headers:
- `x-api-key-id`: GNANI_API_KEY
- `x-model`: `prisma-v3.0`
- `lang_code`: `indic-auto` (auto-detect any Indian language)
- `x-format`: `codemix` (English words stay Latin, native words in native script)
- `x-sample-rate`: `16000`
- `x-keyterms`: JSON array of subject/chapter keywords

Events handled: `connected`, `processing`, `transcript` (+ `detected_language_code`), `error`
(reconnect with exponential backoff, max 5 retries).

### B. Timbre v3.0 TTS — Streaming SSE

Endpoint: `POST https://api.vachana.ai/api/v1/tts/sse`

Payload:
```json
{
  "text": "<excited>Yahi trick hai! <slow>Pehle chlorophyll absorb karta hai.",
  "voice": "Shivani",              // auto-matched to detected_language_code
  "model": "timbre-v3.0",
  "language": "hi-IN",
  "audio_config": {"sample_rate": 24000, "encoding": "linear_pcm", "container": "wav"}
}
```

Audio tags (TagInjector):
| Segment type | Tag | Use |
|---|---|---|
| `insight` | `<excited>` | Key takeaway / "aha" moment |
| `step` | `<slow>` | Formula / step-by-step |
| `question` | `<pauses>` | Check-for-understanding pause |
| `whisper_tip` | `<whispers>` | Exam tip / confidential note |
| `analogy` | (none) | Conversational tone |

Voice-by-language map:
`hi-IN: Shivani, ta-IN: Priya, te-IN: Kavya, kn-IN: Deepa, bn-IN: Riya,
 en-IN: Avinash, mr-IN: Priya, gu-IN: Shivani, pa-IN: Avinash, ml-IN: Kavya`

### C. Voice Clone — Embeddings + VC SSE

Endpoint 1: `POST https://api.vachana.ai/api/v1/tts/voice-clone/embeddings`
Upload teacher audio (5–30s WAV) → `speaker_embedding` (~768-dim tensor) → cached in session.

Endpoint 2: `POST https://api.vachana.ai/api/v1/tts/voice-clone/sse` (or `…/inference`)
Pass `speaker_embedding` instead of `voice`. Everything else identical to the Timbre v3.0 call.

Fallback: if no embedding, use Timbre v3.0 with a language-matched voice. The app works fully without cloning.

---

## 6. Agent chain logic (confusion → re-explanation)

Implemented in `agent_brain.py` (code-reviewable, testable).

Confusion phrases (Hindi/Hinglish/English/regional): `samajh nahi`, `phir se`,
`dobara`, `ek baar aur`, `i don't understand`, `didn't get`, `explain again`,
plus Tamil/Telugu/Marathi/Bengali/Kannada samples.

Routing:
- Turn 1 (new question) → Full Explain (≤120 words, excited + slow tags)
- Turn 2+ ("samajh nahi aaya") → Simplify (≤80 words + real-life analogy)
- After 2 confusions on same topic → analogy-only mode

`SessionManager.confusion_count` tracks re-explanations per session.

---

## 7. Frontend state machine

```
IDLE ──► LISTENING ──► TRANSCRIBING ──► THINKING ──► SPEAKING ──► IDLE
  │          │              │             │           │
 "Hold      "Listening…"   (caption)     "Thinking…" "Speaking…"
 to ask"                                      (audio starts)
```

Mic button labels map to states. STT reconnect policy: max 5 retries, backoff
1s/2s/4s/8s/16s + 20% jitter, session preserved.

---

## 8. Design decisions

- **Noto Sans** — the only font that correctly renders Devanagari, Tamil, Telugu,
  Kannada, Bengali, and Gujarati in a single family. Functional correctness, not
  just aesthetics.
- **Auto language detection** — `indic-auto` + `codemix` means zero friction: no
  language picker, students speak naturally.
- **Plain CSS + Vite** — no framework build overhead; full control over tokens.
- **Web Audio API** — direct PCM access (ScriptProcessorNode) so Gnani receives
  raw 16-bit 16kHz frames, not encoded MediaRecorder chunks.
- **Voice clone is opt-in** — never blocks session start; consent banner shown at
  upload; synthetic/consented data only.

---

## 9. Deployment topology

| Tier | Target | Notes |
|---|---|---|
| Backend | Railway | FastAPI + uvicorn, free tier, WebSocket support, ENV vars in dashboard |
| Frontend | Vercel | Vite build, free tier, CDN edge, HTTPS (required for mic) |
| Secrets | — | `GNANI_API_KEY`, `GROQ_API_KEY` — never committed; `.env.example` only |

---

## 10. Ethical & data note

Voice cloning requires explicit consent from the voice's owner. Schools or NGOs
upload recordings of teachers who have provided written consent; a consent
timestamp should be stored alongside the embedding. No real student audio and no
real phone numbers are stored — synthetic/consented data only.

---

*VaakShaala · Great Indian AI Internship Challenge 2026 · Build Sovereign AI for India*
