"""Actual OpenStep syntax + exact target graph semantic controls.
No fake Xcode result. Apple runner checks actual build separately.
"""
import copy
from pathlib import Path
import tempfile
import sys
sys.dont_write_bytecode=True
import project

def refuse(g,mutation,expected):
    bad=copy.deepcopy(g)
    mutation(bad)
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/"candidate.pbxproj";path.write_text(project.serialize(bad))
        try:project.validate_graph(path,g)
        except ValueError as e:
            project.need(str(e)==expected,"unexpected rejection reason "+str(e))
            return
        raise ValueError("unexpected project admission")

g=project.graph(project.manifest())
project.validate_graph(project.PBX,g)
expected="independent OpenStep parser did not reproduce exact target graph"
obj=lambda x,key: x["objects"][project.ident(key)]
for label,change in [
    ("duplicate-owner-source",lambda x:obj(x,"sources")["files"].append(obj(x,"sources")["files"][0])),
    ("extra-QA-main",lambda x:obj(x,"file/new/app/CityMetalProofApp.swift").update(path="../frame/x30-composition-qualification/PerspectiveSceneChecks.swift")),
    ("flattened-fixture",lambda x:obj(x,"file/resource/Generated").update(lastKnownFileType="folder.assetcatalog")),
    ("nested-library",lambda x:obj(x,"file/resource/GeneratedLibraries/Terrain.metallib").update(path="Generated/Terrain.metallib")),
    ("asset-omitted",lambda x:obj(x,"resources")["files"].pop(0)),
    ("simulator-added",lambda x:obj(x,"project/Debug")["buildSettings"].update(SUPPORTED_PLATFORMS="iphoneos iphonesimulator")),
    ("architecture-expanded",lambda x:obj(x,"target/Debug")["buildSettings"].update(ARCHS="arm64 x86_64")),
    ("automatic-signing",lambda x:obj(x,"target/Debug")["buildSettings"].update(CODE_SIGN_STYLE="Automatic")),
    ("release-optimization",lambda x:obj(x,"target/Debug")["buildSettings"].update(SWIFT_OPTIMIZATION_LEVEL="-O")),
    ("incremental-build",lambda x:obj(x,"target/Debug")["buildSettings"].update(SWIFT_COMPILATION_MODE="singlefile")),
    ("install-enabled",lambda x:obj(x,"target/Debug")["buildSettings"].update(SKIP_INSTALL="NO")),
    ("shared-stage-enabled",lambda x:obj(x,"target/Debug")["buildSettings"].update(SWIFT_ACTIVE_COMPILATION_CONDITIONS=project.FLAGS+" HIGHWAY_CITY_STAGE_METAL")),
]:
    refuse(g,change,expected)
    print("X31_PROJECT_CONTROL_REJECTED",label)
print("X31_PROJECT_CONTROLS_OK 12 independently parsed structural mutants")
