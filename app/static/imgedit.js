/* p5assets – Bildbearbeitung: Bilder laden, Text/Logos/Namen markieren (von Hand, per zauberstab oder automatisch erkannt) und inhaltsbasiert entfernen (LaMa auf dem Server),
   zuschneiden/erweitern, malen, zoomen, vergleichen, mehrere Bilder im Stapel bearbeiten, exportieren. Alles Bildliche passiert hier im Browser (Canvas);
   zum Füllen schickt die Seite nur den betroffenen Ausschnitt samt Maske an /api/imgedit/inpaint. Die Animation steht in imgedit-fx.js. */
"use strict";

Object.assign(ICONS, {
  rect: [{ d: "M4 6h16v12H4z" }],
  ellipse: [{ d: "M12 6c4.4 0 8 2.7 8 6s-3.6 6-8 6-8-2.7-8-6 3.6-6 8-6z" }],
  lasso: [{ d: "M7 19c-3 0-5-1.5-5-4 0-4 5-8 10-8s10 2.5 10 5-3 5-8 5c-2 0-3-1-3-2" }, { d: "M7 19c0 1.5 1 2.5 2 3" }],
  mbrush: [{ c: [12, 12, 7] }, { d: "M12 12h.01" }],
  wandtool: [{ d: "M4 20L16 8" }, { d: "M14 6l4 4" }, { d: "M19 2v3" }, { d: "M17.5 3.5h3" }, { d: "M5 4v2" }, { d: "M4 5h2" }],
  pick: [{ d: "M18 3l3 3-3 3" }, { d: "M14.5 6.5l3 3" }, { d: "M3 21l1-4 9.5-9.5 3 3L7 20z" }],
  hand: [{ d: "M8 13V5a1.5 1.5 0 0 1 3 0v6" }, { d: "M11 10V4a1.5 1.5 0 0 1 3 0v7" }, { d: "M14 10V6a1.5 1.5 0 0 1 3 0v8c0 4-2 7-6 7-3 0-4.5-1.5-6-4l-2-3a1.5 1.5 0 0 1 2.5-1.5L8 15" }],
  crop: [{ d: "M6 2v14a2 2 0 0 0 2 2h14" }, { d: "M18 22V8a2 2 0 0 0-2-2H2" }],
  compare: [{ d: "M12 3v18" }, { d: "M4 6h5v12H4z" }, { d: "M15 6h5v12h-5z" }],
  redo: [{ d: "M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" }, { d: "M21 3v5h-5" }],
  plus: [{ d: "M12 5v14" }, { d: "M5 12h14" }],
  minus: [{ d: "M5 12h14" }],
  fit: [{ d: "M4 9V4h5" }, { d: "M20 9V4h-5" }, { d: "M4 15v5h5" }, { d: "M20 15v5h-5" }],
  wand: [{ d: "M15 4V2" }, { d: "M15 16v-2" }, { d: "M8 9h2" }, { d: "M20 9h2" }, { d: "M17.8 11.8L19 13" }, { d: "M15 9h.01" }, { d: "M17.8 6.2L19 5" }, { d: "M3 21l9-9" }, { d: "M12.2 6.2L11 5" }],
  bucket: [{ d: "M4 11l7-7 9 9-7 7z" }, { d: "M20 17c1 1.5 1.5 2.5 1.5 3.5a1.5 1.5 0 0 1-3 0c0-1 .5-2 1.5-3.5z" }],
  close: [{ d: "M6 6l12 12" }, { d: "M18 6L6 18" }],
  eraser: [{ d: "M7 21h13" }, { d: "M5.5 13.5L14 5a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 18H8z" }, { d: "M5.5 13.5L11 18" }],
  panel: [{ d: "M4 5h16v14H4z" }, { d: "M15 5v14" }],
  chev: [{ d: "M6 9l6 6 6-6" }],
  check: [{ d: "M20 6L9 17l-5-5" }],
});

/* the settings are kept per browser, the pictures per session */
const IE = {
  open: false, mode: "page", root: null, docs: [], cur: -1, has: false,
  w: 0, h: 0, name: "bild", base: null, orig: null, mask: null, maskBox: null, undo: [], redo: [], view: { z: 1, x: 0, y: 0 }, fitMode: true, blocks: [], ctx: null, srcType: "png", edited: false, crop: null, status: "",
  tool: "rect", sub: false, size: 40, color: "#000000", grow: +(lsGet("p5ieGrow") || 8), snap: lsGet("p5ieSnap") !== "0", tab: "tool", padM: lsGet("p5iePadM") != null ? +lsGet("p5iePadM") : 10, sheetMin: false, sideHidden: lsGet("p5ieSide") === "0", sec: (() => { try { return JSON.parse(lsGet("p5ieSec") || "{}"); } catch { return {}; } })(), perf: 1, guides: null, edgeCache: null, grain: lsGet("p5ieGrain") !== "0", anim: lsGet("p5ieAnim") || "dissolve",
  tol: +(lsGet("p5ieTol") || 28), pad: +(lsGet("p5iePad") || 0), contig: lsGet("p5ieContig") !== "0", ratio: lsGet("p5ieRatio") || "2:3", outW: +(lsGet("p5ieOutW") || 0),
  engines: null, busy: null, dl: {}, cmp: false, cmpX: 0.5, shape: null, cursor: null, reveal: null, fx: null, space: false, fmt: "png", quality: 90, hover: -1,
  cv: null, ptrs: new Map(), gesture: null, drag: null, raf: 0, ro: null, batchOpt: { crop: true, text: true, sel: false },
};
const DOC_KEYS = ["w", "h", "name", "base", "orig", "mask", "maskBox", "undo", "redo", "view", "fitMode", "blocks", "ctx", "srcType", "edited", "crop", "status"];
const IE_TOOLS = [
  ["rect", "rect", "Rechteck", "R"], ["ellipse", "ellipse", "Ellipse", "E"], ["lasso", "lasso", "Lasso", "L"], ["mbrush", "mbrush", "Maskenpinsel", "M"], ["wand", "wandtool", "Zauberstab", "W"],
  ["paint", "brush", "Pinsel", "B"], ["pick", "pick", "Pipette", "I"], ["crop", "crop", "Zuschneiden", "C"], ["hand", "hand", "Verschieben", "H"],
];
const IE_HINT = {
  rect: "Ziehe ein Rechteck über das, was weg soll. Tippe auf eine erkannte Textstelle, um sie ab- oder wieder anzuwählen.",
  ellipse: "Ziehe eine Ellipse über das, was weg soll. Tippe auf eine erkannte Textstelle, um sie ab- oder wieder anzuwählen.",
  lasso: "Fahre mit dem Finger oder der Maus um das, was weg soll – beim Loslassen schließt sich die Auswahl. Tippe auf eine erkannte Textstelle, um sie ab- oder wieder anzuwählen.",
  mbrush: "Male über das, was weg soll. Mit „Abziehen“ radierst du Teile der Auswahl wieder weg.",
  wand: "Tippe auf eine Fläche oder Schrift: alles Ähnliche in der Farbe wird ausgewählt. Mit der Toleranz steuerst du, wie weit das geht.",
  paint: "Male mit der gewählten Farbe, z. B. über einfarbige Hintergründe. Die Pipette nimmt die Farbe aus dem Bild.",
  pick: "Tippe auf eine Stelle im Bild, um ihre Farbe aufzunehmen.",
  crop: "Ziehe den Rahmen auf das gewünschte Format. Er rastet am Bildrand und an starken Kanten ein (Strg gedrückt halten: ohne).",
  hand: "Ziehe das Bild. Mit zwei Fingern (oder dem Mausrad) zoomst du jederzeit.",
};
const IE_RATIOS = [["free", "Frei"], ["2:3", "2:3"], ["3:2", "3:2"], ["16:9", "16:9"], ["9:16", "9:16"], ["1:1", "1:1"]];
const ieMB = n => (n / 1048576).toFixed(n > 1e8 ? 0 : 1);
const ieCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const ieGrab = (src, x, y, w, h) => { const c = ieCanvas(w, h); c.getContext("2d").drawImage(src, x, y, w, h, 0, 0, c.width, c.height); return c; };
const ieBlob = (c, type = "image/png", q) => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error(T("Das Bild konnte nicht erzeugt werden."))), type, q));
const ieWait = ms => new Promise(r => setTimeout(r, ms));
const ieRatioVal = () => { if (IE.ratio === "free") return 0; const [a, b] = IE.ratio.split(":").map(Number); return a / b; };

/* ------------------------------------------------------------- pages --- */
/** The editor as its own page (brush symbol in the header). */
function imgEditPage() {
  S.view = "edit"; clearInterval(S.logTimer); clearInterval(S.upTimer);
  ieBuild("page");
}
/** The editor over what is open now (search dialog, preview, poster builder …): the picture to edit and what happens to the result.
 *  opts: { src: File | Blob | URL, name, title, srcType, onSave(blob, filename), onClose() } */
async function imgEditOpen(opts) {
  let blob = opts.src;
  try {
    if (typeof blob === "string") { const r = await fetch(blob, { headers: { "X-Requested-With": "p5assets" } }); if (!r.ok) throw new Error(T("Fehler {0}", r.status)); blob = await r.blob(); }
  } catch (e) { toast(e.message, "bad"); return; }
  if (!IE.open) {
    if (IE.has) ieStash();
    const keep = IE.docs.filter(d => d.edited);                           // unsaved work from the last visit
    IE.docs = keep.length && !confirm(T("Es liegt noch eine nicht gespeicherte Bearbeitung vor. Verwerfen und mit dem neuen Bild beginnen? (Abbrechen: beides behalten)")) ? keep : [];
    IE.cur = -1; IE.has = false;
    ieBuild("overlay");
  }
  const type = (blob.type || "").includes("jpeg") ? "jpeg" : "png";
  await ieAddBlob(blob, opts.name || "bild", { title: opts.title || "", onSave: opts.onSave, onClose: opts.onClose, saveLabel: opts.saveLabel, item: opts.item || null, slot: opts.slot || null, noBuilder: !!opts.noBuilder }, type);
}
/** The page-mode editor was left by another route (logo, settings …): release the screen lock, keep the pictures. */
function ieRelease() {
  document.documentElement.classList.remove("ie-lock");
  if (!IE.open || IE.mode !== "page") return;
  if (IE.has) ieStash();
  IE.open = false; ieStopRaf(); IE.ro && IE.ro.disconnect(); IE.root = null;
}
function ieClose() {
  if (IE.busy) return;
  IE.open = false; ieStopRaf(); document.documentElement.classList.remove("ie-lock");
  IE.ro && IE.ro.disconnect();
  const on = IE.docs[IE.cur] && IE.docs[IE.cur].ctx && IE.docs[IE.cur].ctx.onClose;
  if (IE.mode === "overlay" && IE.root) IE.root.remove();
  IE.root = null;
  if (IE.mode === "page") dashboard(); else if (on) on();
}
function ieBuild(mode) {
  IE.open = true; IE.mode = mode;
  document.documentElement.classList.add("ie-lock");
  const stage = h("div", { class: "ie-stage" });
  IE.cv = h("canvas", { class: "ie-cv" });
  IE.hud = h("div", { class: "ie-hud", hidden: true });
  IE.empty = h("div", { class: "ie-empty" },
    h("div", { class: "ie-drop" }, icon("brush", 46), h("h2", {}, T("Bild bearbeiten")),
      h("p", {}, T("Ziehe Bilder, ein ZIP oder einen Ordner hierher, füge sie mit Strg+V ein oder wähle Dateien. Sie bleiben in deinem Browser – nur der Ausschnitt, den du füllen lässt, geht kurz zum Server.")),
      h("div", { class: "row wrap", style: "justify-content:center" },
        h("button", { class: "btn primary", onclick: iePick }, icon("upload"), T("Bilder oder ZIP wählen")),
        h("button", { class: "btn", onclick: iePickFolder }, icon("folder"), T("Ordner wählen")))));
  IE.chip = h("button", { class: "ie-chip", hidden: true, type: "button", onclick: () => ieUndo() }, icon("close", 14), T("Auswahl verwerfen"));
  IE.hint = h("div", { class: "ie-hint" });
  stage.append(IE.cv, IE.hint, IE.empty, IE.chip);
  IE.stage = stage; IE.bar = h("div", { class: "ie-bar" }); IE.side = h("aside", { class: "ie-side" }); IE.strip = h("div", { class: "ie-docs" });
  const back = h("button", { class: "btn tb", onclick: ieClose }, icon("back"), h("span", { class: "lbl" }, mode === "page" ? T("Zurück zum Dashboard") : T("Zurück")));
  IE.title = h("div", { class: "ie-title" });
  IE.body = h("div", { class: "ie-body" }, IE.strip, stage, IE.side);
  const main = h("main", { class: "ie" }, IE.bar, IE.body);
  IE.main = main;
  if (mode === "page") {
    fill(app, h("header", { class: "top" }, h("div", { class: "in" }, logoEl("edit"), h("div", { class: "spacer" }), back,
      h("button", { class: "btn tb icon", title: T("Einstellungen"), onclick: () => wizard(true) }, icon("gear", 20)))), main);
    IE.root = app;
  } else {
    IE.root = h("div", { class: "ie-overlay" }, h("header", { class: "ie-oh" }, back, IE.title), main);
    document.body.append(IE.root);
  }
  ieBindStage();
  IE.ro && IE.ro.disconnect();
  IE.ro = new ResizeObserver(() => { ieSize(); if (IE.fitMode) ieFit(); ieRender(); });
  IE.ro.observe(stage);
  if (ieSimple()) { IE.tool = "mbrush"; IE.sub = false; }
  ieLayout(); ieSize(); if (IE.has) ieFit();
  ieRefresh(); ieRender();
  api("/imgedit/engines").then(d => { IE.engines = d; ieRefresh(); }).catch(e => toast(e.message, "bad"));
}
/** The editor is as tall as the screen (page mode: below the header); the page itself never scrolls, so pinching and the wheel only ever zoom the picture. */
function ieLayout() {
  if (!IE.open || !IE.main) return;
  if (IE.mode === "page") { const top = IE.main.getBoundingClientRect().top + window.scrollY; IE.main.style.height = Math.max(320, (window.visualViewport ? window.visualViewport.height : window.innerHeight) - top) + "px"; }
  else IE.main.style.height = "";
}
window.addEventListener("resize", () => ieLayout());
window.addEventListener("orientationchange", () => setTimeout(ieLayout, 200));
matchMedia("(max-width:860px)").addEventListener("change", () => { if (IE.open) { ieLayout(); ieRefresh(); } });
matchMedia("(max-width:600px)").addEventListener("change", () => { if (IE.open) { ieLayout(); ieRefresh(); } });
document.addEventListener("gesturestart", e => { if (IE.open) e.preventDefault(); });      // Safari: no page zoom while editing

