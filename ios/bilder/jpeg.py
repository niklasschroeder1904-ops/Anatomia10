#!/usr/bin/env python3
"""jpeg.py <finished PNGs> <out> : the pictures as Apple takes them - JPEG without transparency, in exactly the right size."""
import glob, os, sys
from PIL import Image

SIZE = {"iphone": (1320, 2868), "ipad": (2064, 2752)}
src, out = sys.argv[1], sys.argv[2]
n = 0
for f in sorted(glob.glob(src + "/*/*/*.png")):
    lang, device, name = f.split(os.sep)[-3:]
    im = Image.open(f).convert("RGB")
    assert im.size == SIZE[device], (f, im.size)
    os.makedirs("%s/%s/%s" % (out, lang, device), exist_ok=True)
    im.save("%s/%s/%s/%s.jpg" % (out, lang, device, name[:-4]), "JPEG", quality=92, subsampling=0, optimize=True, progressive=False)
    n += 1
print(n, "Bilder in", out)
