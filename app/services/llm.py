"""Thin wrapper around the language-model provider.

The rest of the app only calls `complete_json(system, user)`, so switching provider
means writing one new class here and changing LLM_PROVIDER.
"""
import time
from typing import Protocol

import httpx

from app import config


class LLMError(Exception):
    """The AI provider failed (network, quota, bad key, ...)."""


class LLMClient(Protocol):
    def complete_json(self, system: str, user: str) -> str:
        """Return the model's reply as a JSON string."""


class GeminiClient:
    BASE = "https://generativelanguage.googleapis.com/v1beta/models"

    def __init__(self, api_key: str, model: str, timeout: float = 30.0):
        if not api_key:
            raise LLMError("GEMINI_API_KEY is not set. Add it to your .env file.")
        self.api_key = api_key
        self.model = model
        self.timeout = timeout

    def complete_json(self, system: str, user: str) -> str:
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": {"temperature": 0, "responseMimeType": "application/json"},
        }
        headers = {"x-goog-api-key": self.api_key, "Content-Type": "application/json"}
        url = f"{self.BASE}/{self.model}:generateContent"

        for attempt in range(2):
            try:
                r = httpx.post(url, json=body, headers=headers, timeout=self.timeout)
            except httpx.HTTPError as e:
                raise LLMError(f"Could not reach the AI service: {e}") from e

            if r.status_code == 429 and attempt == 0:
                time.sleep(20)  # per-minute limit on the free tier: wait, then retry once
                continue
            if r.status_code != 200:
                raise LLMError(f"AI service error {r.status_code}: {r.text[:300]}")
            break

        try:
            return r.json()["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError, ValueError) as e:
            raise LLMError("The AI service returned an unexpected reply.") from e


def get_llm() -> LLMClient:
    """FastAPI dependency. Tests replace this with a fake."""
    if config.LLM_PROVIDER == "gemini":
        return GeminiClient(config.GEMINI_API_KEY, config.GEMINI_MODEL)
    raise LLMError(f"Unknown LLM_PROVIDER: {config.LLM_PROVIDER}")
