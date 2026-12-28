/* p5assets – Bildbearbeitung: die Animation beim Entfernen.
   Während der Server rechnet, „verdampft“ der markierte Bereich: sein Inhalt wird durch eine weiche, aus der Umgebung gemischte Fläche ersetzt, die Pixel
   lösen sich als Partikel auf. Kommt das Ergebnis, öffnet sich ein weicher Kreis und gibt das neue Bild frei. Alles Canvas, keine Bibliothek.
   Varianten (Einstellung im Editor): „dissolve“ (Auflösen), „contour“ (Kontur: leuchtende Kante und ein Lichtband), „off“. */
"use strict";

/** The picture around the marks, blended smoothly into them (a "push-pull" fill from small copies); a placeholder that looks like fog of the background. */
function iefxPlaceholder(base, eff, box, scale) {
  const w = Math.max(1, Math.round((box.x1 - box.x0) * scale)), h = Math.max(1, Math.round((box.y1 - box.y0) * scale));
  const punched = ieCanvas(w, h), pc = punched.getContext("2d");
  pc.imageSmoothingQuality = "high";
  pc.drawImage(base, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, 0, 0, w, h);
  pc.globalCompositeOperation = "destination-out";
  pc.drawImage(eff, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, 0, 0, w, h);
  const levels = [punched];
  while (levels.length < 8 && Math.min(levels[levels.length - 1].width, levels[levels.length - 1].height) > 2) {
    const prev = levels[levels.length - 1], c = ieCanvas(Math.max(1, prev.width >> 1), Math.max(1, prev.height >> 1)), cc = c.getContext("2d");
    cc.imageSmoothingQuality = "high"; cc.drawImage(prev, 0, 0, c.width, c.height); levels.push(c);
  }
  const out = ieCanvas(w, h), oc = out.getContext("2d");
  oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = "high";
  for (let i = levels.length - 1; i >= 0; i--) oc.drawImage(levels[i], 0, 0, w, h);
  return out;
}

/** Soft glow around the marked places (a picture the size of the placeholder). */
function iefxGlow(eff, box, scale) {
  const w = Math.max(1, Math.round((box.x1 - box.x0) * scale)), h = Math.max(1, Math.round((box.y1 - box.y0) * scale)), pad = 16;
  const c = ieCanvas(w + pad * 2, h + pad * 2), x = c.getContext("2d");
  x.shadowColor = "#00ff5a"; x.shadowBlur = 12; x.drawImage(eff, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, pad, pad, w, h);
  x.shadowBlur = 0; x.globalCompositeOperation = "destination-out"; x.drawImage(eff, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, pad, pad, w, h);
  return { c, pad, scale };
}

/** Particles (colour of the pixel they come from) and the separate marked places (centre and radius, for the opening circle). */
function iefxSample(base, eff, box) {
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0, k = Math.min(1, 220 / Math.max(bw, bh)), w = Math.max(1, Math.round(bw * k)), h = Math.max(1, Math.round(bh * k));
  const m = ieCanvas(w, h);
  m.getContext("2d").drawImage(eff, box.x0, box.y0, bw, bh, 0, 0, w, h);
  const md = m.getContext("2d").getImageData(0, 0, w, h).data;
  const lab = new Int32Array(w * h), comps = [];
  for (let i = 0; i < w * h; i++) {
    if (md[i * 4 + 3] < 128) continue;
    if (lab[i]) continue;
    const id = comps.length + 1, st = [i]; lab[i] = id;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0;
    while (st.length) {
      const p = st.pop(), px = p % w, py = (p / w) | 0; n++;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      for (const q of [p - 1, p + 1, p - w, p + w]) {
        if (q < 0 || q >= w * h || (q === p - 1 && px === 0) || (q === p + 1 && px === w - 1) || lab[q] || md[q * 4 + 3] < 128) continue;
        lab[q] = id; st.push(q);
      }
    }
    comps.push({ n, cx: box.x0 + (x0 + x1 + 1) / 2 / k, cy: box.y0 + (y0 + y1 + 1) / 2 / k, r: Math.hypot(x1 - x0 + 1, y1 - y0 + 1) / 2 / k });
  }
  comps.sort((a, b) => b.n - a.n);
  return { comps: comps.slice(0, 24) };
}