function ieSize() {
  const r = IE.stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  IE.cw = Math.max(50, r.width); IE.ch = Math.max(50, r.height); IE.dpr = dpr;
  IE.cv.width = Math.round(IE.cw * dpr); IE.cv.height = Math.round(IE.ch * dpr);
  IE.cv.style.width = IE.cw + "px"; IE.cv.style.height = IE.ch + "px";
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

/* ----------------------------------------------------------- documents --- */
function ieThumb() {
  if (!IE.base) return "";
  const k = 72 / Math.max(IE.w, IE.h), c = ieCanvas(IE.w * k, IE.h * k);
  c.getContext("2d").drawImage(IE.base, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.7);
}
function ieStash() {
  const d = IE.docs[IE.cur]; if (!d) return;
  for (const k of DOC_KEYS) d[k] = IE[k];
  d.thumb = ieThumb();
}
function ieLoadDoc(d) {
  for (const k of DOC_KEYS) IE[k] = d[k];
  IE.has = true; IE.shape = null; IE.drag = null; IE.fx = null; IE.reveal = null; IE.cmp = false; IE.hover = -1;
}
function ieSwitch(i) {
  if (i === IE.cur || !IE.docs[i] || IE.busy) return;
  ieStash(); IE.cur = i; ieLoadDoc(IE.docs[i]);
  if (IE.fitMode) ieFit();
  ieRefresh(); ieRender();
}
async function ieAddBlob(blob, name, ctx, type) {
  let bmp;
  try { bmp = await createImageBitmap(blob); } catch {
    try { bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(blob); }); }
    catch { toast(T("Das Bild konnte nicht gelesen werden."), "bad"); return false; }
  }
  const w = bmp.width, h2 = bmp.height;
  if (w * h2 > 40e6) { toast(T("Das Bild ist zu groß (mehr als 40 Megapixel)."), "bad"); return false; }
  const base = ieCanvas(w, h2); base.getContext("2d").drawImage(bmp, 0, 0);
  const orig = ieCanvas(w, h2); orig.getContext("2d").drawImage(base, 0, 0);
  const doc = { w, h: h2, name: (name || "bild").replace(/\.[^.]+$/, "") || "bild", base, orig, mask: ieCanvas(w, h2), maskBox: null, undo: [], redo: [], view: { z: 1, x: 0, y: 0 }, fitMode: true,
    blocks: [], ctx: ctx || null, srcType: type || (/jpe?g/i.test(blob.type) ? "jpeg" : "png"), edited: false, crop: null, status: "", thumb: "" };
  ieStash();
  IE.docs.push(doc); IE.cur = IE.docs.length - 1; ieLoadDoc(doc);
  if (IE.docs.length === 2 && ieSimple() && !IE.warned) { IE.warned = true; toast(T("Am Handy bearbeitest du die Bilder einzeln – mit ‹ › wechselst du. Für den ganzen Stapel nimm Tablet oder Computer.")); }
  if (!IE.size || IE.docs.length === 1) IE.size = Math.max(4, Math.round(Math.min(w, h2) * 0.02));
  ieSize(); ieFit(); ieStash(); ieRefresh(); ieRender();
  return true;
}
async function ieLoadFiles(files, ctx) {
  const all = [...files], plain = all.filter(f => (f.type || "").startsWith("image/") && !f.webkitRelativePath), rest = all.filter(f => !plain.includes(f));
  if (!all.length) return;
  for (const f of plain) await ieAddBlob(f, f.name, ctx || null, null);
  if (rest.length) await ieImport(rest); else if (!plain.length) toast(T("Das ist kein Bild."), "bad");
}
/** ZIP files and folders: the server unpacks them (the same import as "Upload a set") and tells which title and tile a file name belongs to. */
async function ieImport(files) {
  IE.busy = { stage: "import", progress: 0.1, eta: null, id: null, cancel: false, ctrl: new AbortController() }; ieRefresh();
  const sig = { signal: IE.busy.ctrl.signal };
  try {
    const fd = new FormData(); fd.append("world", S.world);
    files.forEach(f => fd.append("files", f, f.webkitRelativePath || f.name));
    const res = await api("/import", { method: "POST", body: fd, ...sig });
    res.errors.forEach(e => toast(e, "bad"));
    const ents = res.entries.filter(e => e.kind !== "ignore").sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    let n = 0;
    for (const e of ents) {
      if (IE.busy.cancel) break;
      const r = await fetch(`/api/import/${res.session}/${e.id}`, { headers: { "X-Requested-With": "p5assets" }, ...sig });
      if (!r.ok) continue;
      const name = (e.name || "bild").split("/").pop();
      IE.busy.progress = 0.1 + 0.9 * (n + 1) / ents.length; ieHud();
      if (await ieAddBlob(await r.blob(), name, { assign: { item_id: e.item_id || null, slot: e.slot || null, title: e.item_title || "" } }, /jpe?g$/i.test(name) ? "jpeg" : "png")) n++;
    }
    api("/import/" + res.session, { method: "DELETE" }).catch(() => {});
    if (n) toast(TP(n, "Ein Bild geladen", "{0} Bilder geladen"), "ok"); else toast(T("Keine Bilder gefunden"), "bad");
  } catch (e) { if (ieIsAbort(e)) toast(T("Abgebrochen")); else toast(e.message, "bad"); } finally { IE.busy = null; ieRefresh(); ieRender(); }
}
function iePick() { pickFiles(f => ieLoadFiles(f.map(x => x.file)), true); }
function iePickFolder() { pickFiles(f => ieLoadFiles(f.map(x => x.file)), true, true); }
function ieRemoveDoc(i) {
  if (IE.busy) return;
  const d = IE.docs[i]; if (!d) return;
  if (i === IE.cur) ieStash();
  if (d.edited && !confirm(T("Dieses Bild mit allen Änderungen verwerfen?"))) return;
  IE.docs.splice(i, 1);
  if (!IE.docs.length) { IE.cur = -1; IE.has = false; IE.base = IE.orig = IE.mask = null; IE.maskBox = null; IE.blocks = []; IE.ctx = null; ieRefresh(); ieRender(); if (IE.mode === "overlay") ieClose(); return; }
  if (i < IE.cur) IE.cur--; else if (i === IE.cur) { IE.cur = Math.min(IE.cur, IE.docs.length - 1); ieLoadDoc(IE.docs[IE.cur]); if (IE.fitMode) ieFit(); }
  ieRefresh(); ieRender();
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
  ctx.drawImage(IE.base, x, y, IE.w * z, IE.h * z);
  ctx.strokeStyle = "rgba(0,255,90,.35)"; ctx.lineWidth = 1; ctx.strokeRect(x - .5, y - .5, IE.w * z + 1, IE.h * z + 1);
  if (IE.cmp) { ieCompareDraw(ctx); return; }
  if (IE.maskBox && !IE.busy) { ctx.globalAlpha = 0.5; ctx.drawImage(IE.mask, x, y, IE.w * z, IE.h * z); ctx.globalAlpha = 1; }
  if (IE.blocks.length && !IE.busy) ieBlocksDraw(ctx);
  if (IE.busy && IE.fx) iefxBusy(ctx);
  if (IE.reveal) iefxReveal(ctx);
  if (IE.shape) ieShape(ctx);
  if (IE.tool === "crop" && IE.crop && !IE.busy) ieCropDraw(ctx);
  ieGuidesDraw(ctx);
  const c = IE.cursor;
  if (c && !IE.busy && (IE.tool === "mbrush" || IE.tool === "paint")) {
    ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(1.5, IE.size * z / 2), 0, Math.PI * 2);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke(); ctx.strokeStyle = "#000"; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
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
function ieBlocksDraw(ctx) {
  const { z, x, y } = IE.view;
  IE.blocks.forEach((b, i) => {
    ctx.beginPath(); ieBlockPts(b).forEach((p, k) => k ? ctx.lineTo(x + p[0] * z, y + p[1] * z) : ctx.moveTo(x + p[0] * z, y + p[1] * z)); ctx.closePath();
    const hot = i === IE.hover;
    if (b.on) { ctx.fillStyle = hot ? "rgba(0,255,90,.55)" : "rgba(0,255,90,.38)"; ctx.fill(); ctx.strokeStyle = "#00ff5a"; ctx.lineWidth = hot ? 2.5 : 1.5; ctx.setLineDash([]); ctx.stroke(); }
    else { ctx.fillStyle = hot ? "rgba(255,255,255,.14)" : "rgba(255,255,255,.04)"; ctx.fill(); ctx.strokeStyle = hot ? "#fff" : "rgba(255,255,255,.55)"; ctx.lineWidth = hot ? 2 : 1; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]); }
  });
}
function ieCompareDraw(ctx) {
  const { z, x, y } = IE.view, w = IE.w * z, hh = IE.h * z, cx = x + w * IE.cmpX;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w * IE.cmpX, hh); ctx.clip(); ctx.drawImage(IE.orig, x, y, w, hh); ctx.restore();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.shadowColor = "#000"; ctx.shadowBlur = 6; ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + hh); ctx.stroke(); ctx.shadowBlur = 0;
  const my = Math.min(Math.max(IE.ch / 2, y + 30), y + hh - 30);
  ctx.fillStyle = "#00ff5a"; ctx.beginPath(); ctx.arc(cx, my, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#02100a"; ctx.font = "bold 14px ui-monospace,monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("↔", cx, my + 1);
  ctx.textAlign = "left"; ctx.font = "12px ui-monospace,monospace";
  for (const [t, tx, al] of [[T("Vorher"), Math.max(x + 8, 8), "left"], [T("Nachher"), Math.min(x + w - 8, IE.cw - 8), "right"]]) {
    ctx.textAlign = al; const tw = ctx.measureText(t).width + 14, bx = al === "left" ? tx : tx - tw, by = Math.max(y, 0) + 8;
    ctx.fillStyle = "#000a"; ctx.fillRect(bx, by, tw, 22); ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.fillText(t, al === "left" ? bx + 7 : bx + tw - 7, by + 11);
  }
}

