#!/usr/bin/env python3
"""Real composed CPU resource admission and deliberate consumption mutants."""
from pathlib import Path
import importlib.util
import os
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
LAB = HERE.parents[1]
WORLD = LAB / "world"
TERRAIN = LAB / "frame/terrain"
MESH = WORLD / "vehicle-traffic-mesh-qualification"
sys.dont_write_bytecode = True


def sources():
    spec = importlib.util.spec_from_file_location("mesh", MESH / "verify-mesh.py")
    mesh = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mesh)
    return mesh.sources()[:-1] + [
        WORLD / "vehicle-street-visual-qualification/CityStreetVisualQualification.swift",
        WORLD / "vehicle-street-mesh-qualification/CityStreetMeshPack.swift",
        WORLD / "street-advert-texture/CityStreetAdvertAtlas.swift",
        TERRAIN / "visual-context-selection/CityTerrainVisualSelection.swift",
        TERRAIN / "visual-context-resource/CityTerrainVisualResource.swift",
    ]


def main():
    if len(sys.argv) != 2:
        raise ValueError("provide exact CityComposedVisualAssetsV1 root")
    bundle = Path(sys.argv[1]).absolute()
    subprocess.run([sys.executable, HERE / "stage_visual_assets.py", "verify", bundle], check=True)
    src = HERE / "CityComposedVisualResources.swift"
    files = sources()
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        swiftc = os.environ.get("SWIFTC", "swiftc")
        subprocess.run([swiftc, "--version"], check=True)
        exe = tmp / "checks"
        def compile_one(owner):
            subprocess.run([swiftc, "-O", "-whole-module-optimization", "-swift-version", "5", "-parse-as-library",
                            "-module-cache-path", tmp / "cache", *files, owner, HERE / "ComposedVisualChecks.swift", "-o", exe], check=True)
        compile_one(src)
        subprocess.run([exe, bundle], check=True)
        code = src.read_text()
        mutants = [
            # Keep all independent original source readers intact.
            ("skipLegacySeal", 'for path in unused.sorted() { _ = try read(path, verifyHere: true) }',
             'for path in unused.sorted() { _ = try read(path) }', "accepted corrupt CityPracticeAssets/world/PalmPlacements.json"),
            ("ignoreExtra", 'guard missing.remove(name) != nil else { throw Failure.layout(name) }',
             '_ = missing.remove(name)', "accepted extra package entry"),
        ]
        for label, old, new, marker in mutants:
            if code.count(old) != 1:
                raise ValueError("mutant target drift: " + label)
            variant = tmp / (label + ".swift")
            variant.write_text(code.replace(old, new))
            compile_one(variant)
            result = subprocess.run([exe, bundle], capture_output=True, text=True)
            if result.returncode != 1 or ("CITY_COMPOSED_VISUAL_FAIL: " + marker) not in result.stderr:
                raise ValueError("wrong mutant failure: " + label + result.stdout + result.stderr)
            print("CITY_COMPOSED_VISUAL_MUTANT_RED", label, marker, flush=True)


if __name__ == "__main__":
    main()
