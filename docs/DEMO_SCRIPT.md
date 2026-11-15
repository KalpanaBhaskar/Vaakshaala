# VaakShaala — Demo Script (60 seconds)

Companion to README.md §15. Use this for the 60-second demo video required for
the Great Indian AI Internship Challenge 2026 submission.

---

## Script

| Time | Screen / Action | Narration |
|------|-----------------|-----------|
| 0:00–0:05 | Setup screen open. Grade 9, Science selected (pill buttons). | "VaakShaala is a voice tutor for Indian students — speak your question in any language." |
| 0:05–0:08 | Drag a teacher's voice WAV into the Voice Clone zone. "Voice ready ✓" appears. | "We've loaded a teacher's voice using Gnani's voice cloning API." |
| 0:08–0:15 | Session starts. Student speaks (Hinglish):<br>"Photosynthesis mein light dependent reaction exactly kya hota hai? Thoda simple batao."<br>Transcript appears live on screen in Devanagari + English. | "Gnani Prisma v3.0 transcribes Hinglish in real-time, auto-detects the language — no language picker needed." |
| 0:15–0:30 | Response text appears, then audio plays in the teacher's cloned voice:<br>"Yahi sabse important part hai! <excited> Dekho, chlorophyll sunlight absorb karta hai…" (excited on insight, slow on formula) | "Timbre v3.0 with audio tags makes the response feel like a real, engaged teacher." |
| 0:30–0:40 | Student says: "Yaar samajh nahi aaya, aur simple batao." Transcript appears. Response shifts to simpler analogy:<br>"Jaise ek solar panel hota hai ghar mein…" | "VaakShaala detects confusion and simplifies — routing to a different explanation path." |
| 0:40–0:55 | Split screen: STT WebSocket transcript (left), TTS audio waveform (right). Overlay round-trip latency: ~1.3s end-to-end. | "Full round-trip under 1.5 seconds. All Gnani APIs — Prisma v3.0 STT, Timbre v3.0 TTS, Voice Cloning." |
| 0:55–1:00 | VaakShaala logo. GitHub link. | "Built for the Great Indian AI Internship Challenge 2026." |

---

## Recording tips (per README notes for the coding agent)

- Use a real speaker (yourself) saying a real school question — **a synthetic demo is explicitly discouraged** by Gnani's rules.
- Show a real Indian language (Hindi/Hinglish/Tamil, etc.) and the codemix transcript.
- Demonstrate the confusion → simplify route and the voice clone.
- Capture the latency overlay (~1.3s) to show the ≤2.5s target is met.

---

## Post-demo submission requirements

- 60-second demo video posted on LinkedIn + X
- Both hashtags: `#GreatIndianAIInternshipChallenge` `#GnaniAI`
- Models listed explicitly in submission:
  - `Prisma v3.0 (STT Realtime WebSocket, indic-auto, codemix format)`
  - `Timbre v3.0 (TTS SSE with audio tags: excited, slow, pauses, whispers)`
  - `Voice Clone Embeddings API + VC SSE`
- Public GitHub repo with this README at root; `.env.example` committed (no real keys)
- Live demo URL in repo description

---

*VaakShaala · Great Indian AI Internship Challenge 2026 · Build Sovereign AI for India*