/* ------------------------------------------------------------------ crop --- */
const ieCropBounds = () => [0, 0, IE.w, IE.h];
/** The biggest frame of the chosen format that fits the picture, centred. */
function ieCropInit() {
  const r = ieRatioVal(); let w = IE.w, hh = IE.h;
  if (r) { if (w / hh > r) w = hh * r; else hh = w / r; }
  IE.crop = { x0: (IE.w - w) / 2, y0: (IE.h - hh) / 2, x1: (IE.w + w) / 2, y1: (IE.h + hh) / 2 };
}
function ieCropHandles() {
  const c = IE.crop, { z, x, y } = IE.view, X = v => x + v * z, Y = v => y + v * z, mx = X((c.x0 + c.x1) / 2), my = Y((c.y0 + c.y1) / 2), l = X(c.x0), r = X(c.x1), t = Y(c.y0), b = Y(c.y1);
  return { nw: [l, t], n: [mx, t], ne: [r, t], e: [r, my], se: [r, b], s: [mx, b], sw: [l, b], w: [l, my] };
}
function ieCropHit(cx, cy) {
  const rc = IE.cv.getBoundingClientRect(), px = cx - rc.left, py = cy - rc.top, R = matchMedia("(hover: none)").matches ? 22 : 12;
  let best = null, bd = R;
  for (const [k, [hx, hy]] of Object.entries(ieCropHandles())) { const d = Math.hypot(px - hx, py - hy); if (d < bd) { bd = d; best = k; } }
  if (best) return best;
  const [ix, iy] = ieToImg(cx, cy), c = IE.crop;
  return ix >= c.x0 && ix <= c.x1 && iy >= c.y0 && iy <= c.y1 ? "move" : null;
}
/* Magnetism: the frame (and the shapes) snap to the picture's borders and centre, the frame also to strong edges inside the picture (e.g. the edge of a white border). */
const ieSnapR = () => (matchMedia("(hover: none)").matches ? 14 : 9) / IE.view.z;
/** Strong vertical and horizontal edges of the picture (from a small copy), in image pixels; cached per picture state. */
function ieEdgeLines() {
  const c0 = IE.edgeCache;
  if (c0 && c0.base === IE.base && c0.n === IE.undo.length) return c0;
  const k = Math.min(1, 800 / Math.max(IE.w, IE.h)), w = Math.max(2, Math.round(IE.w * k)), hh = Math.max(2, Math.round(IE.h * k)), c = ieCanvas(w, hh);
  c.getContext("2d").drawImage(IE.base, 0, 0, w, hh);
  const d = c.getContext("2d").getImageData(0, 0, w, hh).data, g = i => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  const col = new Float32Array(w), row = new Float32Array(hh);
  for (let y = 0; y < hh; y++) for (let x = 1; x < w; x++) col[x] += Math.abs(g(y * w + x) - g(y * w + x - 1)) / hh;
  for (let y = 1; y < hh; y++) for (let x = 0; x < w; x++) row[y] += Math.abs(g(y * w + x) - g((y - 1) * w + x)) / w;
  const peaks = (a, n, scale) => {
    const sorted = [...a].sort((p, q) => p - q), med = sorted[sorted.length >> 1] || 0, out = [];
    for (let i = 2; i < n - 2; i++) if (a[i] >= 14 && a[i] >= 2.5 * med && a[i] >= a[i - 1] && a[i] >= a[i + 1] && a[i] > a[i - 2] * 1.1) out.push(i / scale);
    return out;
  };
  IE.edgeCache = { base: IE.base, n: IE.undo.length, xs: peaks(col, w, k), ys: peaks(row, hh, k) };
  return IE.edgeCache;
}
/** The smallest shift that brings one of the values onto one of its lines; [[value, [lines]] …]. */
function ieSnapShift(vals, R) {
  let best = R, delta = 0, line = null;
  for (const [v, lines] of vals) for (const c of lines) { const d = c - v; if (Math.abs(d) < best) { best = Math.abs(d); delta = d; line = c; } }
  return { delta, line };
}
function ieCropDrag(hd, start, dx, dy, lines) {
  const [bx0, by0, bx1, by1] = ieCropBounds(), r = ieRatioVal(); let { x0, y0, x1, y1 } = start;
  const R = ieSnapR(), gx = [], gy = [], W = IE.w, H = IE.h;
  const xl = lines ? [0, W, ...lines.xs] : [], yl = lines ? [0, H, ...lines.ys] : [];
  if (hd === "move") {
    const w = x1 - x0, hh = y1 - y0;
    x0 += dx; y0 += dy; x1 = x0 + w; y1 = y0 + hh;
    if (lines) {
      const sx = ieSnapShift([[x0, xl], [x1, xl], [(x0 + x1) / 2, [W / 2]]], R), sy = ieSnapShift([[y0, yl], [y1, yl], [(y0 + y1) / 2, [H / 2]]], R);
      if (sx.line != null) { x0 += sx.delta; x1 += sx.delta; gx.push(sx.line); }
      if (sy.line != null) { y0 += sy.delta; y1 += sy.delta; gy.push(sy.line); }
    }
    x0 = Math.min(Math.max(x0, bx0), bx1 - w); y0 = Math.min(Math.max(y0, by0), by1 - hh); x1 = x0 + w; y1 = y0 + hh;
    IE.guides = gx.length || gy.length ? { xs: gx, ys: gy } : null;
    return { x0, y0, x1, y1 };
  }
  if (hd.includes("w")) x0 += dx; if (hd.includes("e")) x1 += dx; if (hd.includes("n")) y0 += dy; if (hd.includes("s")) y1 += dy;
  if (lines) {
    const one = (v, ls, g) => { const s = ieSnapShift([[v, ls]], R); if (s.line == null) return v; g.push(s.line); return s.line; };
    if (hd.includes("w")) x0 = one(x0, xl, gx); if (hd.includes("e")) x1 = one(x1, xl, gx); if (hd.includes("n")) y0 = one(y0, yl, gy); if (hd.includes("s")) y1 = one(y1, yl, gy);
  }
  IE.guides = gx.length || gy.length ? { xs: gx, ys: gy } : null;
  if (x1 - x0 < 24 || y1 - y0 < 24) return null;
  if (r) {
    const horiz = hd.length === 1 && "we".includes(hd), vert = hd.length === 1 && "ns".includes(hd), w = x1 - x0, hh = y1 - y0;
    if (horiz) { const cy = (start.y0 + start.y1) / 2; y0 = cy - w / r / 2; y1 = cy + w / r / 2; }
    else if (vert) { const cx = (start.x0 + start.x1) / 2; x0 = cx - hh * r / 2; x1 = cx + hh * r / 2; }
    else if (hd.includes("n")) y0 = y1 - w / r; else y1 = y0 + w / r;
  }
  if (x0 < bx0 - 0.01 || y0 < by0 - 0.01 || x1 > bx1 + 0.01 || y1 > by1 + 0.01) return null;
  return { x0, y0, x1, y1 };
}
/** The thin lines that show where the magnetism took hold. */
function ieGuidesDraw(ctx) {
  const g = IE.guides; if (!g) return;
  const { z, x, y } = IE.view; ctx.save(); ctx.strokeStyle = "#ffe14d"; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.beginPath();
  for (const v of g.xs) { ctx.moveTo(x + v * z, y); ctx.lineTo(x + v * z, y + IE.h * z); }
  for (const v of g.ys) { ctx.moveTo(x, y + v * z); ctx.lineTo(x + IE.w * z, y + v * z); }
  ctx.stroke(); ctx.restore();
}
/** A point of a selection shape snaps to the picture's border (not to edges inside, so selections do not jump). */
function ieSnapPt(ix, iy, e) {
  IE.guides = null;
  if (!IE.snap || e.ctrlKey || e.metaKey) return [ix, iy];
  const R = ieSnapR(), gx = [], gy = [];
  if (Math.abs(ix) < R) { ix = 0; gx.push(0); } else if (Math.abs(ix - IE.w) < R) { ix = IE.w; gx.push(IE.w); }
  if (Math.abs(iy) < R) { iy = 0; gy.push(0); } else if (Math.abs(iy - IE.h) < R) { iy = IE.h; gy.push(IE.h); }
  if (gx.length || gy.length) IE.guides = { xs: gx, ys: gy };
  return [ix, iy];
}
function ieCropDraw(ctx) {
  const c = IE.crop, { z, x, y } = IE.view, X = v => x + v * z, Y = v => y + v * z, l = X(c.x0), t = Y(c.y0), w = (c.x1 - c.x0) * z, hh = (c.y1 - c.y0) * z;
  ctx.save(); ctx.fillStyle = "rgba(0,0,0,.6)";
  ctx.beginPath(); ctx.rect(0, 0, IE.cw, IE.ch); ctx.rect(l, t, w, hh); ctx.fill("evenodd"); ctx.restore();
  ctx.strokeStyle = "#00ff5a"; ctx.lineWidth = 1.5; ctx.strokeRect(l, t, w, hh);
  ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 1; ctx.beginPath();
  for (let k = 1; k < 3; k++) { ctx.moveTo(l + w * k / 3, t); ctx.lineTo(l + w * k / 3, t + hh); ctx.moveTo(l, t + hh * k / 3); ctx.lineTo(l + w, t + hh * k / 3); }
  ctx.stroke();
  const big = matchMedia("(hover: none)").matches ? 9 : 6; ctx.fillStyle = "#00ff5a";
  for (const [hx, hy] of Object.values(ieCropHandles())) ctx.fillRect(hx - big / 2, hy - big / 2, big, big);
  const s = IE.outW ? IE.outW / (c.x1 - c.x0) : 1, lab = `${Math.round((c.x1 - c.x0) * s)} × ${Math.round((c.y1 - c.y0) * s)} px`;
  ctx.font = "12px ui-monospace,monospace"; const tw = ctx.measureText(lab).width + 14;
  ctx.fillStyle = "#000b"; ctx.fillRect(l + 6, t + 6, tw, 22); ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText(lab, l + 13, t + 17);
}
function ieCropOutSize(b) {
  const s = IE.outW ? IE.outW / (b.x1 - b.x0) : 1;
  return [Math.max(1, Math.round((b.x1 - b.x0) * s)), Math.max(1, Math.round((b.y1 - b.y0) * s)), s];
}
/** Crops the picture to the frame (every earlier step stays undoable). */
async function ieCropApply(box) {
  if (IE.busy || !IE.has) return false;
  let b = box || IE.crop; if (!b) return false;
  b = { x0: Math.round(b.x0), y0: Math.round(b.y0), x1: Math.round(b.x1), y1: Math.round(b.y1) };
  const [nw, nh, s] = ieCropOutSize(b);
  if (nw * nh > 40e6 || Math.max(nw, nh) > 12000) { toast(T("Das Ergebnis wäre zu groß."), "bad"); return false; }
  const make = src => { const c = ieCanvas(nw, nh), x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(src, -b.x0 * s, -b.y0 * s, IE.w * s, IE.h * s); return c; };
  const before = { base: IE.base, orig: IE.orig, w: IE.w, h: IE.h }, nb = make(IE.base), no = make(IE.orig);
  iePushUndo({ kind: "snap", before, after: { base: nb, orig: no, w: nw, h: nh } });
  IE.base = nb; IE.orig = no; IE.w = nw; IE.h = nh; IE.mask = ieCanvas(nw, nh); IE.maskBox = null; IE.blocks = []; IE.crop = null; IE.edited = true;
  ieFit(); ieRefresh(); ieRender();
  return true;
}
function ieAutoBox() {
  const r = ieRatioVal(); if (!r && !IE.outW) return null;
  let w = IE.w, hh = IE.h;
  if (r) { if (w / hh > r) w = hh * r; else hh = w / r; }
  return { x0: (IE.w - w) / 2, y0: (IE.h - hh) / 2, x1: (IE.w + w) / 2, y1: (IE.h + hh) / 2 };
}

