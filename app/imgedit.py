"""Routes of the image editor (/api/imgedit/...): engines and models, and the fill jobs.

A fill is a job: the page sends the picture region and the mask, gets a job id, asks for progress and fetches the PNG when it is done.
Only one fill runs at a time (the engines use all CPU cores); the others wait their turn. Jobs live in memory for a few minutes."""
from __future__ import annotations

import asyncio
import io
import secrets
import threading
import time
from typing import Annotated

import numpy as np
from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile
from PIL import Image, ImageOps

from . import inpaint, logs
from .errors import short
from .i18n import tr

log = logs.get("imgedit")
router = APIRouter(prefix="/api/imgedit")

MAX_UPLOAD = 60 * 1024 * 1024
JOB_TTL = 600
MAX_JOBS = 24
_jobs: dict[str, dict] = {}
_jobs_lock = threading.Lock()
_run_lock = threading.Lock()          # one fill (or download) at a time


def _new_job(kind: str) -> dict:
    with _jobs_lock:
        now = time.time()
        for k in [k for k, j in _jobs.items() if now - j["touched"] > JOB_TTL and j["state"] in ("done", "error", "cancelled")]:
            del _jobs[k]
        if sum(1 for j in _jobs.values() if j["state"] in ("queued", "running")) >= MAX_JOBS:
            raise HTTPException(429, tr("Es laufen schon zu viele Aufträge – bitte kurz warten."))
        job = {"id": secrets.token_urlsafe(9), "kind": kind, "state": "queued", "stage": "queued", "progress": 0.0, "error": "", "result": None,
               "cancel": False, "started": 0.0, "touched": now}
        _jobs[job["id"]] = job
        return job


def _get(job_id: str) -> dict:
    job = _jobs.get(job_id)
    if not job:
        raise HTTPException(404, tr("Auftrag nicht gefunden (abgelaufen?)"))
    job["touched"] = time.time()
    return job


def _public(job: dict) -> dict:
    eta = None
    if job["state"] == "running" and job["progress"] > 0.05:
        el = time.time() - job["started"]
        eta = max(0.0, el * (1 - job["progress"]) / job["progress"])
    return {"id": job["id"], "state": job["state"], "stage": job["stage"], "progress": round(job["progress"], 4), "error": job["error"],
            "eta": None if eta is None else round(eta, 1)}


def _run(job: dict, work) -> None:
    """Runs ``work(job)`` in a thread: waits for its turn, then reports progress / result / error in the job."""
    def go() -> None:
        with _run_lock:
            if job["cancel"]:
                job["state"] = "cancelled"
                return
            job["state"], job["started"] = "running", time.time()
            try:
                work(job)
                job["state"], job["progress"] = "done", 1.0
            except inpaint.Cancelled:
                job["state"] = "cancelled"
            except inpaint.Unavailable as e:
                job["state"], job["error"] = "error", str(e)
            except MemoryError:
                job["state"], job["error"] = "error", tr("Zu wenig Arbeitsspeicher für diese Größe – wähle einen kleineren Bereich.")
            except Exception as e:
                log.warning("Job %s failed: %s", job["kind"], e, exc_info=True)
                job["state"], job["error"] = "error", short(e)
    threading.Thread(target=go, daemon=True, name=f"imgedit-{job['kind']}").start()


@router.get("/engines")
async def engines():
    busy = sum(1 for j in _jobs.values() if j["state"] in ("queued", "running"))
    return {"engines": [e for e in inpaint.status() if e["id"] != "detect"], "detector": next(e for e in inpaint.status() if e["id"] == "detect"), "busy": busy, "grow_max": inpaint.GROW_MAX, "max_pixels": inpaint.MAX_PIXELS}


@router.post("/models/{model_id}/download")
async def model_download(model_id: str):
    if model_id not in inpaint.MODELS:
        raise HTTPException(404, tr("Unbekanntes Modell"))
    if inpaint.model_state(model_id) == "ready":
        raise HTTPException(409, tr("Das Modell ist schon geladen."))
    job = _new_job("download")

    def work(j: dict) -> None:
        j["stage"] = "download"
        inpaint.download(model_id, lambda f: j.__setitem__("progress", f), lambda: j["cancel"])

    _run(job, work)
    return _public(job)


