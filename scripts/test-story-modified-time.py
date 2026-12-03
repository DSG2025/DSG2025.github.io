"""Integration regression: use actual Jekyll and Vite templates on disposable Stories.

Set JEKYLL_CMD if necessary (default: jekyll). Run with Python 3 after npm ci.
"""
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = dict(layout="story", published=True, title="Story date regression",
            description="Disposable test story", hero_alt="Test hero", hero_image="/assets/images/war-museum.webp",
            date="2026-11-09T09:00:00+07:00", og_published_time="2026-11-09T09:00:00+07:00")
ATR = "2026-12-03T21:45:05+07:00"
OLD_OG = "2026-11-18T10:00:00+07:00"
CASES = {
    "later-day": (dict(attribution_updated=ATR, modified="2026-12-10", og_modified_time=OLD_OG),
                  "2026-12-10T00:00:00+07:00"),
    "later-content-timestamp": (dict(attribution_updated=ATR, modified="2026-12-10T14:05:00+07:00",
                                     og_modified_time=OLD_OG), "2026-12-10T14:05:00+07:00"),
    "later-og-timestamp": (dict(attribution_updated=ATR, modified="2026-12-10",
                                og_modified_time="2026-12-10T13:00:00+07:00"), "2026-12-10T13:00:00+07:00"),
    "same-day-precise": (dict(attribution_updated=ATR, modified="2026-12-03",
                               og_modified_time="2026-12-03T00:00:00+07:00"), ATR),
    "offset-beats-calendar-day": (dict(attribution_updated="2026-12-11T01:00:00+07:00",
                                        modified="2026-12-10T20:00:00Z", og_modified_time=OLD_OG),
                                   "2026-12-11T03:00:00+07:00"),
    "timezone-midnight": (dict(attribution_updated="2026-12-10T16:00:00Z", modified="2026-12-11"),
                           "2026-12-11T00:00:00+07:00"),
    "same-instant-formats-consistently": (dict(attribution_updated="2026-12-11",
                                    modified="2026-12-10T17:00:00Z", og_modified_time=OLD_OG),
                               "2026-12-11T00:00:00+07:00"),
    "keep-attribution": (dict(attribution_updated=ATR, modified="2026-12-02", og_modified_time=OLD_OG), ATR),
    "bad-calendar": (dict(attribution_updated=ATR, modified="2027-02-29",
                           og_modified_time="2028-02-30T12:00:00+07:00"), ATR),
    "bad-clock-and-offset": (dict(attribution_updated=ATR, modified="2026-12-10T24:00:00+07:00",
                                  og_modified_time="2026-12-10T12:00:00+07:99"), ATR),
    "bad-text-and-missing-zone": (dict(attribution_updated="tomorrow", modified="2026-12-10T12:00:00",
                                       og_modified_time=OLD_OG), OLD_OG),
    "publication-fallback": (dict(modified="2026-11-01", og_modified_time="invalid"),
                             "2026-11-09T09:00:00+07:00"),
    "no-optional-fields": ({}, "2026-11-09T09:00:00+07:00"),
    "bare-publication-date": (dict(date="2026-11-09"), "2026-11-09T00:00:00+07:00"),
    "short-explicit-offset": (dict(modified="2026-12-10T13:00:00+0700"), "2026-12-10T13:00:00+07:00"),
    "leap-day-valid": (dict(modified="2028-02-29", og_modified_time=OLD_OG),
                       "2028-02-29T00:00:00+07:00"),
}

with tempfile.TemporaryDirectory(prefix="og-story-date-") as temp:
    src = Path(temp) / "src"
    shutil.copytree(ROOT, src, ignore=shutil.ignore_patterns(".git", "node_modules", "dist",
                                                            ".jekyll-cache", "_site", "__pycache__"))
    (src / "node_modules").symlink_to(ROOT / "node_modules", target_is_directory=True)
    for name, (extra, _) in CASES.items():
        # Change test content in the throwaway copy only.
        fixture = dict(BASE, **extra)
        if name == "bare-publication-date":
            del fixture["og_published_time"]
        front = "\n".join(f"{key}: {json.dumps(value)}" for key, value in fixture.items())
        # Include one normal unquoted publication date to expose Ruby YAML/JS differences.
        if name == "bare-publication-date":
            front = front.replace('date: "2026-11-09"', 'date: 2026-11-09')
        (src / "_stories" / f"date-regression-{name}.md").write_text(
            f"---\n{front}\n---\n\n# Disposable fixture\n\nNew editorial content.\n", encoding="utf8")
    out = Path(temp) / "jekyll"
    env = dict(os.environ, JEKYLL_ENV="production", TZ="UTC")
    subprocess.run(shlex.split(env.get("JEKYLL_CMD", "jekyll")) +
                   ["build", "--strict_front_matter", "--destination", str(out)], cwd=src, env=env, check=True)
    subprocess.run(["node", "build-preview.mjs"], cwd=src, env=env, check=True)
    sitemap = {entry.findtext("{*}loc"): entry.findtext("{*}lastmod")
               for entry in ET.parse(out / "sitemap.xml").getroot()}
    for name, (extra, expected) in CASES.items():
        path = f"stories/date-regression-{name}/"
        assert sitemap["https://ogsaigon.com/" + path] == expected[:10], (name, "sitemap", sitemap)
        for mode, directory in (("jekyll", out), ("vite", src / "dist")):
            page = (directory / path / "index.html").read_text(encoding="utf8")
            data = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',
                                       page, re.S).group(1))
            article = next(x for x in data["@graph"] if x["@type"] == "Article")
            og = re.search(r'<meta property="article:modified_time" content="([^"]+)">', page)
            assert article["dateModified"] == expected, (name, mode, article["dateModified"], expected)
            assert article["datePublished"] == ("2026-11-09" if name == "bare-publication-date"
                                                else BASE["og_published_time"]), (name, mode, article)
            assert (og.group(1) if og else None) == (expected if "og_modified_time" in extra else None), (name, mode)
            assert "New editorial content." in page and "Last checked" not in page
        print(f"PASS {name}: {expected}")
print(f"{len(CASES)}/{len(CASES)} scenarios pass in production Jekyll and Vite; sitemap matches Jekyll Article/OG.")
