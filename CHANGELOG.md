# Changelog

## 0.13.2 – 2026-12-30

**Changed – dashboard**
- **Scan line: every world at once.** All worlds appear as lines below each other from the very start: waiting `[ -- ]`, running `[ .. ]`, done `[ OK ]`. Finished lines stay until the whole scan is done, failures stay as `[FAIL]`, and with five or more worlds finished lines shrink to name and number. The worlds are still scanned one after the other.
- **No more flicker:** the box is only rebuilt when something changed, so its animation no longer restarts with every query, and it closes softly at the end.
- **“Coming soon” timeline:** now small (64 px, 2 px thin, no glow) and between the arrows. The pause / play symbol sits in the middle: `❚❚` while paused (also with the mouse over the strip), `▶` when switched off by hand.

**Fixed**
- The timeline (and the arrows) stayed visible although all posters fit into the strip.

**Tests**
- New unit tests for the scan plan and the state of its sources.

## 0.13.1 – 2026-12-30

**New – dashboard**
- **The scan as a terminal line:** while the library scan runs, one line shows every source of the world with its state and the number of titles: `$ scan HD  Plex [ OK ] 1,204 · Sonarr 4K [ .. ] · Radarr [ OK ] 812 · folder [ OK ] > merging_`. Only sources that are set up appear; several instances show as `×2`, and the name of an instance only while it is being read. A source that fails stays as `[FAIL]` until the next scan (the details are in the logs). Calm animation, static with reduced motion.
- **Timeline for “Coming soon”:** a thin line fills up to the next jump of the strip (7 s) and shows when it is paused (dimmed, `❚❚`); a click on it switches the automatic movement off or on (remembered). New button **“To the start”** next to the arrows, the keys `Home` / `End`, and a position display `3 / 12`.

**Fixed**
- The status line during a scan only showed the source that wrote last (“reading Sonarr, Radarr …”), although Plex was being read as well.

## 0.13.0 – 2026-12-30

**New – poster builder**
- **Future seasons:** a block “Create more seasons” (up to season 50) adds tiles for seasons that Plex and Sonarr do not know yet, with “up to season N” or “+1 season”. The background of the selected poster can be copied to them; the season text counts on by itself and follows the “Spelling” setting. They are saved as `SeasonNN` in the Kometa folder.
- “Edit all” (brush) now sits in the header row of the settings, next to “Compare”.

**Faster – library scan**
- Plex, Sonarr/Radarr and the assets folder are read **at the same time** instead of one after the other; Plex libraries, seasons and collection members are requested side by side, and several Sonarr/Radarr instances too. The scan takes about as long as the slowest source instead of the sum of all.

**Image editor (summary of 0.12.x)**
- One screen without page scrolling, a simple view on the phone (detect text, paint, erase, remove), a brush on every poster tile, “Edit all” / “Save all” for a series, a real “Cancel”, progress in the side panel and a livelier animation.

**Fixed**
- Error chains in the API (`raise … from`), so the real cause is kept in the log.
- English texts: one spelling (British: “colour”) everywhere.

## 0.12.8 – 2026-12-30

**Fixed – image editor**
- **Cancel really cancels:** the button only set a flag that was read between two requests. Now it aborts the running request (text detection, upload, ZIP import) and tells the server, so the editor is free at once, even if the server does not answer. “Save all” and the batch stop after the current picture.

**New – image editor on the phone**
- **Text frame slider:** after the text detection a slider “Text frame … %” (−30 … +60 %, default +10 %, remembered, with a “Default” button) makes the frames around the lettering larger or smaller – for dots over letters or generous frames.

## 0.12.7 – 2026-12-30

**Fixed – image editor on the phone**
- Detected text fields can be deselected again: a tap on a field now switches it even with the paint brush and the eraser (only a drag paints). The hit area is wider for a thumb, and the hint explains it.

**Changed – image editor on the phone**
- The phone (up to 600 px wide) has only the simple view now: the picture, a top row with undo, the picture counter and “Done”, and a bottom bar with *Text, Paint, Eraser, Remove*. The “Advanced” view is gone there; tablets and desktop keep the full editor.
- The brush size slider opens only when you tap the active Paint or Eraser button again.
- The text frames are a bit more generous by default on the phone (+10 %), since there is no slider for them.

## 0.12.6 – 2026-12-30

**New – image editor**
- **Simple view on the phone** (like “Clean Up” in Apple Photos): a big picture and one bottom bar with *Undo, Text, Paint, Eraser, Remove* plus *Done*. “Text” detects text only when you tap it. Everything else (crop, lasso, magic wand, colours, stack, export, models) is behind “Advanced”; “Simple view” switches back, and the choice is remembered. Tablets and desktop keep the full editor.
- **Series view – “Edit all”:** sends all existing posters of a series (series poster, specials, seasons) to the editor as one stack. Mark or detect the text once, copy it to all images, then **“Save all”** replaces every changed poster at once (with a confirmation that shows the number; untouched pictures are left alone). “Review & save” per picture still works.

**Fixed**
- Leaving the editor through the logo or the settings no longer leaves the page locked (no scrolling).

**Checked**
- Translations (placeholders, spacing, wording), JavaScript syntax of all files, stricter lint rules for the Python code and the layout on phone, tablet and desktop were re-checked.

## 0.12.5 – 2026-12-30

**New**
- **Series builder – “Edit all”:** a brush button above the tiles sends all existing backgrounds to the image editor as one stack (tiles without a background are left out). Mark the text once, copy it to all images or detect it everywhere; each result goes back to its own tile as the background (nothing is saved until you save in the builder).

**Fixed**
- Switching the language on the start page made the “Coming soon” strip at the top disappear until the page was reloaded. It is now redrawn in the new language.

## 0.12.4 – 2026-12-30

