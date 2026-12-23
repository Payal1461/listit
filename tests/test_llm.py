import httpx
import pytest

from app.services.llm import GeminiClient, LLMError


def make_response(status, text=""):
    body = {"candidates": [{"content": {"parts": [{"text": text}]}}]} if status == 200 else {"error": "x"}
    return httpx.Response(status, json=body, request=httpx.Request("POST", "http://test"))


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setattr("app.services.llm.time.sleep", lambda s: None)  # don't really wait
    return GeminiClient("key", "model")


def test_retries_when_google_is_busy(client, monkeypatch):
    replies = [make_response(503), make_response(503), make_response(200, '{"ok": 1}')]
    monkeypatch.setattr(httpx, "post", lambda *a, **k: replies.pop(0))
    assert client.complete_json("s", "u") == '{"ok": 1}'
    assert replies == []


def test_gives_up_after_max_tries(client, monkeypatch):
    calls = []
    monkeypatch.setattr(httpx, "post", lambda *a, **k: calls.append(1) or make_response(503))
    with pytest.raises(LLMError):
        client.complete_json("s", "u")
    assert len(calls) == GeminiClient.MAX_TRIES


def test_does_not_retry_a_bad_key(client, monkeypatch):
    calls = []
    monkeypatch.setattr(httpx, "post", lambda *a, **k: calls.append(1) or make_response(403))
    with pytest.raises(LLMError):
        client.complete_json("s", "u")
    assert len(calls) == 1


def test_missing_key_is_reported():
    with pytest.raises(LLMError):
        GeminiClient("", "model")
