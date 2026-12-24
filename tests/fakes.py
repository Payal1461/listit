"""A pretend AI for tests: returns pre-written replies and records what it was sent."""
import json

from app.services.llm import LLMError


class FakeLLM:
    def __init__(self, *replies):
        self.replies = list(replies)
        self.sent: list[tuple[str, str]] = []

    def complete_json(self, system, user):
        self.sent.append((system, user))
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply if isinstance(reply, str) else json.dumps(reply)


class DownLLM:
    """An AI that is unavailable."""

    def complete_json(self, system, user):
        raise LLMError("AI is down")