**New – image editor**
- **Everything on one screen:** the editor now fills exactly the screen height and the page itself never scrolls, so pinching or the wheel only ever zooms the picture. A single toolbar row on top, the picture area in the middle with the hint as a short fading label, the picture strip as a narrow column on the left, and a side panel with its own scroll and collapsible sections (stack, export). `Tab` hides or shows the side panel (remembered). On a phone the panel is a bottom sheet with the tabs Tool / Remove / More, always showing the “Remove” button when something is marked, and it can be folded away.
- **Progress out of the way:** the progress now sits in the side panel (in the sheet header on a phone) with phase, a thin bar, percent, time left and “Cancel” – nothing covers the poster any more. The “Remove” button turns into “Cancel” while it works.
- **Livelier animation:** more particles (adapting to the speed of the device), larger sparks with a glowing tail, rings running outwards from the marks, a stronger glow that pulses faster towards the end, and a burst with a bright ring when the result is revealed.

**New – dashboard**
- **Brush on the poster:** every poster tile (titles, seasons, Coming soon, collections) has a brush button in its hover bar that opens the editor with that poster; saving replaces it (the old one goes to the trash as usual).

## 0.12.3 – 2026-12-30

**New – image editor**
- **Send to builder:** the edited picture becomes the background in the poster builder of a title (Plex or Sonarr/Radarr; nothing is saved until you save there). Also available in the review step. “Send all to builder” assigns a whole stack to the seasons of a series by file name.
- **Load a ZIP or a folder** in the editor (also by drag & drop): the server unpacks it and recognises title and season from the file names.
- **Same spot on every poster:** mark the text once and press “Copy to all images” (or tick the batch step): the marks are laid over all pictures at the same relative position; a dot in the strip shows which pictures have marks. In the batch the removal now runs before the crop.
- **Magnetism:** the crop frame snaps to the picture border, the centre and strong edges inside the picture (guide lines show where); rectangle, ellipse and lasso snap to the picture border. Hold `Ctrl` to switch it off briefly; there is a “Magnetic” switch.
- **Text frames can also be made smaller** (−30 % … +60 %).
- Sliders look like in the poster builder: number field and a “Default” button (dimmed while the value is the default).

**Changed**
- “Extend beyond the edge” was removed (the result was not good); cropping to 2:3 and the other formats stays.

## 0.12.2 – 2026-12-29

**New – image editor**
- **Dissolve animation:** the particles now hover over the whole marked area until the result is there (also over the visible part when you zoom in), get denser over time and thin out beyond the edge.
- **Text frame slider** enlarges the frames around detected lettering evenly (share of the lettering height) – for dots over letters and fancy fonts. The old “Grow edge” is now called “Soft edge when filling”.
- **Reset arrow** next to every slider jumps back to the default.
- **Ctrl+Z / undo also takes back the last selection** (shape, stroke, wand, a tap on a text area); on touch devices a “Discard selection” chip appears after each shape.

## 0.12.1 – 2026-12-29

**New – the image editor where you need it**
- **Edit** opens the editor over what you are doing: a small brush on every **search result** (edit first, then use), **Edit** in the poster **preview**, **Edit** in the toast after an **upload**, and **Edit** on the **background in the poster builder**. “Check & save” shows before and after, then the result becomes the poster (the old one goes to the trash as usual) or the builder's background. Unsaved work is kept when you leave and you are asked when you come back with another picture.
- **Tap a detected text area to deselect it** (and again to select it): no more subtract + rectangle. A summary line shows “n text areas, m deselected” with “Deselect all / Select all”; hand selections still edit the mask.
- **New animation** while removing: the content dissolves into particles and a soft placeholder, the new picture opens in a soft circle with a glowing edge. Variants “Dissolve”, “Contour” and “Off” (reduced motion is respected).
- **Before/after slider** instead of hold-to-compare, **magic wand** (colour-similar area, tolerance, contiguous or everywhere), **“Match grain”** after the fill.
- **Crop** with free / 2:3 / 3:2 / 16:9 / 9:16 / 1:1 and an output width; the frame can reach **beyond the edge** (the new edge is filled from the picture).
- **Several images:** thumbnail strip, crop + text removal on **all** images in one go, check each, export as **ZIP**.
- **Models:** “Verify” (checksum) and “Update” (when a newer pinned version ships); half-finished downloads are cleaned up.

**Fixed**
- The editor's work area no longer grows from the centre outwards when it opens (the canvas pushed its own container wider).

**Changed**
- **MI-GAN removed**: LaMa is fast enough and cleaner. An old MI-GAN file in `/config/models` is deleted at start.

## 0.12.0 – 2026-12-28

**New – image editor**
- A new area (brush symbol in the header) to **remove text, logos and actor names from pictures** with a content-aware fill, and to export the result to your own computer (to load it into the poster builder later). The picture stays in your browser; only the section you let fill goes to the server for a moment
- **Two fill engines to choose from:** **LaMa** (best quality, ~200 MB) and **MI-GAN** (fast, ~28 MB). Both run on the server's CPU with ONNX Runtime; the models are downloaded once (fixed address, pinned version, size and SHA-256 are checked) into `/config/models`, or you put the files there yourself. I also tried a classic PatchMatch fill; on real posters it smeared large areas and lost the film grain, so it is not included
- **Detect text automatically** (PaddleOCR text detector, ~5 MB): marks the lettering in the picture; you can add to the selection or subtract from it before filling
- Selection by **rectangle, ellipse, lasso or mask brush** (add / subtract), “grow edge” so shadows and anti-aliased edges disappear too
- **Brush** with any colour, **pipette**, “fill selection with colour” (for plain backgrounds)
- Large picture with **zoom and pan** (mouse wheel, pinch, two fingers, space + drag), **undo / redo**, hold-to-compare with the original, shortcuts (R E L M B I H, `[` `]`, `Enter`, `Esc`, `Ctrl+Z`)
- Matrix style: a rain of glyphs inside the selection and a bar with a time estimate while it fills, a glow where the new pixels appear
- Export as PNG or JPG (quality)

**Technical**
- New packages: NumPy, ONNX Runtime and OpenCV (headless); the Docker image grows by about 150 MB
- New API under `/api/imgedit/` (engines, model download, fill job with progress, text detection)

## 0.11.1 – 2026-12-21

**New**
- The search finds a title by its **original title** and by the **folder names from Sonarr/Radarr** (usually the English title) as well as by the Plex title; also with the year (“title 2001”) and in other scripts. The tile shows “also: …” when the search matched one of these names. The same applies to the title search in the import dialog (manual assignment)

