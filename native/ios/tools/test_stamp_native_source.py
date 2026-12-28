"""Hermetic provenance tests; no Apple build or actual device claim."""
from pathlib import Path
import plistlib
import tempfile
import unittest
from stamp_native_source import stamp, KEY, BUNDLE_ID


class StampTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.p = Path(self.tmp.name) / 'Info.plist'
        self.source = 'a' * 40
        self.original = {'CFBundleIdentifier': BUNDLE_ID, 'CFBundleSupportedPlatforms': ['iPhoneOS'],
                         'MinimumOSVersion': '16.0', 'CFBundleShortVersionString': '0.1.0',
                         'ExistingValue': [1, 'retain']}

    def write(self, payload=None, fmt=plistlib.FMT_BINARY):
        self.p.write_bytes(plistlib.dumps(payload if payload is not None else self.original, fmt=fmt))
        return self.p.read_bytes()

    def test_exact_stamp_preserves_bundle_and_format(self):
        for fmt in (plistlib.FMT_BINARY, plistlib.FMT_XML):
            with self.subTest(fmt=fmt):
                original = self.write(fmt=fmt)
                self.assertNotIn(KEY, plistlib.loads(original))
                stamp(self.p, self.source)
                after = self.p.read_bytes()
                self.assertEqual(plistlib.loads(after), {**self.original, KEY: self.source})
                self.assertEqual(after.startswith(b'bplist00'), fmt == plistlib.FMT_BINARY)
                stamp(self.p, self.source)
                self.assertEqual(self.p.read_bytes(), after)

    def test_refuse_malformed_mismatch_and_wrong_bundle(self):
        for payload, source in ((self.original, 'a' * 39), (self.original, 'A' * 40),
              ({**self.original, KEY: 'b' * 40}, self.source),
              ({**self.original, 'CFBundleIdentifier': 'io.github.triple6xseven.highway'}, self.source),
              ({**self.original, 'CFBundleSupportedPlatforms': ['iPhoneSimulator']}, self.source)):
            with self.subTest(payload=payload, source=source):
                before = self.write(payload)
                with self.assertRaises(ValueError):
                    stamp(self.p, source)
                self.assertEqual(self.p.read_bytes(), before)

    def test_symlink_refusal(self):
        before = self.write()
        alias = self.p.with_name('alias.plist')
        alias.symlink_to(self.p)
        with self.assertRaises(ValueError):
            stamp(alias, self.source)
        self.assertEqual(self.p.read_bytes(), before)


if __name__ == '__main__':
    unittest.main()
