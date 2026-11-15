# llm_client.py
# LLM abstraction (Groq / OpenAI / Evon). Groq recommended — fast + free tier.
# Uses strict JSON Schema for models that support it, and JSON mode otherwise.
#
# NOTE: the Groq client is created lazily (inside ask_llm) so it reads
# GROQ_API_KEY at call time — after .env has been loaded by main.py — rather
# than at module import time, which would crash when the key is not yet set.

import os

from groq import AsyncGroq

GPT_OSS_MODELS = frozenset({"openai/gpt-oss-20b", "openai/gpt-oss-120b"})
SEGMENT_TYPES = ("insight", "step", "analogy", "question", "whisper_tip")


def _response_format_for(model: str) -> dict:
    if model.lower() not in GPT_OSS_MODELS:
        return {"type": "json_object"}

    return {
        "type": "json_schema",
        "json_schema": {
            "name": "tutor_response",
            "strict": True,
            "schema": {
                "type": "object",
                "properties": {
                    "explanation": {"type": "string"},
                    "segments": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "type": {
                                    "type": "string",
                                    "enum": list(SEGMENT_TYPES),
                                },
                                "text": {"type": "string"},
                            },
                            "required": ["type", "text"],
                            "additionalProperties": False,
                        },
                    },
                },
                "required": ["explanation", "segments"],
                "additionalProperties": False,
            },
        },
    }


def _get_client() -> AsyncGroq:
    """Build the Groq client from the current environment (called per request)."""
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError(
            "GROQ_API_KEY is not set. Copy .env.example to .env and add your "
            "Groq API key, then restart the backend."
        )
    return AsyncGroq(api_key=api_key)


async def ask_llm(system: str, user: str, model: str | None = None) -> str:
    """
    Call the LLM and return the raw JSON string content.

    Parameters
    ----------
    system : str
        System prompt defining tutor persona, subject, grade, language.
    user : str
        User turn (transcript) plus any context.
    model : str | None
        Override model; defaults to LLM_MODEL env var or llama-3.3-70b-versatile.

    Returns
    -------
    str
        JSON object string produced by the LLM.
    """
    model = model or os.getenv("LLM_MODEL", "llama-3.3-70b-versatile")
    client = _get_client()
    messages = [
        {"role": "system", "content": system},
        {"role": "user", "content": user},
    ]
    response_format = _response_format_for(model)

    if model.lower() in GPT_OSS_MODELS:
        resp = await client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=0.4,
            max_completion_tokens=1200,
            reasoning_effort="low",
            response_format=response_format,
        )
    else:
        resp = await client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=0.4,
            max_completion_tokens=400,
            response_format=response_format,
        )

    content = resp.choices[0].message.content
    if not content:
        raise RuntimeError("Groq returned an empty tutor response.")
    return content
