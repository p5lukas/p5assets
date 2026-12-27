/* p5assets – Bildbearbeitung: Bilder laden, Text/Logos/Namen markieren und inhaltsbasiert entfernen (LaMa / MI-GAN auf dem Server), malen, zoomen, exportieren.
   Alles Bildliche passiert hier im Browser (Canvas); zum Füllen schickt die Seite nur den betroffenen Ausschnitt samt Maske an /api/imgedit/inpaint. */
"use strict";

Object.assign(ICONS, {
  rect: [{ d: "M4 6h16v12H4z" }],
  ellipse: [{ d: "M12 6c4.4 0 8 2.7 8 6s-3.6 6-8 6-8-2.7-8-6 3.6-6 8-6z" }],
  lasso: [{ d: "M7 19c-3 0-5-1.5-5-4 0-4 5-8 10-8s10 2.5 10 5-3 5-8 5c-2 0-3-1-3-2" }, { d: "M7 19c0 1.5 1 2.5 2 3" }],
  mbrush: [{ c: [12, 12, 7] }, { d: "M12 12h.01" }],
  pick: [{ d: "M18 3l3 3-3 3" }, { d: "M14.5 6.5l3 3" }, { d: "M3 21l1-4 9.5-9.5 3 3L7 20z" }],
  hand: [{ d: "M8 13V5a1.5 1.5 0 0 1 3 0v6" }, { d: "M11 10V4a1.5 1.5 0 0 1 3 0v7" }, { d: "M14 10V6a1.5 1.5 0 0 1 3 0v8c0 4-2 7-6 7-3 0-4.5-1.5-6-4l-2-3a1.5 1.5 0 0 1 2.5-1.5L8 15" }],
  redo: [{ d: "M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" }, { d: "M21 3v5h-5" }],
  plus: [{ d: "M12 5v14" }, { d: "M5 12h14" }],
  minus: [{ d: "M5 12h14" }],
  fit: [{ d: "M4 9V4h5" }, { d: "M20 9V4h-5" }, { d: "M4 15v5h5" }, { d: "M20 15v5h-5" }],
  wand: [{ d: "M15 4V2" }, { d: "M15 16v-2" }, { d: "M8 9h2" }, { d: "M20 9h2" }, { d: "M17.8 11.8L19 13" }, { d: "M15 9h.01" }, { d: "M17.8 6.2L19 5" }, { d: "M3 21l9-9" }, { d: "M12.2 6.2L11 5" }],
  bucket: [{ d: "M4 11l7-7 9 9-7 7z" }, { d: "M20 17c1 1.5 1.5 2.5 1.5 3.5a1.5 1.5 0 0 1-3 0c0-1 .5-2 1.5-3.5z" }],
  close: [{ d: "M6 6l12 12" }, { d: "M18 6L6 18" }],
});

const IE = {
  has: false, w: 0, h: 0, name: "bild", base: null, orig: null, mask: null, maskBox: null,
  undo: [], redo: [], view: { z: 1, x: 0, y: 0 }, fitMode: true,
  tool: "rect", sub: false, size: 40, color: "#000000", grow: 6, engine: lsGet("p5ieEngine") || "lama",
  engines: null, busy: null, dl: {}, showOrig: false, shape: null, cursor: null, reveal: null, space: false, fmt: "png", quality: 90,
  cv: null, ptrs: new Map(), gesture: null, drag: null, raf: 0, ro: null, rain: null,
};
const IE_TOOLS = [
  ["rect", "rect", "Rechteck", "R"], ["ellipse", "ellipse", "Ellipse", "E"], ["lasso", "lasso", "Lasso", "L"], ["mbrush", "mbrush", "Maskenpinsel", "M"],
  ["paint", "brush", "Pinsel", "B"], ["pick", "pick", "Pipette", "I"], ["hand", "hand", "Verschieben", "H"],
];
const IE_HINT = {
  rect: "Ziehe ein Rechteck über das, was weg soll. Mehrere Auswahlen sind möglich – danach „Entfernen“.",
  ellipse: "Ziehe eine Ellipse über das, was weg soll.",
  lasso: "Fahre mit dem Finger oder der Maus um das, was weg soll – beim Loslassen schließt sich die Auswahl.",
  mbrush: "Male über das, was weg soll. Mit „Abziehen“ radierst du Teile der Auswahl wieder weg.",
  paint: "Male mit der gewählten Farbe, z. B. über einfarbige Hintergründe. Die Pipette nimmt die Farbe aus dem Bild.",
  pick: "Tippe auf eine Stelle im Bild, um ihre Farbe aufzunehmen.",
  hand: "Ziehe das Bild. Mit zwei Fingern (oder dem Mausrad) zoomst du jederzeit.",
};
const IE_STAGE = { lama: "LaMa", migan: "MI-GAN" };
const IE_ENGINE_TXT = {
  lama: ["LaMa", "Beste Qualität für Text, Logos und Personen – etwas langsamer."],
  migan: ["MI-GAN", "Schnell und klein – für einfache Flächen und Verläufe."],
};
const ieMB = n => (n / 1048576).toFixed(n > 1e8 ? 0 : 1);
const ieCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
const ieGrab = (src, x, y, w, h) => { const c = ieCanvas(w, h); c.getContext("2d").drawImage(src, x, y, w, h, 0, 0, w, h); return c; };
const ieBlob = (c, type = "image/png", q) => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error(T("Das Bild konnte nicht erzeugt werden."))), type, q));

