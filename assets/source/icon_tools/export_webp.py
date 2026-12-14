"""Export painted icon masters (1024 PNG) to runtime WebP sizes.
Usage: python3 export_webp.py <masters_dir> <out_dir>   -> out_dir/128/*.webp, out_dir/64/*.webp"""
import sys, pathlib
from PIL import Image
src, dst = map(pathlib.Path, sys.argv[1:3])
for size in (128, 64):
    (dst/str(size)).mkdir(parents=True, exist_ok=True)
n=0
for f in sorted(src.glob("*.png")):
    im = Image.open(f).convert("RGB")
    for size in (128, 64):
        im.resize((size, size), Image.LANCZOS).save(dst/str(size)/(f.stem+".webp"), "WEBP", quality=88, method=6)
    n+=1
print(n, "icons exported")
