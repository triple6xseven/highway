#!/usr/bin/env python3
"""Real generated source package layout and corruption controls."""
import importlib.util
from pathlib import Path
import shutil
import sys
import tempfile

package = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("prepare_city_assets", package / "prepare_city_assets.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
source = Path(sys.argv[1]).resolve()
assert module.verify(source) == 5719139
negative = 0

def test(label, mutate):
    global negative
    with tempfile.TemporaryDirectory(prefix="city-package-negative-") as temp:
        dest = Path(temp) / "CityPracticeAssets"
        shutil.copytree(source, dest)
        mutate(dest)
        try:
            module.verify(dest)
        except (ValueError, FileNotFoundError) as error:
            print("CITY_PACKAGE_NEGATIVE_PASS", label, str(error))
            negative += 1
        else:
            raise AssertionError("unexpected accepted " + label)

def flip(path):
    data = bytearray(path.read_bytes()); data[len(data)//2] ^= 0x80; path.write_bytes(data)

def flatten(root):
    palm = root / "city/foliage/palm.native.bin"
    palm.rename(root / "palm.native.bin")

def symlink(root):
    path = root / "textures/rough.bin"; path.unlink()
    path.symlink_to(source / "textures/rough.bin")

test("wrong palm nesting", flatten)
test("same length world edit", lambda root: flip(root / "world/HeliosOrbitalTiles.json"))
test("same length texture edit", lambda root: flip(root / "textures/cityInk.bin"))
test("same length shader edit", lambda root: flip(root / "terrain/TerrainFragment.glsl"))
test("truncated texture", lambda root: (root / "textures/tideMap.bin").write_bytes(b""))
test("extra file", lambda root: (root / "source-probes.json").write_text("{}"))
test("extra directory", lambda root: (root / "unneeded").mkdir())
test("symlink to authentic texture", symlink)
try:
    module.prepare(source)
except ValueError:
    negative += 1
else:
    raise AssertionError("overwrote existing output")
assert negative == 9
assert module.verify(source) == 5719139
print("CITY_PACKAGE_CONTROLS_PASS negative=9 original package unchanged")
