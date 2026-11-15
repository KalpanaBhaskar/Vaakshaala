import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from llm_client import ask_llm


class LLMClientTests(unittest.IsolatedAsyncioTestCase):
    async def test_gpt_oss_uses_strict_tutor_response_schema(self):
        create = AsyncMock(
            return_value=SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            content='{"explanation":"Answer","segments":[]}'
                        )
                    )
                ]
            )
        )
        client = SimpleNamespace(
            chat=SimpleNamespace(completions=SimpleNamespace(create=create))
        )

        with patch("llm_client._get_client", return_value=client):
            result = await ask_llm("system", "user", "openai/gpt-oss-120b")

        self.assertIn('"explanation"', result)
        request = create.await_args.kwargs
        self.assertEqual(request["model"], "openai/gpt-oss-120b")
        self.assertEqual(request["reasoning_effort"], "low")
        self.assertEqual(request["max_completion_tokens"], 1200)
        self.assertEqual(request["response_format"]["type"], "json_schema")
        schema = request["response_format"]["json_schema"]
        self.assertTrue(schema["strict"])
        self.assertEqual(
            schema["schema"]["required"], ["explanation", "segments"]
        )

    async def test_other_models_keep_json_object_mode(self):
        create = AsyncMock(
            return_value=SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content="{}"))]
            )
        )
        client = SimpleNamespace(
            chat=SimpleNamespace(completions=SimpleNamespace(create=create))
        )

        with patch("llm_client._get_client", return_value=client):
            await ask_llm("system", "user", "llama-3.3-70b-versatile")

        request = create.await_args.kwargs
        self.assertEqual(request["response_format"], {"type": "json_object"})
        self.assertNotIn("reasoning_effort", request)
        self.assertEqual(request["max_completion_tokens"], 400)

    async def test_empty_model_response_is_reported(self):
        create = AsyncMock(
            return_value=SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=""))]
            )
        )
        client = SimpleNamespace(
            chat=SimpleNamespace(completions=SimpleNamespace(create=create))
        )

        with patch("llm_client._get_client", return_value=client):
            with self.assertRaisesRegex(RuntimeError, "empty tutor response"):
                await ask_llm("system", "user", "openai/gpt-oss-120b")
