#!/usr/bin/env python3
"""Prepare responsive web assets for the ApazPlayer iOS / iPadOS app bundle."""
import os
import shutil

IOS_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(IOS_DIR, ".."))
DESIGN_DIR = os.path.join(ROOT_DIR, "design")
OUT_DIR = os.path.join(IOS_DIR, "ApazPlayer", "WebAssets")

if os.path.exists(OUT_DIR):
    shutil.rmtree(OUT_DIR)
shutil.copytree(DESIGN_DIR, OUT_DIR)

# Inject iOS native player bridge + 5-language i18n script
shutil.copy2(os.path.join(IOS_DIR, "ios-player.js"), os.path.join(OUT_DIR, "player.js"))
shutil.copy2(os.path.join(ROOT_DIR, "desktop", "i18n.js"), os.path.join(OUT_DIR, "i18n.js"))

index_path = os.path.join(OUT_DIR, "index.html")
with open(index_path, "r", encoding="utf-8") as f:
    html = f.read()

html = html.replace(
    '  <script src="vendor/hls.min.js"></script>',
    '  <script src="i18n.js"></script>'
).replace(
    'MAQUETTE INTERACTIVE · CONTENUS FICTIFS',
    'APAZPLAYER iOS · VOS CONTENUS'
)

with open(index_path, "w", encoding="utf-8") as f:
    f.write(html)

print(f"iOS WebAssets prepared in {OUT_DIR}")
