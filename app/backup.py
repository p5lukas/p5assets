"""Backup of the settings: one ZIP with the settings (secrets masked: API keys, tokens and the webhook key are NOT inside), the poster-builder
presets, the saved looks of the builder and the "search later" marks. Not inside: posters (they are in the assets folder), history, trash, cache.

Restoring only accepts known file names and sizes, merges the settings into the current ones and keeps the secrets that are set already."""
from __future__ import annotations

import io
import json
import os
import re
import time
import zipfile
from pathlib import Path

from . import builder_store, config, logs, styles, version

log = logs.get("backup")
FORMAT = "p5assets-backup"
MAX_ZIP = 300 * 1024 * 1024
MAX_UNPACKED = 600 * 1024 * 1024
MAX_JSON = 4 * 1024 * 1024
BUILDER_JSON = re.compile(r"^builder/([A-Za-z0-9_-]{1,64})/project\.json$")
BUILDER_FILE = re.compile(r"^builder/([A-Za-z0-9_-]{1,64})/files/([0-9a-f]{16}\.(?:png|jpg|webp))$")
JSON_FILES = ("config.json", "styles.json", "watch.json", "meta.json")


def build() -> bytes:
    """The backup as ZIP bytes."""
    buf = io.BytesIO()
    cfgdir = config.CONFIG_DIR
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("meta.json", json.dumps({"format": FORMAT, "version": version.BASE_VERSION, "created": int(time.time())}))
        z.writestr("config.json", json.dumps(config.public(), ensure_ascii=False, indent=1))
        for name in ("styles.json", "watch.json"):
            f = cfgdir / name
            if f.is_file():
                z.write(f, name)
        root = cfgdir / "builder"
        if root.is_dir():
            for f in sorted(root.rglob("*")):
                rel = f.relative_to(cfgdir).as_posix()
                if f.is_file() and (BUILDER_JSON.match(rel) or BUILDER_FILE.match(rel)):
                    z.write(f, rel)
    return buf.getvalue()


class BackupError(ValueError):
    pass


def _check(z: zipfile.ZipFile) -> list[zipfile.ZipInfo]:
    infos = z.infolist()
    if sum(i.file_size for i in infos) > MAX_UNPACKED or len(infos) > 20000:
        raise BackupError("too large")
    ok = []
    for i in infos:
        n = i.filename
        if i.is_dir() or n.startswith("/") or ".." in n.split("/"):
            continue
        if n in JSON_FILES and i.file_size <= MAX_JSON or BUILDER_JSON.match(n) and i.file_size <= builder_store.MAX_JSON or BUILDER_FILE.match(n) and i.file_size <= builder_store.MAX_FILE:
            ok.append(i)
    return ok


def _atomic(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)


def restore(raw: bytes) -> dict:
    """Restore from ZIP bytes. Returns {settings, presets, looks, marks}; raises BackupError when it is not a backup of p5assets."""
    if len(raw) > MAX_ZIP:
        raise BackupError("too large")
    try:
        z = zipfile.ZipFile(io.BytesIO(raw))
        names = {i.filename: i for i in _check(z)}
        meta = json.loads(z.read("meta.json")) if "meta.json" in names else {}
    except (zipfile.BadZipFile, ValueError, KeyError) as e:
        raise BackupError("not a backup") from e
    if meta.get("format") != FORMAT:
        raise BackupError("not a backup")
    done = {"settings": False, "presets": 0, "looks": 0, "marks": 0}
    if "config.json" in names:
        try:
            patch = config.strip_masked(json.loads(z.read("config.json")))
        except ValueError as e:
            raise BackupError("bad settings") from e
        for forbidden in ("client_id", "onboarded", "webhook", "news_version_seen", "seen_news", "config_version"):
            patch.pop(forbidden, None)
        if isinstance(patch.get("worlds"), list) and not patch["worlds"]:
            patch.pop("worlds")
        config.update(patch)
        done["settings"] = True
    if "styles.json" in names:
        try:
            data = json.loads(z.read("styles.json"))
            presets = data.get("presets") if isinstance(data.get("presets"), dict) else {}
        except ValueError:
            presets = {}
        for name, style in presets.items():
            if styles.save_preset(name, style):                  # refuses an empty name or too many presets by itself
                done["presets"] += 1
        default = styles.clean_name(data.get("default") or "") if isinstance(data, dict) else ""
        if default:
            styles.set_default(default)
    if "watch.json" in names:
        try:
            marks = json.loads(z.read("watch.json")).get("marks")
        except ValueError:
            marks = None
        if isinstance(marks, dict):
            from . import watch
            done["marks"] = watch.restore_marks(marks)
    root = config.CONFIG_DIR
    for n, info in names.items():
        if BUILDER_JSON.match(n):
            data = z.read(info)
            try:
                json.loads(data)
            except ValueError:
                continue
            _atomic(root / n, data)
            done["looks"] += 1
        elif BUILDER_FILE.match(n):
            _atomic(root / n, z.read(info))
    log.info("Backup restored: %s", done)
    return done