/* ------------------------------------------------------------------ input --- */
function ieBindStage() {
  const cv = IE.cv;
  cv.addEventListener("pointerdown", ieDown); cv.addEventListener("pointermove", ieMove);
  cv.addEventListener("pointerup", ieUp); cv.addEventListener("pointercancel", ieUp);
  cv.addEventListener("pointerleave", () => { IE.cursor = null; IE.hover = -1; ieRender(); });
  cv.addEventListener("wheel", e => {
    if (!IE.has) return; e.preventDefault();
    const r = cv.getBoundingClientRect();
    ieZoomAt(e.clientX - r.left, e.clientY - r.top, IE.view.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)));
  }, { passive: false });
  cv.addEventListener("contextmenu", e => e.preventDefault());
  const st = IE.stage;
  st.addEventListener("dragover", e => { e.preventDefault(); st.classList.add("drop"); });
  st.addEventListener("dragleave", () => st.classList.remove("drop"));
  st.addEventListener("drop", e => { e.preventDefault(); st.classList.remove("drop"); ieLoadFiles(e.dataTransfer.files); });
}
function ieGestureStart() {
  const [a, b] = [...IE.ptrs.values()];
  IE.gesture = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, v: { ...IE.view } };
  IE.drag = null; IE.shape = null;
}
function ieCmpSet(e) { const r = IE.cv.getBoundingClientRect(); IE.cmpX = Math.min(1, Math.max(0, (e.clientX - r.left - IE.view.x) / (IE.w * IE.view.z))); ieRender(); }
function ieInPoly(pts, x, y) {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) ins = !ins;
  return ins;
}
function ieEdgeDist(pts, x, y) {
  let best = 1e9;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
/** Index of the detected text block at this image point (a generous hit area, small lettering is hard to hit), or -1. */
function ieBlockAt(ix, iy) {
  const tol = (ieSimple() ? 20 : 12) / IE.view.z;                   // a thumb is wider than a mouse pointer
  let best = -1, bd = 1e9;
  IE.blocks.forEach((b, i) => { const q = ieBlockPts(b), d = ieInPoly(q, ix, iy) ? 0 : ieEdgeDist(q, ix, iy); if (d <= tol && d < bd) { bd = d; best = i; } });
  return best;
}
function ieDown(e) {
  if (!IE.has) return;
  IE.cv.setPointerCapture(e.pointerId);
  IE.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (IE.ptrs.size === 2) { if (IE.drag && IE.drag.undoSnap) ieStrokeCancel(); ieGestureStart(); return; }
  if (IE.ptrs.size > 2 || IE.busy) return;
  if (IE.cmp) { IE.drag = { cmp: true }; ieCmpSet(e); return; }
  const pan = IE.tool === "hand" || IE.space || e.button === 1 || e.button === 2;
  if (pan) { IE.drag = { pan: true, x: e.clientX, y: e.clientY, v: { ...IE.view } }; IE.cv.classList.add("grab"); return; }
  let [ix, iy] = ieToImg(e.clientX, e.clientY); const sub = IE.sub !== e.altKey, t = IE.tool;
  if (t === "rect" || t === "ellipse" || t === "lasso") [ix, iy] = ieSnapPt(ix, iy, e);
  if (t === "pick") { iePickColor(ix, iy); return; }
  if (t === "wand") { ieWand(ix, iy, sub); return; }
  if (t === "crop") {
    if (!IE.crop) ieCropInit();
    const hd = ieCropHit(e.clientX, e.clientY);
    if (hd) IE.drag = { crop: hd, start: { ...IE.crop }, px: ix, py: iy, lines: IE.snap ? ieEdgeLines() : null }; else { IE.drag = { pan: true, x: e.clientX, y: e.clientY, v: { ...IE.view } }; IE.cv.classList.add("grab"); }
    return;
  }
  if (t === "rect" || t === "ellipse") { IE.drag = { sel: true, cand: ieBlockAt(ix, iy), sx: e.clientX, sy: e.clientY }; IE.shape = { t, x0: ix, y0: iy, x1: ix, y1: iy, sub }; }
  else if (t === "lasso") { IE.drag = { sel: true, cand: ieBlockAt(ix, iy), sx: e.clientX, sy: e.clientY }; IE.shape = { t, pts: [[ix, iy]], sub }; }
  else if (t === "mbrush") {
    const cand = IE.blocks.length ? ieBlockAt(ix, iy) : -1;
    if (cand >= 0) { IE.drag = { stroke: true, pending: true, cand, sub, last: [ix, iy], sx: e.clientX, sy: e.clientY }; }        // on a text block: a tap switches the block, only a drag paints
    else { ieSelPush(); IE.drag = { stroke: true, sub, last: [ix, iy] }; ieStroke(IE.mask, [ix, iy], [ix, iy], sub ? null : "#00ff5a", sub); ieMaskGrow(ix, iy, IE.size / 2 + 2, sub); }
  }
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
  if (!dr) {
    if (IE.has && !IE.busy && IE.blocks.length && ["rect", "ellipse", "lasso"].includes(IE.tool) && e.pointerType === "mouse") {
      const [ix, iy] = ieToImg(e.clientX, e.clientY), hv = ieBlockAt(ix, iy);
      if (hv !== IE.hover) { IE.hover = hv; IE.cv.style.cursor = hv >= 0 ? "pointer" : "crosshair"; }
    }
    if (IE.cursor && !IE.busy) ieRender();
    return;
  }
  if (dr.cmp) { ieCmpSet(e); return; }
  if (dr.pan) { IE.view = { ...dr.v, x: dr.v.x + e.clientX - dr.x, y: dr.v.y + e.clientY - dr.y }; IE.fitMode = false; ieRender(); return; }
  let [ix, iy] = ieToImg(e.clientX, e.clientY);
  if (dr.sel) [ix, iy] = ieSnapPt(ix, iy, e);
  if (dr.crop) { const nb = ieCropDrag(dr.crop, dr.start, ix - dr.px, iy - dr.py, dr.lines && !(e.ctrlKey || e.metaKey) ? dr.lines : null); if (nb) IE.crop = nb; ieRender(); return; }
  if (dr.sel && IE.shape) {
    const s = IE.shape;
    if (s.t === "lasso") { const l = s.pts[s.pts.length - 1]; if (Math.hypot(ix - l[0], iy - l[1]) * IE.view.z > 2) s.pts.push([ix, iy]); }
    else { s.x1 = ix; s.y1 = iy; if (e.shiftKey) { const m = Math.max(Math.abs(s.x1 - s.x0), Math.abs(s.y1 - s.y0)); s.x1 = s.x0 + Math.sign(s.x1 - s.x0 || 1) * m; s.y1 = s.y0 + Math.sign(s.y1 - s.y0 || 1) * m; } }
  } else if (dr.stroke) {
    if (dr.pending) {
      if (Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) < 6) return;
      dr.pending = false; ieSelPush(); ieStroke(IE.mask, dr.last, dr.last, dr.sub ? null : "#00ff5a", dr.sub); ieMaskGrow(dr.last[0], dr.last[1], IE.size / 2 + 2, dr.sub);
    }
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
  const dr = IE.drag; IE.drag = null; IE.guides = null; IE.cv.classList.remove("grab");
  if (!dr) return;
  if (dr.sel && IE.shape) {
    if (dr.cand != null && dr.cand >= 0 && Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) < 5) { IE.shape = null; ieSelPush(); IE.blocks[dr.cand].on = !IE.blocks[dr.cand].on; }   // a tap on a text block switches it
    else ieCommitShape(IE.shape);
  }
  if (dr.pending) { ieSelPush(); IE.blocks[dr.cand].on = !IE.blocks[dr.cand].on; }          // a tap on a text block (with the paint or eraser brush)
  if (dr.paint) ieStrokeEnd(dr);
  if (dr.stroke || dr.sel || dr.crop) ieRefresh(true);
  ieRender();
}
function ieStroke(canvas, a, b, color, erase) {
  const c = canvas.getContext("2d");
  c.save(); c.lineCap = c.lineJoin = "round"; c.lineWidth = IE.size;
  if (erase) { c.globalCompositeOperation = "destination-out"; c.strokeStyle = "#000"; } else c.strokeStyle = c.fillStyle = color;
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0] + 0.01, b[1]); c.stroke(); c.restore();
}
function ieBox(box, x, y) { const r = IE.size / 2 + 2; box.x0 = Math.min(box.x0, x - r); box.y0 = Math.min(box.y0, y - r); box.x1 = Math.max(box.x1, x + r); box.y1 = Math.max(box.y1, y + r); }
function ieMaskUnion(x0, y0, x1, y1) {
  const b = IE.maskBox || (IE.maskBox = { x0, y0, x1, y1 });
  b.x0 = Math.min(b.x0, x0); b.y0 = Math.min(b.y0, y0); b.x1 = Math.max(b.x1, x1); b.y1 = Math.max(b.y1, y1);
}
function ieMaskGrow(x, y, r, sub) { if (!sub) ieMaskUnion(x - r, y - r, x + r, y + r); }
function ieCommitShape(s) {
  IE.shape = null;
  const snap = ieSelSnap(), c = IE.mask.getContext("2d");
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
  ieSelPush(snap); c.fill(); c.restore();
  if (!s.sub) ieMaskUnion(x0, y0, x1, y1);
}
function ieStrokeCancel() { const d = IE.drag; if (d && d.undoSnap) { const c = IE.base.getContext("2d"); c.clearRect(0, 0, IE.w, IE.h); c.drawImage(d.undoSnap, 0, 0); } IE.drag = null; }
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
/** Magic wand: selects the colour area at the point (connected, or everywhere in the picture), within the tolerance. */
function ieWand(ix, iy, sub) {
  const x = Math.round(ix), y = Math.round(iy), W = IE.w, H = IE.h;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  if (W * H > 25e6) { toast(T("Der Zauberstab ist für so große Bilder zu langsam."), "bad"); return; }
  const snap = ieSelSnap(), d = IE.base.getContext("2d").getImageData(0, 0, W, H).data, p0 = (y * W + x) * 4;
  const r0 = d[p0], g0 = d[p0 + 1], b0 = d[p0 + 2], thr = (IE.tol * 3) ** 2, sel = new Uint8Array(W * H);
  const like = i => { const p = i * 4, dr = d[p] - r0, dg = d[p + 1] - g0, db = d[p + 2] - b0; return dr * dr + dg * dg + db * db <= thr; };
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  const mark = i => { sel[i] = 1; const px = i % W, py = (i / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; };
  if (IE.contig) {
    const st = new Int32Array(W * H); let sp = 0; st[sp++] = y * W + x; sel[y * W + x] = 2;
    while (sp) {
      const i = st[--sp], px = i % W; mark(i);
      for (const q of [px > 0 ? i - 1 : -1, px < W - 1 ? i + 1 : -1, i - W, i + W]) if (q >= 0 && q < W * H && !sel[q] && like(q)) { sel[q] = 2; st[sp++] = q; }
    }
  } else for (let i = 0; i < W * H; i++) if (like(i)) mark(i);
  if (x1 < x0) return;
  const w = x1 - x0 + 1, hh = y1 - y0 + 1, id = new ImageData(w, hh);
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) if (sel[(y0 + j) * W + x0 + i]) { const o = (j * w + i) * 4; id.data[o] = 0; id.data[o + 1] = 255; id.data[o + 2] = 90; id.data[o + 3] = 255; }
  const t = ieCanvas(w, hh); t.getContext("2d").putImageData(id, 0, 0);
  ieSelPush(snap);
  const m = IE.mask.getContext("2d"); m.save(); if (sub) m.globalCompositeOperation = "destination-out"; m.drawImage(t, x0, y0); m.restore();
  if (!sub) ieMaskUnion(x0, y0, x1 + 1, y1 + 1);
  ieRefresh(true); ieRender();
}

/** The corners of a text block, grown evenly by the "text frame" slider (a share of the lettering height, so small and large lettering grow alike). */
/** The phone has its own setting for the text frames (a little more generous by default: dots over letters, playful fonts). */
const iePadNow = () => ieSimple() ? IE.padM : IE.pad;
function ieBlockPts(b) {
  const pad = iePadNow();
  if (!pad) return b.pts;
  if (b.gp === pad) return b.gpts;
  const P = b.pts, cx = P.reduce((s, p) => s + p[0], 0) / 4, cy = P.reduce((s, p) => s + p[1], 0) / 4;
  const e0 = [P[1][0] - P[0][0], P[1][1] - P[0][1]], e1 = [P[2][0] - P[1][0], P[2][1] - P[1][1]], l0 = Math.hypot(...e0) || 1, l1 = Math.hypot(...e1) || 1;
  const u = [e0[0] / l0, e0[1] / l0], v = [e1[0] / l1, e1[1] / l1], d = Math.min(l0, l1) * pad / 100;
  b.gpts = P.map(p => { const su = Math.sign((p[0] - cx) * u[0] + (p[1] - cy) * u[1]) || 1, sv = Math.sign((p[0] - cx) * v[0] + (p[1] - cy) * v[1]) || 1; return [p[0] + d * (su * u[0] + sv * v[0]), p[1] + d * (su * u[1] + sv * v[1])]; });
  b.gp = pad; return b.gpts;
}

/* ------------------------------------------------------------ undo / redo --- */
/** The marks (pixel mask and text blocks) as they are now – for the undo of the selection. */
function ieSelSnap() { const m = ieCanvas(IE.w, IE.h); m.getContext("2d").drawImage(IE.mask, 0, 0); return { mask: m, box: IE.maskBox ? { ...IE.maskBox } : null, blocks: IE.blocks.map(b => ({ pts: b.pts, on: b.on })) }; }
function ieSelSet(sn) { IE.mask = sn.mask; IE.maskBox = sn.box; IE.blocks = sn.blocks; IE.shape = null; }
/** Remembers the marks before a change, so Ctrl+Z takes the last shape, stroke or tap back. */
function ieSelPush(snap) { IE.undo.push({ kind: "sel", s: snap || ieSelSnap() }); IE.redo = []; ieTrimUndo(); ieRefresh(true); }
function ieTrimUndo() {
  const px = u => u.kind === "snap" ? (u.before.w * u.before.h + u.after.w * u.after.h) * 2 : u.kind === "sel" ? IE.w * IE.h * 2 : u.before.width * u.before.height * 2;
  let tot = IE.undo.reduce((s, u) => s + px(u), 0);
  while (IE.undo.length > 1 && (IE.undo.length > 60 || tot > 200e6)) tot -= px(IE.undo.shift());
}
const ieEditedNow = () => IE.undo.some(u => u.kind !== "sel");
function iePushUndo(p) {
  IE.undo.push(p); IE.redo = []; IE.edited = true; ieTrimUndo(); ieRefresh(true);
}
function ieApply(p, which) {
  if (p.kind === "sel") { const cur = ieSelSnap(); ieSelSet(p.s); p.s = cur; return; }
  if (p.kind === "snap") {
    const s = p[which]; IE.base = s.base; IE.orig = s.orig; IE.w = s.w; IE.h = s.h; IE.mask = ieCanvas(s.w, s.h); IE.maskBox = null; IE.blocks = []; IE.crop = null; ieFit(); return;
  }
  const c = IE.base.getContext("2d"); c.clearRect(p.x, p.y, p[which].width, p[which].height); c.drawImage(p[which], p.x, p.y);
}
function ieUndo() { if (IE.busy) return; const p = IE.undo.pop(); if (!p) return; ieApply(p, "before"); IE.redo.push(p); IE.edited = ieEditedNow(); ieRefresh(true); ieRender(); }
function ieRedo() { if (IE.busy) return; const p = IE.redo.pop(); if (!p) return; ieApply(p, "after"); IE.undo.push(p); IE.edited = ieEditedNow(); ieRefresh(true); ieRender(); }
function ieClearMask() { if (ieHasSel()) ieSelPush(); if (IE.mask) IE.mask.getContext("2d").clearRect(0, 0, IE.w, IE.h); IE.maskBox = null; IE.shape = null; IE.blocks = []; ieRefresh(true); ieRender(); }

