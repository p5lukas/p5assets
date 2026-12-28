"""Remove things from a picture and fill the place from the surroundings ("content-aware fill") with the LaMa network (ONNX, ~200 MB).

The model is downloaded once into ``/config/models`` (or put there by hand). A classic PatchMatch fill was tried and dropped: on real posters it smeared
large areas into soft boxes, lost the film grain and was slow. MI-GAN was dropped because LaMa is fast enough and cleaner. After the fill the film grain of the
surroundings is added again, so the filled place does not look too smooth.
The picture and the mask (white = remove) come in, the picture with the filled place goes out; everything outside the (slightly grown) mask stays as it was.
The engines run on a crop around each group of marks, the result is blended back with a soft edge, so a small mark on a large picture stays sharp."""
from __future__ import annotations

import hashlib
import os
import threading
import time
from collections.abc import Callable
from pathlib import Path

import cv2
import httpx
import numpy as np

from . import config, logs
from .i18n import tr

log = logs.get("inpaint")

HF = "https://huggingface.co"
MODELS: dict[str, dict] = {
    "lama": {
        "file": "lama_fp32.onnx", "size": 208044816, "license": "Apache-2.0", "source": "huggingface.co/Carve/LaMa-ONNX",
        "sha256": "1faef5301d78db7dda502fe59966957ec4b79dd64e16f03ed96913c7a4eb68d6",
        "url": f"{HF}/Carve/LaMa-ONNX/resolve/c3c0c9e468934d62e79c329e35d82dd09ff8c444/lama_fp32.onnx",
    },
    "detect": {
        "file": "ch_PP-OCRv4_det.onnx", "size": 4745517, "license": "Apache-2.0", "source": "huggingface.co/Heliosoph/paddleocr-v4-det-onnx (PaddleOCR)",
        "sha256": "30a86f5731181461d08021402766601e4302a9b9b9666be8aff402696339cdff",
        "url": f"{HF}/Heliosoph/paddleocr-v4-det-onnx/resolve/e8454256830dd5e4eb08f9e6f6d8b84d7d1c9dab/ch_PP-OCRv4_det.onnx",
    },
}
ENGINES = ("lama",)
GROW_MAX = 40
MAX_PIXELS = 24_000_000
IDLE_UNLOAD = 300                 # seconds after which a loaded model is released again (memory)


class Cancelled(Exception):
    """The user stopped the job."""


class Unavailable(Exception):
    """The engine cannot run (model or library missing); the message is meant for the user."""


Report = Callable[[str, float], None]          # (stage, fraction 0..1 of the whole job)

_lock = threading.Lock()
_sessions: dict[str, object] = {}
_last_use = 0.0


# ------------------------------------------------------------------ models ---
def models_dir() -> Path:
    return config.CONFIG_DIR / "models"


def model_path(model_id: str) -> Path:
    return models_dir() / MODELS[model_id]["file"]


def model_ready(model_id: str) -> bool:
    try:
        return model_path(model_id).stat().st_size == MODELS[model_id]["size"]
    except OSError:
        return False


def _marker(model_id: str) -> Path:
    return model_path(model_id).with_suffix(".sha256")


def model_state(model_id: str) -> str:
    """``missing``, ``ready`` or ``outdated`` (the file was verified earlier, but p5assets now expects another version of the model)."""
    if not model_ready(model_id):
        return "missing"
    try:
        seen = _marker(model_id).read_text().strip()
    except OSError:
        return "ready"                  # put there by hand: it is used as it is ("Check model" compares the checksum)
    return "ready" if seen == MODELS[model_id]["sha256"] else "outdated"


def verify(model_id: str) -> bool:
    """Compares the checksum of the file with the expected one (about a second for the big model); a good file gets its marker."""
    if not model_ready(model_id):
        return False
    digest = hashlib.sha256()
    with model_path(model_id).open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 22), b""):
            digest.update(chunk)
    ok = digest.hexdigest() == MODELS[model_id]["sha256"]
    if ok:
        _marker(model_id).write_text(digest.hexdigest())
    return ok


LEGACY = ("migan_pipeline_v2.onnx", "migan.onnx")


def cleanup() -> None:
    """Removes leftovers: half downloads and the MI-GAN model of version 0.12.0 (the engine was dropped)."""
    d = models_dir()
    if not d.is_dir():
        return
    for f in [*d.glob("*.part"), *(d / n for n in LEGACY)]:
        f.unlink(missing_ok=True)