/* ------------------------------------------------------------------ page --- */
function imgEditPage() {
  S.view = "edit"; clearInterval(S.logTimer); clearInterval(S.upTimer);
  const back = () => { ieStopRaf(); dashboard(); };
  const stage = h("div", { class: "ie-stage" });
  IE.cv = h("canvas", { class: "ie-cv" });
  stage.append(IE.cv);
  IE.hud = h("div", { class: "ie-hud", hidden: true });
  IE.empty = h("div", { class: "ie-empty" },
    h("div", { class: "ie-drop" }, icon("brush", 46),
      h("h2", {}, T("Bild bearbeiten")),
      h("p", {}, T("Ziehe ein Bild hierher, füge es mit Strg+V ein oder wähle eine Datei. Es bleibt in deinem Browser – nur der Ausschnitt, den du füllen lässt, geht kurz zum Server.")),
      h("button", { class: "btn primary", onclick: iePick }, icon("upload"), T("Bild wählen"))));
  stage.append(IE.hud, IE.empty);
  IE.stage = stage;
  IE.bar = h("div", { class: "ie-bar" });
  IE.hint = h("div", { class: "ie-hint" });
  IE.side = h("aside", { class: "ie-side" });
  fill(app,
    h("header", { class: "top" }, h("div", { class: "in" }, logoEl("edit"), h("div", { class: "spacer" }),
      h("button", { class: "btn tb", onclick: back }, icon("back"), h("span", { class: "lbl" }, T("Zurück zum Dashboard"))),
      h("button", { class: "btn tb icon", title: T("Einstellungen"), onclick: () => wizard(true) }, icon("gear", 20)))),
    h("main", { class: "ie" }, IE.bar, IE.hint, h("div", { class: "ie-body" }, stage, IE.side)));
  ieBindStage();
  ieRefresh();
  IE.ro && IE.ro.disconnect();
  IE.ro = new ResizeObserver(() => { ieSize(); if (IE.fitMode) ieFit(); ieRender(); });
  IE.ro.observe(stage);
  ieSize(); if (IE.has) ieFit(); ieRender();
  api("/imgedit/engines").then(d => { IE.engines = d; if (!d.engines.find(e => e.id === IE.engine)) IE.engine = "lama"; ieRefresh(); }).catch(e => toast(e.message, "bad"));
}

function ieSize() {
  const r = IE.stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  IE.cw = Math.max(50, r.width); IE.ch = Math.max(50, r.height); IE.dpr = dpr;
  IE.cv.width = Math.round(IE.cw * dpr); IE.cv.height = Math.round(IE.ch * dpr);
  IE.cv.style.width = IE.cw + "px"; IE.cv.style.height = IE.ch + "px";
  IE.fx = null;
}
function ieFit() {
  if (!IE.has) return;
  const pad = 14, z = Math.min((IE.cw - pad * 2) / IE.w, (IE.ch - pad * 2) / IE.h);
  IE.view = { z, x: (IE.cw - IE.w * z) / 2, y: (IE.ch - IE.h * z) / 2 }; IE.fitMode = true;
}
function ieZoomAt(cx, cy, z) {
  z = Math.min(Math.max(z, Math.min(0.02, IE.view.z)), 32);
  const k = z / IE.view.z;
  IE.view = { z, x: cx - (cx - IE.view.x) * k, y: cy - (cy - IE.view.y) * k }; IE.fitMode = false;
  ieRender(); ieUpdateZoomLabel();
}
const ieToImg = (cx, cy) => { const r = IE.cv.getBoundingClientRect(); return [(cx - r.left - IE.view.x) / IE.view.z, (cy - r.top - IE.view.y) / IE.view.z]; };

/* ---------------------------------------------------------------- loading --- */
function iePick() { pickFiles(f => f[0] && ieLoadFile(f[0].file), false); }
async function ieLoadFile(file) {
  if (!file || !(file.type || "").startsWith("image/")) { toast(T("Das ist kein Bild."), "bad"); return; }
  if (IE.has && IE.undo.length && !confirm(T("Das aktuelle Bild mit allen Änderungen verwerfen und ein neues laden?"))) return;
  let bmp;
  try { bmp = await createImageBitmap(file); } catch {
    try { bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); }); }
    catch { toast(T("Das Bild konnte nicht gelesen werden."), "bad"); return; }
  }
  const w = bmp.width, h2 = bmp.height;
  if (w * h2 > 40e6) { toast(T("Das Bild ist zu groß (mehr als 40 Megapixel)."), "bad"); return; }
  IE.w = w; IE.h = h2; IE.name = (file.name || "bild").replace(/\.[^.]+$/, "") || "bild";
  IE.base = ieCanvas(w, h2); IE.base.getContext("2d").drawImage(bmp, 0, 0);
  IE.orig = ieCanvas(w, h2); IE.orig.getContext("2d").drawImage(IE.base, 0, 0);
  IE.mask = ieCanvas(w, h2); IE.maskBox = null; IE.undo = []; IE.redo = []; IE.has = true; IE.reveal = null; IE.shape = null;
  IE.size = Math.max(4, Math.round(Math.min(w, h2) * 0.02)); IE.fitMode = true;
  ieSize(); ieFit(); ieRefresh(); ieRender();
}

