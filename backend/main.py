# main.py
# Module 5 — FastAPI app, WebSocket hub.
# Orchestrates all pipeline modules per session:
#   STT (Prisma v3.0) → Confusion Detector → LLM → TagInjector → TTS (Timbre v3.0 / VC)

import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from gnani.stt import StreamErrorEvent, StreamProcessingEvent, StreamTranscriptEvent

from session import SessionManager
from stt_client import PrismaV3Client
from agent_brain import build_prompt
from tag_injector import inject_tags, segments_match_explanation
from tts_client import stream_tts
from llm_client import ask_llm
from vc_client import generate_embedding

from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

app = FastAPI(title="VaakShaala — AI Voice Tutor Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory session store: session_id -> SessionManager
sessions: dict[str, SessionManager] = {}


@app.get("/", include_in_schema=False)
async def frontend():
    return RedirectResponse(os.getenv("FRONTEND_URL", "http://localhost:5173"))


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.websocket("/ws/session")
async def tutor_session(ws: WebSocket):
    """
    WebSocket endpoint for a full tutor turn.

    Client flow:
      1. Send init JSON { subject, grade, language?, voice_embedding? }
      2. Server replies { type: "ready" }
      3. Client streams PCM audio frames as binary messages
      4. Server streams back:
         - { type: "caption", text, lang }        (live partial transcript)
         - { type: "explanation", text, mode }    (LLM answer text)
         - { type: "audio_start" }
         - <binary audio chunks>                  (streaming TTS, base64-safe bytes)
         - { type: "audio_end" }
    """
    await ws.accept()
    session = None

    try:
        # --- 1. Receive setup message first ---
        init = json.loads(await ws.receive_text())
        session = SessionManager(
            subject=init["subject"],
            grade=int(init["grade"]),
            voice_embedding=init.get("voice_embedding"),
        )
        # Detect language preference override if provided
        if init.get("language"):
            session.detected_language = init["language"]
        sessions[id(session)] = session

        await ws.send_json({"type": "ready"})

        # --- 2. Create STT client (Prisma v3.0 WebSocket) ---
        stt = PrismaV3Client(
            api_key=os.getenv("GNANI_API_KEY"),
            keyterms=session.get_keyterms(),
        )

        # --- 3. Main loop: receive audio + process transcripts concurrently ---
        async def receive_audio():
            first_frame = True
            async for msg in ws.iter_bytes():
                if first_frame:
                    logger.info("Tutor audio received | first frame bytes=%d", len(msg))
                    first_frame = False
                await stt.send_audio(msg)
            await stt.send_audio(None)  # sentinel to close producer

        async def process_transcripts():
            async for event in stt:
                if isinstance(event, StreamProcessingEvent):
                    logger.info("Gnani STT is processing a completed speech segment")
                    continue

                if isinstance(event, StreamErrorEvent):
                    raise RuntimeError(f"Gnani STT error: {event.message}")

                if not isinstance(event, StreamTranscriptEvent):
                    continue

                transcript = event.text
                lang = getattr(event, "detected_language_code", None) or "hi-IN"
                session.detected_language = lang
                session.increment_turn()
                logger.info(
                    "Gnani STT transcript received | language=%s | characters=%d",
                    lang,
                    len(transcript),
                )

                # Send live caption to frontend
                await ws.send_json(
                    {"type": "caption", "text": transcript, "lang": lang}
                )

                # Build LLM prompt (explain vs simplify routing)
                prompt = build_prompt(transcript, session)
                llm_response = await ask_llm(prompt["system"], prompt["user"])
                data = json.loads(llm_response)

                session.last_explanation = data["explanation"]

                # Inject Timbre v3.0 audio tags
                if segments_match_explanation(data["segments"], data["explanation"]):
                    tagged_text = inject_tags(data["segments"])
                else:
                    logger.warning(
                        "TTS segments did not match the displayed explanation; "
                        "sending the complete explanation without tags"
                    )
                    tagged_text = data["explanation"]

                # Send explanation text to frontend
                await ws.send_json(
                    {
                        "type": "explanation",
                        "text": data["explanation"],
                        "mode": prompt["mode"],
                        "lang": lang,
                    }
                )

                # Stream TTS back as binary audio chunks
                await ws.send_json({"type": "audio_start"})
                async for audio_chunk in stream_tts(
                    tagged_text, lang, session.voice_embedding
                ):
                    await ws.send_bytes(audio_chunk)
                await ws.send_json({"type": "audio_end"})

        tasks = [
            asyncio.create_task(receive_audio()),
            asyncio.create_task(process_transcripts()),
        ]
        try:
            await asyncio.gather(*tasks)
        finally:
            for task in tasks:
                if not task.done():
                    task.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)

    except WebSocketDisconnect:
        pass
    except Exception as exc:  # noqa: BLE001 — report unexpected session failures
        logger.exception("Tutor WebSocket session failed")
        try:
            await ws.send_json({"type": "error", "message": str(exc)})
        except (OSError, RuntimeError, WebSocketDisconnect):
            logger.debug("Could not send the session error over a closed WebSocket")
    finally:
        if session is not None:
            sessions.pop(id(session), None)


@app.post("/api/setup/clone")
@app.post("/setup/clone", include_in_schema=False)
async def upload_voice_clone(audio: UploadFile = File(...)):
    """
    Voice Clone setup: upload teacher reference audio (5–30s WAV/MP3).
    Backend calls Gnani VC Embeddings API and returns speaker_embedding.
    """
    audio_bytes = await audio.read()
    result = await generate_embedding(audio_bytes)
    return {"speaker_embedding": result}
