import plistlib
from pathlib import Path
import struct
import tempfile
import unittest
import zlib
from verify_native_icon_bundle import verify, BUNDLE


class BundleIconTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.app = Path(self.tmp.name)
        self.primary = {'CFBundleIconName': 'AppIcon', 'CFBundleIconFiles': ['AppIcon60x60']}
        self.plist()
        (self.app / 'Assets.car').write_bytes(b'asset' * 40)

    def plist(self):
        (self.app / 'Info.plist').write_bytes(plistlib.dumps({'CFBundleIdentifier': BUNDLE,
            'CFBundleIcons': {'CFBundlePrimaryIcon': self.primary}}))

    def png(self, size):
        def chunk(kind, raw):
            return struct.pack('>I', len(raw)) + kind + raw + struct.pack('>I', zlib.crc32(kind + raw))
        header = struct.pack('>II5B', size, size, 8, 2, 0, 0, 0)
        data = zlib.compress((b'\0' + bytes([1, 2, 3]) * size) * size)
        (self.app / 'AppIcon60x60@2x.png').write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', data) + chunk(b'IEND', b''))

    def test_device_png_and_catalog_only(self):
        self.png(120)
        self.assertEqual(verify(self.app), [(120,120)])
        (self.app / 'AppIcon60x60@2x.png').unlink()
        self.assertEqual(verify(self.app, lambda _: [{'Name': 'AppIcon', 'PixelWidth': 1024, 'PixelHeight':1024}]), [])
        self.primary["CFBundleIconFiles"] = ["AppIcon"]; self.plist()
        self.assertEqual(verify(self.app, lambda _: [{"Name": "AppIcon", "PixelWidth": 1024, "PixelHeight": 1024}]), [])

    def test_reject_blank_wrong_and_missing(self):
        with self.assertRaises(ValueError):
            verify(self.app, lambda _: [{'Name':'other','PixelWidth':1024,'PixelHeight':1024}])
        self.png(60)
        with self.assertRaises(ValueError):
            verify(self.app)
        self.png(120)
        icon = self.app / 'AppIcon60x60@2x.png'
        icon.write_bytes(icon.read_bytes()[:-12])
        with self.assertRaises(ValueError):
            verify(self.app)
        self.png(120)
        self.primary['CFBundleIconName'] = 'Wrong'; self.plist()
        with self.assertRaises(ValueError):
            verify(self.app)
        self.primary['CFBundleIconName'] = 'AppIcon'; self.plist()
        (self.app / 'Assets.car').unlink()
        with self.assertRaises(ValueError):
            verify(self.app)

if __name__ == '__main__': unittest.main()