/* ----------------------------------------------------------------- render --- */
function ieRender() {
  IE.raf = 0;
  const cv = IE.cv; if (!cv || !cv.isConnected) return;
  const ctx = cv.getContext("2d"), { z, x, y } = IE.view, dpr = IE.dpr || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#050a07"; ctx.fillRect(0, 0, IE.cw, IE.ch);
  if (!IE.has) return;
  ctx.imageSmoothingEnabled = z < 2; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(IE.showOrig ? IE.orig : IE.base, x, y, IE.w * z, IE.h * z);
  ctx.strokeStyle = "rgba(0,255,90,.35)"; ctx.lineWidth = 1; ctx.strokeRect(x - .5, y - .5, IE.w * z + 1, IE.h * z + 1);
  if (!IE.showOrig) {
    if (IE.maskBox) { ctx.globalAlpha = IE.busy ? 0.25 + 0.2 * Math.sin(performance.now() / 160) : 0.5; ctx.drawImage(IE.mask, x, y, IE.w * z, IE.h * z); ctx.globalAlpha = 1; }
    if (IE.busy) ieRain(ctx);
    if (IE.reveal) ieReveal(ctx);
    if (IE.shape) ieShape(ctx);
    const c = IE.cursor;
    if (c && !IE.busy && (IE.tool === "mbrush" || IE.tool === "paint")) {
      ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(1.5, IE.size * z / 2), 0, Math.PI * 2);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke(); ctx.strokeStyle = "#000"; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  if (IE.busy || IE.reveal || IE.shape) ieWantRaf();
}
function ieWantRaf() { if (!IE.raf) IE.raf = requestAnimationFrame(ieRender); }
function ieStopRaf() { if (IE.raf) cancelAnimationFrame(IE.raf); IE.raf = 0; }
function ieShape(ctx) {
  const s = IE.shape, { z, x, y } = IE.view, X = v => x + v * z, Y = v => y + v * z;
  ctx.beginPath();
  if (s.t === "rect") ctx.rect(X(Math.min(s.x0, s.x1)), Y(Math.min(s.y0, s.y1)), Math.abs(s.x1 - s.x0) * z, Math.abs(s.y1 - s.y0) * z);
  else if (s.t === "ellipse") ctx.ellipse(X((s.x0 + s.x1) / 2), Y((s.y0 + s.y1) / 2), Math.abs(s.x1 - s.x0) * z / 2, Math.abs(s.y1 - s.y0) * z / 2, 0, 0, Math.PI * 2);
  else { s.pts.forEach((p, i) => i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1]))); ctx.closePath(); }
  ctx.fillStyle = s.sub ? "rgba(255,77,94,.18)" : "rgba(0,255,90,.18)"; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = "#000"; ctx.setLineDash([]); ctx.stroke();
  ctx.strokeStyle = s.sub ? "#ff4d5e" : "#00ff5a"; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -performance.now() / 40; ctx.stroke(); ctx.setLineDash([]);
}
/* Matrix rain inside the marked places while a fill is running */
function ieRain(ctx) {
  const W = Math.round(IE.cw), H = Math.round(IE.ch), D = IE.dpr || 1;
  if (!IE.rain || IE.rain.w !== W || IE.rain.h !== H) {
    const trail = ieCanvas(W, H), tmp = ieCanvas(W, H);
    IE.rain = { w: W, h: H, trail, tmp, cols: Array.from({ length: Math.ceil(W / 12) }, () => Math.random() * H) };
  }
  const R = IE.rain, t = R.trail.getContext("2d"), m = R.tmp.getContext("2d");
  t.globalCompositeOperation = "destination-out"; t.fillStyle = "rgba(0,0,0,.14)"; t.fillRect(0, 0, W, H); t.globalCompositeOperation = "source-over";
  t.font = "13px ui-monospace,monospace";
  const glyphs = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789p5";
  R.cols.forEach((cy, i) => {
    t.fillStyle = "#d8ffe6"; t.fillText(glyphs[(Math.random() * glyphs.length) | 0], i * 12, cy);
    t.fillStyle = "#00ff5a"; t.fillText(glyphs[(Math.random() * glyphs.length) | 0], i * 12, cy - 14);
    R.cols[i] = cy > H + Math.random() * 300 ? -Math.random() * 120 : cy + 8 + Math.random() * 6;
  });
  m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = "source-over"; m.clearRect(0, 0, W, H); m.drawImage(R.trail, 0, 0);
  m.globalCompositeOperation = "destination-in"; m.drawImage(IE.mask, IE.view.x, IE.view.y, IE.w * IE.view.z, IE.h * IE.view.z);
  ctx.save(); ctx.setTransform(D, 0, 0, D, 0, 0); ctx.globalAlpha = 0.95; ctx.drawImage(R.tmp, 0, 0, W, H); ctx.restore();
  if (IE.maskBox) {                                   // a scan line wandering up and down over the marked area
    const b = IE.maskBox, { z, x, y } = IE.view, p = (Math.sin(performance.now() / 420) + 1) / 2, ly = y + (b.y0 + (b.y1 - b.y0) * p) * z;
    const g = ctx.createLinearGradient(0, ly - 14, 0, ly + 14);
    g.addColorStop(0, "rgba(0,255,90,0)"); g.addColorStop(.5, "rgba(120,255,170,.55)"); g.addColorStop(1, "rgba(0,255,90,0)");
    ctx.save(); ctx.beginPath(); ctx.rect(x + b.x0 * z, y + b.y0 * z, (b.x1 - b.x0) * z, (b.y1 - b.y0) * z); ctx.clip();
    ctx.fillStyle = g; ctx.fillRect(x + b.x0 * z, ly - 14, (b.x1 - b.x0) * z, 28); ctx.restore();
  }
}
function ieReveal(ctx) {
  const r = IE.reveal, k = (performance.now() - r.t0) / 900;
  if (k >= 1) { IE.reveal = null; return; }
  const { z, x, y } = IE.view;
  ctx.save(); ctx.globalAlpha = (1 - k) * 0.7; ctx.shadowColor = "#00ff5a"; ctx.shadowBlur = 18 * (1 - k);
  ctx.drawImage(r.c, x + r.x * z, y + r.y * z, r.c.width * z, r.c.height * z); ctx.restore();
}

