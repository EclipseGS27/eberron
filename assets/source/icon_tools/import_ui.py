"""Import the painted icon masters and the UI pack into runtime WebP.

Usage: python3 -I import_ui.py <icon_masters_dir>[,<override_dir>...] <ui_pack_root> <repo_root>
- Icons: every *.png master -> assets/icons/painted/<id>.webp at 256 px (later dirs override earlier ones).
- UI: <ui_pack_root>/assets/ui/**/<name>.png (not *_1x) -> assets/ui/**/<name>.webp; full-screen
  backgrounds are scaled to 2560 wide. Cursors stay PNG (browsers need PNG/CUR for CSS cursors) at 1x.
"""
import sys, pathlib, shutil
from PIL import Image

icon_dirs = [pathlib.Path(p) for p in sys.argv[1].split(',')]
ui_root, repo = pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])

masters = {}
for d in icon_dirs:
    for f in d.glob('*.png'):
        masters[f.stem] = f
out = repo / 'assets/icons/painted'
shutil.rmtree(out, ignore_errors=True)
out.mkdir(parents=True)
for stem, f in sorted(masters.items()):
    Image.open(f).convert('RGB').resize((256, 256), Image.LANCZOS).save(out / f'{stem}.webp', 'WEBP', quality=88, method=6)
print(len(masters), 'icons')

src = ui_root / 'assets/ui'
dst = repo / 'assets/ui'
shutil.rmtree(dst, ignore_errors=True)
n = 0
for f in sorted(src.rglob('*.png')):
    rel = f.relative_to(src)
    if f.stem.endswith('_1x') or rel.parts[0] == 'cursor':
        continue
    im = Image.open(f)
    (dst / rel.parent).mkdir(parents=True, exist_ok=True)
    if im.width >= 3000:
        im = im.convert('RGB')
        im = im.resize((2560, round(im.height * 2560 / im.width)), Image.LANCZOS)
        im.save(dst / rel.with_suffix('.webp'), 'WEBP', quality=82, method=6)
    else:
        im.convert('RGBA').save(dst / rel.with_suffix('.webp'), 'WEBP', quality=92, method=6, exact=True)
    n += 1
(dst / 'cursor').mkdir(parents=True, exist_ok=True)
for f in sorted((src / 'cursor').glob('*_1x.png')):
    shutil.copy(f, dst / 'cursor' / f.name.replace('_1x', ''))
    n += 1
(dst / 'manifest').mkdir(exist_ok=True)
shutil.copy(src / 'manifest/ui_asset_manifest.csv', dst / 'manifest/ui_asset_manifest.csv')
print(n, 'ui files')
