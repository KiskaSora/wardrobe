"""Exercise the actual installer Python block against isolated fake repositories."""
import contextlib
import hashlib
import io
import json
import os
from pathlib import Path
import tempfile
import textwrap
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = textwrap.dedent((ROOT / 'distribution/wardrobe-update.yml').read_text().split("python3 - <<'PY'\n", 1)[1].split("\n          PY", 1)[0])
MANIFEST = json.loads((ROOT / 'wardrobe-release.json').read_text())
NAMES = set(MANIFEST['files'])
def digest(data):
    return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\x00'+data).hexdigest()

class DistributionTest(unittest.TestCase):
    def execute(self, root, *, initialize=False, corrupt=False, extra=False, secret=False):
        blobs = {name: b'new code: '+name.encode() for name in NAMES}
        if secret:
            blobs['index.html'] += b' ghp_' + b'X'*36
        manifest = dict(MANIFEST, files={name:digest(data) for name,data in blobs.items()})
        if corrupt:
            manifest['files']['index.html'] = '0'*40
        if extra:
            manifest['files']['wardrobe.json'] = '0'*40
        def fetch(url, timeout=30):
            if url.endswith('/main/wardrobe-release.json'):
                return io.BytesIO(json.dumps(manifest).encode())
            return io.BytesIO(blobs[url.rsplit('/',1)[1]])
        cwd = Path.cwd()
        try:
            os.chdir(root)
            with patch('urllib.request.urlopen', fetch), patch.dict(os.environ, {'INIT_EMPTY':str(initialize).lower()}), contextlib.redirect_stdout(io.StringIO()):
                exec(compile(SCRIPT,'installer','exec'),{})
        finally:
            os.chdir(cwd)
    def test_existing_data_is_byte_identical(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            personal={'wardrobe.json':b'{"chars":[{"id":"friend"}],"cats":[],"items":[],"looks":[{"id":"personal"}]}\n','images/friend.png':b'personal image','thumbs/friend.webp':b'personal preview','wardrobe-thumbnails.js':b'personal map','settings.json':b'private settings'}
            for name,data in personal.items():
                p=root/name
                p.parent.mkdir(parents=True,exist_ok=True)
                p.write_bytes(data)
            self.execute(root)
            for name,data in personal.items():
                self.assertEqual((root/name).read_bytes(),data)
            self.assertEqual((root/'index.html').read_bytes(),b'new code: index.html')
    def test_blank_install_requires_permission(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            with self.assertRaises(SystemExit):
                self.execute(root)
            self.assertEqual(list(root.iterdir()),[])
            self.execute(root,initialize=True)
            data=json.loads((root/'wardrobe.json').read_text())
            self.assertEqual(data,{key:[] for key in ['chars','cats','items','looks','trash','drafts']})
    def test_invalid_packages_do_not_write(self):
        for option in ['corrupt','extra','secret']:
            with self.subTest(option=option), tempfile.TemporaryDirectory() as temp:
                root=Path(temp)
                (root/'wardrobe.json').write_bytes(b'personal catalog')
                with self.assertRaises(SystemExit):
                    self.execute(root,**{option:True})
                self.assertEqual(list(root.iterdir()),[root/'wardrobe.json'])
                self.assertEqual((root/'wardrobe.json').read_bytes(),b'personal catalog')
    def test_allowlist_is_code_only(self):
        self.assertEqual(len(NAMES),18)
        self.assertTrue(all(Path(n).parent==Path('.') and Path(n).suffix in {'.html','.css','.js'} for n in NAMES))
        self.assertNotIn('wardrobe-thumbnails.js',NAMES)

if __name__=='__main__':
    unittest.main()
