#!/usr/bin/env python3
"""Hermetic tests for the trusted Linux publisher; no GitHub writes or Xcode claim."""
import importlib.util
import json
from pathlib import Path
import plistlib
import struct
import tempfile
import unittest
from unittest import mock
import zipfile

SPEC = importlib.util.spec_from_file_location(
    "publisher", Path(__file__).resolve().parents[1] / "scripts/publish-native-ios.py"
)
P = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(P)


class PublicationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.directory = Path(self.tmp.name) / "downloads" / "ios"
        self.directory.mkdir(parents=True)
        self.artifact = Path(self.tmp.name) / "artifact"
        self.artifact.mkdir()
        self.previous = "1" * 40
        self.source = "2" * 40
        self.old = "Highway-Native-Lab-ZXC-Canyon-old-unsigned.ipa"
        self.bundled = "Highway-Afterglow-WKWebView-latest-unsigned.ipa"
        self.prior_digest = P.digest(b"previous")
        for name, blob in ((self.old, b"previous"), (P.ALIAS, b"previous"), (self.bundled, b"full game")):
            (self.directory / name).write_bytes(blob)
        self.index = P.TABLE_HEADER + f"| [Recorded]({self.old}) | Native source `{self.previous}` |\n"
        (self.directory / "README.md").write_text(self.index)
        (self.directory / P.SUMS).write_text(
            f"{self.prior_digest}  {self.old}\n{self.prior_digest}  {P.ALIAS}\n"
            f"{P.digest(b'full game')}  {self.bundled}\n"
        )
        self.package()

    def package(self, *, id=P.BUNDLE_ID, platform=2, minimum=P.MIN_IOS, missing=None,
                extra=None, cpu=0x0100000C, stamp=True, stamp_value=None, icon=True, icon_name="AppIcon"):
        info = {
            "CFBundleIdentifier": id, "MinimumOSVersion": minimum,
            "CFBundleExecutable": "HighwayNative", "CFBundleSupportedPlatforms": ["iPhoneOS"],
            "CFBundlePackageType": "APPL", "UIDeviceFamily": [1], "CFBundleVersion": "1",
            "CFBundleShortVersionString": "0.1.0", "UISupportedInterfaceOrientations": [
                "UIInterfaceOrientationLandscapeLeft", "UIInterfaceOrientationLandscapeRight"
            ],
        }
        if icon:
            info["CFBundleIcons"] = {"CFBundlePrimaryIcon": {"CFBundleIconName": icon_name, "CFBundleIconFiles": ["AppIcon60x60"]}}
        if stamp:
            info["HighwayNativeSourceRevision"] = self.source if stamp_value is None else stamp_value
        macho = struct.pack("<8I", 0xFEEDFACF, cpu, 0, 2, 1, 24, 0, 0)
        macho += struct.pack("<6I", 0x32, 24, platform, 0x00100000, 0x00120000, 0)
        path = self.artifact / P.ARTIFACT
        with zipfile.ZipFile(path, "w") as archive:
            for name in P.RESOURCES:
                if name != missing:
                    body = plistlib.dumps(info) if name == "Info.plist" else macho if name == "HighwayNative" else b"fixture" * 16 if name == "Assets.car" else b"fixture"
                    archive.writestr(P.APP + name, body)
            if extra:
                archive.writestr(extra, b"unexpected")
        self.producer_digest = P.digest(path.read_bytes())
        (self.artifact / "SHA256.txt").write_text(f"{self.producer_digest}  {P.ARTIFACT}\n")
        (self.artifact / "source-revision.txt").write_text(self.source + "\n")

    def prepare(self, **overrides):
        args = dict(directory=self.directory, artifact=self.artifact, source=self.source,
                    previous=self.previous, source_ref="refs/heads/dot/ios-fixture", prior_digest=self.prior_digest,
                    producer_digest=self.producer_digest, run_id="123", attempt="1")
        return P.prepare(**(args | overrides))

    def before(self):
        return {file.name: file.read_bytes() for file in self.directory.iterdir()}

    def rejected(self, **kwargs):
        snapshot = self.before()
        with self.assertRaises((ValueError, KeyError)):
            self.prepare(**kwargs)
        self.assertEqual(self.before(), snapshot, "Refusal mutated download files")

    def test_promote_preserves_old_and_bundled_and_exact_retry(self):
        manifest = self.prepare()
        new = self.directory / manifest["versioned_file"]
        self.assertEqual(new.read_bytes(), (self.artifact / P.ARTIFACT).read_bytes())
        self.assertEqual(new.read_bytes(), (self.directory / P.ALIAS).read_bytes())
        self.assertEqual((self.directory / self.old).read_bytes(), b"previous")
        self.assertEqual((self.directory / self.bundled).read_bytes(), b"full game")
        self.assertEqual(P.parse_sums((self.directory / P.SUMS).read_text())[self.bundled], P.digest(b"full game"))
        self.assertIn(self.index.splitlines()[-1], (self.directory / "README.md").read_text())
        self.assertEqual(json.loads((self.directory / P.MANIFEST).read_bytes()), manifest)
        snapshot = self.before()
        self.assertEqual(self.prepare(attempt="2"), manifest)  # same run, public-verification retry
        self.assertEqual(self.before(), snapshot)
        self.rejected(run_id="999")  # a different run cannot overwrite the same release
        self.rejected(previous="3" * 40)  # wrong prior identity even with matching source

    def test_next_good_promotion_uses_manifest_and_keeps_version(self):
        first = self.prepare()
        old_bytes = (self.directory / first["versioned_file"]).read_bytes()
        self.previous, self.prior_digest = self.source, self.producer_digest
        self.source = "3" * 40
        self.package()
        # Identical synthetic bytes from two commits still get distinct immutable names.
        second = self.prepare(run_id="124")
        self.assertNotEqual(second["versioned_file"], first["versioned_file"])
        self.assertEqual((self.directory / first["versioned_file"]).read_bytes(), old_bytes)
        self.assertEqual(self.prepare(run_id="124", attempt="2"), second)

    def test_wrong_prior_identity_and_producer_authorship(self):
        self.rejected(prior_digest="e" * 64)
        self.rejected(previous="3" * 40)
        self.rejected(producer_digest="a" * 64)
        (self.artifact / "source-revision.txt").write_text("f" * 40 + "\n")
        self.rejected()

    def test_diagnostics_source_stamp_required_and_exact(self):
        for mutation in ({"stamp": False}, {"stamp_value": "f" * 40}, {"stamp_value": "unknown"}):
            with self.subTest(mutation=mutation):
                self.package(**mutation)
                self.rejected()
        self.package()
        manifest = self.prepare()
        self.assertEqual(manifest["build"]["HighwayNativeSourceRevision"], self.source)

    def test_compiled_app_icon_required_before_promotion(self):
        for mutation in ({"icon": False}, {"icon_name": "Wrong"}, {"missing": "Assets.car"}):
            with self.subTest(mutation=mutation):
                self.package(**mutation)
                self.rejected()
        self.package()
        manifest = self.prepare()
        self.assertEqual(manifest["build"]["CFBundleIconName"], "AppIcon")
        self.assertEqual(manifest["build"]["AppIconAssetsSHA256"], P.digest(b"fixture" * 16))

    def test_bad_package_never_changes_alias(self):
        for mutation in (
            {"id": "io.github.triple6xseven.highway"}, {"minimum": "18.0"},
            {"platform": 7}, {"cpu": 7}, {"missing": "CanyonFullScenery.bin"},
            {"extra": "Payload/HighwayNative.app/embedded.mobileprovision"},
            {"extra": "Payload/HighwayNative.app/../../outside"}, {"extra": P.APP + "index.html"},
        ):
            with self.subTest(mutation=mutation):
                self.package(**mutation)
                self.rejected()

    def test_immutable_path_and_existing_alias_corruption(self):
        versioned = f"Highway-Native-Lab-Practice-{self.source}-unsigned.ipa"
        (self.directory / versioned).write_bytes(b"do not replace")
        self.rejected()
        (self.directory / versioned).unlink()
        (self.directory / P.ALIAS).write_bytes(b"corrupt")
        self.rejected()

    def test_public_verification_requires_real_alias_and_all_receipts(self):
        manifest = self.prepare()
        with mock.patch.object(P, "fetch", side_effect=lambda name, limit: (self.directory / name).read_bytes()):
            P.verify_public(manifest)
        with mock.patch.object(P.time, "sleep"), mock.patch.object(
            P, "fetch", side_effect=lambda name, limit: b"old cache" if name == P.ALIAS else (self.directory / name).read_bytes()
        ), mock.patch("builtins.print"):
            with self.assertRaisesRegex(ValueError, "Public latest alias mismatch"):
                P.verify_public(manifest)


if __name__ == "__main__":
    unittest.main()