/* ------------------------------------------------------------------ input --- */
function ieBindStage() {
  const cv = IE.cv;
  cv.addEventListener("pointerdown", ieDown); cv.addEventListener("pointermove", ieMove);
  cv.addEventListener("pointerup", ieUp); cv.addEventListener("pointercancel", ieUp);
  cv.addEventListener("pointerleave", () => { IE.cursor = null; ieRender(); });
  cv.addEventListener("wheel", e => {
    if (!IE.has) return; e.preventDefault();
    const r = cv.getBoundingClientRect();
    ieZoomAt(e.clientX - r.left, e.clientY - r.top, IE.view.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)));
  }, { passive: false });
  cv.addEventListener("contextmenu", e => e.preventDefault());
  const st = IE.stage;
  st.addEventListener("dragover", e => { e.preventDefault(); st.classList.add("drop"); });
  st.addEventListener("dragleave", () => st.classList.remove("drop"));
  st.addEventListener("drop", e => { e.preventDefault(); st.classList.remove("drop"); const f = [...(e.dataTransfer.files || [])].find(x => x.type.startsWith("image/")); if (f) ieLoadFile(f); });
}
function ieGestureStart() {
  const [a, b] = [...IE.ptrs.values()];
  IE.gesture = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, v: { ...IE.view } };
  IE.drag = null; IE.shape = null;
}
function ieDown(e) {
  if (!IE.has) return;
  IE.cv.setPointerCapture(e.pointerId);
  IE.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (IE.ptrs.size === 2) { if (IE.drag && IE.drag.undoSnap) ieStrokeCancel(); ieGestureStart(); return; }
  if (IE.ptrs.size > 2 || IE.busy) return;
  const pan = IE.tool === "hand" || IE.space || e.button === 1 || e.button === 2;
  if (pan) { IE.drag = { pan: true, x: e.clientX, y: e.clientY, v: { ...IE.view } }; IE.cv.classList.add("grab"); return; }
  const [ix, iy] = ieToImg(e.clientX, e.clientY), sub = IE.sub !== e.altKey, t = IE.tool;
  if (t === "pick") { iePickColor(ix, iy); return; }
  if (t === "rect" || t === "ellipse") { IE.drag = { sel: true }; IE.shape = { t, x0: ix, y0: iy, x1: ix, y1: iy, sub }; }
  else if (t === "lasso") { IE.drag = { sel: true }; IE.shape = { t, pts: [[ix, iy]], sub }; }
  else if (t === "mbrush") { IE.drag = { stroke: true, sub, last: [ix, iy] }; ieStroke(IE.mask, [ix, iy], [ix, iy], sub ? null : "#00ff5a", sub); ieMaskGrow(ix, iy, IE.size / 2 + 2, sub); }
  else if (t === "paint") {
    const snap = ieCanvas(IE.w, IE.h); snap.getContext("2d").drawImage(IE.base, 0, 0);
    IE.drag = { stroke: true, paint: true, last: [ix, iy], undoSnap: snap, box: { x0: ix, y0: iy, x1: ix, y1: iy } };
    ieStroke(IE.base, [ix, iy], [ix, iy], IE.color); ieBox(IE.drag.box, ix, iy);
  }
  ieRender();
}
function ieMove(e) {
  const r = IE.cv.getBoundingClientRect();
  IE.cursor = e.pointerType === "mouse" ? { x: e.clientX - r.left, y: e.clientY - r.top } : null;
  const p = IE.ptrs.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; }
  if (IE.gesture && IE.ptrs.size >= 2) {
    const [a, b] = [...IE.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, g = IE.gesture;
    const cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top, z = Math.min(32, Math.max(0.02, g.v.z * d / g.d)), k = z / g.v.z;
    IE.view = { z, x: cx - (g.cx - r.left - g.v.x) * k, y: cy - (g.cy - r.top - g.v.y) * k }; IE.fitMode = false;
    ieRender(); ieUpdateZoomLabel(); return;
  }
  const dr = IE.drag;
  if (!dr) { if (IE.cursor && !IE.busy) ieRender(); return; }
  if (dr.pan) { IE.view = { ...dr.v, x: dr.v.x + e.clientX - dr.x, y: dr.v.y + e.clientY - dr.y }; IE.fitMode = false; ieRender(); return; }
  const [ix, iy] = ieToImg(e.clientX, e.clientY);
  if (dr.sel && IE.shape) {
    const s = IE.shape;
    if (s.t === "lasso") { const l = s.pts[s.pts.length - 1]; if (Math.hypot(ix - l[0], iy - l[1]) * IE.view.z > 2) s.pts.push([ix, iy]); }
    else { s.x1 = ix; s.y1 = iy; if (e.shiftKey) { const m = Math.max(Math.abs(s.x1 - s.x0), Math.abs(s.y1 - s.y0)); s.x1 = s.x0 + Math.sign(s.x1 - s.x0 || 1) * m; s.y1 = s.y0 + Math.sign(s.y1 - s.y0 || 1) * m; } }
  } else if (dr.stroke) {
    const c = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (c.length ? c : [e])) {
      const q = ieToImg(ev.clientX, ev.clientY);
      if (dr.paint) { ieStroke(IE.base, dr.last, q, IE.color); ieBox(dr.box, q[0], q[1]); }
      else { ieStroke(IE.mask, dr.last, q, dr.sub ? null : "#00ff5a", dr.sub); ieMaskGrow(q[0], q[1], IE.size / 2 + 2, dr.sub); }
      dr.last = q;
    }
  }
  ieRender();
}
function ieUp(e) {
  IE.ptrs.delete(e.pointerId);
  if (IE.gesture) { if (IE.ptrs.size < 2) IE.gesture = null; return; }
  const dr = IE.drag; IE.drag = null; IE.cv.classList.remove("grab");
  if (!dr) return;
  if (dr.sel && IE.shape) ieCommitShape(IE.shape);
  if (dr.paint) ieStrokeEnd(dr);
  if (dr.stroke || dr.sel) ieRefresh(true);
  ieRender();
}
function ieStroke(canvas, a, b, color, erase) {
  const c = canvas.getContext("2d");
  c.save(); c.lineCap = c.lineJoin = "round"; c.lineWidth = IE.size;
  if (erase) { c.globalCompositeOperation = "destination-out"; c.strokeStyle = "#000"; } else c.strokeStyle = c.fillStyle = color;
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0] + 0.01, b[1]); c.stroke(); c.restore();
}
function ieBox(box, x, y) { const r = IE.size / 2 + 2; box.x0 = Math.min(box.x0, x - r); box.y0 = Math.min(box.y0, y - r); box.x1 = Math.max(box.x1, x + r); box.y1 = Math.max(box.y1, y + r); }
function ieMaskGrow(x, y, r, sub) {
  if (sub) return;
  const b = IE.maskBox || (IE.maskBox = { x0: x, y0: y, x1: x, y1: y });
  b.x0 = Math.min(b.x0, x - r); b.y0 = Math.min(b.y0, y - r); b.x1 = Math.max(b.x1, x + r); b.y1 = Math.max(b.y1, y + r);
}
function ieCommitShape(s) {
  IE.shape = null;
  const c = IE.mask.getContext("2d");
  c.save();
  if (s.sub) c.globalCompositeOperation = "destination-out";
  c.fillStyle = "#00ff5a"; c.beginPath();
  let x0, y0, x1, y1;
  if (s.t === "lasso") {
    if (s.pts.length < 3) { c.restore(); return; }
    s.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath();
    x0 = Math.min(...s.pts.map(p => p[0])); x1 = Math.max(...s.pts.map(p => p[0])); y0 = Math.min(...s.pts.map(p => p[1])); y1 = Math.max(...s.pts.map(p => p[1]));
  } else {
    x0 = Math.min(s.x0, s.x1); x1 = Math.max(s.x0, s.x1); y0 = Math.min(s.y0, s.y1); y1 = Math.max(s.y0, s.y1);
    if (x1 - x0 < 2 || y1 - y0 < 2) { c.restore(); return; }
    if (s.t === "rect") c.rect(x0, y0, x1 - x0, y1 - y0); else c.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0, 0, Math.PI * 2);
  }
  c.fill(); c.restore();
  if (!s.sub) ieMaskGrow((x0 + x1) / 2, (y0 + y1) / 2, 0, false), Object.assign(IE.maskBox, { x0: Math.min(IE.maskBox.x0, x0), y0: Math.min(IE.maskBox.y0, y0), x1: Math.max(IE.maskBox.x1, x1), y1: Math.max(IE.maskBox.y1, y1) });
}
function ieStrokeCancel() { const d = IE.drag; if (d && d.undoSnap) { IE.base.getContext("2d").clearRect(0, 0, IE.w, IE.h); IE.base.getContext("2d").drawImage(d.undoSnap, 0, 0); } IE.drag = null; }
function ieStrokeEnd(d) {
  const b = d.box, x = Math.max(0, Math.floor(b.x0)), y = Math.max(0, Math.floor(b.y0)), w = Math.min(IE.w, Math.ceil(b.x1)) - x, hh = Math.min(IE.h, Math.ceil(b.y1)) - y;
  if (w < 1 || hh < 1) return;
  iePushUndo({ x, y, before: ieGrab(d.undoSnap, x, y, w, hh), after: ieGrab(IE.base, x, y, w, hh) });
}
function iePickColor(ix, iy) {
  const x = Math.round(ix), y = Math.round(iy);
  if (x < 0 || y < 0 || x >= IE.w || y >= IE.h) return;
  const r = 2, x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), w = Math.min(IE.w, x + r + 1) - x0, hh = Math.min(IE.h, y + r + 1) - y0;
  const d = IE.base.getContext("2d").getImageData(x0, y0, w, hh).data; let R = 0, G = 0, B = 0; const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; }
  IE.color = "#" + [R, G, B].map(v => Math.round(v / n).toString(16).padStart(2, "0")).join("");
  IE.tool = "paint"; ieRefresh();
}

