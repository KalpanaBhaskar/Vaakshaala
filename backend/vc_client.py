# vc_client.py
# Voice Clone Embeddings + VC SSE inference.
#
# Endpoint 1: POST https://api.vachana.ai/api/v1/tts/voice-clone/embeddings
#   Upload teacher audio (5–30s WAV) → receive speaker_embedding JSON.
# Endpoint 2: POST https://api.vachana.ai/api/v1/tts/voice-clone/inference
#   (or VC SSE: …/tts/voice-clone/sse) — pass speaker_embedding instead of voice.

import httpx
import os

EMBEDDINGS_ENDPOINT = "https://api.vachana.ai/api/v1/tts/voice-clone/embeddings"
INFERENCE_ENDPOINT = "https://api.vachana.ai/api/v1/tts/voice-clone/inference"


async def generate_embedding(audio_bytes: bytes) -> dict:
    """
    POST teacher reference audio to Gnani VC Embeddings API.

    Parameters
    ----------
    audio_bytes : bytes
        WAV audio (5–30 seconds) of the teacher's voice.

    Returns
    -------
    dict
        The speaker_embedding (cached in SessionManager and reused for TTS).
    """
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            EMBEDDINGS_ENDPOINT,
            headers={"X-API-Key-ID": os.getenv("GNANI_API_KEY")},
            files={"audio_file": ("reference.wav", audio_bytes, "audio/wav")},
        )
    resp.raise_for_status()
    data = resp.json()
    # Gnani returns the embedding under data.voice_clone_embedding
    return data["data"]["voice_clone_embedding"]


async def synthesize_with_clone(
    text: str,
    language: str,
    speaker_embedding: dict,
):
    """
    Call Gnani VC inference with a speaker embedding (teacher's cloned voice).

    Falls back behaviour: if the embeddings-based path is unavailable, callers
    should fall back to tts_client.stream_tts with a language-matched voice.
    """
    headers = {
        "Content-Type": "application/json",
        "X-API-Key-ID": os.getenv("GNANI_API_KEY"),
    }
    payload = {
        "text": text,
        "speaker_embedding": speaker_embedding,
        "model": "timbre-v3.0",
        "language": language,
        "audio_config": {
            "sample_rate": 24000,
            "encoding": "linear_pcm",
            "container": "wav",
        },
    }
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            INFERENCE_ENDPOINT, json=payload, headers=headers, timeout=60
        )
    resp.raise_for_status()
    return resp.content
