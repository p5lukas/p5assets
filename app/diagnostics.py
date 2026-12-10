"""The diagnosis page: is everything p5assets depends on reachable and in order? Every check is an entry {group, label, state, detail}
with state ok / warn / bad / off (not set up)."""
from __future__ import annotations

import asyncio
import os
import shutil
import time
from pathlib import Path

from . import arr as arrmod
from . import config, logs, plex, providers, scanner, version
from .errors import short
from .i18n import tr

log = logs.get("diag")
TIMEOUT = 10
LOW_SPACE = 1024 ** 3


def _entry(group: str, label: str, state: str, detail: str = "") -> dict:
    return {"group": group, "label": label, "state": state, "detail": detail}


def _size(n: float) -> str:
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if n < 1024 or unit == "TB":
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.1f} {unit}"
        n /= 1024
    return ""


async def _guard(group: str, label: str, coro, ok_text) -> dict:
    try:
        res = await asyncio.wait_for(coro, TIMEOUT)
        return _entry(group, label, "ok", ok_text(res))
    except TimeoutError:
        return _entry(group, label, "bad", tr("Keine Antwort nach {0} Sekunden", TIMEOUT))
    except Exception as e:      # noqa: BLE001  the reason is the answer
        return _entry(group, label, "bad", short(e))


def _writable(path: Path) -> bool:
    return path.is_dir() and os.access(path, os.W_OK)


def _folders(cfg: dict) -> list[dict]:
    out = []
    names = tr("Assets-Ordner")
    for w in cfg["worlds"]:
        root = Path(w["assets_path"])
        label = f"{names}: {w['name']}"
        if not w["assets_path"] or not root.is_dir():
            out.append(_entry("storage", label, "bad", tr("{0} gibt es nicht", w["assets_path"] or "–")))
            continue
        if not os.access(root, os.W_OK):
            out.append(_entry("storage", label, "bad", tr("{0} ist nicht beschreibbar", w["assets_path"])))
            continue
        free = shutil.disk_usage(root).free
        out.append(_entry("storage", label, "warn" if free < LOW_SPACE else "ok",
                          tr("{0} · {1} frei", w["assets_path"], _size(free)) + (" – " + tr("wenig Platz") if free < LOW_SPACE else "")))
    return out


async def run(orphans) -> list[dict]:
    """``orphans(world_id)`` is the function of the clean-up page (folders that belong to no title)."""
    cfg = config.get()
    tasks = []
    if cfg["plex"]["url"] and cfg["plex"]["token"]:
        tasks.append(_guard("connections", "Plex", plex.test_connection(cfg["plex"]["url"], cfg["plex"]["token"], cfg["client_id"]),
                            lambda r: (r.get("name") or "Plex") + (f" {r['version']}" if r.get("version") else "")))
    else:
        tasks.append(asyncio.sleep(0, _entry("connections", "Plex", "off", tr("nicht eingerichtet"))))
    for a in cfg["arr"]:
        if not (a.get("kind") and a.get("url") and a.get("api_key")):
            tasks.append(asyncio.sleep(0, _entry("connections", a.get("name") or a.get("kind") or "Sonarr/Radarr", "off", tr("nicht eingerichtet"))))
            continue
        tasks.append(_guard("connections", a.get("name") or a["kind"], arrmod.test(a["kind"], a["url"], a["api_key"]), lambda r: f"{r.get('app', '')} {r.get('version', '')}".strip()))
    apis = cfg["apis"]
    for name, label, fn in (("tmdb", "TMDb", lambda k: providers.tmdb_test(k)), ("tvdb", "TVDB", lambda k: providers.tvdb_test(k, apis.get("tvdb_pin", ""))),
                            ("fanart", "fanart.tv", lambda k: providers.fanart_test(k))):
        if apis.get(name):
            tasks.append(_guard("sources", label, fn(apis[name]), lambda _r: tr("Schlüssel gültig")))
        else:
            tasks.append(asyncio.sleep(0, _entry("sources", label, "off", tr("kein Schlüssel eingetragen"))))
    out = list(await asyncio.gather(*tasks))

    cfgdir = config.CONFIG_DIR
    out.append(_entry("storage", tr("Einstellungsordner"), "ok" if _writable(cfgdir) else "bad",
                      str(cfgdir) + ("" if _writable(cfgdir) else " – " + tr("nicht beschreibbar"))))
    out += _folders(cfg)

    st = scanner.STATE
    if st.get("error"):
        out.append(_entry("library", tr("Letzter Scan"), "bad", scanner.render(st["error"])))
    elif not st.get("scanned_at"):
        out.append(_entry("library", tr("Letzter Scan"), "warn", tr("Noch nicht gescannt")))
    else:
        age = int(time.time() - st["scanned_at"])
        limit = max(int(cfg.get("scan_interval_minutes") or 0), 1) * 60 * 3 if cfg.get("scan_interval_minutes") else 0
        state = "warn" if limit and age > limit else "ok"
        out.append(_entry("library", tr("Letzter Scan"), state, time.strftime("%Y-%m-%d %H:%M", time.localtime(st["scanned_at"])) + (" – " + tr("länger her als erwartet") if state == "warn" else "")))
    if st.get("warnings"):
        out.append(_entry("library", tr("Warnungen beim Scan"), "warn", tr("{0} Warnungen, Details in den Logs", len(st["warnings"]))))
    for w in cfg["worlds"]:
        try:
            _w, folders, blocked = await asyncio.to_thread(orphans, w["id"])
        except Exception as e:      # noqa: BLE001
            out.append(_entry("library", tr("Verwaiste Ordner") + f": {w['name']}", "warn", short(e)))
            continue
        label = tr("Verwaiste Ordner") + f": {w['name']}"
        if blocked:
            out.append(_entry("library", label, "off", blocked))
        elif folders:
            out.append(_entry("library", label, "warn", tr("Ein Ordner mit Postern gehört zu keinem Titel (Papierkorb & Aufräumen)") if len(folders) == 1
                              else tr("{0} Ordner mit Postern gehören zu keinem Titel (Papierkorb & Aufräumen)", len(folders))))
        else:
            out.append(_entry("library", label, "ok", tr("keine")))
    out.append(_entry("system", "p5assets", "ok", version.BASE_VERSION))
    return out
