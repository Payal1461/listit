"""The India map on the home page."""
import re
from pathlib import Path

STATIC = Path(__file__).resolve().parent.parent / "app" / "static"
SVG = (STATIC / "india-map.svg").read_text(encoding="utf-8")
HOME = (STATIC / "home.html").read_text(encoding="utf-8")


def map_codes() -> set[str]:
    return set(re.findall(r'<path class="state" data-s="([A-Z]{2})"', SVG))


def test_map_has_all_36_states_and_union_territories():
    assert len(map_codes()) == 36
    assert {"LA", "JK", "TS", "DH"} <= map_codes()  # Ladakh, J&K, Telangana, merged Dadra/Daman


def test_every_state_has_an_english_and_hindi_name():
    names = dict(re.findall(r'\b([A-Z]{2}):\["([^"]+)","[^"]+"\]', HOME))
    hindi = re.findall(r'\b[A-Z]{2}:\["[^"]+","([^"]+)"\]', HOME)
    assert set(names) >= map_codes()
    assert all(re.search(r"[\u0900-\u097F]", h) for h in hindi)


def test_highlighted_states_exist_on_the_map():
    stats = re.search(r"const BIG = \{(.*?)\};", HOME, re.S).group(1)
    stats += re.search(r"women: \{(.*?)\}\};", HOME, re.S).group(1)
    used = set(re.findall(r"\b([A-Z]{2}):\[", stats))
    assert used == {"UP", "WB", "MH", "TN", "BR", "TS", "MN", "UK"}
    assert used <= map_codes()


def test_old_tile_grid_is_gone():
    assert 'class="tile' not in HOME and "tile map" not in HOME.lower()


def test_map_file_is_safe_to_insert_into_the_page():
    lowered = SVG.lower()
    for bad in ("<script", "onload", "onclick", "foreignobject", "javascript:", "<style", "href="):
        assert bad not in lowered
    assert len(SVG) < 150_000  # keeps the page fast


def test_map_is_served(client):
    r = client.get("/static/india-map.svg")
    assert r.status_code == 200 and "svg" in r.headers["content-type"]
    assert client.get("/").status_code == 200