@router.post("/models/{model_id}/verify")
async def model_verify(model_id: str):
    """Checks the file against its checksum (a damaged or foreign file is reported, not deleted)."""
    if model_id not in inpaint.MODELS:
        raise HTTPException(404, tr("Unbekanntes Modell"))
    if not inpaint.model_ready(model_id):
        raise HTTPException(409, tr("Das Modell ist noch nicht geladen."))
    return {"ok": await asyncio.to_thread(inpaint.verify, model_id)}


@router.delete("/models/{model_id}")
async def model_delete(model_id: str):
    if model_id not in inpaint.MODELS:
        raise HTTPException(404, tr("Unbekanntes Modell"))
    inpaint.remove_model(model_id)
    return {"ok": True}


def _read_image(data: bytes) -> np.ndarray:
    try:
        im = Image.open(io.BytesIO(data))
        im.load()
    except Exception as e:
        raise HTTPException(400, tr("Das Bild konnte nicht gelesen werden.")) from e
    im = ImageOps.exif_transpose(im)
    if im.mode in ("RGBA", "LA", "P"):
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im.convert("RGBA"), mask=im.convert("RGBA").split()[3])
        im = bg
    return np.asarray(im.convert("RGB"))


@router.post("/inpaint")
async def inpaint_start(image: Annotated[UploadFile, File()], mask: Annotated[UploadFile, File()],
                        engine: Annotated[str, Form()] = "lama", grow: Annotated[int, Form()] = 4, grain: Annotated[bool, Form()] = True):
    if engine not in inpaint.ENGINES:
        raise HTTPException(400, tr("Unbekannte Engine"))
    idata, mdata = await image.read(MAX_UPLOAD + 1), await mask.read(MAX_UPLOAD + 1)
    if len(idata) > MAX_UPLOAD or len(mdata) > MAX_UPLOAD:
        raise HTTPException(413, tr("Das Bild ist zu groß."))
    rgb = _read_image(idata)
    h, w = rgb.shape[:2]
    if h * w > inpaint.MAX_PIXELS:
        raise HTTPException(413, tr("Das Bild ist zu groß."))
    try:
        mk = Image.open(io.BytesIO(mdata)).convert("L")
    except Exception as e:
        raise HTTPException(400, tr("Das Bild konnte nicht gelesen werden.")) from e
    if mk.size != (w, h):
        raise HTTPException(400, tr("Maske und Bild passen nicht zusammen."))
    hole = np.asarray(mk) > 127
    if not hole.any():
        raise HTTPException(400, tr("Es ist nichts ausgewählt."))
    if engine in inpaint.MODELS and not inpaint.model_ready(engine):
        raise HTTPException(409, tr("Das Modell ist noch nicht geladen."))
    job = _new_job("inpaint")

    def work(j: dict) -> None:
        def report(stage: str, f: float) -> None:
            j["stage"], j["progress"] = stage, min(0.99, f)
        out = inpaint.fill(engine, rgb, hole, grow, report, lambda: j["cancel"], grain)
        buf = io.BytesIO()
        Image.fromarray(out).save(buf, "PNG", compress_level=3)
        j["result"] = buf.getvalue()

    _run(job, work)
    return _public(job)


@router.post("/detect")
async def detect(image: Annotated[UploadFile, File()]):
    """Finds the places of lettering in a (shrunk) picture: quadrilaterals with coordinates between 0 and 1."""
    if not inpaint.model_ready("detect"):
        raise HTTPException(409, tr("Das Modell ist noch nicht geladen."))
    data = await image.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, tr("Das Bild ist zu groß."))
    rgb = _read_image(data)
    if rgb.shape[0] * rgb.shape[1] > inpaint.MAX_PIXELS:
        raise HTTPException(413, tr("Das Bild ist zu groß."))

    def work() -> list:
        with _run_lock:
            return inpaint.detect_text(rgb)
    try:
        return {"boxes": await asyncio.to_thread(work)}
    except inpaint.Unavailable as e:
        raise HTTPException(409, str(e)) from e


@router.get("/job/{job_id}")
async def job_status(job_id: str):
    return _public(_get(job_id))


@router.get("/job/{job_id}/result")
async def job_result(job_id: str):
    job = _get(job_id)
    if job["state"] != "done" or job["kind"] != "inpaint" or not job["result"]:
        raise HTTPException(409, tr("Das Ergebnis ist noch nicht fertig."))
    return Response(job["result"], media_type="image/png", headers={"Cache-Control": "no-store"})


@router.post("/job/{job_id}/cancel")
async def job_cancel(job_id: str):
    job = _get(job_id)
    job["cancel"] = True
    if job["state"] == "queued":
        job["state"] = "cancelled"
    return _public(job)
