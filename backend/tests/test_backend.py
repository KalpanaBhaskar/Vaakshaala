import asyncio
import os
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
from gnani.stt import StreamErrorEvent, StreamProcessingEvent, StreamTranscriptEvent

from main import app, sessions
from session import SessionManager
from stt_client import PrismaV3Client


class BackendRouteTests(unittest.TestCase):
    def test_root_redirects_to_frontend(self):
        with patch.dict(os.environ, {"FRONTEND_URL": "http://localhost:5173"}):
            with TestClient(app) as client:
                response = client.get("/", follow_redirects=False)

        self.assertEqual(response.status_code, 307)
        self.assertEqual(response.headers["location"], "http://localhost:5173")

    def test_voice_clone_accepts_frontend_and_legacy_paths(self):
        with TestClient(app) as client:
            with patch(
                "main.generate_embedding",
                new=AsyncMock(return_value={"vector": [0.1]}),
            ):
                for path in ("/api/setup/clone", "/setup/clone"):
                    with self.subTest(path=path):
                        response = client.post(
                            path,
                            files={"audio": ("reference.wav", b"audio", "audio/wav")},
                        )

                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(
                        response.json(), {"speaker_embedding": {"vector": [0.1]}}
                    )

    def test_voice_clone_requires_audio_file(self):
        with TestClient(app) as client:
            response = client.post("/api/setup/clone")

        self.assertEqual(response.status_code, 422)

    def test_websocket_disconnect_cleans_up_session(self):
        class BlockingSTT:
            async def send_audio(self, _chunk):
                return None

            def __aiter__(self):
                async def wait_for_transcript():
                    await asyncio.Event().wait()
                    yield None

                return wait_for_transcript()

        with TestClient(app) as client:
            with patch("main.PrismaV3Client", return_value=BlockingSTT()):
                with client.websocket_connect("/ws/session") as websocket:
                    websocket.send_json({"subject": "science", "grade": 9})
                    self.assertEqual(websocket.receive_json(), {"type": "ready"})

        self.assertEqual(sessions, {})

    def test_websocket_processes_gnani_transcript_dataclass(self):
        class TranscriptSTT:
            async def send_audio(self, _chunk):
                return None

            def __aiter__(self):
                async def events():
                    yield StreamProcessingEvent(timestamp="", raw={})
                    yield StreamTranscriptEvent(
                        text="What is photosynthesis?",
                        audio_duration_ms=1000,
                        segment_id="segment-1",
                        segment_index="1",
                        latency=100,
                        timestamp="",
                        raw={},
                        detected_language_code="en-IN",
                    )

                return events()

        tts_inputs = []

        async def fake_stream_tts(text, *_args):
            tts_inputs.append(text)
            yield b"audio"

        llm_response = (
            '{"explanation":"Plants make food using light. This process is photosynthesis.",'
            '"segments":[{"type":"analogy","text":"Plants make food using light."}]}'
        )
        with TestClient(app) as client:
            with (
                patch("main.PrismaV3Client", return_value=TranscriptSTT()),
                patch("main.ask_llm", new=AsyncMock(return_value=llm_response)),
                patch("main.stream_tts", new=fake_stream_tts),
            ):
                with client.websocket_connect("/ws/session") as websocket:
                    websocket.send_json({"subject": "science", "grade": 9})
                    self.assertEqual(websocket.receive_json(), {"type": "ready"})
                    self.assertEqual(
                        websocket.receive_json(),
                        {
                            "type": "caption",
                            "text": "What is photosynthesis?",
                            "lang": "en-IN",
                        },
                    )
                    self.assertEqual(
                        websocket.receive_json()["type"], "explanation"
                    )
                    self.assertEqual(websocket.receive_json(), {"type": "audio_start"})
                    self.assertEqual(websocket.receive_bytes(), b"audio")
                    self.assertEqual(websocket.receive_json(), {"type": "audio_end"})

        self.assertEqual(
            tts_inputs,
            ["Plants make food using light. This process is photosynthesis."],
        )
        self.assertEqual(sessions, {})

    def test_websocket_surfaces_gnani_stream_errors(self):
        class ErrorSTT:
            async def send_audio(self, _chunk):
                return None

            def __aiter__(self):
                async def events():
                    yield StreamErrorEvent(
                        message="invalid audio format", timestamp="", raw={}
                    )

                return events()

        with TestClient(app) as client:
            with patch("main.PrismaV3Client", return_value=ErrorSTT()):
                with client.websocket_connect("/ws/session") as websocket:
                    websocket.send_json({"subject": "science", "grade": 9})
                    self.assertEqual(websocket.receive_json(), {"type": "ready"})
                    error = websocket.receive_json()

        self.assertEqual(error["type"], "error")
        self.assertIn("invalid audio format", error["message"])


class SessionManagerTests(unittest.TestCase):
    def test_keyterms_load_independent_of_working_directory(self):
        repository_root = Path(__file__).resolve().parents[2]
        original_directory = Path.cwd()
        try:
            os.chdir(repository_root)
            session = SessionManager(subject="science", grade=9)
            self.assertIn("photosynthesis", session.get_keyterms())
        finally:
            os.chdir(original_directory)


class STTClientTests(unittest.IsolatedAsyncioTestCase):
    async def test_keyterms_are_passed_using_sdk_keyword_name(self):
        class IdleStream:
            async def __aenter__(self):
                return self

            async def __aexit__(self, *_args):
                return None

            def __aiter__(self):
                return self

            async def __anext__(self):
                raise StopAsyncIteration

            async def send_audio(self, _chunk):
                return None

        keyterms = ["photosynthesis"]
        client = PrismaV3Client(api_key="test-key", keyterms=keyterms)
        await client.send_audio(None)

        with patch("stt_client.GnaniSTTStreamClient", return_value=IdleStream()) as sdk:
            async for _event in client:
                pass

        self.assertEqual(sdk.call_args.kwargs["keywords"], keyterms)
