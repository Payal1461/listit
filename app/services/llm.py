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
    MAX_TRIES = 3
    RETRY_WAIT = 1  # seconds; a person is waiting. Evaluation runs can raise this.

    def __init__(self, api_key: str, model: str, timeout: float = 15.0):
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

        # Temporary problems (rate limit, Google busy) are retried a few times
        retry_codes = {429, 500, 502, 503, 504}
        r = None
        for attempt in range(self.MAX_TRIES):
            try:
                r = httpx.post(url, json=body, headers=headers, timeout=self.timeout)
            except httpx.HTTPError as e:
                if attempt == self.MAX_TRIES - 1:
                    raise LLMError(f"Could not reach the AI service: {e}") from e
            else:
                if r.status_code == 200:
                    break
                if r.status_code not in retry_codes or attempt == self.MAX_TRIES - 1:
                    raise LLMError(f"AI service error {r.status_code}: {r.text[:300]}")
            time.sleep(self.RETRY_WAIT * (attempt + 1))

        try:
            return r.json()["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError, ValueError) as e:
            raise LLMError("The AI service returned an unexpected reply.") from e


def get_llm() -> LLMClient:
    """FastAPI dependency. Tests replace this with a fake."""
    if config.LLM_PROVIDER == "gemini":
        return GeminiClient(config.GEMINI_API_KEY, config.GEMINI_MODEL)
    raise LLMError(f"Unknown LLM_PROVIDER: {config.LLM_PROVIDER}")
