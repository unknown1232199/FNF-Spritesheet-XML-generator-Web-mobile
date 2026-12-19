#!/usr/bin/env python3
"""Generate deterministic adaptive, themed and legacy Android launcher icons."""
import math
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageStat

BG = (0x15, 0x19, 0x23)
DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
CANVAS_DP, SAFE_RADIUS_DP, LEGACY_DP = 108, 33, 48
LOW, HIGH = 228, 250
ANDROID_NS = "http://schemas.android.com/apk/res/android"

def fail(message):
    raise SystemExit("::error::" + message)

def visible_bounds(image):
    alpha = image.getchannel("A")
    bbox = alpha.point(lambda p: 255 if p >= 32 else 0).getbbox()
    if not bbox:
        fail("Launcher artwork contains no visible pixels.")
    x0, y0, x1, y1 = bbox
    center = ((x0 + x1) / 2, (y0 + y1) / 2)
    radius = max(math.hypot(x + .5 - center[0], y + .5 - center[1])
                 for y in range(y0, y1) for x in range(x0, x1)
                 if alpha.getpixel((x, y)) >= 32)
    return center, radius

def glyph_from_artwork(art):
    def ramp(v):
        if v <= LOW: return 0
        if v >= HIGH: return 255
        return round(255 * (v - LOW) / (HIGH - LOW))
    luminance = art.convert("RGB").convert("L").point(ramp)
    result = Image.new("RGBA", art.size, (255, 255, 255, 0))
    result.putalpha(ImageChops.multiply(art.getchannel("A"), luminance))
    if result.getchannel("A").getbbox() is None:
        fail("Could not extract the bright glyph from favicon.png; review LOW/HIGH thresholds.")
    return result

def render(art, density):
    center, radius = visible_bounds(art)
    canvas_size = round(CANVAS_DP * density)
    scale = SAFE_RADIUS_DP * density / radius
    size = (max(1, round(art.width * scale)), max(1, round(art.height * scale)))
    resized = art.convert("RGBa").resize(size, Image.Resampling.LANCZOS).convert("RGBA")
    layer = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    xy = (round(canvas_size / 2 - center[0] * size[0] / art.width),
          round(canvas_size / 2 - center[1] * size[1] / art.height))
    layer.alpha_composite(resized, xy)
    return layer

def legacy_icon(layer, density, circular):
    side = round(layer.width * 72 / 108)
    offset = (layer.width - side) // 2
    crop = layer.crop((offset, offset, offset + side, offset + side))
    target = round(LEGACY_DP * density)
    base = Image.new("RGBA", crop.size, BG + (255,))
    base.alpha_composite(crop)
    base = base.resize((target, target), Image.Resampling.LANCZOS)
    scale = 4
    mask = Image.new("L", (target * scale, target * scale), 0)
    draw = ImageDraw.Draw(mask)
    if circular:
        draw.ellipse((0, 0, target * scale - 1, target * scale - 1), fill=255)
    else:
        draw.rounded_rectangle((0, 0, target * scale - 1, target * scale - 1),
                               radius=round(target * scale * .18), fill=255)
    base.putalpha(mask.resize((target, target), Image.Resampling.LANCZOS))
    return base

def validate(path, expected, kind):
    im = Image.open(path).convert("RGBA")
    if im.size != (expected, expected):
        fail(f"{path}: expected {expected}x{expected}, got {im.size}.")
    alpha = im.getchannel("A")
    lo, hi = alpha.getextrema()
    if kind in ("foreground", "monochrome"):
        if lo != 0 or hi != 255:
            fail(f"{path}: expected transparent and opaque pixels, got alpha {lo}-{hi}.")
        coverage = sum(alpha.histogram()[32:]) / (expected * expected)
        if not .01 <= coverage <= .50:
            fail(f"{path}: artwork coverage {coverage:.1%} looks empty or block-like.")
        radius = max((math.hypot(x + .5 - expected/2, y + .5 - expected/2)
                      for y in range(expected) for x in range(expected)
                      if alpha.getpixel((x, y)) >= 32), default=0)
        if radius > SAFE_RADIUS_DP * expected / CANVAS_DP + 2:
            fail(f"{path}: artwork exceeds the 66dp adaptive safe zone.")
    if kind == "monochrome":
        mask = alpha.point(lambda p: 255 if p else 0)
        for channel in im.split()[:3]:
            if ImageStat.Stat(channel, mask=mask).extrema[0][0] != 255:
                fail(f"{path}: visible monochrome pixels must be pure white.")
    if kind.startswith("legacy") and alpha.getpixel((expected//2, expected//2)) != 255:
        fail(f"{path}: legacy icon center must be opaque.")
    if kind == "legacy_round" and alpha.getpixel((0, 0)) != 0:
        fail(f"{path}: round icon corners must be transparent.")

def main():
    project = Path(sys.argv[1] if len(sys.argv) > 1 else "svelte-frontend")
    favicon = project / "public/favicon.png"
    main_dir = project / "android/app/src/main"
    res = main_dir / "res"
    manifest = main_dir / "AndroidManifest.xml"
    if not favicon.is_file() or not manifest.is_file():
        fail("Missing favicon or generated Android manifest; run Capacitor setup first.")
    manifest_text = manifest.read_text()
    if 'android:icon="@mipmap/ic_launcher"' not in manifest_text:
        fail("Manifest android:icon must reference @mipmap/ic_launcher.")
    if 'android:roundIcon="@mipmap/ic_launcher_round"' not in manifest_text:
        fail("Manifest android:roundIcon must reference @mipmap/ic_launcher_round.")
    art = Image.open(favicon).convert("RGBA")
    if art.getchannel("A").getbbox() is None:
        fail("favicon.png is fully transparent.")
    glyph = glyph_from_artwork(art)
    _, art_radius = visible_bounds(art)
    _, glyph_radius = visible_bounds(glyph)
    print(f"Source favicon: {art.size}; artwork radius={art_radius:.1f}px; glyph radius={glyph_radius:.1f}px")
    rendered = {d: render(art, factor) for d, factor in DENSITIES.items()}
    mono = {d: render(glyph, factor) for d, factor in DENSITIES.items()}
    for density, factor in DENSITIES.items():
        folder = res / f"mipmap-{density}"
        folder.mkdir(parents=True, exist_ok=True)
        foreground, monochrome = folder / "ic_launcher_foreground.png", folder / "ic_launcher_monochrome.png"
        rendered[density].save(foreground, optimize=True)
        mono[density].save(monochrome, optimize=True)
        legacy_icon(rendered["xxxhdpi"], factor, False).save(folder / "ic_launcher.png", optimize=True)
        legacy_icon(rendered["xxxhdpi"], factor, True).save(folder / "ic_launcher_round.png", optimize=True)
        validate(foreground, round(108 * factor), "foreground")
        validate(monochrome, round(108 * factor), "monochrome")
        validate(folder / "ic_launcher.png", round(48 * factor), "legacy")
        validate(folder / "ic_launcher_round.png", round(48 * factor), "legacy_round")
    (res / "values").mkdir(parents=True, exist_ok=True)
    (res / "values/ic_launcher_background.xml").write_text(
        f'<resources><color name="ic_launcher_background">#{BG[0]:02X}{BG[1]:02X}{BG[2]:02X}</color></resources>\n')
    (res / "mipmap-anydpi-v26").mkdir(parents=True, exist_ok=True)
    adaptive = f'''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="{ANDROID_NS}">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
'''
    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        (res / "mipmap-anydpi-v26" / name).write_text(adaptive)
    print("Adaptive, monochrome and legacy launcher resources generated and validated.")

if __name__ == "__main__":
    main()
