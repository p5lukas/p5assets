"""0.10.11: private config file, tolerant diagnosis, import preview with odd names, pinned Pillow."""
from __future__ import annotations

import asyncio
import json
import os
import re
import stat
from pathlib import Path

import pytest

from app import config, diagnostics, uploads

ROOT = Path(__file__).resolve().parent.parent


def _point(monkeypatch, tmp_path):
    monkeypatch.setattr(config, "CONFIG_DIR", tmp_path)
    monkeypatch.setattr(config, "CONFIG_FILE", tmp_path / "config.json")
    monkeypatch.setattr(config, "_config", None)


@pytest.mark.skipif(os.name == "nt", reason="POSIX permissions")
def test_config_file_is_private(monkeypatch, tmp_path):
    _point(monkeypatch, tmp_path)
    (tmp_path / "config.json").write_text("{}")
    os.chmod(tmp_path / "config.json", 0o644)
    config.update({"apis": {"tmdb": "k"}})
    assert stat.S_IMODE((tmp_path / "config.json").stat().st_mode) == 0o600
    assert json.loads((tmp_path / "config.json").read_text())["apis"]["tmdb"] == "k"


def test_diagnosis_survives_incomplete_arr_entry(monkeypatch, tmp_path):
    _point(monkeypatch, tmp_path)
    config.update({"arr": [{"id": "a", "kind": "radarr"}, {"id": "b", "name": "N"}]})
    cfg = config.get()
    assert cfg["arr"]
    out = asyncio.run(diagnostics.run(lambda wid: (None, [], "")))
    assert any(e["group"] == "connections" and e["state"] == "off" for e in out)


def test_staged_file_with_too_long_name_is_not_found():
    with pytest.raises(FileNotFoundError):
        uploads.staged_bytes("a" * 300, "b" * 300)
    with pytest.raises(FileNotFoundError):
        uploads.staged_bytes("abc", "x" * 300)


def test_pillow_is_pinned_to_a_patched_release():
    m = re.search(r"^pillow==(\d+)\.", (ROOT / "requirements.txt").read_text(), re.MULTILINE)
    assert m and int(m.group(1)) >= 13