**Fixed**
- “Coming soon” cards: the ThePosterDB link used the Plex title (German in a German library). It now uses the same search term as the tiles and the poster builder (the Sonarr/Radarr folder name, usually English)

## 0.11.0 – 2026-12-10

Release of the 0.10.x series: everything since 0.10.0 (statistics page, “Coming soon” strip, webhook, diagnosis, backup, builder season text, old → new in the import, site links), checked once more for security, design and code. The image tags change: the compose file and the Unraid template now use `:latest` (branch `main`); `:dev` stays for testing.

**Changed**
- Compose file, Unraid template and README point to `:latest` and to the `main` branch (template and icon address)
- README (English and German): status badge, “New in 0.11” notice, image tags

## 0.10.11 – 2026-12-10

**Security**
- **Pillow 13.0.0** instead of 12.3.0: the pinned version had known security holes (42 reports); Pillow reads every image you upload or download

**Fixed**
- Settings → Libraries: the number fields (“How many days ahead”, “At most this many titles”) had the grey browser look; they match the other fields now
- The diagnosis page no longer fails when a Sonarr/Radarr entry in the settings is incomplete (it shows “not set up”)
- A very long file name in the import preview gives “not found” instead of a server error

**Changed**
- `config.json` (Plex token, API keys) is now readable by the app’s user only (mode 600), also for an existing file after the next save
- README (English and German): the webhook works without a login and its key is in the address; a restore keeps the keys that are already set
- CHANGELOG: blank line before each version heading

## 0.10.10 – 2026-12-01

**New**
- Links to the title’s page on **TMDb, TVDB and fanart.tv** (opened only when you click): in the online search under the provider tabs (“Open on the website:”, also when no API key is set) and on the “Coming soon” cards next to ThePosterDB and MediUX. TMDb opens the poster page (for a season the season’s page); where a number is not known, TMDb and TVDB get a search for the title, fanart.tv only appears with a number

## 0.10.9 – 2026-12-01

**New**
- Import dialog (“N images recognized”): when a file replaces an existing asset, the row shows **old → new** side by side (small labels “old” / “new”); a click opens both large next to each other. Only existing assets count (a Plex preview is not replaced). Works for films, series and seasons, collection posters, and in the poster builder (the old picture is the background that is set now)

## 0.10.8 – 2026-11-30

**New**
- Poster builder, season text: choose the spelling, **spelled out** (“Season One”, default) or **digits** (“Season 01” … “Season 10”). It applies to all season posters at once, is kept in the saved look and in presets, and a text you typed by hand stays as it is

## 0.10.7 – 2026-11-30

**New**
- **Webhook for Sonarr and Radarr** (Settings → Libraries): switch it on, copy the address into Sonarr/Radarr (Settings → Connect → Webhook) and p5assets scans when a title is added or imported, instead of waiting for the interval. Many messages in a row lead to one scan (15 s of quiet first). The secret key is part of the address, a wrong key is refused; it works with a login switched on, because Sonarr/Radarr cannot sign in
- **Diagnosis page** (link “Diagnosis” in the footer or in the settings): is Plex, every Radarr/Sonarr and each image source (TMDb, TVDB, fanart.tv) reachable, are the assets folders there and writable (with free space), how old is the last scan, which folders with posters belong to no title. Nothing is changed
- **Backup** (Settings → Libraries): download a ZIP with the settings, presets and saved looks of the poster builder and the “Search later” marks, and restore it. API keys, tokens and the webhook key are not inside; on restore the keys already set stay. Only known file names and sizes are accepted
- **Keys:** “/” jumps to the search, Esc leaves statistics, logs and diagnosis and closes dialogs, ← → move the “Coming soon” strip while you point at it
- Statistics: “Save as CSV”
- A **browser test** in the build (phone, tablet, desktop, German and English): opens the main pages, fails on JavaScript errors, server errors and sideways scrolling. It does not test Safari/iOS

## 0.10.6 – 2026-11-28

**Changed**
- “Last scanned” is visible again: next to the scan button in the header as “5 min ago” (tooltip: exact date and time, updates every minute; hidden on narrow screens), and still in the footer

## 0.10.5 – 2026-11-27

**New**
- “Coming soon”: the number of titles is adjustable (Settings → Libraries, default 24, up to 60; was fixed at 12). The time window stays a separate setting

**Fixed**
- A series that got its poster or set in the series view stayed in the strip with the dimmed preview until the page was reloaded. The strip now refreshes after every poster change and when the series view closes; while a poster is saved from the strip, the matrix rain runs over its cover
- The news of 0.10.4 were shown in German in the English interface

**Changed**
- The arrow buttons of the strip are redesigned: rounded squares with real arrow icons, accent border and glow on hover, larger on touch screens

## 0.10.4 – 2026-11-27

**New**
- **Statistics page** (chart symbol in the header): a ring “Where the posters come from” (built with p5assets, chosen online, uploaded, taken from Plex, import, copied), the online sources (TMDb, TVDB, fanart.tv; ThePosterDB and MediUX when the picture was dropped in their tab), activity per week, what is waiting for you (with links to the lists), quality, poster builder and storage. The history remembers the online source from now on; older entries have none

**Changed**
- Series dates in the “Coming soon” cards, the preview and the builder now read “Streaming” (was “Airing”) and use the same symbol everywhere

## 0.10.3 – 2026-11-27

**New**
- “Coming soon” above the list: titles and seasons from Sonarr/Radarr without a poster that come out within the next days (60 by default, setting under Libraries) or came out in the last 14 days. Three cards side by side (two on a tablet, one on a phone), a dimmed TMDb preview with “Preview” label and a soft shimmer so it is clear the poster is not set, the release dates with the Radarr symbols, the usual icon bar (upload, search online, build, “⋯”) and links to ThePosterDB and MediUX. It moves on by itself every 6 seconds and stops while you point at it, touch it or when windows are open. A series in Plex with a coming season is shown by that season (“Build” opens the series builder with it selected)

**Changed**
- The statistic block (ring, four numbers, coverage graph) is gone. Scan progress, errors and warnings appear in a slim line above the list only when there is something to say; the source choice sits next to the search; “Last scanned” is in the footer (and the tooltip of the scan button)

