#!/usr/bin/env python3
"""Extract already-authenticated immutable donor leaves. No physical or draw permit."""
import hashlib,shutil,sys,zipfile
from pathlib import Path
src,donor,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert src.is_dir() and donor.is_file() and not out.exists()
def sha(b):return hashlib.sha256(b).hexdigest()
assert sha(donor.read_bytes())=="991117e4ddcbc87e34f6e465e39c82402d452822841e4a6cab466a88dbb6ed49"
shutil.copytree(src,out)
# Actual Xcode Metal 26 tool rejected -std=metal2.3 before shader compile
# (run 53078934457). Preserve frozen original recipes, but adapt only this
# scratch compiler invocation to the supported Metal 3.0 language standard.
# Use the same no-fast-math policy as qualified City product GPU probes.
for rel,h in [
    ("run-sky-apple-probe.sh","c95d34802ee587184c97013ab0c8b9537f9881fdd326d7ac96b437634bad98cf"),
    ("parked-reef/run-apple-probe.sh","5abe76c012fcdd9127370de19dc41d672a35d73e0bb3bb8c2fd09acc805eed3b"),
]:
    p=out/rel;data=p.read_bytes()
    assert sha(data)==h and data.count(b"-std=metal2.3")==2
    p.write_bytes(data.replace(b"-std=metal2.3",b"-std=metal3.0 -fno-fast-math"))

spec=(
("CityAdvancedSkyX33/SkyPositions.bin","fixtures/SkyPositions.bin",5940,"0d91b37d08d9551784bcd8e894b545f3170f4456a4b5036ed7275fb99a0117ab"),
("CityAdvancedSkyX33/SkyIndices.bin","fixtures/SkyIndices.bin",4992,"e8fbdc8efee93d554145c26f566b1644aba6eeb2025c670d8e5b0d6cca3865c3"),
("CityComposedVisualAssetsV1/CityPracticeAssets/textures/rough.bin","fixtures/Rough.bin",1048576,"23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3"),
("CityComposedVisualAssetsV1/CityPracticeAssets/textures/tideMap.bin","fixtures/Tide.bin",147456,"50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06"),
("CityPopulationAssetsV1/ParkedTraffic.native.bin","parked-reef/source/ParkedTraffic.native.bin",57181,"8a177794423acdd734d37be4207833069ba61d934d49fde99b09d0dfa59123e2"),
)
with zipfile.ZipFile(donor) as z:
    names=z.namelist()
    assert len(set(names))==len(names)
    for rel,target,n,h in spec:
        data=z.read("Payload/HighwayNative.app/"+rel)
        assert len(data)==n and sha(data)==h,rel
        p=out/target;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
assert sha((out/"captures/states.json").read_bytes())=="0077ed59a00d36e4f59c0be7ec8b6a0c87ec68e42e1225c955147cf46d101071"
assert sha((out/"parked-reef/source/source.json").read_bytes())=="494f69e07d0686996dbd34695b65bd6939af48f3fb8d95091fde146000aaa2f5"
print("REEF_APPLE_INPUTS_PASS donor54=true exactSharedLeaves=5 actualStageSkyPackets=35 controlledParkedPackets=36 product=false")
