"""0.13.2: the scan plan (one entry per world, state per source) that the status line on the start page shows."""
from app import scanner


def _cfg():
    return {
        "libraries": [{"key": 1, "title": "Filme", "enabled": True, "world": "a"}, {"key": 2, "title": "Serien", "enabled": True, "world": "a"},
                      {"key": 3, "title": "Anime", "enabled": False, "world": "a"}],
        "arr": [{"name": "Sonarr 4K", "kind": "sonarr", "world": "a", "url": "x", "api_key": "k"},
                {"name": "Sonarr HD", "kind": "sonarr", "world": "a", "url": "x", "api_key": "k"},
                {"name": "Radarr", "kind": "radarr", "world": "b", "url": "x", "api_key": "k"}],
    }


def test_plan_lists_only_what_is_set_up():
    cfg = _cfg()
    a = scanner._plan(cfg, {"id": "a", "name": "HD"}, object())
    assert a["state"] == "wait" and [c["kind"] for c in a["cols"]] == ["plex", "sonarr"]
    assert [k["name"] for k in a["cols"][0]["kids"]] == ["Filme", "Serien"]          # disabled libraries are not read
    b = scanner._plan(cfg, {"id": "b", "name": "4K"}, None)
    assert [c["kind"] for c in b["cols"]] == ["radarr"]                              # no Plex connection, no Plex column


def test_mark_sets_column_state_and_count(monkeypatch):
    plan = scanner._plan(_cfg(), {"id": "a", "name": "HD"}, object())
    monkeypatch.setattr(scanner, "_CUR", plan)
    scanner._mark("plex", "1", "ok", 10)
    plex = plan["cols"][0]
    assert plex["state"] == "run" and plex["count"] is None                         # one library is still running
    scanner._mark("plex", "2", "ok", 5)
    assert plex["state"] == "ok" and plex["count"] == 15
    scanner._mark("sonarr", "sonarr:Sonarr 4K", "ok", 3)
    scanner._mark("sonarr", "sonarr:Sonarr HD", "fail")
    assert plan["cols"][1]["state"] == "fail"                                        # one failing instance marks the column
