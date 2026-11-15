# tts_client.py
# Module 4 — Calls Gnani Timbre v3.0 Streaming SSE endpoint.
# Yields audio chunks as they arrive (progressive streaming).
#
# Endpoint (default):  POST https://api.vachana.ai/api/v1/tts/sse
# Endpoint (voice clone): POST https://api.vachana.ai/api/v1/tts/voice-clone/sse

import os
from typing import Optional

import httpx

# Language-matched default voices (auto-selected by detected_language_code).
VOICES_BY_LANG = {
    "hi-IN": "Shivani",
    "ta-IN": "Priya",
    "te-IN": "Kavya",
    "kn-IN": "Deepa",
    "bn-IN": "Riya",
    "en-IN": "Avinash",
    "mr-IN": "Priya",
    "gu-IN": "Shivani",
    "pa-IN": "Avinash",
    "ml-IN": "Kavya",
}

DEFAULT_VOICE = "Shivani"

AUDIO_CONFIG = {
    "sample_rate": 24000,
    "encoding": "linear_pcm",
    "container": "wav",
}


async def stream_tts(
    tagged_text: str,
    language: str,
    voice_embedding: Optional[dict] = None,
):
    """
    Stream TTS audio from Gnani Timbre v3.0 SSE.

    Parameters
    ----------
    tagged_text : str
        Explanation text with injected Timbre v3.0 audio tags
        (<excited>, <slow>, <pauses>, <whispers>).
    language : str
        detected_language_code from STT (e.g. "hi-IN", "ta-IN").
    voice_embedding : dict | None
        If provided (voice clone active), use VC SSE with speaker_embedding
        instead of the language-matched voice name.

    Yields
    ------
    bytes
        Raw WAV/PCM audio chunks as they arrive from the SSE stream.
    """
    headers = {
        "Content-Type": "application/json",
        "X-API-Key-ID": os.getenv("GNANI_API_KEY"),
    }

    if voice_embedding:
        endpoint = "https://api.vachana.ai/api/v1/tts/voice-clone/sse"
        payload = {
            "text": tagged_text,
            "speaker_embedding": voice_embedding,
            "model": "timbre-v3.0",
            "language": language,
            "audio_config": dict(AUDIO_CONFIG),
        }
    else:
        endpoint = "https://api.vachana.ai/api/v1/tts/sse"
        payload = {
            "text": tagged_text,
            "voice": VOICES_BY_LANG.get(language, DEFAULT_VOICE),
            "model": "timbre-v3.0",
            "language": language,
            "audio_config": dict(AUDIO_CONFIG),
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
            resp.raise_for_status()
            async for chunk in resp.aiter_bytes(chunk_size=4096):
                if chunk:
                    yield chunk
