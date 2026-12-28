"""Exercise both actual archive validation contracts using synthetic ZIPs.

No Xcode build, icon compilation, signing or device installation is simulated
as success: only the real inline IPA gate in the build script is executed.
"""
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile
import unittest
import zipfile


TOOLS = Path(__file__).resolve().parent
LICENSE = TOOLS.parent / "core/physics/math/V8-LICENSE.txt"
SOURCE = "a" * 40
ROOT = "Payload/HighwayNative.app/"


class IntegratedPackageContract(unittest.TestCase):
    def test_exact_icon_license_and_stamp_are_simultaneously_required(self):
        script = (TOOLS / "build_restricted_practice.sh").read_text()
        validator = script.split("<<'PYZIP'\n", 1)[1].split("\nPYZIP", 1)[0]
        files = {
            name: b"synthetic fixture"
            for name in (
                "HighwayNative", "default.metallib", "Slice.json", "Kaido.json",
                "ZxcSlice.json", "ZxcMobile.json", "ZxcMobile.materials.json",
                "CanyonScenery.json", "CanyonScenery.bin",
                "CanyonFullScenery.json", "CanyonFullScenery.bin",
            )
        }
        files["Assets.car"] = b"fixture" * 20
        files["V8-LICENSE.txt"] = LICENSE.read_bytes()

        def run(folder, mode):
            bundle = {
                "CFBundleIdentifier": "io.github.triple6xseven.highway.nativeprototype",
                "HighwayNativeSourceRevision": SOURCE,
                "CFBundleIcons": {"CFBundlePrimaryIcon": {"CFBundleIconName": "AppIcon"}},
                "MinimumOSVersion": "16.0",
                "UISupportedInterfaceOrientations": [
                    "UIInterfaceOrientationLandscapeLeft", "UIInterfaceOrientationLandscapeRight",
                ],
            }
            candidate = dict(files)
            if mode == "missing license":
                candidate.pop("V8-LICENSE.txt")
            elif mode == "altered license":
                candidate["V8-LICENSE.txt"] = b"altered"
            elif mode == "missing catalog":
                candidate.pop("Assets.car")
            elif mode == "short catalog":
                candidate["Assets.car"] = b"short"
            elif mode == "wrong primary icon":
                bundle["CFBundleIcons"]["CFBundlePrimaryIcon"]["CFBundleIconName"] = "Other"
            elif mode == "wrong source stamp":
                bundle["HighwayNativeSourceRevision"] = "b" * 40
            candidate["Info.plist"] = plistlib.dumps(bundle)
            ipa = folder / (mode + ".ipa")
            with zipfile.ZipFile(ipa, "w") as archive:
                for name, value in candidate.items():
                    archive.writestr(ROOT + name, value)
            return subprocess.run(
                [sys.executable, "-c", validator, str(ipa), SOURCE, str(LICENSE)],
                check=False, capture_output=True, text=True,
            )

        with tempfile.TemporaryDirectory() as work:
            folder = Path(work)
            exact = run(folder, "exact")
            self.assertEqual(exact.returncode, 0, exact.stderr)
            for mode in (
                "missing license", "altered license", "missing catalog", "short catalog",
                "wrong primary icon", "wrong source stamp",
            ):
                with self.subTest(mode=mode):
                    self.assertNotEqual(run(folder, mode).returncode, 0)


if __name__ == "__main__":
    unittest.main()
