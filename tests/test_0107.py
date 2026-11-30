"""0.10.7: webhook for Sonarr/Radarr, diagnosis, backup and restore of the settings."""
import asyncio
import io
import json
import zipfile

from fastapi.testclient import TestClient

from app import backup, config, diagnostics, hooks, main, styles

H = {"X-Requested-With": "p5assets"}


def _point(monkeypatch, path):
    path.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(config, "CONFIG_DIR", path)
    monkeypatch.setattr(config, "CONFIG_FILE", path / "config.json")
    monkeypatch.setattr(config, "_config", None)


def _client(tmp_path, monkeypatch):
    _point(monkeypatch, tmp_path)
    return TestClient(main.app)


def test_webhook_needs_the_key_and_ignores_test_events(tmp_path, monkeypatch):
    c = _client(tmp_path, monkeypatch)
    calls = []
    monkeypatch.setattr(hooks, "trigger", lambda ev: calls.append(ev))
    real_sleep = asyncio.sleep
    monkeypatch.setattr(asyncio, "sleep", lambda _s, *a: real_sleep(0))                      # the refusal waits a second: not in a test
    assert c.post("/api/hook/arr?key=whatever", json={}).status_code == 403                # off: nothing works
    info = c.post("/api/webhook", json={"enabled": True}, headers=H).json()
    assert info["enabled"] and info["path"].startswith("/api/hook/arr?key=")
    key = info["path"].split("=")[1]
    assert c.post("/api/hook/arr?key=wrong", json={}).status_code == 403
    assert c.post(f"/api/hook/arr?key={key}", json={"eventType": "Test"}).json() == {"ok": True, "scan": False}
    assert not calls
    assert c.post("/api/hook/arr", json={"eventType": "Download"}, headers={"X-Api-Key": key}).json() == {"ok": True, "scan": True}
    assert calls == ["Download"]
    again = c.post("/api/webhook", json={"enabled": True, "regenerate": True}, headers=H).json()
    assert again["path"] != info["path"] and c.post(f"/api/hook/arr?key={key}", json={}).status_code == 403          # the old key is dead
    assert c.post("/api/webhook", json={"enabled": False}, headers=H).json()["path"] == ""
    assert key not in json.dumps(c.get("/api/state").json())                                  # the key is never part of the settings sent to the browser


def test_webhook_collects_calls_into_one_scan(monkeypatch):
    scans = []

    async def fake_scan():
        scans.append(1)
    monkeypatch.setattr(hooks.scanner, "scan", fake_scan)
    monkeypatch.setattr(hooks, "DELAY", 0.05)

    async def go():
        for _ in range(5):
            hooks.trigger("Download")
        await asyncio.sleep(0.4)
    asyncio.run(go())
    assert len(scans) == 1


def test_backup_has_no_secrets_and_restores_into_a_fresh_config(tmp_path, monkeypatch):
    c = _client(tmp_path, monkeypatch)
    config.update({"plex": {"url": "http://p:32400", "token": "SECRET-TOKEN"}, "apis": {"tmdb": "SECRET-TMDB"}, "scan_interval_minutes": 15,
                   "arr": [{"id": "r1", "kind": "radarr", "name": "R", "url": "http://r", "api_key": "SECRET-ARR", "world": config.get()["worlds"][0]["id"]}]})
    styles.save_preset("Mine", {})
    (tmp_path / "builder" / "abc" / "files").mkdir(parents=True)
    (tmp_path / "builder" / "abc" / "project.json").write_text('{"x": 1}')
    (tmp_path / "builder" / "abc" / "files" / "0123456789abcdef.png").write_bytes(b"png")
    (tmp_path / "builder" / "abc" / "evil.sh").write_text("no")
    raw = c.get("/api/backup").content
    z = zipfile.ZipFile(io.BytesIO(raw))
    assert "SECRET" not in "".join(z.read(n).decode("utf-8", "ignore") for n in z.namelist())
    assert "builder/abc/project.json" in z.namelist() and "builder/abc/evil.sh" not in z.namelist()

    fresh = tmp_path / "fresh"
    _point(monkeypatch, fresh)
    r = c.post("/api/backup/restore", files={"file": ("b.zip", raw)}, headers=H).json()
    assert r["settings"] and r["presets"] == 1 and r["looks"] == 1
    assert config.get()["scan_interval_minutes"] == 15 and "Mine" in styles.load()["presets"]
    assert config.get()["plex"]["token"] == ""                                                # secrets have to be entered again
    assert (fresh / "builder" / "abc" / "files" / "0123456789abcdef.png").read_bytes() == b"png"


def test_restore_refuses_foreign_and_hostile_zips(tmp_path, monkeypatch):
    c = _client(tmp_path, monkeypatch)
    assert c.post("/api/backup/restore", files={"file": ("x.zip", b"not a zip")}, headers=H).status_code == 400
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("config.json", "{}")                                                       # no meta.json: not ours
    assert c.post("/api/backup/restore", files={"file": ("x.zip", buf.getvalue())}, headers=H).status_code == 400
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("meta.json", json.dumps({"format": backup.FORMAT}))
        z.writestr("../evil.json", "{}")
        z.writestr("builder/../../evil/project.json", "{}")
        z.writestr("builder/ok/project.json", "{}")
    r = c.post("/api/backup/restore", files={"file": ("x.zip", buf.getvalue())}, headers=H).json()
    assert r["looks"] == 1 and not (tmp_path.parent / "evil.json").exists() and not (tmp_path / "evil").exists()


def test_diagnostics_reports_unreachable_and_missing_things(tmp_path, monkeypatch):
    _client(tmp_path, monkeypatch)
    config.update({"plex": {"url": "http://127.0.0.1:9", "token": "t"}, "worlds": [{"id": "w1", "name": "HD", "assets_path": str(tmp_path / "nope")}]})
    monkeypatch.setattr(diagnostics, "TIMEOUT", 3)
    checks = asyncio.run(diagnostics.run(lambda wid: ({"id": wid}, [], "")))
    by = {(c["group"], c["label"]): c for c in checks}
    assert by[("connections", "Plex")]["state"] == "bad"
    assert by[("sources", "TMDb")]["state"] == "off"
    assert any(c["group"] == "storage" and c["state"] == "bad" and "nope" in c["detail"] for c in checks)
    assert by[("system", "p5assets")]["state"] == "ok"