## 0.10.2 – 2026-11-27

**New**
- Release dates for series: seasons that are not aired yet show “from 03/09/2027” under their tile in the series view, in the poster **builder** and in the comparison, and as a row in the preview of the season. A series in Plex with a season still to come shows “Season 5 from 03/09/2027” in the line under its poster (tooltip: all coming seasons), not only titles that are missing in Plex
- The log notes after a scan how many titles Sonarr and Radarr delivered with release dates (“Sonarr: 22 titles read, 14 with release dates”), so it is clear whether dates are missing there or only in the display

**Fixed**
- The English texts of the date display were missing (“ab” instead of “from”, “Staffel” instead of “Season”); a test now checks them

## 0.10.1 – 2026-11-27

**New**
- Release dates from Radarr and Sonarr: titles that Sonarr/Radarr know but that are not released yet show “from 14/03/2027” (or “date unknown”) in the line **under** the poster, never on it. The details show the three Radarr dates with symbols (cinema, digital, disc); the date under the poster is the one from which Radarr counts the film as available (its “Minimum Availability”). Series show the airing date, missing seasons in the series view too
- “All missing”: “hide not yet released (n)” (on by default, remembered; the counter then counts only released titles) and “by release date” (the next ones first)
- Notification “released, no poster yet”: when a title that was not released yet is released and still has no poster (switch in the notification settings, on by default; the first scan after the update only records the starting point)

## 0.10.0 – 2026-11-27

The poster builder release: everything of 0.9.x in one version, checked once more and made faster.

**New (since 0.9.4, details in the entries below)**
- Collections: tab with fan tiles, filter “Missing”, A–Z bar, collection poster (upload, drop, online search, Plex, build), collection builder
- History with restore, “Search later” for textless posters, Plex posters as a source, presets export / import / default look, sets (ZIP, folders) in the builder, compare built / current
- One slim icon bar on every poster, clear drop targets, layouts that follow iPad and phone screens
- “Upload to Plex” is gone: p5assets writes the Kometa assets, Kometa applies them

**Faster and smoother**
- The lists no longer read the marks file for every title (4000 titles: 70 ms → 15 ms per list request), the statistic block and the collection overview are worked out once per change of the data, the collections folder is read once for all collections
- Scripts, styles and the big lists are compressed (the files of the page start: 472 KB → 143 KB), versioned files are cached for a year, `i18n.js` is checked with an ETag
- Pictures decode off the main thread; touch devices react at once (no double-tap delay, no scroll chaining out of windows), shorter Matrix transitions

**Checked**
- A review of everything since 0.9.4 found and fixed: “Search later” could be switched on without a working search (every textless poster would later count as new), pictures were compressed pointlessly, a race in the marks list, imported collection posters missing in the history, look-alike collection folders, failing marks holding up others

## 0.9.17 – 2026-11-26

**Changed**
- Hover bar of a poster: the icons share the width of the poster (square, at most 44 px), so they always lie completely inside it – also on narrow posters (iPad landscape, the fan of the Collections tab, phones)
- New icon for “Replace” (two squares with swap arrows); “Upload” on empty tiles keeps the arrow pointing up
- Preview: the poster is sized from the room that is really left (window height, header, the note under the picture, and the width next to the side column) and again when the screen turns or changes size, so nothing is cut off on iPad (portrait and landscape) and phones; the side column shrinks and wraps; on phones in portrait the action buttons stay at the bottom edge while the details scroll
- Dialog footers wrap on narrow screens (import review no longer pushes its counter out of the window); on very short screens (phone in landscape) the action buttons of the preview stay at the bottom edge while the details scroll
- Windows use the visible screen height (`dvh`) instead of the full one: zoom, builder tiles, log view – no more cut-off bottoms behind Safari's bars

## 0.9.16 – 2026-11-25

**Fixed**
- Dropping files: the dashed frames and the text on a tile (“Release: …”) could stay on after the drag was over. The drag state is no longer counted from enter / leave events (they get lost on Esc, a drop outside the window, a redrawn view or in other browsers) but derived from the events that keep coming; it resets itself shortly after they stop, and at once on a mouse move, a key, losing focus or leaving the tab

**Changed**
- “Preview” is gone from the hover menus: click (or Enter) on the poster opens it. On touch screens the first tap shows the bar, the second tap on the picture opens the preview, a tap elsewhere hides the bar. The poster in the fan of the Collections tab keeps “Preview” in its menu (a click there opens the collection)

## 0.9.15 – 2026-11-25

**New**
- History: a tab “History” next to the trash (trash icon) lists every change of a poster with a small picture of the old and the new version, the way it was made (upload, builder, online choice, Plex, import, copy …) and “Restore” (as long as the trash still has the old version: 30 days). Filter by title and source. Changes made before this version are not listed
- Search later: “Search later” in the menu of a tile (and in the online search) marks it; once a day p5assets looks for new **textless** posters for marked tiles, shows “New” on the poster, a tab “Search later” (with “Check now”) and sends a notification. Nothing is taken over by itself; replacing the poster ends the mark
- Poster builder: “Load set” (also: drop a ZIP, folder or several pictures anywhere on the builder) assigns the files to the tiles by their names with the usual review dialog; they become the **backgrounds** and nothing is saved until “Save posters”. Series and collections
- Poster builder: presets can be exported to a file and imported again (choose which ones, same names are replaced after a note)
- Logs: a group “Problems” sums up repeated warnings and errors (how often, when last); a click filters the list

**Changed**
- Dropping files: while a file is dragged every tile that takes it shows a dashed frame, the one under the pointer lights up and says what happens (“Release: background for Season 2”); no full-page drop area while a detail view or window is open; pictures dragged out of a web page (links) are fetched for TMDb, TVDB and fanart.tv and explained otherwise; the file type is also recognised by its ending
- The hover menu of a poster is now a slim bar at the bottom edge with three icons (Replace/Upload, Search online, Build) and “⋯” for the rest, so the picture stays visible
- “Upload to Plex” was removed: p5assets only writes the Kometa assets, Kometa applies them. An old setting is dropped quietly

## 0.9.14 – 2026-11-25