/* ------------------------------------------------------------ undo / redo --- */
function iePushUndo(p) {
  IE.undo.push(p); IE.redo = [];
  let px = IE.undo.reduce((s, u) => s + u.before.width * u.before.height * 2, 0);
  while (IE.undo.length > 1 && (IE.undo.length > 40 || px > 150e6)) { const u = IE.undo.shift(); px -= u.before.width * u.before.height * 2; }
  ieRefresh(true);
}
function ieApply(p, which) { const c = IE.base.getContext("2d"); c.clearRect(p.x, p.y, p[which].width, p[which].height); c.drawImage(p[which], p.x, p.y); }
function ieUndo() { if (IE.busy) return; const p = IE.undo.pop(); if (!p) return; ieApply(p, "before"); IE.redo.push(p); ieRefresh(true); ieRender(); }
function ieRedo() { if (IE.busy) return; const p = IE.redo.pop(); if (!p) return; ieApply(p, "after"); IE.undo.push(p); ieRefresh(true); ieRender(); }
function ieClearMask() { if (IE.mask) IE.mask.getContext("2d").clearRect(0, 0, IE.w, IE.h); IE.maskBox = null; IE.shape = null; ieRefresh(true); ieRender(); }

/* ---------------------------------------------------------- mask → server --- */
/** The exact box around the marked pixels (the stored box can be too big after erasing), or null when nothing is marked. */
function ieMaskBounds() {
  const b = IE.maskBox; if (!b) return null;
  const x = Math.max(0, Math.floor(b.x0)), y = Math.max(0, Math.floor(b.y0)), w = Math.min(IE.w, Math.ceil(b.x1)) - x, hh = Math.min(IE.h, Math.ceil(b.y1)) - y;
  if (w < 1 || hh < 1) return null;
  const d = IE.mask.getContext("2d").getImageData(x, y, w, hh).data;
  let x0 = w, y0 = hh, x1 = -1, y1 = -1;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 127) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  return x1 < 0 ? null : { x0: x + x0, y0: y + y0, x1: x + x1 + 1, y1: y + y1 + 1 };
}
function ieMaskPng(x, y, w, hh) {
  const src = IE.mask.getContext("2d").getImageData(x, y, w, hh), out = ieCanvas(w, hh), oc = out.getContext("2d"), od = oc.createImageData(w, hh);
  for (let i = 0; i < src.data.length; i += 4) { const v = src.data[i + 3] > 127 ? 255 : 0; od.data[i] = od.data[i + 1] = od.data[i + 2] = v; od.data[i + 3] = 255; }
  oc.putImageData(od, 0, 0); return ieBlob(out);
}
async function ieRemove() {
  if (IE.busy || !IE.has) return;
  const e = (IE.engines && IE.engines.engines.find(x => x.id === IE.engine));
  if (!e || !e.ready) { toast(T("Lade zuerst das Modell dieser Engine."), "bad"); return; }
  const b = ieMaskBounds();
  if (!b) { toast(T("Markiere zuerst, was entfernt werden soll."), "bad"); return; }
  const bw = b.x1 - b.x0, bh = b.y1 - b.y0, m = Math.round(Math.min(500, Math.max(160, Math.max(bw, bh) * 0.5)) + IE.grow);
  const x0 = Math.max(0, b.x0 - m), y0 = Math.max(0, b.y0 - m), x1 = Math.min(IE.w, b.x1 + m), y1 = Math.min(IE.h, b.y1 + m), w = x1 - x0, hh = y1 - y0;
  IE.busy = { stage: "upload", progress: 0, eta: null, id: null, cancel: false }; ieRefresh(); ieRender();
  const t0 = performance.now();
  try {
    const fd = new FormData();
    fd.append("image", await ieBlob(ieGrab(IE.base, x0, y0, w, hh)), "image.png");
    fd.append("mask", await ieMaskPng(x0, y0, w, hh), "mask.png");
    fd.append("engine", IE.engine); fd.append("grow", String(IE.grow));
    let job = await api("/imgedit/inpaint", { method: "POST", body: fd });
    IE.busy.id = job.id;
    while (job.state === "queued" || job.state === "running") {
      Object.assign(IE.busy, { stage: job.stage, progress: job.progress, eta: job.eta, queued: job.state === "queued" }); ieHud();
      await new Promise(r => setTimeout(r, 220));
      if (IE.busy.cancel) { api(`/imgedit/job/${job.id}/cancel`, { method: "POST" }).catch(() => {}); throw new Error("cancel"); }
      job = await api(`/imgedit/job/${job.id}`);
    }
    if (job.state !== "done") throw new Error(job.error || T("Abgebrochen"));
    IE.busy.stage = "done"; IE.busy.progress = 1; ieHud();
    const r = await fetch(`/api/imgedit/job/${job.id}/result`, { headers: { "X-Requested-With": "p5assets" } });
    if (!r.ok) throw new Error(T("Fehler {0}", r.status));
    const bmp = await createImageBitmap(await r.blob());
    const before = ieGrab(IE.base, x0, y0, w, hh), c = IE.base.getContext("2d");
    c.clearRect(x0, y0, w, hh); c.drawImage(bmp, x0, y0);
    iePushUndo({ x: x0, y: y0, before, after: ieGrab(IE.base, x0, y0, w, hh) });
    const mb = IE.maskBox; IE.reveal = { t0: performance.now(), c: ieGrab(IE.mask, Math.floor(mb.x0), Math.floor(mb.y0), Math.ceil(mb.x1 - mb.x0), Math.ceil(mb.y1 - mb.y0)), x: Math.floor(mb.x0), y: Math.floor(mb.y0) };
    IE.mask.getContext("2d").clearRect(0, 0, IE.w, IE.h); IE.maskBox = null;
    toast(T("Entfernt ✓ ({0} s)", ((performance.now() - t0) / 1000).toFixed(1)), "ok", { label: T("Rückgängig"), fn: async () => { ieUndo(); } });
  } catch (err) {
    if (err.message !== "cancel") toast(err.message, "bad"); else toast(T("Abgebrochen"));
  } finally { IE.busy = null; ieRefresh(); ieRender(); }
}
function ieFillColor() {
  const b = ieMaskBounds(); if (!b) { toast(T("Markiere zuerst, was entfernt werden soll."), "bad"); return; }
  const w = b.x1 - b.x0, hh = b.y1 - b.y0, before = ieGrab(IE.base, b.x0, b.y0, w, hh), t = ieCanvas(w, hh), c = t.getContext("2d");
  c.fillStyle = IE.color; c.fillRect(0, 0, w, hh); c.globalCompositeOperation = "destination-in"; c.drawImage(IE.mask, b.x0, b.y0, w, hh, 0, 0, w, hh);
  IE.base.getContext("2d").drawImage(t, b.x0, b.y0);
  iePushUndo({ x: b.x0, y: b.y0, before, after: ieGrab(IE.base, b.x0, b.y0, w, hh) });
  ieClearMask();
}

