"""Exact project membership without an accidental future network activation."""
import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

GEN = Path(__file__).resolve().parents[1] / 'generate_project.py'
spec = importlib.util.spec_from_file_location('legacy_native_project', GEN)
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)


class LegacyNetworkMembership(unittest.TestCase):
    def test_exact_existing_projects(self):
        for path, practice, ui in (
            (g.OUT, False, False),
            (g.PRACTICE_OUT, True, False),
            (g.PRACTICE_UI_OUT, True, True),
        ):
            with self.subTest(target=path.parent.name):
                self.assertEqual(g.render(practice, ui), path.read_text())
                self.assertEqual(
                    [p for p in g.source_paths(practice) if p.startswith('network/')],
                    ['network/RelayProtocol.swift'],
                )
        scheme = g.PRACTICE_UI_OUT.parent / 'xcshareddata/xcschemes/HighwayNativePracticeUITest.xcscheme'
        self.assertEqual(g.practice_ui_scheme(), scheme.read_text())

    def test_unqualified_sources_are_not_discovered(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            for rel in ('network/RelayProtocol.swift', 'network/Future.swift',
                        'network/crypto/NewCrypto.swift', 'network/transport/Relay.metal',
                        'network/city-pose/NewPose.swift', 'core/Retained.swift',
                        'renderer/Retained.metal', 'platform/Retained.swift',
                        'platform/stage/NewPractice.swift'):
                p = root / rel
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text('// test membership only\n')
            with patch.object(g, 'ROOT', root):
                self.assertEqual(g.source_paths(False), [
                    'core/Retained.swift', 'network/RelayProtocol.swift',
                    'platform/Retained.swift', 'renderer/Retained.metal',
                ])
                self.assertEqual(g.source_paths(True), [
                    'core/Retained.swift', 'network/RelayProtocol.swift',
                    'platform/Retained.swift', 'platform/stage/NewPractice.swift',
                    'renderer/Retained.metal',
                ])

    def test_missing_or_symlink_required_source_is_refused(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            with patch.object(g, 'ROOT', root):
                with self.assertRaisesRegex(SystemExit, 'Required legacy network source'):
                    g.source_paths()
                (root / 'network').mkdir()
                (root / 'elsewhere.swift').write_text('// not the admitted source')
                (root / 'network/RelayProtocol.swift').symlink_to(root / 'elsewhere.swift')
                with self.assertRaisesRegex(SystemExit, 'Required legacy network source'):
                    g.source_paths()


if __name__ == '__main__':
    unittest.main()
