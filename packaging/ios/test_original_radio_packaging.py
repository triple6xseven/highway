"""Path-only radio allowlist controls. Fixtures are inert sentinel bytes, NOT audio."""
import tempfile
import unittest
from pathlib import Path
from verify_ipa import source_files, RADIO_ORIGINAL_MP3
class OriginalRadioPackagingTests(unittest.TestCase):
    def fixture(self,root):
        for name in {'index.html','device-lab.html','sw.js','road.wasm','radio.wasm'}|RADIO_ORIGINAL_MP3:
            p=root/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(name.encode())
        return root
    def test_exact_packaged_track_paths_and_bytes(self):
        with tempfile.TemporaryDirectory() as d:
            root=self.fixture(Path(d));files=source_files(root)
            self.assertEqual(len([p for p in files if p.endswith('.mp3')]),4)
            self.assertEqual({name:files[name] for name in RADIO_ORIGINAL_MP3},{name:name.encode() for name in RADIO_ORIGINAL_MP3})
    def test_unknown_mp3_anywhere_rejected(self):
        for name in ['foreign.mp3','radio-original/unknown.mp3','another/ion-oversteer.mp3','radio-original/nested/blacktop-arc.mp3']:
            with self.subTest(name=name),tempfile.TemporaryDirectory() as d:
                root=self.fixture(Path(d));p=root/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b'Not audio')
                with self.assertRaisesRegex(ValueError,'Unexpected source web extension'):source_files(root)
    def test_missing_expected_and_symlink_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            root=self.fixture(Path(d));p=root/'radio-original/ion-oversteer.mp3';p.unlink()
            with self.assertRaisesRegex(ValueError,'Incomplete original radio assets'):source_files(root)
            p.symlink_to(root/'index.html')
            with self.assertRaisesRegex(ValueError,'Source symlink'):source_files(root)
