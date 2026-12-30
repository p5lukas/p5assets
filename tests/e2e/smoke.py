"""Browser smoke test: starts a fake Plex/Radarr/Sonarr and the app, scans, then opens the main pages at phone / tablet / desktop size in German and
English and fails on JavaScript errors, server errors (5xx) and page-wide horizontal scrolling. Run: ``python tests/e2e/smoke.py``.
Needs ``pip install playwright`` and an installed Chromium (``playwright install chromium``, or P5_E2E_CHROMIUM=/path/to/chrome).
It does NOT test Safari / iOS or a real Plex, Radarr or Sonarr."""
from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).parent))
import mock_servers

VIEWPORTS = {"phone": (390, 844), "tablet": (820, 1180), "desktop": (1300, 900)}


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait(url: str, tries: int = 60) -> None:
    for _ in range(tries):
        try:
            urllib.request.urlopen(url, timeout=2)
            return
        except Exception:      # noqa: BLE001
            time.sleep(0.5)
    raise SystemExit(f"timeout waiting for {url}")


def make_assets(root: Path) -> None:
    for t, y in mock_servers.MOVIES[:4]:
        d = root / "Movies" / f"{t} ({y})"
        d.mkdir(parents=True)
        Image.open(__import__("io").BytesIO(mock_servers.jpg(t, (800, 1200)))).save(d / "poster.jpg")
    for t, y, n in mock_servers.SHOWS[:2]:
        d = root / "Series" / f"{t} ({y})"
        d.mkdir(parents=True)
        for name in ["poster"] + [f"Season{s:02d}" for s in range(1, n)]:
            Image.open(__import__("io").BytesIO(mock_servers.jpg(t + name, (800, 1200)))).save(d / f"{name}.jpg")


def main() -> int:
    tmp = Path(tempfile.mkdtemp(prefix="p5e2e-"))
    cfg, assets = tmp / "cfg", tmp / "assets"
    cfg.mkdir()
    assets.mkdir()
    make_assets(assets)
    mock_port, app_port = free_port(), free_port()
    base = f"http://127.0.0.1:{mock_port}"
    (cfg / "config.json").write_text(json.dumps({
        "onboarded": True, "plex": {"url": base, "token": "t", "server_name": "Mock"},
        "libraries": [{"key": "1", "title": "Movies", "type": "movie", "enabled": True, "world": "w1"}, {"key": "2", "title": "Series", "type": "show", "enabled": True, "world": "w1"}],
        "worlds": [{"id": "w1", "name": "HD", "hue": 140, "assets_path": str(assets), "search_depth": 3, "languages": ["xx", "de", "en"]}],
        "arr": [{"id": "r1", "kind": "radarr", "name": "Radarr", "url": base, "api_key": "k", "world": "w1"}, {"id": "s1", "kind": "sonarr", "name": "Sonarr", "url": base, "api_key": "k", "world": "w1"}],
        "scan_interval_minutes": 0}))
    env = {**os.environ, "P5_CONFIG_DIR": str(cfg), "PYTHONPATH": str(ROOT)}
    procs = [subprocess.Popen([sys.executable, "-c", f"import sys; sys.path.insert(0, {str(Path(__file__).parent)!r}); import uvicorn, mock_servers; uvicorn.run(mock_servers.app, host='127.0.0.1', port={mock_port}, log_level='warning')"], env=env),
             subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(app_port), "--log-level", "warning"], cwd=ROOT, env=env)]
    problems: list[str] = []
    try:
        wait(f"{base}/")
        url = f"http://127.0.0.1:{app_port}"
        wait(url + "/api/health")
        req = urllib.request.Request(url + "/api/scan", method="POST", headers={"X-Requested-With": "p5assets"})
        urllib.request.urlopen(req, timeout=10)
        for _ in range(60):
            st = json.load(urllib.request.urlopen(url + "/api/status", timeout=5))
            if st.get("scanned_at") and not st.get("running"):
                break
            time.sleep(0.5)
        else:
            raise SystemExit("scan did not finish")
        seen = urllib.request.Request(url + "/api/news/seen", data=b'{"ids": [], "version": true}', method="POST", headers={"X-Requested-With": "p5assets", "Content-Type": "application/json"})
        urllib.request.urlopen(seen, timeout=5)              # no "what is new" dialog in the way
        if st.get("error") or sum(w["items"] for w in st["worlds"].values()) < 6:
            raise SystemExit(f"scan result unexpected: {st}")
        try:
            browse(url, problems)
        except Exception as e:      # noqa: BLE001  a crash of the test itself counts as a failure, with what was found so far
            problems.append(f"test run aborted: {e!r}")
    finally:
        for p in procs:
            p.terminate()
        shutil.rmtree(tmp, ignore_errors=True)
    for p in problems:
        print("PROBLEM:", p)
    print("smoke test:", "FAILED" if problems else "ok")
    return 1 if problems else 0