def status() -> list[dict]:
    """The engines with what the page needs to draw its choice (and the download buttons)."""
    out = []
    for eid in (*ENGINES, "detect"):
        m = MODELS.get(eid)
        out.append({"id": eid, "ready": model_ready(eid) if m else True, "state": model_state(eid) if m else "ready", "needs_model": bool(m), "size": m["size"] if m else 0,
                    "license": m["license"] if m else "", "source": m["source"] if m else ""})
    return out


def download(model_id: str, progress: Callable[[float], None], cancelled: Callable[[], bool] = lambda: False) -> None:
    """Fetch a model from its fixed address (https only, size and SHA-256 are checked) into the settings folder."""
    m = MODELS[model_id]
    models_dir().mkdir(parents=True, exist_ok=True)
    final = model_path(model_id)
    tmp = final.with_suffix(".part")
    digest = hashlib.sha256()
    got = 0
    try:
        with httpx.Client(timeout=httpx.Timeout(60.0, connect=15.0), follow_redirects=True,
                          event_hooks={"response": [lambda r: None if r.url.scheme == "https" else (_ for _ in ()).throw(ValueError("https only"))]}) as c, \
                c.stream("GET", m["url"]) as r:
            r.raise_for_status()
            with tmp.open("wb") as f:
                for chunk in r.iter_bytes(1 << 20):
                    if cancelled():
                        raise Cancelled()
                    f.write(chunk)
                    digest.update(chunk)
                    got += len(chunk)
                    progress(min(0.99, got / m["size"]))
        if got != m["size"] or digest.hexdigest() != m["sha256"]:
            raise ValueError(tr("Die heruntergeladene Datei ist nicht die erwartete (Größe oder Prüfsumme stimmt nicht)"))
        os.replace(tmp, final)
        _marker(model_id).write_text(m["sha256"])
        log.info("Model %s downloaded (%d MB)", model_id, got >> 20)
    finally:
        tmp.unlink(missing_ok=True)


def remove_model(model_id: str) -> None:
    with _lock:
        _sessions.pop(model_id, None)
    model_path(model_id).unlink(missing_ok=True)
    _marker(model_id).unlink(missing_ok=True)


def _session(model_id: str):
    """The ONNX session of a model (loaded once, released again after some idle time)."""
    global _last_use
    with _lock:
        _last_use = time.monotonic()
        if model_id in _sessions:
            return _sessions[model_id]
    if not model_ready(model_id):
        raise Unavailable(tr("Das Modell ist noch nicht geladen."))
    try:
        import onnxruntime as ort
    except ImportError as e:
        raise Unavailable(tr("Die Bibliothek onnxruntime fehlt.")) from e
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = int(os.environ.get("P5_INPAINT_THREADS") or min(4, os.cpu_count() or 2))
    opts.log_severity_level = 3
    sess = ort.InferenceSession(str(model_path(model_id)), opts, providers=["CPUExecutionProvider"])
    with _lock:
        _sessions[model_id] = sess
        _last_use = time.monotonic()
    log.info("Model %s loaded", model_id)
    return sess


def release_idle(force: bool = False) -> bool:
    """Give the memory of loaded models back when they were not used for a while. Returns True when something was released."""
    with _lock:
        if _sessions and (force or time.monotonic() - _last_use > IDLE_UNLOAD):
            _sessions.clear()
            return True
    return False


# ----------------------------------------------------------------- helpers ---
def _kernel(r: int) -> np.ndarray:
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def grow_mask(mask: np.ndarray, px: int) -> np.ndarray:
    """The marks a little bigger: text and logos have soft, anti-aliased edges and glow that would otherwise stay as a fringe."""
    m = mask.astype(np.uint8)
    return (cv2.dilate(m, _kernel(px)) if px > 0 else m) > 0