/* ---------------------------------------------------- selection → server --- */
const ieOnBlocks = () => IE.blocks.filter(b => b.on);
const ieHasSel = () => !!IE.maskBox || IE.blocks.some(b => b.on);
/** The mask the fill uses: the painted selection plus the text blocks that are switched on. */
function ieEffMask() {
  const on = ieOnBlocks(); if (!on.length) return IE.mask;
  const c = ieCanvas(IE.w, IE.h), x = c.getContext("2d"); x.drawImage(IE.mask, 0, 0); x.fillStyle = "#00ff5a";
  for (const b of on) { x.beginPath(); ieBlockPts(b).forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); }
  return c;
}
/** The exact box around the marked pixels, or null when nothing is marked. */
function ieSelBounds(eff) {
  let r = IE.maskBox ? { ...IE.maskBox } : null;
  for (const b of ieOnBlocks()) { const qp = ieBlockPts(b), xs = qp.map(p => p[0]), ys = qp.map(p => p[1]); const q = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; r = r ? { x0: Math.min(r.x0, q.x0), y0: Math.min(r.y0, q.y0), x1: Math.max(r.x1, q.x1), y1: Math.max(r.y1, q.y1) } : q; }
  if (!r) return null;
  const x = Math.max(0, Math.floor(r.x0)), y = Math.max(0, Math.floor(r.y0)), w = Math.min(IE.w, Math.ceil(r.x1)) - x, hh = Math.min(IE.h, Math.ceil(r.y1)) - y;
  if (w < 1 || hh < 1) return null;
  const d = eff.getContext("2d").getImageData(x, y, w, hh).data;
  let x0 = w, y0 = hh, x1 = -1, y1 = -1;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 127) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  return x1 < 0 ? null : { x0: x + x0, y0: y + y0, x1: x + x1 + 1, y1: y + y1 + 1 };
}
function ieMaskPng(eff, x, y, w, hh) {
  const src = eff.getContext("2d").getImageData(x, y, w, hh), out = ieCanvas(w, hh), oc = out.getContext("2d"), od = oc.createImageData(w, hh);
  for (let i = 0; i < src.data.length; i += 4) { const v = src.data[i + 3] > 127 ? 255 : 0; od.data[i] = od.data[i + 1] = od.data[i + 2] = v; od.data[i + 3] = 255; }
  oc.putImageData(od, 0, 0); return ieBlob(out);
}
const ieLamaReady = () => !!(IE.engines && IE.engines.engines.find(e => e.id === "lama" && e.ready));
/** Fills the selection from its surroundings. Resolves to true when the picture was changed. */
async function ieRunRemove(o = {}) {
  if (IE.busy || !IE.has) return false;
  if (!ieLamaReady()) { if (!o.silent) toast(T("Lade zuerst das Modell (rechts bei „Modelle“)."), "bad"); return false; }
  const eff = ieEffMask(), b = ieSelBounds(eff);
  if (!b) { if (!o.silent) toast(T("Markiere zuerst, was entfernt werden soll."), "bad"); return false; }
  const grow = o.grow != null ? o.grow : IE.grow, bw = b.x1 - b.x0, bh = b.y1 - b.y0, m = Math.round(Math.min(500, Math.max(160, Math.max(bw, bh) * 0.5)) + grow);
  const x0 = Math.max(0, b.x0 - m), y0 = Math.max(0, b.y0 - m), x1 = Math.min(IE.w, b.x1 + m), y1 = Math.min(IE.h, b.y1 + m), w = x1 - x0, hh = y1 - y0;
  IE.busy = { stage: "upload", progress: 0, eta: null, id: null, cancel: false, ctrl: new AbortController(), batch: o.batch || null }; IE.reveal = null;
  const sig = { signal: IE.busy.ctrl.signal };
  IE.fx = iefxStart(IE.base, eff, b); ieRefresh(); ieRender();
  const t0 = performance.now();
  try {
    const fd = new FormData();
    fd.append("image", await ieBlob(ieGrab(IE.base, x0, y0, w, hh)), "image.png");
    fd.append("mask", await ieMaskPng(eff, x0, y0, w, hh), "mask.png");
    fd.append("engine", "lama"); fd.append("grow", String(grow)); fd.append("grain", IE.grain ? "true" : "false");
    let job = await api("/imgedit/inpaint", { method: "POST", body: fd, ...sig });
    IE.busy.id = job.id;
    while (job.state === "queued" || job.state === "running") {
      Object.assign(IE.busy, { stage: job.stage, progress: job.progress, eta: job.eta, queued: job.state === "queued" }); ieHud();
      await ieWait(220);
      if (IE.busy.cancel) throw new Error("cancel");
      job = await api(`/imgedit/job/${job.id}`, sig);
    }
    if (job.state !== "done") throw new Error(job.error || T("Abgebrochen"));
    IE.busy.stage = "done"; IE.busy.progress = 1; ieHud();
    const r = await fetch(`/api/imgedit/job/${job.id}/result`, { headers: { "X-Requested-With": "p5assets" }, ...sig });
    if (!r.ok) throw new Error(T("Fehler {0}", r.status));
    const bmp = await createImageBitmap(await r.blob());
    const before = ieGrab(IE.base, x0, y0, w, hh), c = IE.base.getContext("2d");
    c.clearRect(x0, y0, w, hh); c.drawImage(bmp, x0, y0);
    iePushUndo({ x: x0, y: y0, before, after: ieGrab(IE.base, x0, y0, w, hh) });
    iefxRevealStart(IE.fx);
    IE.mask.getContext("2d").clearRect(0, 0, IE.w, IE.h); IE.maskBox = null; IE.blocks = [];
    if (ieSimple()) ieHintShow();
    if (!o.silent) toast(T("Entfernt ✓ ({0} s)", ((performance.now() - t0) / 1000).toFixed(1)), "ok", { label: T("Rückgängig"), fn: async () => { ieUndo(); } });
    return true;
  } catch (err) {
    if (!ieIsAbort(err)) { if (!o.silent) toast(err.message, "bad"); else throw err; } else { if (!o.silent) toast(T("Abgebrochen")); else throw new Error("cancel"); }
    return false;
  } finally { IE.busy = null; if (!IE.reveal) IE.fx = null; ieRefresh(); ieRender(); }
}
function ieFillColor() {
  const eff = ieEffMask(), b = ieSelBounds(eff); if (!b) { toast(T("Markiere zuerst, was entfernt werden soll."), "bad"); return; }
  const w = b.x1 - b.x0, hh = b.y1 - b.y0, before = ieGrab(IE.base, b.x0, b.y0, w, hh), t = ieCanvas(w, hh), c = t.getContext("2d");
  c.fillStyle = IE.color; c.fillRect(0, 0, w, hh); c.globalCompositeOperation = "destination-in"; c.drawImage(eff, b.x0, b.y0, w, hh, 0, 0, w, hh);
  IE.base.getContext("2d").drawImage(t, b.x0, b.y0);
  iePushUndo({ x: b.x0, y: b.y0, before, after: ieGrab(IE.base, b.x0, b.y0, w, hh) });
  ieClearMask();
}

/* ---------------------------------------------------------- text detection --- */
/** Finds lettering; the places become text blocks that can be switched off with a tap. Resolves to the number found. */
async function ieRunDetect(o = {}) {
  if (IE.busy || !IE.has) return 0;
  const k = Math.min(1, 1536 / Math.max(IE.w, IE.h)), c = ieCanvas(IE.w * k, IE.h * k);
  c.getContext("2d").drawImage(IE.base, 0, 0, c.width, c.height);
  IE.busy = { stage: "detect", progress: 0.3, eta: null, id: null, cancel: false, ctrl: new AbortController(), batch: o.batch || null }; ieRefresh(); ieRender();
  try {
    const fd = new FormData(); fd.append("image", await ieBlob(c, "image/jpeg", 0.92), "image.jpg");
    const d = await api("/imgedit/detect", { method: "POST", body: fd, signal: IE.busy.ctrl.signal });
    if (ieHasSel() || IE.blocks.length) ieSelPush();
    IE.blocks = d.boxes.map(q => ({ pts: q.map(p => [p[0] * IE.w, p[1] * IE.h]), on: true }));
    if (!o.silent) toast(d.boxes.length ? TP(d.boxes.length, "{0} Textstelle markiert – tippe auf eine, um sie abzuwählen.", "{0} Textstellen markiert – tippe auf eine, um sie abzuwählen.") : T("Kein Text gefunden."), d.boxes.length ? "ok" : "");
    return d.boxes.length;
  } catch (e) { if (ieIsAbort(e)) { if (!o.silent) toast(T("Abgebrochen")); else throw new Error("cancel"); } else if (!o.silent) toast(e.message, "bad"); else throw e; return 0; } finally { IE.busy = null; ieRefresh(); ieRender(); }
}

/* --------------------------------------------------------- batch (stack) --- */
/** Lays the marks of this picture over all the other pictures at the same relative place (for a series whose posters carry the same text in the same spot). */
function ieTransferSel(quiet) {
  const eff = ieEffMask(), b = ieSelBounds(eff);
  if (!b) { if (!quiet) toast(T("Markiere zuerst, was entfernt werden soll."), "bad"); return 0; }
  ieStash();
  let n = 0, odd = 0;
  IE.docs.forEach((d, i) => {
    if (i === IE.cur) return;
    const m = ieCanvas(d.w, d.h), kx = d.w / IE.w, ky = d.h / IE.h;
    m.getContext("2d").drawImage(eff, 0, 0, d.w, d.h);
    if (Math.abs(d.w / d.h - IE.w / IE.h) > 0.02 * IE.w / IE.h) odd++;
    d.undo.push({ kind: "sel", s: { mask: d.mask, box: d.maskBox, blocks: d.blocks } }); d.redo = [];
    d.mask = m; d.maskBox = { x0: b.x0 * kx, y0: b.y0 * ky, x1: b.x1 * kx, y1: b.y1 * ky }; d.blocks = []; n++;
  });
  if (!quiet) toast(n ? T("Markierung auf {0} weitere Bilder übertragen – prüfe sie beim Durchblättern.", n) + (odd ? " " + T("{0} Bilder haben ein anderes Seitenverhältnis.", odd) : "") : T("Es gibt keine weiteren Bilder."), n ? "ok" : "");
  ieRefresh();
  return n;
}
async function ieBatch() {
  if (IE.busy || IE.docs.length < 2) return;
  const { crop, text } = IE.batchOpt, useSel = IE.batchOpt.sel && ieHasSel();
  if (!crop && !text && !useSel) { toast(T("Wähle mindestens einen Schritt."), "bad"); return; }
  if ((text || useSel) && !ieLamaReady()) { toast(T("Lade zuerst das Modell (rechts bei „Modelle“)."), "bad"); return; }
  const n = IE.docs.length; let ok = 0, fail = 0;
  ieStash();
  if (useSel) ieTransferSel(true);
  IE.batchRun = { cancel: false };
  for (let i = 0; i < n && !IE.batchRun.cancel; i++) {
    ieSwitch(i);
    const tag = { i: i + 1, n };
    try {
      if (useSel && ieHasSel()) await ieRunRemove({ silent: true, batch: tag });
      if (text) {
        const found = await ieRunDetect({ silent: true, batch: tag });
        if (found) await ieRunRemove({ silent: true, batch: tag });
      }
      if (crop) { const bx = ieAutoBox(); if (bx) await ieCropApply(bx); }
      IE.status = "done"; ok++;
    } catch (e) { IE.status = e.message === "cancel" ? "" : "error"; if (e.message !== "cancel") fail++; else IE.batchRun.cancel = true; }
    ieStash();
  }
  const stopped = IE.batchRun.cancel; IE.batchRun = null;
  ieRefresh();
  toast(stopped ? T("Stapel abgebrochen") : fail ? T("Stapel fertig: {0} bearbeitet, {1} mit Fehler – prüfe die Bilder.", ok, fail) : T("Stapel fertig: {0} Bilder bearbeitet – prüfe sie und exportiere sie dann.", ok), fail ? "bad" : "ok");
}

/* -------------------------------------------------------------- model files --- */
async function ieDownload(id) {
  if (IE.dl[id]) return;
  IE.dl[id] = { p: 0 }; ieRefresh();
  try {
    let job = await api(`/imgedit/models/${id}/download`, { method: "POST" });
    while (job.state === "queued" || job.state === "running") {
      IE.dl[id].p = job.progress; ieRefresh();
      await ieWait(400);
      job = await api(`/imgedit/job/${job.id}`);
    }
    if (job.state !== "done") throw new Error(job.error || T("Download fehlgeschlagen"));
    toast(T("Modell geladen ✓"), "ok");
  } catch (e) { toast(e.message, "bad"); }
  delete IE.dl[id];
  try { IE.engines = await api("/imgedit/engines"); } catch { /* keep */ }
  ieRefresh();
}
async function ieVerify(id) {
  IE.dl[id] = { p: 0, check: true }; ieRefresh();
  try { const r = await api(`/imgedit/models/${id}/verify`, { method: "POST" }); toast(r.ok ? T("Die Modelldatei ist in Ordnung ✓") : T("Die Modelldatei stimmt nicht mit der erwarteten überein – lade sie neu."), r.ok ? "ok" : "bad"); if (!r.ok) await api(`/imgedit/models/${id}`, { method: "DELETE" }); }
  catch (e) { toast(e.message, "bad"); }
  delete IE.dl[id];
  try { IE.engines = await api("/imgedit/engines"); } catch { /* keep */ }
  ieRefresh();
}