/** Where the particles may float: the marks, blurred outwards (the density falls off towards the outside), with the colours of the picture underneath. */
function iefxZone(base, eff, box) {
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0, pad = Math.max(16, 0.12 * Math.max(bw, bh));
  const zb = { x0: box.x0 - pad, y0: box.y0 - pad, x1: box.x1 + pad, y1: box.y1 + pad };
  const k = Math.min(1, 240 / Math.max(zb.x1 - zb.x0, zb.y1 - zb.y0)), zw = Math.max(1, Math.round((zb.x1 - zb.x0) * k)), zh = Math.max(1, Math.round((zb.y1 - zb.y0) * k));
  const z = ieCanvas(zw, zh), zc = z.getContext("2d");
  zc.shadowColor = "#fff"; zc.shadowBlur = Math.max(2, pad * k * 1.3);
  zc.drawImage(eff, box.x0, box.y0, bw, bh, pad * k, pad * k, bw * k, bh * k);
  const c = ieCanvas(zw, zh); c.getContext("2d").drawImage(base, zb.x0, zb.y0, zb.x1 - zb.x0, zb.y1 - zb.y0, 0, 0, zw, zh);
  return { zb, zk: k, zw, zh, zd: zc.getImageData(0, 0, zw, zh).data, cd: c.getContext("2d").getImageData(0, 0, zw, zh).data, pool: [] };
}
function iefxSpawn(fx, r, t) {
  const { z, x, y } = IE.view, zb = fx.zb;
  for (let n = 0; n < 12; n++) {
    const ix = (r.x0 + Math.random() * (r.x1 - r.x0) - x) / z, iy = (r.y0 + Math.random() * (r.y1 - r.y0) - y) / z;
    const u = Math.floor((ix - zb.x0) * fx.zk), v = Math.floor((iy - zb.y0) * fx.zk);
    if (u < 0 || v < 0 || u >= fx.zw || v >= fx.zh) continue;
    const o = (v * fx.zw + u) * 4;
    if (Math.random() * 255 > fx.zd[o + 3]) continue;
    return { x: ix, y: iy, c: [fx.cd[o], fx.cd[o + 1], fx.cd[o + 2]], t0: t, die: t + 2.5 + Math.random() * 2.5, ph: Math.random() * 6.28, sz: 1.4 + Math.random() * 1.8 };
  }
  return null;
}
/** Particles hover over the whole marked area (also the part that is visible when zoomed in) until the result is there; they get denser with time and progress. */
function iefxParticles(ctx, fx, t, dens, mul) {
  const { z, x, y } = IE.view, zb = fx.zb;
  const r = { x0: Math.max(0, x + zb.x0 * z), y0: Math.max(0, y + zb.y0 * z), x1: Math.min(IE.cw, x + zb.x1 * z), y1: Math.min(IE.ch, y + zb.y1 * z) };
  if (r.x1 <= r.x0 || r.y1 <= r.y0) return;
  const pool = fx.pool, target = Math.round(Math.min(900, Math.max(60, (r.x1 - r.x0) * (r.y1 - r.y0) / 500)) * dens);
  let budget = 260;
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i], sx = x + p.x * z, sy = y + p.y * z;
    if (t >= p.die || sx < r.x0 - 20 || sx > r.x1 + 20 || sy < r.y0 - 20 || sy > r.y1 + 20) { pool[i] = budget-- > 0 ? iefxSpawn(fx, r, t) : null; }
  }
  fx.pool = pool.filter(Boolean);
  while (fx.pool.length < target && budget-- > 0) { const p = iefxSpawn(fx, r, t); if (p) fx.pool.push(p); }
  if (fx.pool.length > target) fx.pool.length = target;
  iefxDrawPool(ctx, fx, t, mul);
}
function iefxDrawPool(ctx, fx, t, mul) {
  const { z, x, y } = IE.view;
  for (const p of fx.pool) {
    const age = t - p.t0, a = Math.min(1, age / 0.4, (p.die - t) / 0.6) * 0.9 * mul;
    if (a <= 0) continue;
    const px = x + p.x * z + Math.sin(p.ph + t * 0.9) * 7, py = y + p.y * z + Math.cos(p.ph * 1.3 + t * 0.7) * 7 - age * 4;
    ctx.fillStyle = `rgba(${Math.min(255, p.c[0] + 60)},${Math.min(255, p.c[1] + 90)},${Math.min(255, p.c[2] + 60)},${a})`;
    ctx.fillRect(px, py, p.sz, p.sz);
  }
}

/** Prepares the animation for one fill (box = box of the marks in image pixels). */
function iefxStart(base, eff, b) {
  const pad = Math.round(Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.1) + 8;
  const box = { x0: Math.max(0, b.x0 - pad), y0: Math.max(0, b.y0 - pad), x1: Math.min(IE.w, b.x1 + pad), y1: Math.min(IE.h, b.y1 + pad) };
  const scale = Math.min(1, 900 / Math.max(box.x1 - box.x0, box.y1 - box.y0));
  const s = iefxSample(base, eff, box);
  return { t0: performance.now(), box, scale, ph: iefxPlaceholder(base, eff, box, scale), glow: iefxGlow(eff, box, scale), mask: ieGrab(eff, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0), ...s, ...iefxZone(base, eff, box) };
}

const iefxReduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let iefxTmp = null;
function iefxLayer() {
  const W = Math.round(IE.cw), H = Math.round(IE.ch);
  if (!iefxTmp || iefxTmp.width !== W || iefxTmp.height !== H) iefxTmp = ieCanvas(W, H);
  const c = iefxTmp.getContext("2d");
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, W, H);
  return c;
}
/** The placeholder, cut to the marked shape, in display coordinates (on the layer). */
function iefxShape(c, fx) {
  const { z, x, y } = IE.view, b = fx.box;
  c.drawImage(fx.ph, x + b.x0 * z, y + b.y0 * z, (b.x1 - b.x0) * z, (b.y1 - b.y0) * z);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(fx.mask, x + b.x0 * z, y + b.y0 * z, (b.x1 - b.x0) * z, (b.y1 - b.y0) * z);
  c.globalCompositeOperation = "source-over";
}
function iefxGlowDraw(ctx, fx, alpha) {
  const { z, x, y } = IE.view, b = fx.box, g = fx.glow, k = z / g.scale;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.drawImage(g.c, x + b.x0 * z - g.pad * k, y + b.y0 * z - g.pad * k, g.c.width * k, g.c.height * k);
  ctx.restore();
}

/** While the server works. */
function iefxBusy(ctx) {
  const fx = IE.fx, mode = IE.anim;
  if (!fx || mode === "off") return;
  const t = (performance.now() - fx.t0) / 1000, prog = IE.busy ? IE.busy.progress : 0, { z, x, y } = IE.view, b = fx.box;
  const pulse = 0.55 + 0.35 * Math.sin(t * 3.2);
  iefxGlowDraw(ctx, fx, pulse);
  if (mode === "contour" || iefxReduced()) {
    const c = iefxLayer(), p = (t * 0.55) % 1.6 - 0.3, bx = x + b.x0 * z, bw = (b.x1 - b.x0) * z, by = y + b.y0 * z, bh = (b.y1 - b.y0) * z;
    const g = c.createLinearGradient(bx + bw * (p - 0.18), 0, bx + bw * (p + 0.18), 0);
    g.addColorStop(0, "rgba(0,255,90,0)"); g.addColorStop(.5, "rgba(150,255,190,.85)"); g.addColorStop(1, "rgba(0,255,90,0)");
    c.fillStyle = g; c.fillRect(bx, by, bw, bh);
    c.globalCompositeOperation = "destination-in"; c.drawImage(fx.mask, bx, by, bw, bh);
    ctx.drawImage(iefxTmp, 0, 0, IE.cw, IE.ch);
    return;
  }
  const d = Math.max(1 - Math.exp(-t / 1.3), prog);                       // the content melts away; progress can only speed it up
  const c = iefxLayer(); iefxShape(c, fx);
  ctx.save(); ctx.globalAlpha = Math.min(1, d * 1.15); ctx.drawImage(iefxTmp, 0, 0, IE.cw, IE.ch); ctx.restore();
  fx.tlast = t;
  iefxParticles(ctx, fx, t, 0.3 + 0.7 * Math.max(1 - Math.exp(-t / 7), prog), 1);
}

/** The result is in: a soft circle opens in every marked place and shows the new picture; its edge glows for a moment. */
function iefxRevealStart(fx) { IE.reveal = IE.anim === "off" ? null : { t0: performance.now(), fx }; }
function iefxReveal(ctx) {
  const r = IE.reveal, fx = r.fx, k = Math.min(1, (performance.now() - r.t0) / 1000);
  if (k >= 1) { IE.reveal = null; return; }
  const e = 1 - Math.pow(1 - k, 3), { z, x, y } = IE.view, c = iefxLayer();
  iefxShape(c, fx);
  c.globalCompositeOperation = "destination-out";
  const comps = fx.comps.length ? fx.comps : [{ cx: (fx.box.x0 + fx.box.x1) / 2, cy: (fx.box.y0 + fx.box.y1) / 2, r: Math.hypot(fx.box.x1 - fx.box.x0, fx.box.y1 - fx.box.y0) / 2 }];
  for (const m of comps) {
    const R = m.r * 1.3 * e * z + 1, cx = x + m.cx * z, cy = y + m.cy * z, g = c.createRadialGradient(cx, cy, Math.max(0, R * 0.55), cx, cy, R);
    g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
  }
  ctx.drawImage(iefxTmp, 0, 0, IE.cw, IE.ch);
  iefxDrawPool(ctx, fx, fx.tlast || 0, 1 - k);
  iefxGlowDraw(ctx, fx, (1 - k) * 0.9);
}