**New**
- Default for new looks: “Choose default …” in the poster builder makes one of your saved presets the starting look of new looks (and what the “Default” buttons of the sliders go back to); “Built-in default values” goes back. Saved looks of single titles stay unchanged. The default is marked with ★ in the list of presets
- Plex posters as a source: a tab “Plex” in the online search lists every poster Plex holds for the title, season or collection (the one Plex shows now is marked); a click takes it as the Kometa asset (nothing is sent back to Plex). The tab always says what it found, also when that is nothing or an error, and the log notes how many entries Plex returned and in which forms (path, web address, internal reference); every form is tried until one loads
- Empty tiles that Plex has a poster for get “Take Plex poster” in the menu and in the preview (the poster Plex shows right now). A note warns that a poster with a Kometa overlay would be overlaid again

**Fixed**
- The “Default” button of a slider went back to an empty value (since the defaults can be changed now, it reads the default when it is clicked)

## 0.9.13 – 2026-11-18

**Changed**
- Poster builder: the default “Title height” is 85 % instead of 82 % (logo or title sits a little lower; the season line moves with it). Saved looks keep their value

## 0.9.12 – 2026-11-18

**New**
- Collections tab: sorted by name, filter “Missing” (collection poster missing and/or film posters missing, each with a count) and the A–Z bar above and below like in “All” (from 12 collections on)
- Builder: “Compare” has a switch Built / Current / Both (current above built; space or arrow keys flip through), also for the collection poster; the button is also there for a single poster (movies)

**Fixed**
- Pictures that changed could still show the old one: the version in picture addresses is now exact (nanoseconds instead of seconds), so two saves within one second no longer share a cached picture; after the collection builder the view waits until the server shows the new versions before it redraws (matrix rain included)

**Changed**
- Collection posters in tiles load the small cached preview (like film posters) with lazy loading and a fade-in; preview and download still use the original

## 0.9.11 – 2026-11-17

**New**
- Collection poster: ThePosterDB and MediUX tabs in the online search, like for films (search term = name of the collection, section “Collections” or “Movies”, link to the collection and to its first film on MediUX, drop zone that stores the picture as the collection poster; in the builder it becomes the background)
- Matrix rain on the collection poster after upload, drop, online choice and saving from the builder (Collections tab and collection view)
- “Build” in the menu of every series and season tile and in every preview; “Build collection” in the menu of a film inside a collection view
- Collection poster: full preview with details (folder, file, size, date, resolution), “Download” in the menu and the preview

**Changed**
- One order of actions everywhere (Replace/Upload, Preview, Search online, Build, Download, Apply to all, Delete), also in the preview; “Build it myself” is now simply “Build”

## 0.9.10 – 2026-11-17

**New**
- Collection poster search: “Search in” (like in the builder) searches the collection's own posters and the posters of its films, so textless posters of single films can be used for the collection too; the same in the builder when choosing the background of the collection poster

**Changed**
- The collection poster tile (collection view and Collections tab) now has the usual hover menu on the poster (Upload / Replace, Preview, Search online, Build, Delete; on touch devices a tap shows it) instead of buttons below the poster

## 0.9.9 – 2026-11-17

**Fixed**
- Collection poster: names with characters a folder cannot have (e.g. “:” or “/”) no longer fail with “cannot be used as a folder name”; those characters are left out of the folder name (as Kometa does) and an existing folder is also found when only spaces or punctuation differ

## 0.9.8 – 2026-11-17

**New**
- Collections tab: each collection shows its own poster in front (a dashed card when it is missing), four of its films fanned out behind. “Upload” sets the collection poster, and a picture dropped right onto the tile does too (several files or a ZIP go through the import review)
- Collection view: the poster of the collection is the first tile (replace by click or drop, search online at TMDb, build, delete with undo)
- Import: files can be assigned to a collection (“Collection poster” group in the review); typing a collection name in the title field suggests collections; file names like “Vaiana Collection” are recognised automatically. A missing collection folder is only created after you confirm

## 0.9.7 – 2026-11-17

