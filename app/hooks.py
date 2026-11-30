"""Webhook for Sonarr / Radarr: "Settings → Connect → Webhook" calls p5assets when a title is added or imported, p5assets scans shortly after
(many calls in a row, e.g. an import of a whole library, lead to one scan). The address carries a secret key; it works without a login."""
from __future__ import annotations

import asyncio
import hmac
import secrets
import time

from . import config, logs, scanner

log = logs.get("hook")
DELAY = 15                 # seconds of quiet before the scan starts
IGNORED = {"Test", "HealthIssue", "HealthRestored", "ApplicationUpdate", "ManualInteractionRequired"}
PATH = "/api/hook/arr"
_state: dict = {"deadline": 0.0, "worker": None, "last": None}


def settings() -> dict:
    return config.get().get("webhook") or {}


def enabled() -> bool:
    w = settings()
    return bool(w.get("enabled") and w.get("token"))


def key_ok(key: str) -> bool:
    token = settings().get("token") or ""
    return enabled() and bool(key) and hmac.compare_digest(key.encode(), token.encode())


def set_enabled(on: bool, regenerate: bool = False) -> dict:
    w = dict(settings())
    if on and (regenerate or not w.get("token")):
        w["token"] = secrets.token_urlsafe(24)
    w["enabled"] = bool(on)
    config.update({"webhook": w})
    log.info("Webhook %s%s", "on" if on else "off", " (new key)" if regenerate and on else "")
    return info()


def info() -> dict:
    w = settings()
    return {"enabled": enabled(), "path": f"{PATH}?key={w['token']}" if enabled() else "", "last": _state["last"]}


def trigger(event: str) -> None:
    _state["deadline"] = time.monotonic() + DELAY
    _state["last"] = {"at": int(time.time()), "event": event[:40]}
    worker = _state["worker"]
    if worker is None or worker.done():
        _state["worker"] = asyncio.create_task(_loop())


async def _loop() -> None:
    while _state["deadline"]:
        wait = _state["deadline"] - time.monotonic()
        if wait > 0:
            await asyncio.sleep(wait)
            continue
        if scanner.STATE["running"]:
            await asyncio.sleep(5)           # a scan is running: the next one follows when it is done
            continue
        _state["deadline"] = 0.0
        log.info("Webhook: scan started")
        try:
            await scanner.scan()
        except Exception as e:      # noqa: BLE001  the worker must survive anything
            log.warning("Webhook: scan failed (%s)", e)
