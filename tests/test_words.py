import json

from app.main import app
from app.routers.parse import llm_dependency
from tests.fakes import FakeLLM


def ask(client, script, words, reply):
    app.dependency_overrides[llm_dependency] = lambda: FakeLLM(reply)
    return client.post("/words", json={"script": script, "words": words})


def test_words_are_rewritten(client):
    r = ask(client, "latin", ["रोहित", "कपकेक्स"], json.dumps({"words": ["Rohit", "cupcakes"]}))
    assert r.json() == {"words": {"रोहित": "Rohit", "कपकेक्स": "cupcakes"}}


def test_changed_number_or_wrong_script_is_dropped(client):
    r = ask(client, "latin", ["केक 1 किलो", "रोहित", "इमरान"],
            json.dumps({"words": ["cake 2 kg", "रोहित", "Imran"]}))
    assert r.json() == {"words": {"इमरान": "Imran"}}


def test_bad_reply_is_an_error(client):
    assert ask(client, "devanagari", ["Priya"], "not json").status_code == 502
    assert ask(client, "devanagari", ["Priya"], json.dumps({"words": []})).status_code == 502
