#!/usr/bin/env python3
"""Titelbild für ein Ortsprofil erzeugen: schneidet ein Bild auf die richtigen Größen und setzt Name und Ort hinein.
Aufruf:  python3 tools/title_image.py <ID> <Bilddatei> "<Name>" "<Ort · Region · Land>"
Ergebnis: src/photos/<ID>.jpg (1600x900), <ID>-card.jpg (900x675), <ID>-sm.jpg (320x320)
Benötigt: pip install pillow numpy"""
import sys, os, glob
import numpy as np
from PIL import Image, ImageOps, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def font(weight, size):
    for pat in (f"/usr/share/fonts/**/Inter-{weight}.otf", f"/usr/share/fonts/**/Inter-{weight}.ttf", "/usr/share/fonts/**/DejaVuSans-Bold.ttf"):
        hit = glob.glob(pat, recursive=True)
        if hit: return ImageFont.truetype(hit[0], size)
    return ImageFont.load_default(size)
def label(im, name, sub):
    w, h = im.size; a = np.asarray(im).astype(np.float32)
    g = np.clip((np.arange(h) - h * 0.5) / (h * 0.5), 0, 1) ** 1.6 * 0.72
    im = Image.fromarray((a * (1 - g)[:, None, None]).astype(np.uint8)); d = ImageDraw.Draw(im)
    size = int(h * 0.088); f = font("ExtraBold", size)
    while d.textlength(name, font=f) > w * 0.86: size -= 2; f = font("ExtraBold", size)
    fs = font("SemiBold", int(h * 0.04)); pad = int(w * 0.05)
    top = h - pad - int(h * 0.11) - size
    d.rectangle([pad, top, pad + int(w * 0.05), top + max(4, h // 150)], fill=(255, 90, 95))
    d.text((pad, h - pad - int(h * 0.055) - size), name, font=f, fill="white")
    d.text((pad, h - pad - int(h * 0.04)), sub, font=fs, fill="white")
    return im
if __name__ == "__main__":
    pid, src, name, sub = sys.argv[1:5]
    out = os.path.join(ROOT, "src", "photos"); os.makedirs(out, exist_ok=True)
    g = ImageOps.fit(ImageOps.exif_transpose(Image.open(src)).convert("RGB"), (1600, 900), Image.LANCZOS)
    label(g, name, sub).save(f"{out}/{pid}.jpg", quality=82, progressive=True)
    label(ImageOps.fit(g, (900, 675), Image.LANCZOS), name, sub).save(f"{out}/{pid}-card.jpg", quality=80, progressive=True)
    ImageOps.fit(g, (320, 320), Image.LANCZOS).save(f"{out}/{pid}-sm.jpg", quality=80)
    print("ok", pid)