**New**
- Collection poster: the collection builder starts with a tile for the poster of the collection itself (its name as the title, the same look as the films; background from TMDb's collection posters or your own file). It is saved as `<collections folder>/<name of the collection>/poster.jpg` (the folder is named exactly like the collection in Plex, as Kometa creates it; a missing folder is only created after you confirm) and replaced posters go to the trash. Nothing is uploaded to Plex
- Collections folder per world (Settings → Worlds): found by itself when the assets folder has a folder “Collections”, or given by hand. The tab and the collection view show “Collection poster ✓ / missing”
- The folders of the collections are never offered as orphaned folders
- Poster builder: logo or title can be switched off (“Off” next to “Logo” and “Text”), and the season text has a “Show season text” box; both for all posters or one by one, saved with the look

## 0.9.6 – 2026-11-17

**New**
- Tab “Collections” on the main page: every Plex collection (movie series with at least two films, hidden ones excluded) as a fan of overlapping posters, missing posters as dashed cards, with its name and state; the search filters by name; a click opens the collection, “Build” its builder
- Collection builder: all films of a collection in one look, in the same layout as the series builder. Every film has its own background, logo (found per film, otherwise the title as text) and title text; size, height, fade, filter, logo colour and the rest are one look for all posters. Each poster is saved as the poster of its film; the look of the collection is remembered
- Entries: “Build” in the collection view, “Build” on the collection box in a movie's preview, and in the movie builder a note “Part of the collection …” with “Build collection” (that film preselected)

**Changed**
- The collection box in the movie preview has its own “Build” button

## 0.9.5 – 2026-11-16

**New**
- MediUX tab next to ThePosterDB (in the online search, in the builder search, and a “MediUX” button in the series view): a button opens the title's MediUX page by its TMDb number (movies `/movies/<id>`, series `/shows/<id>`), then drop the downloaded poster or set like with ThePosterDB. The TMDb number is looked up when it is not known yet
- Poster builder: “Trim edges” cuts the same share (0–15 %) off every side of the background, e.g. to remove a frame; it is a look setting for all posters (the “Settings for all posters” box now sits above “Crop”)
- Poster builder: every slider has a number field to type a value and − / + buttons for steps of 1 % (hold to repeat, Shift + arrow keys for 10)

**Changed**
- The poster builder always starts with the default settings; the last used look is no longer carried over to other titles (a series with a saved look still continues with it, presets stay)

## 0.9.4 – 2026-11-16

**Changed**
- README (English and German): the poster builder section now lists all features briefly, with a second screenshot of the background search

**Fixed**
- Poster builder: the “Free area” choices appeared only after another setting was changed when zooming out with the slider; they now show up at once

## 0.9.3 – 2026-11-16

**New**
- Online search: a “Build it myself” button on top opens the poster builder for that title (movies: the builder window; series: the build mode with the searched poster preselected), and the empty result offers it too (“Nothing suitable? Build it myself”)
- Poster builder: tiles without a background show their actions (“Search online”, “Choose file”) permanently, so newcomers see what to do without hovering; with a background the hover menu stays as it was

## 0.9.2 – 2026-11-16

**New**
- Poster builder: colourise the logo (“Logo colour”: Original or Colourise with suggestions, eyedropper and a free colour), handy for white logos; for all posters or for one, saved with the look

**Changed**
- The automatic colour of the season line is taken from the colours of the whole poster (its palette), with lightness adjusted so that it can be read on the strip behind the line, fade included. The suggestions are now three colours from the poster plus white and near-black. A dark fade no longer turns the line white
- Removed the background sources “Cast”, “Figures” and “Plex” again; “Backdrops”, “Episode pictures” and “Season pictures” stay

## 0.9.1 – 2026-11-15

**New**
- Poster builder, more sources for backgrounds (the “Source” row in the search): Episode pictures (TMDb stills, per season), Season pictures (fanart.tv season thumbs, TheTVDB season backgrounds and banners), Cast (portrait photos from TMDb), Figures (cut-out characters and clear art from fanart.tv, with transparency) and Plex (alternative posters and backgrounds your Plex server holds)
- Zoom out: the zoom goes down to 30 %, “Fit” shows the whole picture; the free area can be filled automatically from the picture's edge (default), black, white, a colour (suggestions from the picture, eyedropper, free colour) or a blurred copy of the picture. Cut-out figures get a dark colour behind them
- Colour filter over the background (off, black and white, one-colour tone, duotone with suggestions), strength adjustable; it is a look setting like the fade: for all posters or only for one

**Fixed**
- Backdrops did not show up when the search was opened from a season (a crash while labelling the pictures); a hint now says that backdrops belong to the whole series, not to a season

## 0.9.0 – 2026-11-15

**New**
- Poster builder: the look of a series is remembered. Saving also keeps the settings, colours, texts, logo and the chosen backgrounds (pictures from your computer are copied to `/config/builder`); the next visit continues where you stopped, so you can e.g. swap only the logo on all posters, or build one new season in the same look. “Delete look” in the builder removes it; titles that are gone for good are cleaned up after 30 days
- Backdrops as backgrounds: a “Backdrops” source in the builder search (TMDb, fanart.tv, TheTVDB), with “Crop” sliders for zoom and position, per poster
- “Compare”: all posters of the series side by side; a click opens the large view
- The large view can switch between the draft and the existing poster
- “Reset all” puts the look back to the defaults (backgrounds and logo stay)
- The automatic colour of the season line is taken from the picture around the line (light on dark, dark on light), not from the whole poster

**Fixed**
- TMDb answering 404 for a season or title it has no pictures for (Specials, announced seasons) is “nothing found” and no longer a warning; real errors now name the title and the poster in the log

## 0.8.8 – 2026-11-14

**New**
- Poster builder: the logo can be moved all the way from the top to the bottom edge (“Title height” 0–100 %); the clamp that kept the whole picture inside the poster is gone
- Transparent margins of a logo are trimmed automatically, so size and height refer to the visible logo (“Trim the transparent margin”, on by default, can be switched off per logo)
- ThePosterDB tab in the builder search: search link and drop zone; the dropped picture becomes the background of the selected poster

## 0.8.7 – 2026-11-14

**Changed**
- Poster builder, series: from 760 px width the posters stand in a fixed column on the left (top to bottom) that stays in view and scrolls for itself, the settings are on the right, so every change is visible at once; the selected poster scrolls into view. On phones the strip stays at the top
- Season text: size and letter spacing are always visible (no “Fine tuning” fold)

## 0.8.6 – 2026-11-14

**New**
- Poster builder: the season line can be placed freely over the whole poster (“Line position: Free” with a “Text height” slider), e.g. the title at the top and the season line at the bottom. “Below the title” (default) keeps the old behaviour with “Distance to the title”. The same on all posters; presets include it

## 0.8.5 – 2026-11-14

**Changed**
- Poster builder, logo search: the groups follow your preferred language order, logos without a language come last (the “textless first” rule only applies to poster searches); the logo chosen by default is the first one in a preferred language
- Eyedropper: the colour is taken when you release (tap, click, or drag with a finger or the mouse), at the spot where you let go; releasing outside the poster takes nothing

## 0.8.4 – 2026-11-14

**New**
- Poster builder: optional fade from the bottom edge (off / dark / light) with strength and height, for busy pictures. Like the logo it applies to all posters by default (“Settings for all posters” now sits above Title and Fade) and can be set differently for a single poster; presets include it
- Eyedropper for the season colour: opens the poster large (without logo and text) so the colour is taken from the picture, not from the rest of the screen; the browser's own colour picker stays for free colours

## 0.8.3 – 2026-11-14

**Changed**
- Poster builder, online search: textless posters always come first, whatever the language preferences say
- Poster builder, online search: “Search in” chips (series poster, every season, All) search several posters at once; by default the poster itself plus the series poster, the rest loads when selected; with several chips each result shows where it comes from

## 0.8.2 – 2026-11-14

**Changed**
- Poster builder, series: the background is chosen directly on the poster tile (search online, choose file, preview, use for all); the tiles no longer have checkboxes, every poster with a background is saved; “Copy background from …” is gone, dragging a poster onto another one remains
- Title: “Settings for all posters” (on by default). Switched off, the selected poster can have its own logo or text, size and height (marked “custom” on its tile)
- Season text is one compact block: text, colour suggestions taken from the picture (plus Auto and a free colour); size, spacing and letter spacing moved into “Fine tuning”
- Series tiles show the number of posters (series poster plus every season, Specials included) instead of the number of seasons

**New**
- “Add Specials” in the builder for series without a season 0

**Fixed**
- Specials were missing in the builder when “Specials (Season00) not monitored” is on

## 0.8.1 – 2026-11-14

**Changed**
- Poster builder: size, height, spacing and font are the same on every poster; only the background and the colour of the season line belong to a poster. The “all posters / only this one” switch is gone
- The logo (or title text) now sits at exactly the same height on every poster, with or without a season line; the season line hangs below it. Default height raised a little
- Sliders: always the same length, with a permanent “Default” button; no snapping, tick mark or vibration
- Matrix frame only around the poster being edited; no more “+ Background” on the tiles
- Backgrounds like in the series overview: search or choose a file for the selected poster, “Use for all posters”, drag a poster onto another one, or “Copy background from …” (also for touch screens)
- Logo search looks like the poster search: sources as tabs, logos grouped by language
- “Find textless automatically” removed

**New**
- Upload your own clear logo (PNG or WebP with transparency, file picker or drag & drop)
- View every poster large, in the resolution that will be saved, and flip through the series with arrows (magnifier on the tile or double click); also for movies
- The language list of a logo search is returned by the API (`languages`)

**Fixed**
- The letter effect left scrambled text behind (names of titles behind a window) and could overwrite text the page changed meanwhile
- Build tiles could grow step by step on iOS (WebKit)

## 0.8.0 – 2026-11-13

**New**
- Poster builder: build a poster when none fits. Textless background (online search, “find textless automatically”, file choose or drag & drop), clear logo from TMDb, fanart.tv and TheTVDB or the title as text, vertical position and size adjustable, output 1000×1500 JPG saved through the normal upload path (Kometa naming, trash/undo)
- Movies: “Build” in the poster's hover menu
- Series: build button in the detail view next to “Upload set”; build mode previews every poster, the one being edited has an animated Matrix frame, settings apply to all posters or only the selected one
- Season line under the title (“Season One” … “Specials”) in a colour matched to the background, changeable
- The season line uses a light, widely spaced sans (Source Sans 3) like the ThePosterDB sets
- Eight bundled open-licence fonts, looks saved as named presets (`/config/styles.json`)

## 0.7.1 – 2026-11-06

**Changed**
- Switching the language no longer reloads the page: the visible letters scramble like a split-flap board or a Matrix decode and resolve into the new language within about a second; your place on the page, the open tab and the settings step stay as they are

## 0.7.0 – 2026-11-05

The first release with an English interface and English GitHub pages. It rolls up 0.6.0 to 0.6.2 (below).

**New**
- English and German interface with a terminal-style `$ EN/DE` switch; English is the default
- Instant feedback while a poster is saved: Matrix rain loops over the tile until the new image is in
- English README with a German twin (`README.de.md`), English changelog and Unraid template

**Changed**
- All texts proofread, no more emojis, README images recorded again with the English interface

## 0.6.2 – 2026-11-05

**Changed**
- Proofread all interface texts in English and German; wording, spelling and punctuation are more consistent and sound less machine-translated
- README (English and German), changelog, Unraid template and compose file reviewed and corrected, including the setup steps for additional assets folders

**Fixed**
- The notification setup step listed three triggers; there are two (new titles in “In Plex, poster missing” and scan errors)
- The upload progress text in the English interface mixed in German verbs
- World color names in the settings are now translated in tooltips too

## 0.6.1 – 2026-10-30

**Changed**
- Saving a poster gives instant feedback: as soon as you drop or choose an image, Matrix rain runs over the tile until the new poster is saved, then dissolves to reveal it (this also applies to copying a poster to another tile and to imports).
- New posters appear faster, because the preview image is generated while the optional Plex upload is still running.

## 0.6.0 – 2026-10-29

**New**
- The interface is available in English and German, with English as the default; the `$ EN/DE` switch in the header, on the login page and in the setup changes the language, and the browser remembers your choice.
- All texts, error messages and release notes are translated, while notifications, log lines and background scan messages are always in English.
- The README, changelog, Unraid template and release texts on GitHub are now in English; the German README is kept as `README.de.md`.

**Changed**
- Colorful emojis are replaced by terminal-style marks (`[ OK ]`, `[ !! ]`, `$ ready_`, numbered steps) and line icons.
- All README screenshots and animations are re-recorded with the English interface and made-up demo titles.

## 0.5.0 – 2026-10-22

Summary release of the 0.4.1 to 0.4.10 series (details below).

**New**
- **Plex collections:** The poster preview shows a movie's collection, and one click opens a detail view with all of the collection's posters (replace, upload, upload a set, hide).
- The import groups movies by Plex collection and lists the movies that will still have no poster; collection posters (“… Collection”) are never assigned to a movie automatically.
- The new start view “In Plex, poster missing” replaces the tabs “Complete”, “Collections” and “Not in Plex yet”, and “Missing” is renamed to “All missing”.
- Settings and onboarding have a sidebar on desktop and a grouped list with “Step x of y” on iPhone/iPad.
- Keyboard shortcuts (`/`, `Esc`, `←`/`→`), a clickable logo that leads to the start view, and a shorter update notice with the full list grouped by version under “What's new”.
- A new app icon (orange flame comet) in all sizes.

**Changed**
- The search always covers all titles in the world, and “Upload images” is renamed to “Upload posters”.
- Closing the detail view no longer makes the grid flicker, because unchanged tiles are reused.
- All README screenshots and animations are redone with made-up demo titles.

## 0.4.10 – 2026-10-18

**Fixed**
- The search on the start page covers all titles in the world again, even when another tab such as “In Plex, poster missing” is open; while searching, “All” is highlighted, and clicking a tab ends the search.

## 0.4.9 – 2026-10-16

**Fixed**
- The browser tab still showed the old icon; icon URLs now include the version number (`?v=…`) so browsers load the new icon immediately.
- `/favicon.ico` now serves a real `.ico` file (16/32/48 px), with dedicated 32 and 48 px tab icons and a legible badge.
- The web app manifest and icons are no longer cached for a long time.

## 0.4.8 – 2026-10-15

**Changed**
- The final app icon has an **orange flame comet** badge at the bottom right (a nod to Kometa) instead of the green fireball, matching the design of the p5converter icon (which has a silver audio CD and a blue Blu-ray).
- All icon sizes are regenerated: favicon `icon.png`, `icon-192.png`, `icon-512.png`, the Apple touch icon (iPhone/iPad web app) and `unraid/icon.png` (also shown in the README).
- The icon script `tools/icons/make_icons.py` (shared with p5converter) and the SVG sources of both icons are in `tools/icons/`.

## 0.4.7 – 2026-10-15

**Changed**
- The app icon has a badge with a small fireball (a comet, like the Kometa logo) at the bottom right and a slightly smaller “p5”, matching the design of the p5converter icon (which has two arrows).
- All icon sizes are regenerated: favicon `icon.png`, `icon-192.png`, `icon-512.png`, the Apple touch icon (iPhone/iPad web app) and `unraid/icon.png`.
- The SVG source and the generator script `make_icons.py` (shared with p5converter) are in `tools/icons/`.

## 0.4.6 – 2026-10-12

**New**
- The start view “In Plex, poster missing” is the first tab; when nothing is missing, it shows “All complete!” with a “Show all” button.
- On mobile, the settings are a grouped list where a tap opens a page (“‹ Settings” goes back), and onboarding shows “Step x of y” with a progress bar.

**Changed**
- The “Missing” tab is renamed to “All missing”, and the “Not in Plex yet” tab is removed; titles that only Sonarr/Radarr know stay under “All” and “All missing” with the “Not in Plex yet” badge.
- Hidden collections are listed by name in the settings (older entries get their name from the last scan), and collections that no longer exist can be removed.

**Fixed**
- On mobile, posters in the collection detail view no longer fill almost the whole screen; they are shown in several columns, as for series.

## 0.4.5 – 2026-10-12

**New**
- Collection detail view: in the preview, the movie's collection opens a view with all of the collection's posters, with the same tiles as for a series (replace, upload, delete, preview, upload a set, “Hide”).
- Hidden collections are listed in the settings in an expandable list with their names and can be shown again one by one or all at once.

**Changed**
- The expandable poster bar in the preview is replaced by an entry that opens the detail view.

**Fixed**
- Closing the detail view no longer makes the whole grid flicker (all posters briefly black), because unchanged tiles are reused instead of rebuilt.

## 0.4.4 – 2026-10-12

**New**
- The poster preview shows the movie's Plex collections, and expanding it shows all posters of a collection side by side (missing ones marked and clickable).
- Setup and settings have a sidebar with the groups Connections, Worlds and More, shown as a scrollable row on mobile.

**Changed**
- The “Complete” and “Collections” tabs are removed; collection detection in the import and the preview stays.
- “Upload images” is renamed to “Upload posters”.
- Hidden collections can be reset under “Settings → Libraries”.

## 0.4.3 – 2026-10-11

**New**
- Collections can be hidden in the “Collections” tab and in the import; the choice is saved, and hidden collections can be shown again in the tab.

**Changed**
- The import shows all matching Plex collections of a movie, each with its own check, so a large catch-all collection can no longer hide the small one that actually matches.

**Fixed**
- `ruff check` no longer reports any errors.

## 0.4.2 – 2026-10-11

**New**
- A new “Collections” tab shows each Plex collection with at least two movies as “x of y posters”, and missing posters can be uploaded right there.
- The import groups movies by Plex collection and lists the movies in the collection that will still have no poster.

## 0.4.1 – 2026-10-11

**New**
- Clicking the logo returns to the start page from anywhere.
- Keyboard shortcuts: `/` jumps to the search field, `Esc` clears it, and `←`/`→` page through the poster preview (also with ‹ › buttons).
- The import recognizes collection posters by their file name and does not assign them automatically.

**Changed**
- “New in this update” is now a short notice shown once per version, and all news, grouped by version, is under “What's new” in the footer.
- When two files claim the same tile, the import prefers the file named “Title (Year)” and deselects the other.

## 0.4.0 – 2026-10-10

**New**
- Notifications via Discord, Telegram or ntfy for new titles without a poster, Coming Soon titles and scan errors.
- A “New in this update” window with setup actions, available later under “What's new” in the footer.
- A trash with undo (30 days, 2 GB max.) and a cleanup for orphaned folders, both with search.
- A “Weak posters” tab for images that are too small or not 2:3, with adjustable thresholds.
- A coverage history in the statistics block.
- Ten worlds, each with its own planet, and a wormhole animation when switching.
- The tabs “In Plex, poster missing” and “Coming Soon”, a source filter and an A–Z bar.
- A set check in the import that groups files by series, compares them with the seasons in Plex/Sonarr and warns when two files claim the same tile.
- Downloads in original quality (as a ZIP on desktop); on iPhone/iPad the original opens in p5assets.
- p5assets can be installed as an app on iPhone/iPad, with pull-to-refresh and a “Reload” button.
- An “Upload posters:” group in the header (file/ZIP, folder) and a search next to the tabs with a one-click clear button.
- Optional login with username and password (scrypt hash, stay signed in for 30 days, lockout after failed attempts), which can be reset with a command, an environment variable or by deleting a file.
- The project is licensed under the GPL-3.0.

**Changed**
- Badges are simpler: no more checkbox, a single “Not in Plex yet” badge and correct singular/plural forms.
- “Create title” (custom folders) is removed; existing entries may show up under “Orphaned folders”.
- The preview window has a single header row and one close button.
- Title matching during import is about 17 times faster (180 files against 6450 titles: 29 s → 1.7 s).
- Security headers are added (Content-Security-Policy, no embedding in other sites, nosniff, no referrer).
- Static files are served with a version parameter, so the home screen app loads a new version immediately.
- More than 40 automated tests (naming rules, matching, trash, upload/ZIP, security) run before every image build.

**Fixed**
- Error messages no longer contain API keys or tokens, not even from request URLs.
- Invalid log file names return 400 instead of 500, and ZIP entries have a real size limit.
- An empty list after a failed scan now explains the error and offers “Scan again”.
