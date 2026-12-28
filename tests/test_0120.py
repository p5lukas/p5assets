"""0.12.0: image editor – geometry and blending of the fill, the job API, model files (the real ONNX models only run when they are present)."""
from __future__ import annotations

import io
import os
import time
from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app import config, imgedit, inpaint, main

ROOT = Path(__file__).resolve().parent.parent


def _png(arr: np.ndarray) -> bytes:
    b = io.BytesIO()
    Image.fromarray(arr).save(b, "PNG")
    return b.getvalue()


def _photo(h=300, w=400):
    y, x = np.mgrid[0:h, 0:w]
    return np.stack([x * 255 // w, y * 255 // h, (x + y) * 255 // (w + h)], -1).astype(np.uint8)


@pytest.fixture()
def fake_engine(monkeypatch, tmp_path):
    """The engines paint the hole white; no model needed."""
    monkeypatch.setattr(config, "CONFIG_DIR", tmp_path)
    monkeypatch.setattr(inpaint, "_session", lambda m: object())
    monkeypatch.setattr(inpaint, "model_ready", lambda m: True)
    calls = []

    def fake(crop, hole, sub):
        calls.append(crop.shape)
        sub(0.5)
        return np.where(hole[..., None], 255, crop).astype(np.uint8)
    monkeypatch.setitem(inpaint._RUN, "lama", fake)
    return calls


def test_grow_and_groups():
    m = np.zeros((200, 300), bool)
    m[20:30, 20:60] = True
    m[40:50, 20:60] = True            # close to the first: one group
    m[150:160, 200:230] = True        # far away: its own group
    g = inpaint.groups(m)
    assert len(g) == 2 and g[0][:2] == (20, 20) and g[1] == (200, 150, 230, 160)
    assert inpaint.grow_mask(m, 3).sum() > m.sum() and (inpaint.grow_mask(m, 0) == m).all()


def test_expand_stays_inside_and_has_minimum():
    x0, y0, x1, y1 = inpaint._expand((10, 10, 40, 30), 50, (400, 300), 384)
    assert x0 == 0 and y0 == 0 and x1 <= 400 and y1 <= 300 and (x1 - x0) >= 300


def test_fill_changes_only_the_marks(fake_engine):
    rgb = _photo()
    mask = np.zeros(rgb.shape[:2], bool)
    mask[100:140, 150:260] = True
    out = inpaint.fill("lama", rgb, mask, grow=4)
    grown = inpaint.grow_mask(mask, 4)
    assert (out[grown] > 250).all()
    far = ~inpaint.grow_mask(mask, 12)
    assert (out[far] == rgb[far]).all()
    assert fake_engine, "engine was called"


def test_grain_is_matched_to_the_surroundings(monkeypatch, tmp_path):
    """A smooth fill in a grainy picture gets noise of about the same strength again."""
    monkeypatch.setattr(config, "CONFIG_DIR", tmp_path)
    monkeypatch.setattr(inpaint, "_session", lambda m: object())
    rng = np.random.default_rng(1)
    rgb = np.clip(_photo(300, 400).astype(np.float32) + rng.normal(0, 7, (300, 400, 1)), 0, 255).astype(np.uint8)
    mask = np.zeros(rgb.shape[:2], bool)
    mask[100:180, 120:300] = True
    monkeypatch.setitem(inpaint._RUN, "lama", lambda crop, hole, sub: cv2.GaussianBlur(crop, (0, 0), 6))      # a smooth "fill"

    def spread(img, m):
        g = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY).astype(np.float32)
        return inpaint._mad((g - cv2.GaussianBlur(g, (0, 0), 1.5))[m])
    inner = cv2.erode(mask.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    smooth = inpaint.fill("lama", rgb, mask, grow=0, grain=False)
    grainy = inpaint.fill("lama", rgb, mask, grow=0, grain=True)
    assert spread(smooth, inner) < 2 < spread(grainy, inner) and abs(spread(grainy, inner) - spread(rgb, ~inpaint.grow_mask(mask, 30))) < 2.5
    assert (grainy[~inpaint.grow_mask(mask, 4)] == rgb[~inpaint.grow_mask(mask, 4)]).all()


def test_fill_without_marks_returns_the_picture(fake_engine):
    rgb = _photo()
    assert (inpaint.fill("lama", rgb, np.zeros(rgb.shape[:2], bool)) == rgb).all() and not fake_engine


def test_fill_can_be_cancelled(fake_engine):
    rgb = _photo()
    mask = np.zeros(rgb.shape[:2], bool)
    mask[10:20, 10:20] = True
    with pytest.raises(inpaint.Cancelled):
        inpaint.fill("lama", rgb, mask, cancelled=lambda: True)


def _wait(c, job, kind="inpaint"):
    for _ in range(200):
        j = c.get(f"/api/imgedit/job/{job['id']}").json()
        if j["state"] not in ("queued", "running"):
            return j
        time.sleep(0.05)
    raise AssertionError("job did not finish")


def test_inpaint_job_roundtrip(fake_engine):
    c = TestClient(main.app)
    rgb = _photo()
    mask = np.zeros(rgb.shape[:2], np.uint8)
    mask[100:140, 150:260] = 255
    r = c.post("/api/imgedit/inpaint", files={"image": ("a.png", _png(rgb), "image/png"), "mask": ("m.png", _png(mask), "image/png")}, data={"engine": "lama", "grow": "4"})
    assert r.status_code == 200, r.text
    j = _wait(c, r.json())
    assert j["state"] == "done" and j["progress"] == 1.0
    res = c.get(f"/api/imgedit/job/{j['id']}/result")
    assert res.status_code == 200 and res.headers["content-type"] == "image/png"
    out = np.asarray(Image.open(io.BytesIO(res.content)).convert("RGB"))
    assert out.shape == rgb.shape and (out[120, 200] > 250).all() and (out[5, 5] == rgb[5, 5]).all()


def test_inpaint_rejects_bad_input(fake_engine):
    c = TestClient(main.app)
    rgb = _photo()
    full = np.full(rgb.shape[:2], 255, np.uint8)
    empty = np.zeros(rgb.shape[:2], np.uint8)
    img = ("a.png", _png(rgb), "image/png")

    def post(mask, **data):
        return c.post("/api/imgedit/inpaint", files={"image": img, "mask": ("m.png", _png(mask), "image/png")}, data=data)
    assert post(empty, engine="lama").status_code == 400                      # nothing selected
    assert post(full[:10], engine="lama").status_code == 400                  # mask of another size
    assert post(full, engine="nonsense").status_code == 400
    assert c.post("/api/imgedit/inpaint", files={"image": ("a.png", b"not an image", "image/png"), "mask": ("m.png", _png(full), "image/png")}).status_code == 400
    assert c.get("/api/imgedit/job/unknown").status_code == 404
    assert c.get("/api/imgedit/job/unknown/result").status_code == 404


def test_inpaint_needs_the_model(monkeypatch, tmp_path):
    monkeypatch.setattr(config, "CONFIG_DIR", tmp_path)
    c = TestClient(main.app)
    rgb = _photo(64, 64)
    r = c.post("/api/imgedit/inpaint", files={"image": ("a.png", _png(rgb), "image/png"), "mask": ("m.png", _png(np.full((64, 64), 255, np.uint8)), "image/png")}, data={"engine": "lama"})
    assert r.status_code == 409


def test_engines_list_and_model_files(monkeypatch, tmp_path):
    monkeypatch.setattr(config, "CONFIG_DIR", tmp_path)
    c = TestClient(main.app)
    d = c.get("/api/imgedit/engines").json()
    assert [e["id"] for e in d["engines"]] == ["lama"] and not any(e["ready"] for e in d["engines"]) and d["detector"]["id"] == "detect"
    (tmp_path / "models").mkdir()
    (tmp_path / "models" / inpaint.MODELS["lama"]["file"]).write_bytes(b"x" * 10)         # wrong size = not ready (half download)
    assert not inpaint.model_ready("lama") and inpaint.model_state("lama") == "missing"
    assert c.post("/api/imgedit/models/nonsense/download").status_code == 404
    assert c.delete("/api/imgedit/models/nonsense").status_code == 404


def test_models_are_pinned():
    for m in inpaint.MODELS.values():
        assert m["url"].startswith("https://huggingface.co/") and len(m["sha256"]) == 64 and "/resolve/" in m["url"] and "/main/" not in m["url"]


def test_cancel_a_queued_job():
    job = imgedit._new_job("inpaint")
    c = TestClient(main.app)
    assert c.post(f"/api/imgedit/job/{job['id']}/cancel").json()["state"] == "cancelled"


def test_editor_is_wired_into_the_page():
    html = (ROOT / "app" / "static" / "index.html").read_text("utf-8")
    assert "/static/imgedit.js" in html
    assert 'imgEditPage' in (ROOT / "app" / "static" / "app.js").read_text("utf-8")
    assert "imgedit.js" in (ROOT / "app" / "main.py").read_text("utf-8")


MODELS_DIR = Path(os.environ.get("P5_TEST_MODELS", ""))


@pytest.mark.skipif(not (MODELS_DIR / "lama.onnx").exists(), reason="LaMa model not available")
def test_real_lama(monkeypatch):
    monkeypatch.setattr(config, "CONFIG_DIR", MODELS_DIR.parent)
    monkeypatch.setattr(inpaint, "model_ready", lambda m: True)
    monkeypatch.setattr(inpaint, "model_path", lambda m: MODELS_DIR / "lama.onnx")
    rgb = _photo(400, 500)
    mask = np.zeros(rgb.shape[:2], bool)
    mask[150:200, 150:350] = True
    out = inpaint.fill("lama", rgb, mask, grow=3, grain=False)
    assert out.shape == rgb.shape and np.abs(out.astype(int) - rgb.astype(int))[mask].mean() < 25      # smooth gradient is restored closely


def test_model_marker_outdated_and_cleanup(monkeypatch, tmp_path):
    monkeypatch.setattr(config, "CONFIG_DIR", tmp_path)
    d = tmp_path / "models"
    d.mkdir()
    m = inpaint.MODELS["detect"]
    (d / m["file"]).write_bytes(b"x" * m["size"])
    assert inpaint.model_state("detect") == "ready"                          # put there by hand: no marker, used as it is
    assert not inpaint.verify("detect")                                      # but its checksum is not the expected one
    (d / (m["file"][:-5] + ".sha256")).write_text("0" * 64)
    assert inpaint.model_state("detect") == "outdated"
    (d / "migan_pipeline_v2.onnx").write_bytes(b"old")
    (d / "x.part").write_bytes(b"half")
    inpaint.cleanup()
    assert not (d / "migan_pipeline_v2.onnx").exists() and not (d / "x.part").exists() and (d / m["file"]).exists()
