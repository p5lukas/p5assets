"""0.12.1: the image editor is reachable from the normal workflow; the front-end files are served and wired."""
from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app import main

STATIC = Path(main.__file__).parent / "static"


def test_effects_file_is_loaded_and_hashed():
    client = TestClient(main.app)
    html = client.get("/").text
    assert "/static/imgedit-fx.js" in html and html.index("imgedit-fx.js") < html.index("imgedit.js")
    assert client.get("/static/imgedit-fx.js").status_code == 200


def test_entry_points_exist():
    app_js = (STATIC / "app.js").read_text("utf-8")
    assert "editForSlot(" in app_js and "pickedit" in app_js            # search result, preview and upload toast
    assert "bgEdit(" in (STATIC / "builder.js").read_text("utf-8")      # poster builder background
    ie = (STATIC / "imgedit.js").read_text("utf-8")
    for name in ("imgEditOpen", "ieReview", "ieSaveToSlot", "ieWand", "ieCropApply", "ieZip", "ieBatch"):
        assert f"function {name}(" in ie
    assert "migan" not in ie.lower() and "mi-gan" not in ie.lower()


def test_version_and_changelog_agree():
    from app.version import BASE_VERSION
    assert BASE_VERSION == "0.12.1"
    assert "## 0.12.1" in (Path(main.__file__).parent.parent / "CHANGELOG.md").read_text("utf-8")
