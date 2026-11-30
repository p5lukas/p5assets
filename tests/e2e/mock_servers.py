"""A tiny fake Plex + Radarr + Sonarr for the browser smoke test (one FastAPI app; they use different paths). Made-up titles only."""
from __future__ import annotations

import datetime as dt
import io

from fastapi import FastAPI
from fastapi.responses import Response
from PIL import Image, ImageDraw

MOVIES = [("Alpha Run", 2019), ("Blue Ember", 2020), ("Copper Sky", 2021), ("Dune Glass", 2022), ("Echo Valley", 2018), ("Frozen Atlas", 2023)]
SHOWS = [("Harbor Lights", 2021, 3), ("Iron Garden", 2020, 2), ("Jade Station", 2022, 1)]
app = FastAPI()


def jpg(text: str, size=(300, 450)) -> bytes:
    im = Image.new("RGB", size, (20, 60 + hash(text) % 120, 80))
    ImageDraw.Draw(im).text((20, size[1] // 2), text, fill=(255, 255, 255))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=80)
    return buf.getvalue()


def _movies():
    return [{"ratingKey": str(1000 + i), "title": t, "year": y, "thumb": f"/t/{t}", "Guid": [{"id": f"tmdb://{40000 + i}"}], "Media": [{"Part": [{"file": f"/m/{t} ({y})/x.mkv"}]}]}
            for i, (t, y) in enumerate(MOVIES)]


def _shows():
    return [{"ratingKey": str(2000 + i), "title": t, "year": y, "thumb": f"/t/{t}", "Guid": [{"id": f"tvdb://{60000 + i}"}], "Location": [{"path": f"/s/{t} ({y})"}]}
            for i, (t, y, _n) in enumerate(SHOWS)]


@app.get("/")
def root():
    return {"MediaContainer": {"friendlyName": "Mock Plex", "version": "1", "machineIdentifier": "mock"}}


@app.get("/library/sections")
def sections():
    return {"MediaContainer": {"Directory": [{"key": "1", "title": "Movies", "type": "movie", "Location": [{"path": "/m"}]},
                                              {"key": "2", "title": "Series", "type": "show", "Location": [{"path": "/s"}]}]}}


@app.get("/library/sections/{key}/collections")
def collections(key: str):
    return {"MediaContainer": {}}


@app.get("/library/sections/{key}/all")
def all_items(key: str, type: int = 0):
    if type == 3 and key == "2":
        return {"MediaContainer": {"Metadata": [{"ratingKey": f"{20000 + i * 10 + j}", "index": j, "parentRatingKey": str(2000 + i), "title": f"Season {j}", "thumb": f"/t/{t}"}
                                                for i, (t, _y, n) in enumerate(SHOWS) for j in range(1, n + 1)]}}
    return {"MediaContainer": {"Metadata": _movies() if key == "1" else _shows()}}


@app.get("/t/{name}")
def thumb(name: str):
    return Response(jpg(name), media_type="image/jpeg")


@app.get("/photo/:/transcode")
def transcode(url: str = "", width: int = 0, height: int = 0, minSize: int = 0, upscale: int = 0):
    return Response(jpg(url.rsplit("/", 1)[-1]), media_type="image/jpeg")


def _d(n: int) -> str:
    return (dt.datetime.now().astimezone().date() + dt.timedelta(days=n)).isoformat() + "T00:00:00Z"


@app.get("/api/v3/system/status")
def arr_status():
    return {"appName": "Radarr Sonarr", "version": "5.0"}


@app.get("/api/v3/movie")
def arr_movies():
    return [{"title": "Starlit Harvest", "year": 2027, "tmdbId": 900001, "path": "/m/Starlit Harvest (2027)", "monitored": True, "hasFile": False, "isAvailable": False,
             "minimumAvailability": "released", "inCinemas": _d(-30), "digitalRelease": _d(12), "physicalRelease": _d(40)},
            {"title": "Moon Division", "year": 2027, "tmdbId": 900002, "path": "/m/Moon Division (2027)", "monitored": True, "hasFile": False, "isAvailable": False,
             "minimumAvailability": "released", "digitalRelease": _d(33)}]


@app.get("/api/v3/series")
def arr_series():
    return [{"title": "Glass Harbor", "year": 2027, "tvdbId": 800001, "path": "/s/Glass Harbor (2027)", "monitored": True, "status": "upcoming", "firstAired": _d(28),
             "seasons": [{"seasonNumber": 1, "statistics": {"nextAiring": _d(28), "episodeFileCount": 0}}], "statistics": {"episodeFileCount": 0}}]
