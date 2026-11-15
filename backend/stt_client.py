# stt_client.py
# Module 1 — Wraps Gnani Prisma v3.0 Realtime STT WebSocket.
# Accepts an async audio queue, yields transcript events.
#
# Endpoint: wss://api.vachana.ai/stt/v3/stream
# Model: prisma-v3.0 | lang_code: indic-auto | format: codemix | sample_rate: 16000

import asyncio
import json
import os
import random
from typing import AsyncIterator

from gnani.stt import GnaniSTTStreamClient


class PrismaV3Client:
    """
    Usage:
        async for event in PrismaV3Client(api_key, subject_keyterms):
            if event.type == "transcript":
                yield event.text, event.detected_language_code
    """

    def __init__(self, api_key: str, keyterms: list[str] | None = None):
        self.api_key = api_key
        self.keyterms = keyterms or []
        self._audio_q: asyncio.Queue = asyncio.Queue()

    async def send_audio(self, chunk: bytes | None) -> None:
        """Push an audio chunk (bytes) or None sentinel into the queue."""
        await self._audio_q.put(chunk)

    async def __aiter__(self) -> AsyncIterator:
        max_retries = 5
        attempt = 0
        while attempt <= max_retries:
            try:
                async with GnaniSTTStreamClient(
                    api_key=self.api_key,
                    language_code="indic-auto",
                    model="prisma-v3.0",
                    format="codemix",
                    sample_rate=16000,
                    keywords=self.keyterms,
                ) as stream:
                    producer = asyncio.create_task(self._produce(stream))
                    async for event in stream:
                        yield event
                    await producer
                return  # stream closed cleanly — exit retry loop
            except Exception as exc:  # includes StreamClosedError / network drop
                attempt += 1
                if attempt > max_retries:
                    raise
                backoff = min(16, 2 ** (attempt - 1)) + random.uniform(0, 0.2)
                # Reconnect with exponential backoff (max 5 retries)
                await asyncio.sleep(backoff)

    async def _produce(self, stream) -> None:
        """
        Drain the audio queue and stream frames to Gnani at real-time cadence.

        FRAME = 1024 bytes (~64ms of PCM 16-bit 16kHz mono).
        asyncio.sleep(0.032) between frames is non-negotiable — bursting
        degrades VAD and breaks transcription.
        """
        FRAME = 1024
        interval = 0.032  # 32ms @ 16kHz — real-time cadence
        buf = bytearray()
        while True:
            chunk = await self._audio_q.get()
            if chunk is None:  # sentinel — end of audio
                break
            buf.extend(chunk)
            while len(buf) >= FRAME:
                await stream.send_audio(bytes(buf[:FRAME]))
                buf = buf[FRAME:]
                await asyncio.sleep(interval)