/* ------------------------------------------------------------ text detection --- */
async function ieDetect() {
  if (IE.busy || !IE.has) return;
  const k = Math.min(1, 1536 / Math.max(IE.w, IE.h)), c = ieCanvas(Math.round(IE.w * k), Math.round(IE.h * k));
  c.getContext("2d").drawImage(IE.base, 0, 0, c.width, c.height);
  IE.busy = { stage: "detect", progress: 0.3, eta: null, id: null, cancel: false }; ieRefresh(); ieRender();
  try {
    const fd = new FormData(); fd.append("image", await ieBlob(c, "image/jpeg", 0.92), "image.jpg");
    const d = await api("/imgedit/detect", { method: "POST", body: fd });
    if (!d.boxes.length) { toast(T("Kein Text gefunden.")); return; }
    const m = IE.mask.getContext("2d"); m.fillStyle = "#00ff5a";
    for (const q of d.boxes) {
      m.beginPath(); q.forEach((p, i) => i ? m.lineTo(p[0] * IE.w, p[1] * IE.h) : m.moveTo(p[0] * IE.w, p[1] * IE.h)); m.closePath(); m.fill();
      const xs = q.map(p => p[0] * IE.w), ys = q.map(p => p[1] * IE.h), b = IE.maskBox || (IE.maskBox = { x0: IE.w, y0: IE.h, x1: 0, y1: 0 });
      b.x0 = Math.min(b.x0, ...xs); b.x1 = Math.max(b.x1, ...xs); b.y0 = Math.min(b.y0, ...ys); b.y1 = Math.max(b.y1, ...ys);
    }
    toast(TP(d.boxes.length, "{0} Textstelle markiert – prüfe die Auswahl, ziehe Unerwünschtes mit „Abziehen“ ab.", "{0} Textstellen markiert – prüfe die Auswahl, ziehe Unerwünschtes mit „Abziehen“ ab."), "ok");
  } catch (e) { toast(e.message, "bad"); } finally { IE.busy = null; ieRefresh(); ieRender(); }
}

/* ------------------------------------------------------------- model download --- */
async function ieDownload(id) {
  if (IE.dl[id]) return;
  IE.dl[id] = { p: 0 }; ieRefresh();
  try {
    let job = await api(`/imgedit/models/${id}/download`, { method: "POST" });
    while (job.state === "queued" || job.state === "running") {
      IE.dl[id].p = job.progress; ieRefresh();
      await new Promise(r => setTimeout(r, 400));
      job = await api(`/imgedit/job/${job.id}`);
    }
    if (job.state !== "done") throw new Error(job.error || T("Download fehlgeschlagen"));
    toast(T("Modell geladen ✓"), "ok");
  } catch (e) { toast(e.message, "bad"); }
  delete IE.dl[id];
  try { IE.engines = await api("/imgedit/engines"); } catch { /* keep */ }
  ieRefresh();
}

