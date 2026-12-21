"""0.11.1: the search also finds a title by its original title or its Sonarr/Radarr folder (usually English); ThePosterDB term shared by all places."""
from __future__ import annotations

import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import main, scanner

ROOT = Path(__file__).resolve().parent.parent


def _prepared(i, title, **kw):
    it = {"id": f"w:{i}", "world": "hd", "title": title, "year": 2020, "type": "movie", "folder": f"{title} (2020)", "original_title": "",
          "library_title": "Filme", "sources": ["Plex"], "updated": 0, "dupes": [], "seasons": [], "ids": {}, "missing": False, "missing_plex": False,
          "in_plex": True, "slots": {"poster": {"exists": True}}}
    it.update(kw)
    scanner._prep(it)
    return it


@pytest.fixture()
def client(monkeypatch):
    items = [_prepared(1, "Der Herr der Ringe", arr_folders=["The Lord of the Rings (2001) {imdb-tt0120737}"]),
             _prepared(2, "Parasit", original_title="기생충"),
             _prepared(3, "Alpha")]
    monkeypatch.setitem(scanner.STATE, "items", items)
    monkeypatch.setattr(main, "_world", lambda w=None: {"id": "hd", "name": "HD", "assets_path": "/nonexistent"})
    return TestClient(main.app)


def _found(c, q):
    r = c.get("/api/items", params={"world": "hd", "q": q})
    assert r.status_code == 200
    return {i["title"]: i.get("also") for i in r.json()["items"]}


def test_search_finds_by_plex_title_without_note(client):
    assert _found(client, "herr der") == {"Der Herr der Ringe": None}


def test_search_finds_by_arr_folder_and_says_so(client):
    assert _found(client, "lord of the rings") == {"Der Herr der Ringe": "The Lord of the Rings"}
    assert _found(client, "lord of the rings 2001")["Der Herr der Ringe"]           # still works through the folder text


def test_search_finds_by_original_title(client):
    assert _found(client, "기생충") == {"Parasit": "기생충"}


def test_search_without_hit_and_slot_search(client):
    assert _found(client, "zzz") == {}
    r = client.get("/api/slots", params={"world": "hd", "q": "lord of the rings"})
    assert [x["title"] for x in r.json()] == ["Der Herr der Ringe"]


def test_posterdb_term_is_shared():
    js = (ROOT / "app/static/app.js").read_text("utf-8")
    assert "const tpdbTerm" in js
    assert len(re.findall(r"tpdbTerm\(it\)", js)) >= 1
    assert "term = `${it.title}${it.year" not in js          # the "Coming soon" card no longer builds its own term from the Plex title


def test_prepare_sets_everything_the_list_needs(client):
    it = _prepared(9, "Beta", folder="Beta (2020) {edition-Coming Soon}")
    assert it["letter"] == "B" and it["coming_soon"] is True and it["_nt"] == "beta"
    r = client.get("/api/items", params={"world": "hd"})          # without a search text: the A-Z counts come from "letter"
    assert r.status_code == 200 and r.json()["letters"]


def test_year_search_shows_no_note_when_the_name_is_the_same(client):
    assert _found(client, "alpha 2020") == {"Alpha": None}