def browse(url: str, problems: list[str]) -> None:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        exe = os.environ.get("P5_E2E_CHROMIUM")
        browser = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
        for lang in ("en", "de"):
            for vname, (w, h) in VIEWPORTS.items():
                page = browser.new_page(viewport={"width": w, "height": h}, locale=lang, has_touch=vname != "desktop")
                tag = f"[{lang} {vname}]"
                page.on("pageerror", lambda e, tag=tag: problems.append(f"{tag} JS error: {e}"))
                page.on("console", lambda m, tag=tag: problems.append(f"{tag} console error: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)
                page.on("response", lambda r, tag=tag: problems.append(f"{tag} HTTP {r.status} {r.url}") if r.status >= 500 else None)

                def overflow(where: str, page=page, tag=tag) -> None:
                    if page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"):
                        problems.append(f"{tag} horizontal scrolling on {where}")

                page.goto(url + "/")
                page.set_default_timeout(15000)
                page.wait_for_selector(".card", state="attached")
                page.wait_for_timeout(800)
                overflow("dashboard")
                if not page.locator(".upslide").count():
                    problems.append(f"{tag} 'Coming soon' strip is empty")
                page.evaluate("setLang(LANG === 'en' ? 'de' : 'en')")
                page.wait_for_timeout(1500)
                if not page.locator(".upslide").count():
                    problems.append(f"{tag} 'Coming soon' strip vanished after a language switch")
                page.evaluate("setLang(LANG === 'en' ? 'de' : 'en')")
                page.wait_for_timeout(1500)
                if page.locator(".upslide").count() > 1 and not page.locator(".uptime").count():
                    problems.append(f"{tag} 'Coming soon' strip has no timeline")
                scan_ok = page.evaluate("(() => { const el = scanLine({ world: 'HD', state: 'run', phase: 'merge', folder: 'ok', cols: [{ kind: 'plex', name: 'Plex', state: 'ok', count: 1204, kids: [{ name: 'Filme', state: 'ok' }, { name: 'Serien', state: 'ok' }] }, { kind: 'sonarr', name: 'Sonarr', state: 'run', kids: [{ name: '4K', state: 'run' }, { name: 'HD', state: 'ok' }] }, { kind: 'radarr', name: 'Radarr', state: 'fail', kids: [{ name: 'Radarr', state: 'fail' }] }] }); return el.textContent; })()")
                if os.environ.get("P5_E2E_SHOTS"):
                    page.evaluate("(() => { const st = document.querySelector('#status'); st.hidden = false; const c = (n, s, k) => ({ kind: n.toLowerCase(), name: n, state: s, count: s === 'ok' ? 812 : null, kids: k }); st.replaceChildren(scanBox({ worlds: [{ world: 'HD-Welt', state: 'done', phase: 'done', folder: 'ok', cols: [c('Plex', 'ok', []), c('Sonarr', 'ok', []), c('Radarr', 'ok', [])] }, { world: '4K-Welt', state: 'run', phase: 'read', folder: 'run', cols: [c('Plex', 'run', []), c('Radarr', 'fail', [])] }, { world: 'Anime', state: 'wait', cols: [] }] }, true)); })()")
                    page.wait_for_timeout(2500)
                    page.screenshot(path=str(Path(os.environ["P5_E2E_SHOTS"]) / f"hero-{lang}-{vname}.png"), clip={"x": 0, "y": 60, "width": min(w, 1280), "height": 420})
                boxes = page.evaluate("(() => { const b = scanBox({ worlds: [{ world: 'A', state: 'done', phase: 'done', folder: 'ok', cols: [] }, { world: 'B', state: 'wait', cols: [] }] }, false); return [b.querySelectorAll('.scanline').length, b.textContent]; })()")
                if boxes[0] != 2 or ("wartet" not in boxes[1] and "waiting" not in boxes[1]):
                    problems.append(f"{tag} scan box does not show every world: {boxes}")
                if not all(x in scan_ok for x in ("Plex ×2", "[ OK ]", "Sonarr 4K", "[FAIL]", "Radarr")):
                    problems.append(f"{tag} scan line looks wrong: {scan_ok}")
                if not page.locator("#scanago").count():
                    problems.append(f"{tag} scan time missing in the header")
                # statistics, diagnosis, logs: open, look, Esc back
                for button, view in (("button[title='Statistics'], button[title='Statistik']", "stats"), ("#logbtn", "logs")):
                    page.click(button)
                    page.wait_for_timeout(700)
                    if page.evaluate("S.view") != view:
                        problems.append(f"{tag} {view} page did not open")
                    overflow(view)
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(300)
                    if page.evaluate("S.view") != "dash":
                        problems.append(f"{tag} Esc did not leave {view}")
                page.evaluate("diagPage()")
                page.wait_for_selector(".drow")
                overflow("diagnosis")
                page.keyboard.press("Escape")
                page.wait_for_selector(".card")
                # image editor: open, load a picture, select, paint, zoom, undo (the fill itself needs the models and is covered by the unit tests)
                page.click("button[title^='Image editing'], button[title^='Bildbearbeitung']")
                page.wait_for_selector(".ie-cv")
                if page.evaluate("S.view") != "edit":
                    problems.append(f"{tag} editor did not open")
                page.evaluate("iePick()")
                page.set_input_files("#picker", {"name": "t.png", "mimeType": "image/png", "buffer": mock_servers.jpg("Editor", (600, 900))})
                page.wait_for_selector(".ie-empty", state="hidden")
                overflow("editor")
                if page.evaluate("innerWidth") <= 600:
                    page.wait_for_selector(".ie-sbar")
                    if page.locator(".ie-sbtn").count() != 4 or not page.locator(".ie-sgo").is_disabled():
                        problems.append(f"{tag} editor: simple phone bar is wrong")
                    if page.locator(".ie-tool").count():
                        problems.append(f"{tag} editor: tool row is still on the phone")
                    page.evaluate("IE.blocks = [{ pts: [[50, 50], [200, 50], [200, 100], [50, 100]], on: true }]; ieRefresh(); ieRender()")
                    g0 = page.evaluate("(() => { const r = IE.cv.getBoundingClientRect(); return [r.x, r.y, IE.view.x, IE.view.y, IE.view.z]; })()")
                    tx, ty = g0[0] + g0[2] + 120 * g0[4], g0[1] + g0[3] + 75 * g0[4]
                    page.mouse.click(tx, ty)
                    if page.evaluate("IE.blocks[0].on") is not False or page.evaluate("IE.maskBox") is not None:
                        problems.append(f"{tag} editor: a tap with the paint brush did not deselect the text block")
                    page.mouse.click(tx, ty)
                    if page.evaluate("IE.blocks[0].on") is not True:
                        problems.append(f"{tag} editor: a second tap did not select the text block again")
                    if not page.locator(".ie-ssize input[type=range]").count():
                        problems.append(f"{tag} editor: no text frame slider on the phone after detection")
                    page.evaluate("IE.padM = 40; ieRender()")
                    grown = page.evaluate("(() => { const q = ieBlockPts(IE.blocks[0]); return q[0][0]; })()")
                    page.evaluate("IE.padM = 10")
                    if not grown < 50:
                        problems.append(f"{tag} editor: the phone text frame slider did not grow the box ({grown})")
                    page.evaluate("IE.blocks = []; IE.maskBox = null; ieRefresh()")
                if page.evaluate("document.documentElement.scrollHeight - innerHeight") > 2:
                    problems.append(f"{tag} editor: the page scrolls ({page.evaluate('document.documentElement.scrollHeight - innerHeight')} px too tall)")
                geo = page.evaluate("(() => { const r = IE.cv.getBoundingClientRect(); return [r.x, r.y, IE.view.x, IE.view.y, IE.view.z]; })()")

                def px(ix: float, iy: float, g=geo) -> tuple[float, float]:
                    return g[0] + g[2] + ix * g[4], g[1] + g[3] + iy * g[4]
                page.mouse.move(*px(100, 100))
                page.mouse.down()
                page.mouse.move(*px(300, 250), steps=5)
                page.mouse.up()
                if not page.evaluate("!!IE.maskBox"):
                    problems.append(f"{tag} editor: rectangle selection left no mask")
                page.keyboard.press("Control+z")
                if page.evaluate("!!IE.maskBox") or page.evaluate("IE.edited"):
                    problems.append(f"{tag} editor: Ctrl+Z did not take the last shape back")
                page.keyboard.press("Control+Shift+z")
                if not page.evaluate("!!IE.maskBox"):
                    problems.append(f"{tag} editor: redo did not bring the shape back")
                page.evaluate("IE.tool = 'paint'; ieRefresh()")
                page.mouse.move(*px(350, 400))
                page.mouse.down()
                page.mouse.move(*px(450, 500), steps=5)
                page.mouse.up()
                if page.evaluate("IE.undo.filter(u => u.kind !== 'sel').length") != 1:
                    problems.append(f"{tag} editor: paint stroke did not create an undo step")
                page.evaluate("ieUndo()")
                if page.evaluate("IE.undo.filter(u => u.kind !== 'sel').length") != 0 or page.evaluate("IE.redo.length") != 1:
                    problems.append(f"{tag} editor: undo failed")
                before = page.evaluate("IE.view.z")
                page.evaluate("ieZoomAt(100, 100, IE.view.z * 2)")
                if page.evaluate("IE.view.z") <= before:
                    problems.append(f"{tag} editor: zoom failed")
                page.evaluate("ieFit(); ieRefresh()")
                overflow("editor with image")
                # magic wand, crop to a format, tap-to-deselect text blocks, compare slider, queue, ZIP
                page.evaluate("IE.tool = 'wand'; ieWand(5, 5, false)")
                if not page.evaluate("!!IE.maskBox"):
                    problems.append(f"{tag} editor: magic wand selected nothing")
                page.evaluate("ieClearMask(); IE.tool = 'crop'; IE.ratio = '1:1'; ieCropInit()")
                page.evaluate("ieCropApply()")
                if page.evaluate("[IE.w, IE.h]") != [600, 600]:
                    problems.append(f"{tag} editor: crop 1:1 gave {page.evaluate('[IE.w, IE.h]')}")
                page.evaluate("ieUndo()")
                if page.evaluate("[IE.w, IE.h]") != [600, 900]:
                    problems.append(f"{tag} editor: undo of the crop failed")
                snapped = page.evaluate("(() => { IE.ratio = 'free'; const st = { x0: 20, y0: 20, x1: 400, y1: 600 }; const r = ieCropDrag('w', st, -17 / Math.max(IE.view.z, 0.01) * IE.view.z, 0, { xs: [], ys: [] }); return r && r.x0; })()")
                if snapped != 0:
                    problems.append(f"{tag} editor: the crop frame did not snap to the image border ({snapped})")
                page.evaluate("IE.ratio = '1:1'")
                page.evaluate("IE.blocks = [{ pts: [[50, 50], [200, 50], [200, 100], [50, 100]], on: true }]; IE.tool = 'rect'; ieRefresh(); ieRender()")
                geo = page.evaluate("(() => { const r = IE.cv.getBoundingClientRect(); return [r.x, r.y, IE.view.x, IE.view.y, IE.view.z]; })()")
                gx, gy = px(120, 75, geo)
                page.mouse.click(gx, gy)
                if page.evaluate("IE.blocks[0].on") is not False:
                    problems.append(f"{tag} editor: a tap did not deselect the text block")
                page.mouse.click(gx, gy)
                if page.evaluate("IE.blocks[0].on") is not True:
                    problems.append(f"{tag} editor: a second tap did not reselect the text block")
                page.evaluate("IE.pad = 30")
                grown = page.evaluate("(() => { const q = ieBlockPts(IE.blocks[0]); return [q[0][0], q[0][1]]; })()")
                if not (grown[0] < 50 and grown[1] < 50):
                    problems.append(f"{tag} editor: text frame slider did not grow the box ({grown})")
                page.evaluate("IE.pad = 0")
                aborted = page.evaluate("(() => { IE.busy = { stage: 'detect', progress: 0.3, cancel: false, ctrl: new AbortController() }; const sg = IE.busy.ctrl.signal; ieCancel(); const r = [IE.busy.cancel, sg.aborted]; IE.busy = null; return r; })()")
                if aborted != [True, True]:
                    problems.append(f"{tag} editor: cancel does not stop the running request ({aborted})")
                page.evaluate("IE.blocks = []; ieRefresh()")
                page.evaluate("IE.tool = 'paint'; IE.edited = true; ieRefresh()")
                page.evaluate("IE.cmp = true; ieRender(); IE.cmp = false; ieRender()")
                page.evaluate("iePick()")
                page.set_input_files("#picker", {"name": "u.png", "mimeType": "image/png", "buffer": mock_servers.jpg("Zwei", (500, 700))})
                page.wait_for_selector(".ie-doc.on:nth-of-type(2)", state="attached")
                if page.evaluate("IE.docs.length") != 2:
                    problems.append(f"{tag} editor: second image did not join the queue")
                overflow("editor queue")
                # a ZIP: the server unpacks it, the pictures join the queue (sorted by name)
                import io
                import zipfile
                buf = io.BytesIO()
                with zipfile.ZipFile(buf, "w") as z:
                    z.writestr("Season02.jpg", mock_servers.jpg("S2", (400, 600)))
                    z.writestr("Season01.jpg", mock_servers.jpg("S1", (400, 600)))
                page.evaluate("iePick()")
                page.set_input_files("#picker", {"name": "set.zip", "mimeType": "application/zip", "buffer": buf.getvalue()})
                page.wait_for_selector(".ie-docs .ie-doc:nth-of-type(4)", state="attached")
                names = page.evaluate("IE.docs.map(d => d.name)")
                if names[2:] != ["Season01", "Season02"]:
                    problems.append(f"{tag} editor: ZIP load gave {names}")
                # the marks of one picture go to all the others (same relative place) and the send dialog opens
                page.evaluate("IE.tool = 'rect'; ieRefresh()")
                page.mouse.move(*px(60, 60, page.evaluate("(() => { const r = IE.cv.getBoundingClientRect(); return [r.x, r.y, IE.view.x, IE.view.y, IE.view.z]; })()")))
                page.mouse.down()
                page.mouse.move(*px(140, 120, page.evaluate("(() => { const r = IE.cv.getBoundingClientRect(); return [r.x, r.y, IE.view.x, IE.view.y, IE.view.z]; })()")), steps=4)
                page.mouse.up()
                page.evaluate("ieTransferSel()")
                if not page.evaluate("IE.docs.filter((d, i) => i !== IE.cur).every(d => !!d.maskBox)"):
                    problems.append(f"{tag} editor: selection was not copied to all images")
                page.evaluate("ieSend(true)")
                page.wait_for_selector(".modal input[type=search]")
                overflow("editor send dialog")
                page.keyboard.press("Escape")
                page.wait_for_selector(".modalwrap", state="detached")
                slot_ok = page.evaluate("[ieGuessSlot('Season03.jpg'), ieGuessSlot('Staffel 12'), ieGuessSlot('specials'), ieGuessSlot('Poster')]")
                if slot_ok != ["season-3", "season-12", "season-0", "poster"]:
                    problems.append(f"{tag} editor: slot guess gave {slot_ok}")
                zip_ok = page.evaluate("(() => { const z = ieZip([{ name: 'a.txt', data: new Uint8Array([1, 2, 3]) }]); return z.size > 60; })()")
                if not zip_ok:
                    problems.append(f"{tag} editor: ZIP build failed")
                page.click("button.btn.tb:has(.lbl)")            # back to the dashboard
                page.wait_for_selector(".card")
                # the editor as an overlay (from a search dialog, preview or the poster builder), review step, hand-back
                page.evaluate("IE.docs = []; IE.cur = -1; IE.has = false; window.__saved = 0")
                page.evaluate("""(async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 450; c.getContext('2d').fillRect(0, 0, 300, 450);
                  const b = await new Promise(r => c.toBlob(r, 'image/png')); imgEditOpen({ src: b, name: 'x', title: 'Titel – Poster', onSave: async () => { window.__saved++; } }); })()""")
                save_sel = ".ie-overlay .ie-bar .btn.primary" if page.evaluate("innerWidth") <= 600 else ".ie-overlay .ie-save"
                page.wait_for_selector(save_sel)
                overflow("editor overlay")
                page.click(save_sel)
                page.wait_for_selector(".ie-review")
                overflow("editor review")
                page.click(".ie-review .btn.primary")
                page.wait_for_selector(".ie-overlay", state="detached")
                if page.evaluate("window.__saved") != 1:
                    problems.append(f"{tag} editor overlay: result was not handed back")
                # edited picture → poster builder of a film: it becomes the background
                page.evaluate("""(async () => { const it = S.items.find(x => x.type === 'movie' && x.folder); const c = document.createElement('canvas'); c.width = 300; c.height = 450; c.getContext('2d').fillRect(0, 0, 300, 450);
                  const b = await new Promise(r => c.toBlob(r, 'image/png')); sendToBuilder(it, [{ slot: 'poster', blob: b, name: 'x.png' }]); })()""")
                page.wait_for_selector(".modal .builder .bcard:not(.nobg)", timeout=15000)
                page.keyboard.press("Escape")
                page.wait_for_timeout(300)
                # a movie preview and a series drawer
                page.locator(".card.movie .poster").first.click()
                page.wait_for_timeout(600)
                if page.locator(".modalwrap, .scrim").count():
                    overflow("preview")
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(300)
                page.locator(".card:not(.movie)").first.click()
                page.wait_for_selector(".drawer")
                overflow("series view")
                page.evaluate("S.seriesBuild && S.seriesBuild()")
                page.wait_for_selector(".baddseasons")
                before = page.locator(".bcard").count()
                page.evaluate("document.querySelectorAll('.baddseasons button')[1].click()")
                page.wait_for_timeout(400)
                page.evaluate("(() => { const i = document.querySelector('.baddseasons input[type=number]'); i.value = +i.value + 2; document.querySelectorAll('.baddseasons button')[0].click(); })()")
                page.wait_for_timeout(600)
                if page.locator(".bcard").count() != before + 4:
                    problems.append(f"{tag} series builder: seasons were not added ({before} -> {page.locator('.bcard').count()})")
                overflow("series builder")
                if os.environ.get("P5_E2E_SHOTS"):          # optional: pictures of the series builder for a visual check
                    page.evaluate("document.querySelector('.baddseasons').scrollIntoView()")
                    page.screenshot(path=str(Path(os.environ["P5_E2E_SHOTS"]) / f"builder-{lang}-{vname}.png"))
                page.keyboard.press("Escape")
                # settings: every step
                page.click("button[title='Einstellungen'], button[title='Settings']")
                page.wait_for_timeout(500)
                wide = page.locator(".stepnav button")           # desktop: side bar; phone / tablet: a list of steps and a back button
                count = wide.count() or page.locator(".mrow").count()
                if count < 5:
                    problems.append(f"{tag} settings: only {count} steps found")
                for i in range(count):
                    if wide.count():
                        wide.nth(i).click()
                    else:
                        page.locator(".mrow").nth(i).click()
                    page.wait_for_timeout(250)
                    overflow(f"settings step {i + 1}")
                    if not wide.count():
                        page.click(".mback")
                page.close()
        browser.close()


if __name__ == "__main__":
    raise SystemExit(main())