/* ------------------------------------------------------------------ export --- */
async function ieExport() {
  if (!IE.has) return;
  const jpg = IE.fmt === "jpg", src = ieCanvas(IE.w, IE.h), c = src.getContext("2d");
  if (jpg) { c.fillStyle = "#fff"; c.fillRect(0, 0, IE.w, IE.h); }
  c.drawImage(IE.base, 0, 0);
  try {
    const blob = await ieBlob(src, jpg ? "image/jpeg" : "image/png", IE.quality / 100), a = h("a", { href: URL.createObjectURL(blob), download: `${IE.name}-bearbeitet.${jpg ? "jpg" : "png"}` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast(T("Exportiert ✓ ({0} MB)", (blob.size / 1048576).toFixed(1)), "ok");
  } catch (e) { toast(e.message, "bad"); }
}

/* ---------------------------------------------------------------------- UI --- */
function ieUpdateZoomLabel() { const l = $("#iezoom"); if (l) l.textContent = Math.round(IE.view.z * 100) + " %"; }
function ieHud() {
  const hud = IE.hud, b = IE.busy;
  if (!hud) return;
  hud.hidden = !b; if (!b) return;
  const pct = Math.round(b.progress * 100), n = 24, on = Math.round(b.progress * n);
  const names = { detect: T("Suche Schrift im Bild …"), upload: T("Ausschnitt wird vorbereitet …"), queued: T("Wartet auf die Warteschlange …"), loading: T("Modell wird geladen …"), filling: T("Fülle aus der Umgebung …"), done: T("Fertig") };
  const stage = b.queued ? names.queued : names[b.stage] || names.filling;
  fill(hud, h("div", { class: "ie-hudbox" },
    h("div", { class: "ie-hudt" }, h("span", { class: "spin" }), stage),
    h("div", { class: "ie-bars" }, "[", h("b", {}, "█".repeat(on)), "░".repeat(n - on), "] ", pct + " %"),
    h("div", { class: "ie-hudm" }, b.eta != null ? T("noch ca. {0} s", Math.max(1, Math.round(b.eta))) : "", " ",
      h("button", { class: "btn sm", onclick: () => { b.cancel = true; } }, icon("close", 14), T("Abbrechen")))));
}
function ieBtn(ic, title, fn, opts = {}) {
  return h("button", { class: "btn tb icon" + (opts.on ? " on" : ""), title, "aria-label": title, disabled: opts.disabled, onclick: fn, ...(opts.attrs || {}) }, icon(ic, opts.size || 20), opts.label ? h("span", { class: "lbl" }, opts.label) : null);
}
function ieRefresh(light) {
  if (!IE.bar || !IE.bar.isConnected) return;
  const off = !IE.has || !!IE.busy;
  IE.empty.hidden = IE.has;
  IE.cv.style.cursor = IE.tool === "hand" ? "grab" : IE.tool === "pick" ? "crosshair" : "crosshair";
  IE.hint.textContent = IE.has ? T(IE_HINT[IE.tool]) : "";
  IE.hint.hidden = !IE.has;
  const tools = IE_TOOLS.map(([id, ic, label, key]) => h("button", { class: "ie-tool" + (IE.tool === id ? " on" : ""), disabled: off, title: T(label) + " (" + key + ")", "aria-label": T(label), "aria-pressed": IE.tool === id,
    onclick: () => { IE.tool = id; ieRefresh(); } }, icon(ic, 20), h("span", {}, T(label))));
  fill(IE.bar, h("div", { class: "ie-tools" }, tools), h("div", { class: "ie-acts" },
    ieBtn("undo", T("Rückgängig") + " (Strg+Z)", ieUndo, { disabled: off || !IE.undo.length }),
    ieBtn("redo", T("Wiederholen") + " (Strg+Shift+Z)", ieRedo, { disabled: off || !IE.redo.length }),
    h("span", { class: "vsep" }),
    ieBtn("minus", T("Verkleinern"), () => ieZoomAt(IE.cw / 2, IE.ch / 2, IE.view.z / 1.4), { disabled: !IE.has }),
    h("button", { class: "btn tb zl", id: "iezoom", title: T("Auf 100 % setzen"), disabled: !IE.has, onclick: () => ieZoomAt(IE.cw / 2, IE.ch / 2, 1) }, Math.round(IE.view.z * 100) + " %"),
    ieBtn("plus", T("Vergrößern"), () => ieZoomAt(IE.cw / 2, IE.ch / 2, IE.view.z * 1.4), { disabled: !IE.has }),
    ieBtn("fit", T("Ganzes Bild anzeigen (0)"), () => { ieFit(); ieRender(); ieUpdateZoomLabel(); }, { disabled: !IE.has }),
    h("span", { class: "vsep" }),
    h("button", { class: "btn tb icon", title: T("Original ansehen (gedrückt halten)"), disabled: off || !IE.undo.length, "aria-label": T("Original ansehen (gedrückt halten)"),
      onpointerdown: () => { IE.showOrig = true; ieRender(); }, onpointerup: () => { IE.showOrig = false; ieRender(); }, onpointerleave: () => { if (IE.showOrig) { IE.showOrig = false; ieRender(); } } }, icon("eye", 20)),
    ieBtn("folder", T("Anderes Bild laden"), iePick, { disabled: !!IE.busy })));
  fill(IE.side, ieSide(off));
  ieHud(); ieUpdateZoomLabel();
}
function ieField(label, ...kids) { return h("div", { class: "ie-f" }, h("label", {}, label), ...kids); }
function ieSide(off) {
  const sel = ["rect", "ellipse", "lasso", "mbrush"].includes(IE.tool), brush = IE.tool === "mbrush" || IE.tool === "paint";
  const out = [];
  if (sel) out.push(h("div", { class: "ie-seg", role: "group" },
    h("button", { class: !IE.sub ? "on" : "", disabled: off, onclick: () => { IE.sub = false; ieRefresh(); } }, "+ " + T("Hinzufügen")),
    h("button", { class: IE.sub ? "on" : "", disabled: off, onclick: () => { IE.sub = true; ieRefresh(); } }, "− " + T("Abziehen"))));
  if (brush) out.push(ieField(T("Pinselgröße"), h("div", { class: "row" },
    h("input", { type: "range", class: "grow", min: 2, max: Math.max(60, Math.round(Math.max(IE.w, IE.h) / 6)), value: IE.size, disabled: off, "aria-label": T("Pinselgröße"), oninput: e => { IE.size = +e.target.value; $("#iesz").textContent = IE.size + " px"; ieRender(); } }),
    h("span", { class: "ie-v", id: "iesz" }, IE.size + " px"))));
  if (IE.tool === "paint" || IE.tool === "pick") out.push(ieField(T("Farbe"), h("div", { class: "row" },
    h("input", { type: "color", class: "ie-col", value: IE.color, disabled: off, "aria-label": T("Farbe"), oninput: e => { IE.color = e.target.value; } }),
    ieBtn("pick", T("Pipette"), () => { IE.tool = "pick"; ieRefresh(); }, { disabled: off, size: 18 }),
    ...["#000000", "#ffffff"].map(c => h("button", { class: "ie-sw", style: `background:${c}`, "aria-label": c, title: c, disabled: off, onclick: () => { IE.color = c; ieRefresh(); } })))));
  const eng = IE.engines ? IE.engines.engines : [];
  const det = IE.engines && IE.engines.detector, ddl = IE.dl.detect;
  out.push(h("h3", { class: "ie-h" }, T("Entfernen")),
    det ? (det.ready ? h("button", { class: "btn sm ie-auto", disabled: off, onclick: ieDetect, title: T("Findet Schrift im Bild und markiert sie – du kannst die Auswahl danach noch ändern") }, icon("search", 15), T("Text automatisch erkennen"))
      : ddl ? h("div", { class: "ie-dlbar" }, h("i", { style: `width:${Math.round(ddl.p * 100)}%` }), h("span", {}, Math.round(ddl.p * 100) + " %"))
      : h("button", { class: "btn sm ie-auto", disabled: !IE.has, onclick: () => ieDownload("detect"), title: T("Kleines Modell (Texterkennung), wird einmal geladen") }, icon("download", 15), T("Texterkennung laden ({0} MB)", ieMB(det.size)))) : null,
    h("div", { class: "ie-engines" }, eng.map(e => {
      const [nm, desc] = IE_ENGINE_TXT[e.id] || [e.id, ""], dl = IE.dl[e.id];
      return h("div", { class: "ie-eng" + (IE.engine === e.id ? " on" : "") + (e.ready ? "" : " off") },
        h("button", { class: "ie-engb", disabled: !!IE.busy, "aria-pressed": IE.engine === e.id, onclick: () => { IE.engine = e.id; lsSet("p5ieEngine", e.id); ieRefresh(); } },
          h("b", {}, nm), h("small", {}, T(desc))),
        e.ready ? null : h("div", { class: "ie-dl" }, dl ? h("div", { class: "ie-dlbar" }, h("i", { style: `width:${Math.round(dl.p * 100)}%` }), h("span", {}, Math.round(dl.p * 100) + " %"))
          : h("button", { class: "btn sm", onclick: () => ieDownload(e.id) }, icon("download", 14), T("Modell laden ({0} MB)", ieMB(e.size)))));
    })),
    IE.engines ? null : h("p", { class: "hint" }, T("Lade Engines …")),
    ieField(T("Rand vergrößern"), h("div", { class: "row" },
      h("input", { type: "range", class: "grow", min: 0, max: 30, value: IE.grow, disabled: off, "aria-label": T("Rand vergrößern"), title: T("Macht die Auswahl um ein paar Pixel größer, damit Ränder und Schatten von Schrift mit verschwinden."), oninput: e => { IE.grow = +e.target.value; $("#iegr").textContent = IE.grow + " px"; } }),
      h("span", { class: "ie-v", id: "iegr" }, IE.grow + " px"))),
    h("button", { class: "btn primary ie-go", disabled: off || !IE.maskBox, onclick: ieRemove, title: T("Auswahl entfernen und aus der Umgebung füllen (Enter)") }, icon("wand", 18), T("Entfernen")),
    h("div", { class: "row wrap ie-sub" },
      h("button", { class: "btn sm", disabled: off || !IE.maskBox, onclick: ieFillColor, title: T("Die Auswahl mit der gewählten Farbe ausfüllen – praktisch bei einfarbigem Hintergrund") }, icon("bucket", 14), T("Mit Farbe füllen")),
      h("button", { class: "btn sm", disabled: off || !IE.maskBox, onclick: ieClearMask }, icon("close", 14), T("Auswahl aufheben"))),
    h("h3", { class: "ie-h" }, T("Exportieren")),
    h("div", { class: "row wrap" },
      h("select", { disabled: off, "aria-label": T("Format"), onchange: e => { IE.fmt = e.target.value; ieRefresh(); } }, h("option", { value: "png", selected: IE.fmt === "png" }, "PNG"), h("option", { value: "jpg", selected: IE.fmt === "jpg" }, "JPG")),
      IE.fmt === "jpg" ? h("input", { type: "range", class: "grow", min: 60, max: 100, value: IE.quality, disabled: off, "aria-label": T("Qualität"), oninput: e => { IE.quality = +e.target.value; $("#ieq").textContent = IE.quality + " %"; } }) : h("span", { class: "grow" }),
      IE.fmt === "jpg" ? h("span", { class: "ie-v", id: "ieq" }, IE.quality + " %") : null),
    h("button", { class: "btn ie-go", disabled: off, onclick: ieExport }, icon("download", 18), T("Auf diesem Gerät speichern")),
    h("p", { class: "hint" }, IE.has ? T("{0} × {1} px", IE.w, IE.h) : ""));
  return out;
}

/* --------------------------------------------------------------- shortcuts --- */
document.addEventListener("paste", e => {
  if (S.view !== "edit") return;
  const f = [...(e.clipboardData ? e.clipboardData.files : [])].find(x => x.type.startsWith("image/"));
  if (f) { e.preventDefault(); ieLoadFile(f); }
});
document.addEventListener("keydown", e => {
  if (S.view !== "edit") return;
  const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && t.type !== "range" && t.type !== "color") return;
  if (document.querySelector(".modalwrap")) return;
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod && k === "z") { e.preventDefault(); e.shiftKey ? ieRedo() : ieUndo(); return; }
  if (mod && k === "y") { e.preventDefault(); ieRedo(); return; }
  if (mod || e.altKey) return;
  if (e.key === " " && IE.has) { IE.space = true; IE.cv.classList.add("grab"); e.preventDefault(); return; }
  if (!IE.has) return;
  const tool = IE_TOOLS.find(x => x[3].toLowerCase() === k);
  if (tool && !IE.busy) { IE.tool = tool[0]; ieRefresh(); }
  else if (e.key === "Enter") { e.preventDefault(); ieRemove(); }
  else if (e.key === "Escape") { if (IE.busy) IE.busy.cancel = true; else ieClearMask(); }
  else if (e.key === "+" || e.key === "=") ieZoomAt(IE.cw / 2, IE.ch / 2, IE.view.z * 1.4);
  else if (e.key === "-") ieZoomAt(IE.cw / 2, IE.ch / 2, IE.view.z / 1.4);
  else if (e.key === "0") { ieFit(); ieRender(); ieUpdateZoomLabel(); }
  else if (e.key === "[" || e.key === "]") { IE.size = Math.max(2, Math.round(IE.size * (e.key === "]" ? 1.25 : 0.8))); ieRefresh(); ieRender(); }
});
document.addEventListener("keyup", e => { if (e.key === " " && IE.space) { IE.space = false; IE.cv && IE.cv.classList.remove("grab"); } });
