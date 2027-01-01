#!/usr/bin/env python3
"""Materialize exactly the typechecked source-only overlay from frozen repo
owner files, into NEW scratch only. No source owner edit or product grant."""
from pathlib import Path
import hashlib,sys
assert len(sys.argv)==3,"frozen repository root, NEW scratch overlay"
repo,out=map(Path,sys.argv[1:]);here=Path(__file__).resolve().parent
solo=repo/'native/ios/solo'
pins={
"city-reef-sky-palm-parked-source/downstream-overlay/CityPracticeStage.swift":"9fa766726cadd03fa7ecb0ac3b5357d8806f8142cd262a7b4a5f14e0ef781255",
"city-reef-boundary-source/overlay/CityAsterionSourcePalette.swift":"af2126ba159a8d5e1c3894f1241302a68805a747049a8d15beca86d5346a1f25",
"city-reef-boundary-source/overlay/CityStockTerrainContract.swift":"0b5fb2621b81c6ff29110aa5924ba3c66c0a2867e76b9795657399888c3fe278",
"city-reef-sky-palm-parked-source/downstream-overlay/CityAdvancedPalmPacket.swift":"43ce4283b66c4b0aba59707f5e39935e3ebefe05691e23d9a6c1130eae3eb8f8",
"city-reef-sky-palm-parked-source/parked-reef/CityParkedReefUniformWords.swift":"8ba1607c0e76b8bf69bf36c3d071ae82c4f6c3b189d0ff236066774ab132ba90",
"city-reef-sky-palm-parked-source/parked-reef/CityParkedReefSourcePacket.swift":"ae3f94d426784fa4709db029f2701e890315b076cba6a7f03a1c0f11a59a79f9",
"city-reef-sky-palm-parked-source/CityAdvancedSkyGeometry.swift":"2c23fa896dc7f995ab5b8ece82561637197f5888cda540edc2eff8cfa6e15d57",
"city-reef-boundary-source/overlay/CityReefBoundary.swift":"ab477e99b0d728977906e8a5daa8e3bca89bc2575e5502d2414ba0b21651359a",
"city-reef-whale-source/CityReefWhaleSource.swift":"4bdfb411e17a9ead7d023463236d56843d8764b5b991b0ec835c9938c3e3aaa1",
"city-reef-whale-source/CityReefWhaleDrawPlan.swift":"e6fd6182aa0044734894c5f6648c73cea6810146f642f5bc0c09df740e25d5b4",
"city-reef-wraith-source/overlay/CityReefWraith.swift":"99b8f3988cd2f8d01f91c24b380f5c10d4dff3498f75c52cd831a695536e2846"
}
ours={"CityReefSourceOrderPlan.swift":"57d5c74f11241ebb6441193ed9951c37e5b3063bb53c6fd76befc2fd7617a225",
"CityObserved91ReefCompositionSource.swift":"84d19ea8ab6da934dabdc33a6e8c7fe488c5f8a0d63939e07101e92937077a00",
"TypecheckOnlyStageChecks.swift":"0c9a024c8dfac168a352ea47297f49b2e0ca72a4e451239191cf7d289f8ff1d6"}
def sealed(path,expected):
 d=path.read_bytes();assert hashlib.sha256(d).hexdigest()==expected,path;return d
# Fail before creating output if any owner revision drifted.
files={Path(k).name:sealed(solo/k,v) for k,v in pins.items()}
for k,v in ours.items():files["StageChecks.swift" if k=="TypecheckOnlyStageChecks.swift" else k]=sealed(here/k,v)
assert len(files)==14
out.mkdir(parents=True,exist_ok=False)
for k,d in files.items():(out/k).write_bytes(d)
print("REEF_COMPOSITION_FROZEN_OVERLAY_PASS leaves=14 typecheckOnly=true product=false")