def groups(hole: np.ndarray, gap: int = 28) -> list[tuple[int, int, int, int]]:
    """Boxes (x0, y0, x1, y1) of the marked places; marks closer than ``gap`` pixels belong to one box (one fill for both)."""
    near = cv2.dilate(hole.astype(np.uint8), _kernel(gap // 2))
    n, labels, _stats, _ = cv2.connectedComponentsWithStats(near, connectivity=8)
    boxes = []
    for i in range(1, n):
        part = hole & (labels == i)
        ys, xs = np.nonzero(part)
        if len(ys):
            boxes.append((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    boxes.sort(key=lambda b: (b[1], b[0]))
    return boxes


def _expand(box: tuple[int, int, int, int], ctx: int, size: tuple[int, int], min_side: int = 0) -> tuple[int, int, int, int]:
    """The box with ``ctx`` pixels around it, at least ``min_side`` long/wide (shifted along the edge when the marks sit near it), inside the picture."""
    out = []
    for lo, hi, limit in ((box[0], box[2], size[0]), (box[1], box[3], size[1])):
        length = min(limit, max(hi - lo + 2 * ctx, min_side))
        start = round(min(max((lo + hi) / 2 - length / 2, 0), limit - length))
        out += [start, start + int(length)]
    return out[0], out[2], out[1], out[3]


def _resize(img: np.ndarray, size: tuple[int, int], nearest: bool = False) -> np.ndarray:
    """size = (width, height)."""
    if (img.shape[1], img.shape[0]) == size:
        return img
    shrink = size[0] < img.shape[1]
    return cv2.resize(img, size, interpolation=cv2.INTER_NEAREST if nearest else cv2.INTER_AREA if shrink else cv2.INTER_CUBIC)


def _shrink_mask(hole: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    """A mask at another size; any coverage counts as hole, so thin strokes do not disappear when the picture gets smaller."""
    small = cv2.resize(hole.astype(np.uint8) * 255, size, interpolation=cv2.INTER_AREA)
    return small > 8


def _pad_to(img: np.ndarray, hole: np.ndarray, w: int, h: int) -> tuple[np.ndarray, np.ndarray]:
    ph, pw = h - img.shape[0], w - img.shape[1]
    if ph <= 0 and pw <= 0:
        return img, hole
    return (cv2.copyMakeBorder(img, 0, max(ph, 0), 0, max(pw, 0), cv2.BORDER_REFLECT_101),
            np.pad(hole, ((0, max(ph, 0)), (0, max(pw, 0)))))


# ----------------------------------------------------------------- engines ---
def _engine_lama(crop: np.ndarray, hole: np.ndarray, sub: Callable[[float], None]) -> np.ndarray:
    sess = _session("lama")
    h, w = hole.shape
    k = 512 / max(h, w)
    size = (max(1, round(w * k)), max(1, round(h * k)))
    img, msk = _resize(crop, size), _shrink_mask(hole, size)
    img, msk = _pad_to(img, msk, 512, 512)
    sub(0.15)
    x = img.astype(np.float32).transpose(2, 0, 1)[None] / 255.0
    out = sess.run(None, {"image": x, "mask": msk.astype(np.float32)[None, None]})[0][0].transpose(1, 2, 0)
    sub(0.9)
    out = np.clip(out, 0, 255).astype(np.uint8)[:size[1], :size[0]]
    return _resize(out, (w, h))


_RUN = {"lama": _engine_lama}
_CONTEXT = {"lama": (0.4, 64, 400, 384)}      # share of the mark size, at least, at most, minimum crop side


def _mad(x: np.ndarray) -> float:
    """Robust spread (edges and details in the sample do not inflate it)."""
    return float(1.4826 * np.median(np.abs(x - np.median(x)))) if x.size else 0.0


def match_grain(img: np.ndarray, hole: np.ndarray, seed: int = 0) -> np.ndarray:
    """The network fills smooth; film grain / noise around it is missing. Adds as much noise to the filled place as its surroundings have."""
    gray = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY).astype(np.float32)
    detail = gray - cv2.GaussianBlur(gray, (0, 0), 1.5)
    ring = cv2.dilate(hole.astype(np.uint8), _kernel(28)) > 0
    ring &= ~(cv2.dilate(hole.astype(np.uint8), _kernel(3)) > 0)
    inner = cv2.erode(hole.astype(np.uint8), _kernel(3)) > 0
    if ring.sum() < 300 or inner.sum() < 30:
        return img
    around, inside = _mad(detail[ring]), _mad(detail[inner])
    need = min(12.0, float(np.sqrt(max(around ** 2 - inside ** 2, 0.0))))
    if need < 0.6:
        return img
    rng = np.random.default_rng(seed)
    h, w = hole.shape
    luma = cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 0.6)
    luma /= max(float(luma.std()), 1e-6)
    chroma = rng.normal(0, 1, (h, w, 3)).astype(np.float32) * 0.3
    noise = (luma[..., None] * 0.95 + chroma) * need
    alpha = cv2.GaussianBlur(inner.astype(np.float32), (0, 0), 1.0)[..., None]
    return np.clip(img.astype(np.float32) + noise * alpha + 0.5, 0, 255).astype(np.uint8)


def fill(engine: str, rgb: np.ndarray, mask: np.ndarray, grow: int = 4, report: Report | None = None,
         cancelled: Callable[[], bool] = lambda: False, grain: bool = True) -> np.ndarray:
    """rgb uint8 (h, w, 3), mask bool (h, w), True = remove. Returns the picture with the marks filled; nothing outside the grown marks changes."""
    if engine not in _RUN:
        raise ValueError("engine")
    report = report or (lambda stage, f: None)
    hole = grow_mask(mask, max(0, min(int(grow), GROW_MAX)))
    boxes = groups(hole)
    if not boxes:
        return rgb.copy()
    if engine in MODELS:
        report("loading", 0.0)
        _session(engine)
    out = rgb.copy()
    h, w = hole.shape
    share, lo, hi, min_side = _CONTEXT[engine]
    for i, box in enumerate(boxes):
        if cancelled():
            raise Cancelled()
        ctx = int(min(hi, max(lo, share * max(box[2] - box[0], box[3] - box[1]))))
        x0, y0, x1, y1 = _expand(box, ctx, (w, h), min_side)
        crop, part = out[y0:y1, x0:x1], hole[y0:y1, x0:x1]
        base, span = i / len(boxes), 1 / len(boxes)

        def sub(f: float, base=base, span=span) -> None:
            if cancelled():
                raise Cancelled()
            report("filling", base + span * min(1.0, f))

        sub(0.0)
        filled = _RUN[engine](np.ascontiguousarray(crop), part, sub)
        alpha = cv2.GaussianBlur(part.astype(np.float32), (0, 0), 1.2)
        alpha = np.maximum(alpha, part.astype(np.float32))[..., None]               # the marks are replaced completely, the edge fades out over ~2 px
        blended = np.clip(crop.astype(np.float32) * (1 - alpha) + filled.astype(np.float32) * alpha + 0.5, 0, 255).astype(np.uint8)
        out[y0:y1, x0:x1] = match_grain(blended, part, i) if grain else blended
        sub(1.0)
    report("filling", 1.0)
    return out


def detect_text(rgb: np.ndarray, threshold: float = 0.3) -> list[list[list[float]]]:
    """Places of lettering as quadrilaterals (4 points, x and y between 0 and 1): PaddleOCR text detector (DB), only finds, does not read."""
    sess = _session("detect")
    h, w = rgb.shape[:2]
    k = min(1.0, 1536 / max(h, w))
    nh, nw = max(32, round(h * k / 32) * 32), max(32, round(w * k / 32) * 32)
    img = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)[..., ::-1].astype(np.float32) / 255.0     # BGR like PaddleOCR
    img = (img - np.array([0.485, 0.456, 0.406], np.float32)) / np.array([0.229, 0.224, 0.225], np.float32)
    prob = sess.run(None, {"x": np.ascontiguousarray(img.transpose(2, 0, 1)[None])})[0][0, 0]
    contours, _ = cv2.findContours((prob > threshold).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes = []
    for c in contours:
        if len(c) < 4:
            continue
        (cx, cy), (bw, bh), ang = cv2.minAreaRect(c)
        if min(bw, bh) < 3 or bw * bh < 40:
            continue
        m = np.zeros(prob.shape, np.uint8)
        cv2.drawContours(m, [c], -1, 1, -1)
        if float(prob[m > 0].mean()) < 0.55:
            continue
        d = min(bw * bh * 2.2 / (2 * (bw + bh)), 0.45 * min(bw, bh)) + 0.12 * min(bw, bh) + 2    # the detector's boxes are shrunk; DB "unclip" grows them back (limited, so big blurry titles do not balloon)
        quad = cv2.boxPoints(((cx, cy), (bw + 2 * d, bh + 2 * d), ang))
        boxes.append([[round(float(px) / nw, 4), round(float(py) / nh, 4)] for px, py in quad])
    return boxes
