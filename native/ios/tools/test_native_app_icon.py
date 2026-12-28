#!/usr/bin/env python3
"""Host-side native-only app icon admission tests (no Apple SDK required)."""
from pathlib import Path
import shutil
import struct
import tempfile
import unittest
import zlib

import generate_project as project


CATALOG = 'platform/assets/NativeAppIcon.xcassets'
ICON = CATALOG + '/AppIcon.appiconset/AppIcon.png'


def chunk(kind, payload):
    return (struct.pack('>I', len(payload)) + kind + payload
            + struct.pack('>I', zlib.crc32(kind + payload)))


class NativeAppIconChecks(unittest.TestCase):
    def test_all_native_targets_register_the_asset_catalog(self):
        for practice, ui in [(False, False), (True, False), (True, True)]:
            with self.subTest(practice=practice, ui=ui):
                self.assertIn(CATALOG, project.resource_paths(practice))
                content = project.render(practice, ui)
                self.assertIn('lastKnownFileType = folder.assetcatalog;', content)
                self.assertEqual(content.count('ASSETCATALOG_COMPILER_APPICON_NAME = "AppIcon";'), 2)
                self.assertIn(project.ref('build:' + CATALOG), content)
                self.assertIn('io.github.triple6xseven.highway.nativeprototype', content)

    def test_icon_admission_rejects_missing_or_invalid_files(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            shutil.copytree(project.ROOT / CATALOG, root / CATALOG)
            path = root / ICON
            original = path.read_bytes()
            self.assertEqual(project.native_app_icon_path(root), CATALOG)
            path.unlink()
            with self.assertRaisesRegex(SystemExit, 'Native app icon'):
                project.native_app_icon_path(root)
            for title, invalid in {
                'truncated': original[:33],
                'wrong dimensions': original[:8] + chunk(b'IHDR', struct.pack('>IIBBBBB', 17, 1024, 8, 2, 0, 0, 0)) + original[33:],
                'alpha': original[:8] + chunk(b'IHDR', struct.pack('>IIBBBBB', 1024, 1024, 8, 6, 0, 0, 0)) + original[33:],
                'transparent RGB': original[:33] + chunk(b'tRNS', b'\x00' * 6) + original[33:],
                'corrupt CRC': original[:30] + bytes([original[30] ^ 8]) + original[31:],
                'missing image data': original[:33] + chunk(b'IEND', b''),
            }.items():
                with self.subTest(title=title):
                    path.write_bytes(invalid)
                    with self.assertRaisesRegex(SystemExit, 'Native app icon'):
                        project.native_app_icon_path(root)
            path.write_bytes(original)
            (path.parent / 'Contents.json').write_text('{"images": []}')
            with self.assertRaisesRegex(SystemExit, 'Native app icon'):
                project.native_app_icon_path(root)


if __name__ == '__main__':
    unittest.main()