/* -------------------------------------------------------------- export / zip --- */
const IE_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const ieCrc = u8 => { let c = ~0; for (let i = 0; i < u8.length; i++) c = IE_CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
/** A ZIP file without compression (the pictures are compressed already); files = [{ name, data: Uint8Array }]. */
function ieZip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0, csize = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), crc = ieCrc(f.data), sz = f.data.length, lh = new DataView(new ArrayBuffer(30)), ch = new DataView(new ArrayBuffer(46));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true); lh.setUint16(26, nm.length, true);
    parts.push(lh.buffer, nm, f.data);
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    central.push(ch.buffer, nm); off += 30 + nm.length + sz; csize += 46 + nm.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
}
function ieDownloadBlob(blob, name) {
  const a = h("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function ieFlat(canvas, fmt) {
  const jpg = fmt === "jpg", src = ieCanvas(canvas.width, canvas.height), c = src.getContext("2d");
  if (jpg) { c.fillStyle = "#fff"; c.fillRect(0, 0, src.width, src.height); }
  c.drawImage(canvas, 0, 0);
  return ieBlob(src, jpg ? "image/jpeg" : "image/png", IE.quality / 100);
}
async function ieExport(all) {
  if (!IE.has) return;
  const ext = IE.fmt === "jpg" ? "jpg" : "png";
  try {
    if (!all) { const blob = await ieFlat(IE.base, IE.fmt); ieDownloadBlob(blob, `${IE.name}-bearbeitet.${ext}`); toast(T("Exportiert ✓ ({0} MB)", (blob.size / 1048576).toFixed(1)), "ok"); return; }
    ieStash();
    const used = new Set(), files = [];
    for (const d of IE.docs) {
      let nm = `${d.name}-bearbeitet`, k = 2; while (used.has(nm)) nm = `${d.name}-bearbeitet-${k++}`; used.add(nm);
      files.push({ name: `${nm}.${ext}`, data: new Uint8Array(await (await ieFlat(d.base, IE.fmt)).arrayBuffer()) });
    }
    const z = ieZip(files); ieDownloadBlob(z, "bearbeitet.zip"); toast(T("Exportiert ✓ ({0} MB)", (z.size / 1048576).toFixed(1)), "ok");
  } catch (e) { toast(e.message, "bad"); }
}

/* ------------------------------------------- the result goes where it belongs --- */
/** "Prüfen & speichern": before and after side by side, then the result goes to whoever opened the editor. */
function ieReview() {
  const d = IE.docs[IE.cur], ctx = IE.ctx; if (!ctx || !ctx.onSave) return;
  const pane = (title, src) => { const c = ieCanvas(IE.w, IE.h); c.getContext("2d").drawImage(src, 0, 0); c.className = "ie-rvimg"; return h("figure", {}, h("figcaption", {}, title), c); };
  const wrap = h("div", { class: "ie-review", role: "dialog", "aria-modal": "true" });
  const close = () => wrap.remove();
  const save = async e => {
    const btn = e.currentTarget; btn.disabled = true;
    try {
      const jpg = IE.srcType === "jpeg", blob = await ieFlat(IE.base, jpg ? "jpg" : "png");
      await ctx.onSave(blob, `${IE.name}.${jpg ? "jpg" : "png"}`);
      close(); const i = IE.docs.indexOf(IE.docs[IE.cur]); IE.edited = false; IE.docs.splice(i, 1);
      if (IE.docs.length) { IE.cur = Math.min(i, IE.docs.length - 1); ieLoadDoc(IE.docs[IE.cur]); ieFit(); ieRefresh(); ieRender(); } else { IE.cur = -1; IE.has = false; ieClose(); }
    } catch (err) { btn.disabled = false; toast(err.message, "bad"); }
  };
  wrap.append(h("div", { class: "ie-rvbox" },
    h("h2", {}, T("Ergebnis prüfen")),
    h("div", { class: "ie-rvpanes" }, pane(T("Vorher"), IE.orig), pane(T("Nachher"), IE.base)),
    h("div", { class: "row wrap", style: "justify-content:center" },
      h("button", { class: "btn primary", onclick: save }, icon("check", 16), ctx.saveLabel || T("Speichern")),
      ctx.item && !ctx.noBuilder ? h("button", { class: "btn", onclick: () => { close(); ieSend(false); } }, icon("build", 16), T("An Builder senden")) : null,
      h("button", { class: "btn", onclick: close }, T("Weiter bearbeiten")),
      h("button", { class: "btn danger", onclick: () => { close(); IE.edited = false; ieRemoveDoc(IE.cur); } }, T("Verwerfen")))));
  IE.root.append(wrap);
  void d;
}
/** Stack of pictures that belong somewhere (poster slots): saves every edited one back to its place in one go; untouched ones are left alone. */
async function ieSaveAll() {
  if (IE.busy) return;
  ieStash();
  const todo = IE.docs.filter(d => d.edited && d.ctx && d.ctx.onSave);
  if (!todo.length) { toast(T("Noch nichts geändert – es gibt nichts zu speichern."), "bad"); return; }
  if (!confirm(TP(todo.length, "{0} Poster ersetzen? Die alten kommen in den Papierkorb.", "{0} Poster ersetzen? Die alten kommen in den Papierkorb."))) return;
  IE.busy = { stage: "saving", progress: 0, batch: { i: 0, n: todo.length } }; ieRefresh();
  let ok = 0;
  try {
    for (const d of todo) {
      if (IE.busy.cancel) break;
      IE.busy.batch.i = ok + 1; IE.busy.progress = ok / todo.length; ieHud();
      const jpg = d.srcType === "jpeg";
      await d.ctx.onSave(await ieFlat(d.base, jpg ? "jpg" : "png"), `${d.name}.${jpg ? "jpg" : "png"}`, true);
      d.edited = false; d.saved = true; ok++;
    }
  } catch (e) { toast(e.message, "bad"); }
  IE.busy = null;
  IE.docs = IE.docs.filter(d => !d.saved);
  if (ok) toast(TP(ok, "{0} Poster ersetzt ✓", "{0} Poster ersetzt ✓"), "ok");
  if (!IE.docs.length) { IE.cur = -1; IE.has = false; ieClose(); return; }
  IE.cur = Math.min(IE.cur, IE.docs.length - 1); ieLoadDoc(IE.docs[IE.cur]); ieFit(); ieRefresh(); ieRender();
}
/** For the callers: stores the edited picture as the poster of this slot (the old one goes to the trash as usual). */
function ieSaveToSlot(it, slot, draw) {
  return async (blob, filename, quiet) => {
    const fd = new FormData(); fd.append("file", blob, filename);
    const r = await api(`/items/${it.id}/${slot}/upload`, { method: "POST", body: fd });
    if (!quiet) undoToast(T("Ersetzt ✓"), r, draw); S.rain.add(it.id + "|" + slot); if (draw) draw(r.item);
  };
}
/** Season / specials / poster from a file name ("Season01", "Staffel 2", "specials" …). */
function ieGuessSlot(name) {
  const n = (name || "").toLowerCase();
  if (/special|extras?/.test(n)) return "season-0";
  const m = n.match(/(?:season|staffel|saison|\bs)[ ._-]*0*(\d{1,3})(?!\d)/);
  return m ? "season-" + (+m[1]) : "poster";
}
/** "Send to builder": the pictures become the backgrounds of the tiles of one title (from Plex or Sonarr/Radarr); nothing is saved yet. */
async function ieSend(all) {
  if (IE.busy || !IE.has) return;
  ieStash();
  const rows = (all ? IE.docs : [IE.docs[IE.cur]]).map(d => ({ d, slot: "" }));
  let it = null;
  const load = async id => {
    try { const x = await api("/items/" + id); if (!x.folder) { toast(T("Dieser Titel hat keinen Kometa-Ordner – dort kann nichts gespeichert werden."), "bad"); return null; } return x; }
    catch (e) { toast(e.message, "bad"); return null; }
  };
  const ctxItem = rows.map(r => r.d.ctx && r.d.ctx.item).find(Boolean), hint = rows.map(r => r.d.ctx && r.d.ctx.assign && r.d.ctx.assign.item_id).find(Boolean);
  if (ctxItem || hint) it = await load((ctxItem || { id: hint }).id);
  const body = h("div", {}), foot = h("div", { class: "row wrap", style: "margin-top:12px" });
  const m = modal(T("An Builder senden"), body, foot);
  const pre = r => {                           // which tile a picture is meant for
    const valid = it ? new Set(buildSlotsFor(it).map(s => s.key)) : new Set(), a = r.d.ctx && r.d.ctx.assign;
    const want = !all && r.d.ctx && r.d.ctx.slot ? r.d.ctx.slot : a && it && a.item_id === it.id && a.slot ? a.slot : ieGuessSlot(r.d.name);
    return valid.has(want) ? want : "";
  };
  const draw = () => {
    const slots = it ? buildSlotsFor(it) : [], list = h("div", { class: "ie-sendrows" });
    for (const r of rows) {
      const sel = h("select", { "aria-label": T("Kachel"), onchange: e => { r.slot = e.target.value; draw(); } }, h("option", { value: "" }, T("– nicht senden –")), slots.map(s => h("option", { value: s.key, selected: r.slot === s.key }, s.label)));
      list.append(h("div", { class: "ie-sendrow" }, r.d.thumb ? h("img", { alt: "", src: r.d.thumb }) : h("span", { class: "ph" }), h("span", { class: "nm", title: r.d.name }, r.d.name), sel));
    }
    const dup = rows.map(r => r.slot).filter(Boolean).filter((x, i, a) => a.indexOf(x) !== i).length > 0;
    const search = h("input", { type: "search", placeholder: T("Titel suchen (Plex, Sonarr, Radarr) …"), "aria-label": T("Titel suchen"), value: "" }), res = h("div", { class: "ie-sendres" });
    let t = null;
    search.oninput = () => { clearTimeout(t); t = setTimeout(async () => {
      if (!search.value.trim()) { fill(res); return; }
      try { const r = await api("/slots?" + new URLSearchParams({ world: S.world, q: search.value, limit: 12 })); fill(res, r.length ? r.map(x => h("button", { class: "btn sm", type: "button", onclick: async () => { const full = await load(x.id); if (full) { it = full; rows.forEach(rr => { rr.slot = pre(rr); }); draw(); } } }, `${x.title}${x.year ? " (" + x.year + ")" : ""}`)) : h("span", { class: "hint" }, T("Nichts gefunden"))); } catch (e) { toast(e.message, "bad"); }
    }, 250); };
    fill(body, h("p", { class: "hint", style: "margin-top:0" }, T("Die Bilder werden im Poster-Builder des Titels als Hintergründe gesetzt. Gespeichert wird erst dort mit „Poster speichern“.")),
      it ? h("div", { class: "row wrap" }, h("b", {}, `${it.title}${it.year ? " (" + it.year + ")" : ""}`), h("button", { class: "btn sm ghost", type: "button", onclick: () => { it = null; rows.forEach(rr => { rr.slot = ""; }); draw(); } }, T("Anderer Titel"))) : h("div", {}, search, res),
      it ? list : null, dup ? h("p", { class: "hint", style: "color:var(--bad)" }, T("Zwei Bilder sind derselben Kachel zugeordnet.")) : null);
    fill(foot, h("button", { class: "btn primary", disabled: !it || dup || !rows.some(r => r.slot), onclick: go }, icon("build", 16), T("An Builder senden")), h("button", { class: "btn", onclick: () => m.close() }, T("Abbrechen")));
  };
  const go = async () => {
    const list = [];
    for (const r of rows.filter(x => x.slot)) { const jpg = r.d.srcType === "jpeg"; list.push({ slot: r.slot, blob: await ieFlat(r.d.base, jpg ? "jpg" : "png"), name: `${r.d.name}.${jpg ? "jpg" : "png"}` }); }
    m.close(); ieClose();
    if (!IE.open) sendToBuilder(it, list);
  };
  rows.forEach(r => { r.slot = pre(r); });
  draw();
}

/* ---------------------------------------------------------------------- UI --- */
function ieUpdateZoomLabel() { const l = $("#iezoom"); if (l) l.textContent = Math.round(IE.view.z * 100) + " %"; }
function ieHud() {
  const hud = IE.hud, b = IE.busy;
  if (!hud) return;
  hud.hidden = !b; if (!b) return;
  const pct = Math.round(b.progress * 100);
  const names = { detect: T("Suche Schrift im Bild …"), upload: T("Ausschnitt wird vorbereitet …"), queued: T("Wartet auf die Warteschlange …"), import: T("Entpacke und lade die Bilder …"), loading: T("Modell wird geladen …"), filling: T("Fülle aus der Umgebung …"), saving: T("Speichere die Poster …"), done: T("Fertig") };
  const stage = b.queued ? names.queued : names[b.stage] || names.filling;
  fill(hud, h("div", { class: "ie-hudbox" },
    h("div", { class: "ie-hudt" }, h("span", { class: "spin" }), h("span", { class: "grow" }, (b.batch ? T("Bild {0} von {1}", b.batch.i, b.batch.n) + " · " : "") + stage)),
    h("div", { class: "ie-pbar", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 }, h("i", { style: `width:${pct}%` })),
    h("div", { class: "ie-hudm" }, h("b", {}, pct + " %"), b.eta != null ? h("span", {}, T("noch ca. {0} s", Math.max(1, Math.round(b.eta)))) : null, h("span", { class: "grow" }),
      h("button", { class: "btn sm", onclick: ieCancel }, icon("close", 14), T("Abbrechen")))));
}
function ieBtn(ic, title, fn, opts = {}) {
  return h("button", { class: "btn tb icon" + (opts.on ? " on" : ""), title, "aria-label": title, disabled: opts.disabled, onclick: fn, ...(opts.attrs || {}) }, icon(ic, opts.size || 20), opts.label ? h("span", { class: "lbl" }, opts.label) : null);
}
function ieHintShow() { if (!IE.hint) return; IE.hint.classList.remove("show"); void IE.hint.offsetWidth; IE.hint.classList.add("show"); }
function ieSetTool(id) {
  IE.tool = id; IE.cmp = false; ieHintShow();
  if (id === "crop" && !IE.crop && IE.has) ieCropInit();
  ieRefresh(); ieRender();
}
function ieRefresh(light) {
  if (!IE.open || !IE.bar || !IE.bar.isConnected) return;
  const off = !IE.has || !!IE.busy;
  IE.empty.hidden = IE.has;
  IE.chip.hidden = off || !IE.undo.length || IE.undo[IE.undo.length - 1].kind !== "sel" || !ieHasSel();
  IE.cv.style.cursor = IE.tool === "hand" ? "grab" : "crosshair";
  IE.hint.textContent = IE.has ? (ieSimple() ? T(IE.blocks.length ? "Tippe auf ein Textfeld, um es abzuwählen. Male, um mehr zu markieren." : "Male über das, was weg soll, oder tippe auf „Text“.") : T(IE_HINT[IE.tool])) : "";
  IE.hint.hidden = !IE.has;
  IE.body.classList.toggle("noside", IE.sideHidden && !ieIsPhone());
  IE.main.classList.toggle("simple", ieSimple());
  if (IE.title) IE.title.textContent = IE.ctx && IE.ctx.title ? IE.ctx.title : T("Bildbearbeitung");
  const tools = IE_TOOLS.map(([id, ic, label, key]) => h("button", { class: "ie-tool" + (IE.tool === id ? " on" : ""), disabled: off, title: T(label) + " (" + key + ")", "aria-label": T(label), "aria-pressed": IE.tool === id,
    onclick: () => ieSetTool(id) }, icon(ic, 20), h("span", {}, T(label))));
  if (ieSimple()) fill(IE.bar, ieSimpleTop(off)); else fill(IE.bar, h("div", { class: "ie-tools" }, tools), h("div", { class: "ie-acts" },
    ieBtn("undo", T("Rückgängig") + " (Strg+Z)", ieUndo, { disabled: off || !IE.undo.length }),
    ieBtn("redo", T("Wiederholen") + " (Strg+Shift+Z)", ieRedo, { disabled: off || !IE.redo.length }),
    h("span", { class: "vsep" }),
    ieBtn("minus", T("Verkleinern"), () => ieZoomAt(IE.cw / 2, IE.ch / 2, IE.view.z / 1.4), { disabled: !IE.has }),
    h("button", { class: "btn tb zl", id: "iezoom", title: T("Auf 100 % setzen"), disabled: !IE.has, onclick: () => ieZoomAt(IE.cw / 2, IE.ch / 2, 1) }, Math.round(IE.view.z * 100) + " %"),
    ieBtn("plus", T("Vergrößern"), () => ieZoomAt(IE.cw / 2, IE.ch / 2, IE.view.z * 1.4), { disabled: !IE.has }),
    ieBtn("fit", T("Ganzes Bild anzeigen (0)"), () => { ieFit(); ieRender(); ieUpdateZoomLabel(); }, { disabled: !IE.has }),
    h("span", { class: "vsep" }),
    ieBtn("compare", T("Vorher/Nachher vergleichen (V)"), () => { IE.cmp = !IE.cmp; ieRefresh(); ieRender(); }, { disabled: off || !IE.edited, on: IE.cmp }),
    ieBtn("folder", T("Weitere Bilder oder ZIP laden"), iePick, { disabled: !!IE.busy }),
    ieBtn("panel", T("Seitenleiste ein-/ausblenden (Tab)"), ieToggleSide, { on: !IE.sideHidden, attrs: { class: "btn tb icon ie-sidebtn" + (!IE.sideHidden ? " on" : "") } })));
  fill(IE.strip, IE.docs.length > 1 || (IE.docs.length && IE.mode === "page") ? [
    ...IE.docs.map((d, i) => h("div", { class: "ie-doc" + (i === IE.cur ? " on" : "") + (d.status ? " " + d.status : ""), title: d.name },
      h("button", { class: "ie-dthumb", "aria-label": d.name, onclick: () => ieSwitch(i) }, d.thumb || i === IE.cur && IE.base ? h("img", { alt: "", src: d.thumb || ieThumb() }) : null),
      d.status === "done" || (i !== IE.cur ? d.edited : IE.edited) ? h("i", { class: "ie-dmark" }, "✓") : null,
      (i === IE.cur ? ieHasSel() : d.maskBox || (d.blocks || []).some(b => b.on)) ? h("i", { class: "ie-dsel", title: T("Hat eine Markierung") }) : null,
      h("button", { class: "ie-dx", title: T("Aus der Liste entfernen"), "aria-label": T("Aus der Liste entfernen"), onclick: () => ieRemoveDoc(i) }, "×"))),
    h("button", { class: "btn sm ie-dadd", disabled: !!IE.busy, onclick: iePick }, icon("plus", 14), T("Bilder"))] : []);
  IE.strip.hidden = !IE.docs.length || (IE.docs.length === 1 && IE.mode !== "page");
  fill(IE.side, ieSide(off));
  ieHud(); ieUpdateZoomLabel();
}
const ieIsPhone = () => matchMedia("(max-width:860px)").matches;
/** On a phone the editor starts in a reduced view (detect text, paint, remove) – like “Clean Up” in Apple Photos; everything else sits behind “Advanced”. */
const ieSimple = () => matchMedia("(max-width:600px)").matches;
function ieDone() {
  if (!IE.has || IE.busy) return;
  if (IE.ctx && IE.ctx.onSave) ieReview(); else ieExport(false);
}
function ieStep(d) { const n = IE.cur + d; if (n >= 0 && n < IE.docs.length) ieSwitch(n); }
/** The top row of the phone view: undo, the picture counter and “Done”. */
function ieSimpleTop(off) {
  return [h("button", { class: "btn tb icon", "aria-label": T("Rückgängig"), title: T("Rückgängig"), disabled: off || !IE.undo.length, onclick: ieUndo }, icon("undo", 20)),
    IE.docs.length > 1 ? h("div", { class: "ie-count" }, h("button", { class: "btn sm ghost", "aria-label": T("Voriges Bild"), disabled: off || IE.cur < 1, onclick: () => ieStep(-1) }, "‹"), h("span", {}, T("{0} von {1}", IE.cur + 1, IE.docs.length)), h("button", { class: "btn sm ghost", "aria-label": T("Nächstes Bild"), disabled: off || IE.cur >= IE.docs.length - 1, onclick: () => ieStep(1) }, "›")) : null,
    h("span", { class: "grow" }),
    h("button", { class: "btn primary", disabled: off, onclick: ieDone }, icon("check", 16), IE.ctx && IE.ctx.onSave ? (IE.ctx.saveLabel || T("Prüfen & speichern")) : T("Fertig"))];
}
/** The bottom bar of the phone view: detect text, paint, erase, remove – nothing else. */
function ieSimpleSide(off) {
  const hasSel = ieHasSel(), det = IE.engines && IE.engines.detector, lama = IE.engines && IE.engines.engines.find(e => e.id === "lama");
  const eraser = IE.tool === "mbrush" && IE.sub, paint = IE.tool === "mbrush" && !IE.sub, needModel = !!(IE.engines && lama && !lama.ready);
  const sb = (ic, label, fn, o = {}) => h("button", { class: "ie-sbtn" + (o.on ? " on" : "") + (o.cls ? " " + o.cls : ""), type: "button", disabled: o.disabled === undefined ? off : o.disabled, "aria-label": label, "aria-pressed": o.on === undefined ? null : !!o.on, onclick: fn }, icon(ic, 22), h("span", {}, label));
  const pick = sub => () => { const again = IE.tool === "mbrush" && IE.sub === sub; IE.tool = "mbrush"; IE.sub = sub; IE.sizeOpen = again ? !IE.sizeOpen : false; ieRefresh(); ieRender(); };
  const size = IE.sizeOpen && IE.tool === "mbrush" ? h("label", { class: "ie-ssize" }, h("span", {}, T("Pinselgröße")),
    h("input", { type: "range", min: 4, max: Math.max(60, Math.round(Math.max(IE.w, IE.h) / 6)), value: IE.size, disabled: off, "aria-label": T("Pinselgröße"), oninput: e => { IE.size = +e.target.value; ieRender(); } })) : null;
  const model = needModel ? h("button", { class: "btn primary ie-go", disabled: !!IE.dl.lama, onclick: () => { ieDownload("lama"); if (det && !det.ready) ieDownload("detect"); } }, icon("download", 16), IE.dl.lama ? T("Lade …") : T("Modell laden (einmalig, ca. 200 MB)")) : null;
  const pad = IE.blocks.length ? h("label", { class: "ie-ssize" }, h("span", {}, T("Textrahmen {0} %", IE.padM)),
    h("input", { type: "range", min: -30, max: 60, value: IE.padM, disabled: off, "aria-label": T("Textrahmen größer/kleiner"), oninput: e => { IE.padM = +e.target.value; lsSet("p5iePadM", IE.padM); e.target.previousSibling.textContent = T("Textrahmen {0} %", IE.padM); ieRender(); } }),
    h("button", { class: "btn sm breset" + (IE.padM === 10 ? " dim" : ""), type: "button", disabled: off || IE.padM === 10, onclick: () => { IE.padM = 10; lsSet("p5iePadM", 10); ieRefresh(); ieRender(); } }, T("Standard"))) : null;
  return [IE.hud, model, pad, size, h("div", { class: "ie-sbar" },
    sb("search", T("Text"), () => { if (det && det.ready) ieRunDetect(); else toast(T("Die Texterkennung ist noch nicht geladen – am Computer oder Tablet unter „Modelle“ laden."), "bad"); }, { disabled: off }),
    sb("mbrush", T("Anmalen"), pick(false), { on: paint }),
    sb("eraser", T("Radierer"), pick(true), { on: eraser }),
    IE.busy ? h("button", { class: "ie-sbtn ie-sgo", type: "button", onclick: ieCancel, "aria-label": T("Abbrechen") }, icon("close", 24), h("span", {}, T("Abbrechen")))
      : h("button", { class: "ie-sbtn ie-sgo", type: "button", disabled: off || !hasSel || needModel, onclick: () => ieRunRemove(), "aria-label": T("Entfernen") }, icon("wand", 24), h("span", {}, T("Entfernen"))))];
}
function ieToggleSide() { IE.sideHidden = !IE.sideHidden; lsSet("p5ieSide", IE.sideHidden ? "0" : "1"); ieRefresh(); setTimeout(() => { ieSize(); if (IE.fitMode) ieFit(); ieRender(); }, 30); }
/** Cancelling really stops the work: the flag is read by the loops, and the running request is aborted, so the editor is free at once even if the server does not answer. */
function ieCancel() {
  if (!IE.busy) return;
  IE.busy.cancel = true; if (IE.batchRun) IE.batchRun.cancel = true;
  if (IE.busy.id) api(`/imgedit/job/${IE.busy.id}/cancel`, { method: "POST" }).catch(() => {});
  try { IE.busy.ctrl && IE.busy.ctrl.abort(); } catch { /* already finished */ }
}
const ieIsAbort = e => e && (e.name === "AbortError" || e.message === "cancel");
function ieSec(name, title, kids) {
  return h("details", { class: "ie-sec", open: IE.sec[name] !== false, ontoggle: e => { IE.sec[name] = e.target.open; lsSet("p5ieSec", JSON.stringify(IE.sec)); } }, h("summary", { class: "ie-h" }, title), h("div", { class: "ie-secb" }, ...kids));
}
function ieField(label, ...kids) { return h("div", { class: "ie-f" }, h("label", {}, label), ...kids); }
/** A slider row like in the poster builder: label, slider, number field and a "Default" button (dimmed while the value is the default). */
function ieSlider(label, key, min, max, unit, onset, off, def, hint) {
  const inp = h("input", { type: "range", min, max, value: IE[key], disabled: off, "aria-label": label });
  const rs = h("button", { class: "btn sm breset", type: "button", title: T("Auf Standard zurücksetzen"), disabled: off, onclick: () => { inp.value = def; set(def); } }, T("Standard"));
  const num = numField(min, max, v => { if (v == null) { num.set(IE[key]); return; } inp.value = v; set(v); }, 1);
  const show = v => { num.set(v); rs.classList.toggle("dim", v === def); };
  const set = v => { IE[key] = v; show(v); if (onset) onset(); };
  inp.oninput = () => set(+inp.value);
  show(IE[key]);
  const row = h("div", { class: "brow srow ie-srow" }, h("span", { class: "blab" }, label + (unit.trim() ? ` (${unit.trim()})` : "")), inp, num.el, rs);
  if (hint) row.title = hint;
  return row;
}
function ieSnapChk(off) {
  return ieCheck(T("Magnetisch"), () => IE.snap, v => { IE.snap = v; lsSet("p5ieSnap", v ? "1" : "0"); }, off, T("Rastet am Bildrand, an der Mitte und (beim Zuschneiden) an starken Bildkanten ein. Strg gedrückt halten schaltet es kurz aus."));
}
const ieDefSize = () => Math.max(4, Math.round(Math.min(IE.w, IE.h) * 0.02));
function ieCheck(label, get, set, off, title) {
  return h("label", { class: "ie-chk", title }, h("input", { type: "checkbox", checked: get(), disabled: off, onchange: e => set(e.target.checked) }), h("span", {}, label));
}
function ieModelRow(id, label, off) {
  const d = id === "detect" ? IE.engines && IE.engines.detector : IE.engines && IE.engines.engines.find(e => e.id === id), dl = IE.dl[id];
  if (!d) return h("div", { class: "ie-mrow" }, h("b", {}, label), h("span", { class: "hint" }, T("Lade …")));
  const st = d.state || (d.ready ? "ready" : "missing");
  const info = st === "missing" ? T("nicht geladen") : st === "outdated" ? T("neue Version verfügbar") : T("geladen ✓");
  return h("div", { class: "ie-mrow" }, h("div", { class: "ie-mname" }, h("b", {}, label), h("span", { class: "hint", style: "margin:0" }, `${info} · ${ieMB(d.size)} MB · ${d.license}`)),
    dl ? h("div", { class: "ie-dlbar" }, h("i", { style: `width:${dl.check ? 100 : Math.round(dl.p * 100)}%` }), h("span", {}, dl.check ? T("prüfe …") : Math.round(dl.p * 100) + " %"))
      : h("div", { class: "row wrap" },
        st !== "ready" ? h("button", { class: "btn sm" + (st === "outdated" ? "" : " primary"), disabled: off && !!IE.busy, onclick: () => ieDownload(id) }, icon("download", 14), st === "outdated" ? T("Aktualisieren") : T("Modell laden")) : null,
        st !== "missing" ? h("button", { class: "btn sm ghost", title: T("Prüft die Datei mit ihrer Prüfsumme"), onclick: () => ieVerify(id) }, T("Prüfen")) : null));
}
function ieSide(off) {
  if (ieSimple()) { IE.side.classList.remove("min"); return ieSimpleSide(off); }
  const sel = ["rect", "ellipse", "lasso", "mbrush", "wand"].includes(IE.tool), brush = IE.tool === "mbrush" || IE.tool === "paint", top = [], gT = [], gR = [], gM = [];
  const ctx = IE.ctx;
  if (ctx && ctx.onSave) top.push(h("button", { class: "btn primary ie-go ie-save", disabled: off, onclick: ieReview, title: T("Vorher und Nachher ansehen, dann speichern") }, icon("check", 18), ctx.saveLabel || T("Prüfen & speichern")));
  if (sel && IE.tool !== "wand" && IE.tool !== "mbrush") gT.push(ieSnapChk(off));
  if (sel) gT.push(h("div", { class: "ie-seg", role: "group" },
    h("button", { class: !IE.sub ? "on" : "", disabled: off, onclick: () => { IE.sub = false; ieRefresh(); } }, "+ " + T("Hinzufügen")),
    h("button", { class: IE.sub ? "on" : "", disabled: off, onclick: () => { IE.sub = true; ieRefresh(); } }, "− " + T("Abziehen"))));
  if (IE.tool === "wand") gT.push(ieSlider(T("Toleranz"), "tol", 4, 90, "", () => lsSet("p5ieTol", IE.tol), off, 28),
    ieCheck(T("Nur zusammenhängende Fläche"), () => IE.contig, v => { IE.contig = v; lsSet("p5ieContig", v ? "1" : "0"); }, off, T("Aus: alle Stellen im Bild mit ähnlicher Farbe")));
  if (brush) gT.push(ieSlider(T("Pinselgröße"), "size", 2, Math.max(60, Math.round(Math.max(IE.w, IE.h) / 6)), " px", ieRender, off, ieDefSize()));
  if (IE.tool === "paint" || IE.tool === "pick") gT.push(ieField(T("Farbe"), h("div", { class: "row" },
    h("input", { type: "color", class: "ie-col", value: IE.color, disabled: off, "aria-label": T("Farbe"), oninput: e => { IE.color = e.target.value; } }),
    ieBtn("pick", T("Pipette"), () => ieSetTool("pick"), { disabled: off, size: 18 }),
    ...["#000000", "#ffffff"].map(c => h("button", { class: "ie-sw", style: `background:${c}`, "aria-label": c, title: c, disabled: off, onclick: () => { IE.color = c; ieRefresh(); } })))));
  if (IE.tool === "crop") gT.push(h("h3", { class: "ie-h" }, T("Zuschneiden")),
    h("div", { class: "ie-ratios" }, IE_RATIOS.map(([id, lab]) => h("button", { class: "btn sm" + (IE.ratio === id ? " on" : ""), disabled: off, onclick: () => { IE.ratio = id; lsSet("p5ieRatio", id); ieCropInit(); ieRefresh(); ieRender(); } }, id === "free" ? T(lab) : lab))),
    ieField(T("Ausgabegröße"), h("select", { disabled: off, "aria-label": T("Ausgabegröße"), onchange: e => { IE.outW = +e.target.value; lsSet("p5ieOutW", IE.outW); ieRender(); } },
      [[0, T("Original-Pixel")], [1000, T("1000 px breit (Plex-Poster 1000 × 1500)")], [1500, T("1500 px breit")], [2000, T("2000 px breit")], [3000, T("3000 px breit")]].map(([v, lab]) => h("option", { value: v, selected: IE.outW === v }, lab)))),
    ieSnapChk(off),
    h("div", { class: "row wrap" },
      h("button", { class: "btn primary grow", disabled: off, onclick: () => ieCropApply(), style: "justify-content:center" }, icon("crop", 16), T("Anwenden")),
      h("button", { class: "btn", disabled: off, onclick: () => { ieCropInit(); ieRefresh(); ieRender(); } }, T("Zurücksetzen"))));
  const det = IE.engines && IE.engines.detector, nOn = ieOnBlocks().length, nOff = IE.blocks.length - nOn, hasSel = ieHasSel();
  gR.push(h("h3", { class: "ie-h" }, T("Entfernen")),
    det && det.ready ? h("button", { class: "btn sm ie-auto", disabled: off, onclick: () => ieRunDetect(), title: T("Findet Schrift im Bild und markiert sie – tippe danach auf eine Stelle, um sie wieder abzuwählen") }, icon("search", 15), T("Text automatisch erkennen")) : null,
    IE.blocks.length ? h("div", { class: "ie-blocks" }, h("span", {}, TP(IE.blocks.length, "{0} Textstelle", "{0} Textstellen") + (nOff ? " · " + T("{0} abgewählt", nOff) : "")),
      h("button", { class: "btn sm ghost", disabled: off, onclick: () => { ieSelPush(); IE.blocks.forEach(b => { b.on = false; }); ieRefresh(); ieRender(); } }, T("Alle abwählen")),
      h("button", { class: "btn sm ghost", disabled: off, onclick: () => { ieSelPush(); IE.blocks.forEach(b => { b.on = true; }); ieRefresh(); ieRender(); } }, T("Alle wählen"))) : null,
    IE.blocks.length ? ieSlider(T("Textrahmen größer/kleiner"), "pad", -30, 60, " %", () => { lsSet("p5iePad", IE.pad); ieRender(); }, off, 0, T("Vergrößert oder verkleinert die Rahmen um erkannte Schrift gleichmäßig – hilft bei Punkten über Buchstaben, verspielten Schriften oder zu großzügigen Rahmen")) : null,
    ieSlider(T("Weicher Rand beim Füllen"), "grow", 0, 30, " px", () => lsSet("p5ieGrow", IE.grow), off, 8, T("Weitet die Auswahl unsichtbar aus, damit Schatten und weiche Kanten mit verschwinden")),
    ieCheck(T("Korn angleichen"), () => IE.grain, v => { IE.grain = v; lsSet("p5ieGrain", v ? "1" : "0"); }, off, T("Fügt das Filmkorn der Umgebung wieder in die gefüllte Stelle ein, damit sie nicht zu glatt wirkt")),
    IE.busy ? h("button", { class: "btn danger ie-go ie-rm", onclick: ieCancel }, icon("close", 18), T("Abbrechen"))
      : h("button", { class: "btn primary ie-go ie-rm", disabled: off || !hasSel, onclick: () => ieRunRemove(), title: T("Auswahl entfernen und aus der Umgebung füllen (Enter)") }, icon("wand", 18), T("Entfernen")),
    h("div", { class: "row wrap ie-sub" },
      h("button", { class: "btn sm", disabled: off || !hasSel, onclick: ieFillColor, title: T("Die Auswahl mit der gewählten Farbe ausfüllen – praktisch bei einfarbigem Hintergrund") }, icon("bucket", 14), T("Mit Farbe füllen")),
      h("button", { class: "btn sm", disabled: off || !hasSel, onclick: ieClearMask }, icon("close", 14), T("Auswahl aufheben")),
      IE.docs.length > 1 ? h("button", { class: "btn sm", disabled: off || !hasSel, onclick: () => ieTransferSel(), title: T("Legt diese Markierung an derselben relativen Stelle auf alle anderen Bilder – für Poster mit gleichem Text an gleicher Stelle") }, icon("copy", 14), T("Auf alle Bilder übertragen")) : null));
  if (IE.docs.length > 1) gM.push(ieSec("stack", T("Stapel"), [
    h("p", { class: "hint", style: "margin:0" }, T("Wendet Schritte auf alle {0} Bilder an. Danach prüfst du jedes einzeln.", IE.docs.length)),
    ieHasSel() ? ieCheck(T("Markierung dieses Bildes auf alle übertragen und entfernen"), () => IE.batchOpt.sel, v => { IE.batchOpt.sel = v; }, off, T("Die Stelle, die du hier markiert hast, wird bei allen Bildern an derselben relativen Position entfernt")) : null,
    ieCheck(T("Zuschneiden (Format aus „Zuschneiden“)"), () => IE.batchOpt.crop, v => { IE.batchOpt.crop = v; }, off),
    ieCheck(T("Text erkennen und entfernen"), () => IE.batchOpt.text, v => { IE.batchOpt.text = v; }, off),
    h("button", { class: "btn ie-go", disabled: off, onclick: ieBatch }, icon("wand", 18), T("Auf alle Bilder anwenden"))]));
  gM.push(ieSec("export", T("Exportieren"), [
    h("div", { class: "row wrap" },
      h("select", { disabled: off, "aria-label": T("Format"), onchange: e => { IE.fmt = e.target.value; ieRefresh(); } }, h("option", { value: "png", selected: IE.fmt === "png" }, "PNG"), h("option", { value: "jpg", selected: IE.fmt === "jpg" }, "JPG")),
      h("span", { class: "grow" })),
    IE.fmt === "jpg" ? ieSlider(T("Qualität"), "quality", 60, 100, " %", null, off, 90) : null,
    IE.docs.length > 1 && IE.docs.some(d => d.ctx && d.ctx.onSave) ? h("button", { class: "btn primary ie-go", disabled: off, onclick: ieSaveAll, title: T("Alle geänderten Bilder an ihrer Stelle speichern; unveränderte bleiben, wie sie sind") }, icon("check", 18), T("Alle speichern")) : null,
    !(IE.ctx && IE.ctx.noBuilder) ? h("button", { class: "btn ie-go", disabled: off, onclick: () => ieSend(false), title: T("Das Bild als Hintergrund in den Poster-Builder eines Titels geben") }, icon("build", 18), T("An Builder senden")) : null,
    !(IE.ctx && IE.ctx.noBuilder) && IE.docs.length > 1 ? h("button", { class: "btn ie-go", disabled: off, onclick: () => ieSend(true), title: T("Alle Bilder den Staffeln eines Titels zuordnen und im Builder als Hintergründe setzen") }, icon("build", 18), T("Alle an Builder senden")) : null,
    h("button", { class: "btn ie-go", disabled: off, onclick: () => ieExport(false) }, icon("download", 18), T("Auf diesem Gerät speichern")),
    IE.docs.length > 1 ? h("button", { class: "btn ie-go", disabled: off, onclick: () => ieExport(true) }, icon("download", 18), T("Alle als ZIP speichern")) : null,
    h("p", { class: "hint" }, IE.has ? T("{0} × {1} px", IE.w, IE.h) : "")]),
    h("details", { class: "ie-more" }, h("summary", {}, T("Modelle & Animation")),
      ieModelRow("lama", "LaMa", off), ieModelRow("detect", T("Texterkennung"), off),
      ieField(T("Animation beim Entfernen"), h("select", { "aria-label": T("Animation beim Entfernen"), onchange: e => { IE.anim = e.target.value; lsSet("p5ieAnim", IE.anim); } },
        [["dissolve", T("Auflösen")], ["contour", T("Kontur")], ["off", T("Aus")]].map(([v, lab]) => h("option", { value: v, selected: IE.anim === v }, lab))))));
  if (!ieIsPhone()) return [IE.hud, ...top, ...gT, ...gR, ...gM];
  const tabs = [["tool", T("Werkzeug")], ["remove", T("Entfernen")], ["more", T("Mehr")]];
  const head = h("div", { class: "ie-sheethead" }, IE.hud, ...top,
    h("div", { class: "ie-tabs", role: "tablist" }, tabs.map(([id, lab]) => h("button", { class: "ie-tab" + (IE.tab === id && !IE.sheetMin ? " on" : ""), role: "tab", "aria-selected": IE.tab === id, onclick: () => { IE.tab = id; IE.sheetMin = false; ieRefresh(); } }, lab)),
      hasSel && IE.tab !== "remove" && !IE.busy ? h("button", { class: "btn sm primary", onclick: () => ieRunRemove() }, icon("wand", 14), T("Entfernen")) : null,
      h("button", { class: "btn sm ghost", "aria-label": T("Bedienfeld ein-/ausklappen"), onclick: () => { IE.sheetMin = !IE.sheetMin; ieRefresh(); setTimeout(() => { ieSize(); if (IE.fitMode) ieFit(); ieRender(); }, 30); } }, icon("chev", 16))));
  IE.side.classList.toggle("min", IE.sheetMin);
  return [head, IE.sheetMin ? null : h("div", { class: "ie-sheetbody" }, ...({ tool: gT, remove: gR, more: gM })[IE.tab])];
}

/* --------------------------------------------------------------- shortcuts --- */
document.addEventListener("paste", e => {
  if (!IE.open) return;
  const fs = [...(e.clipboardData ? e.clipboardData.files : [])].filter(x => x.type.startsWith("image/"));
  if (fs.length) { e.preventDefault(); ieLoadFiles(fs); }
});
document.addEventListener("keydown", e => {
  if (!IE.open) return;
  const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && t.type !== "range" && t.type !== "color" && t.type !== "checkbox") return;
  if (document.querySelector(".modalwrap, .lightbox, .zoomwrap")) return;
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod && k === "z") { e.preventDefault(); e.shiftKey ? ieRedo() : ieUndo(); return; }
  if (mod && k === "y") { e.preventDefault(); ieRedo(); return; }
  if (mod || e.altKey) return;
  if (e.key === " " && IE.has) { IE.space = true; IE.cv.classList.add("grab"); e.preventDefault(); return; }
  if (e.key === "Escape") { e.preventDefault(); if (IE.busy) ieCancel(); else if (document.querySelector(".ie-review")) document.querySelector(".ie-review").remove(); else if (IE.cmp) { IE.cmp = false; ieRefresh(); ieRender(); } else if (ieHasSel()) ieClearMask(); else if (IE.mode === "overlay") ieClose(); return; }
  if (e.key === "Tab" && !ieIsPhone() && (t === document.body || t === IE.cv)) { e.preventDefault(); ieToggleSide(); return; }
  if (!IE.has) return;
  const tool = IE_TOOLS.find(x => x[3].toLowerCase() === k);
  if (tool && !IE.busy) ieSetTool(tool[0]);
  else if (k === "v" && IE.edited && !IE.busy) { IE.cmp = !IE.cmp; ieRefresh(); ieRender(); }
  else if (e.key === "Enter") { e.preventDefault(); if (IE.tool === "crop" && IE.crop) ieCropApply(); else ieRunRemove(); }
  else if (e.key === "+" || e.key === "=") ieZoomAt(IE.cw / 2, IE.ch / 2, IE.view.z * 1.4);
  else if (e.key === "-") ieZoomAt(IE.cw / 2, IE.ch / 2, IE.view.z / 1.4);
  else if (e.key === "0") { ieFit(); ieRender(); ieUpdateZoomLabel(); }
  else if (e.key === "[" || e.key === "]") { IE.size = Math.max(2, Math.round(IE.size * (e.key === "]" ? 1.25 : 0.8))); ieRefresh(); ieRender(); }
});
document.addEventListener("keyup", e => { if (e.key === " " && IE.space) { IE.space = false; IE.cv && IE.cv.classList.remove("grab"); } });
