#!/usr/bin/env python3
"""Verify launcher icon resources from the compiled APK using Android aapt2."""
import argparse, io, math, os, re, shutil, subprocess, sys, zipfile
from pathlib import Path
from PIL import Image, ImageStat

DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
DRAWABLE = "drawable(0x01010199)"
ICON = "icon(0x01010002)"
ROUND = "roundIcon(0x0101052c)"
errors = []

def check(ok, message):
    if not ok:
        errors.append(message)
        print("::error::" + message)
    return ok

def aapt_path():
    for key in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        root = os.environ.get(key)
        if root:
            candidates = list(Path(root).glob("build-tools/*/aapt2"))
            if candidates:
                return str(sorted(candidates, key=lambda p: tuple(int(x) if x.isdigit() else 0 for x in re.split(r"[.-]", p.parent.name)))[-1])
    found = shutil.which("aapt2")
    if not found:
        raise SystemExit("::error::aapt2 was not found in the Android SDK.")
    return found

def run(tool, *args):
    result = subprocess.run([tool, *args], text=True, capture_output=True)
    if result.returncode:
        raise SystemExit(f"::error::aapt2 {' '.join(args)} failed: {result.stderr.strip()}")
    return result.stdout

def normalize_config(value):
    value = value.strip()
    for density in DENSITIES:
        if value == density or value.startswith(density + "-"):
            return density
    return value

def resources_dump(text):
    table, current = {}, None
    for line in text.splitlines():
        match = re.match(r"\s*resource (0x[0-9a-fA-F]+) (\S+)", line)
        if match:
            current = {"name": match.group(2), "entries": []}
            table[match.group(1).lower()] = current
            continue
        entry = re.match(r"\s*\(([^)]*)\)\s+(.*)", line)
        if entry and current is not None:
            config, rest = entry.groups()
            file = re.match(r"\(file\)\s+(\S+)\s+type=(\w+)", rest)
            current["entries"].append((normalize_config(config), "file", file.group(1), file.group(2)) if file
                                      else (normalize_config(config), "value", rest.strip(), None))
    return table

def attr_ref(tree, attr):
    match = re.search(re.escape(attr) + r"\s*=\s*@(?:0x)?(0x[0-9a-fA-F]+)", tree)
    return match.group(1).lower() if match else None

def layer_refs(tree):
    result, current = {}, None
    for line in tree.splitlines():
        element = re.match(r"\s*E:\s+([\w-]+)", line)
        if element:
            current = element.group(1)
        elif current and DRAWABLE in line:
            match = re.search(r"=\s*@(?:0x)?(0x[0-9a-fA-F]+)", line)
            if match:
                result[current] = match.group(1).lower()
    return result

def load_png(apk, path):
    with zipfile.ZipFile(apk) as archive:
        return Image.open(io.BytesIO(archive.read(path))).convert("RGBA")

def check_png_resource(apk, table, rid, label, monochrome=False):
    entry = table.get(rid)
    if not check(entry is not None, f"{label}: resource {rid} missing from APK resource table."):
        return
    files = {}
    for config, kind, path, typ in entry["entries"]:
        if kind == "file" and config in DENSITIES:
            files[config] = path
    check(set(files) == set(DENSITIES), f"{label}: expected density set {sorted(DENSITIES)}, found {sorted(files)}.")
    for density, factor in DENSITIES.items():
        path = files.get(density)
        if not path:
            continue
        try:
            im = load_png(apk, path)
        except Exception as exc:
            check(False, f"{label}/{density}: cannot read {path}: {exc}")
            continue
        size = round(108 * factor)
        check(im.size == (size, size), f"{label}/{density}: {im.size}, expected {size}x{size}.")
        alpha = im.getchannel("A")
        low, high = alpha.getextrema()
        check(low == 0 and high == 255, f"{label}/{density}: invalid alpha range {low}-{high}.")
        coverage = sum(alpha.histogram()[32:]) / (size * size)
        check(.01 <= coverage <= .50, f"{label}/{density}: shape coverage {coverage:.1%} is empty or block-like.")
        radius = max((math.hypot(x+.5-size/2, y+.5-size/2)
                      for y in range(size) for x in range(size) if alpha.getpixel((x,y)) >= 32), default=0)
        check(radius <= 33 * factor + 2, f"{label}/{density}: shape exceeds adaptive safe zone.")
        if monochrome:
            mask = alpha.point(lambda p: 255 if p else 0)
            for channel in im.split()[:3]:
                if mask.getbbox():
                    check(ImageStat.Stat(channel, mask=mask).extrema[0][0] == 255,
                          f"{label}/{density}: visible monochrome pixels are not pure white.")
    print(f"Checked {label}: {entry['name']}")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("apk")
    args = parser.parse_args()
    tool = aapt_path()
    table = resources_dump(run(tool, "dump", "resources", args.apk))
    manifest = run(tool, "dump", "xmltree", "--file", "AndroidManifest.xml", args.apk)
    icon_id, round_id = attr_ref(manifest, ICON), attr_ref(manifest, ROUND)
    check(icon_id is not None, "Manifest application has no android:icon.")
    check(round_id is not None, "Manifest application has no android:roundIcon.")

    for label, rid in (("icon", icon_id), ("roundIcon", round_id)):
        if not rid:
            continue
        entry = table.get(rid)
        if not check(entry is not None, f"{label}: {rid} missing from resource table."):
            continue
        files = [(config, path, typ) for config, kind, path, typ in entry["entries"] if kind == "file"]
        adaptive = [path for config, path, typ in files if typ.upper() == "XML"]
        legacy = {config for config, path, typ in files if typ.upper() == "PNG" and config in DENSITIES}
        check(bool(adaptive), f"{label}: no compiled adaptive-icon XML found.")
        check(set(DENSITIES) <= legacy, f"{label}: missing legacy PNG densities {sorted(set(DENSITIES)-legacy)}.")
        if not adaptive:
            continue
        tree = run(tool, "dump", "xmltree", "--file", adaptive[0], args.apk)
        check("adaptive-icon" in tree, f"{label}: {adaptive[0]} is not adaptive-icon XML.")
        layers = layer_refs(tree)
        for name in ("background", "foreground", "monochrome"):
            check(name in layers, f"{label}: adaptive icon is missing {name} layer.")
        if label == "icon":
            check_png_resource(args.apk, table, layers.get("foreground"), "foreground")
            check_png_resource(args.apk, table, layers.get("monochrome"), "monochrome", True)
            bg = table.get(layers.get("background"))
            check(bg is not None, "Adaptive background resource is missing.")
            if bg:
                values = [v for c, k, v, t in bg["entries"] if k == "value"]
                check(bool(values), "Adaptive background is not a compiled color value.")
        for density, path, typ in files:
            if typ.upper() == "PNG" and density in DENSITIES:
                try:
                    im = load_png(args.apk, path)
                    size = round(48 * DENSITIES[density])
                    check(im.size == (size, size), f"{label}/{density}: legacy icon size {im.size}, expected {size}.")
                    check(im.getpixel((size//2,size//2))[3] == 255, f"{label}/{density}: legacy icon center is transparent.")
                    if label == "roundIcon":
                        check(im.getpixel((0,0))[3] == 0, f"{label}/{density}: round legacy corner is not transparent.")
                except Exception as exc:
                    check(False, f"{label}/{density}: cannot inspect legacy PNG: {exc}")
        print(f"Adaptive {label} points to {adaptive[0]}")

    if errors:
        raise SystemExit(f"{len(errors)} launcher icon validation error(s).")
    print("Compiled APK launcher icons verified successfully.")

if __name__ == "__main__":
    main()
