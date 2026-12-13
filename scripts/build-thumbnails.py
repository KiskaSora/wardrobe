from pathlib import Path
import json, hashlib
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
out = root / 'thumbs'
out.mkdir(exist_ok=True)
catalog = json.loads((root / 'wardrobe.json').read_text(encoding='utf-8'))
def strings(v):
    if isinstance(v, str):
        yield v
    elif isinstance(v, dict):
        for x in v.values():
            yield from strings(x)
    elif isinstance(v, list):
        for x in v:
            yield from strings(x)
paths = sorted({v for v in strings(catalog) if v.startswith('images/') and Path(v).suffix.lower() in {'.png','.jpg','.jpeg','.webp'} and Path(v).parent == Path('images')})
manifest = {}
for rel in paths:
    src = root / rel
    if not src.is_file():
        continue
    h = hashlib.sha256(src.read_bytes()).hexdigest()[:20]
    dest = out / (h + '.webp')
    if not dest.exists():
        try:
            with Image.open(src) as im:
                im = ImageOps.exif_transpose(im)
                im.thumbnail((560, 560), Image.Resampling.LANCZOS)
                im = im.convert('RGBA' if 'A' in im.getbands() or 'transparency' in im.info else 'RGB')
                im.save(dest, 'WEBP', quality=82, method=5)
        except (OSError, ValueError) as e:
            print(f'Skipped {rel}: {e}')
            continue
    manifest[rel] = dest.relative_to(root).as_posix()
used = set(manifest.values())
for f in out.glob('*.webp'):
    if f.relative_to(root).as_posix() not in used:
        f.unlink()
(root / 'wardrobe-thumbnails.js').write_text('/* Generated previews; originals stay untouched. */\nwindow.WardrobeThumbs='+json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
print(f'{len(manifest)} previews, {sum(f.stat().st_size for f in out.glob("*.webp")) / 1048576:.1f} MiB')
