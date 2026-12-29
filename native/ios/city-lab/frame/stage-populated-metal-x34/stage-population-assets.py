"""Reproduce the exact X34 population bundle from authenticated source leaves."""
import hashlib, json, shutil, sys, tarfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
def sha(data): return hashlib.sha256(data).hexdigest()
BUILDINGS={
"BuildingTiles.native.bin":(4063636,"57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585"),
"buildings.v1.json":(998240,"a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7"),
"stores.rgba8":(5592404,"18250d1ccc7fa9f7f4943bafd243294cf631ebd5d2d49873a7657990d2d9e93e"),
"passes.rgba8":(2228212,"8b128db1f0a664c0f94c352675b4a67bee77998a90ddf97fd12aeba16f4f0d9d"),
"facade.vertex.glsl":(960,"94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db"),
"facade.fragment.glsl":(16924,"a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7")}
SKYLINE={
"SkylinePlacements.bin":(37092,"4cce0de8d0fff7830d8ab74c355cc96a8b37003dec78c8c8f9ef1ab8c90f970a"),
"SkylinePositions.bin":(288,"684624d0687cbb7ce0a1119f1588586e3d1d758cf5bee26b78af640572a1e1bd"),
"SkylineNormals.bin":(288,"cf38d80691f04d52b9686807b830aec77584c7ecdc0ceed56144923548dd5593"),
"SkylineIndices.bin":(72,"7d2c65fffb490f18b89d5d949a36ac6fe37f052789bdc3ad49759abb3ecd0898")}
def checked(data,expect):
    if (len(data),sha(data))!=expect: raise ValueError("population payload drift")
    return data
def main(out):
    if out.exists() or out.is_symlink():raise ValueError("output must not exist")
    src=LAB/"world/city-buildings-visual-x34/assets/BuildingTiles.source.tar.gz"
    if sha(src.read_bytes())!="a1c9390eb17264de42cc0d2546c961a2595459db681166caaf68ba0c177562cc":raise ValueError("building archive drift")
    leaves={}
    with tarfile.open(src) as f:
        rows=f.getmembers()
        if len(rows)!=len(BUILDINGS) or {r.name for r in rows}!=set(BUILDINGS) or not all(r.isfile() and r.size==BUILDINGS[r.name][0] for r in rows):raise ValueError("invalid building archive")
        for r in rows:leaves["Buildings/"+r.name]=checked(f.extractfile(r).read(),BUILDINGS[r.name])
    for name,pin in SKYLINE.items():leaves["Skyline/"+name]=checked((LAB/"world/city-skyline-visual-x34/fixtures"/name).read_bytes(),pin)
    leaves["PalmCityPlacements.json"]=checked((LAB/"frame/advanced-palm-city-x34/fixtures/PalmCityPlacements.json").read_bytes(),(11140,"795192447cbd9afaa1459f9f7afc8c7c92dea34a9fa2d0e8f347ce4243bd0b1a"))
    leaves["ParkedTraffic.native.bin"]=checked((HERE/"ParkedTraffic.native.bin").read_bytes(),(57181,"8a177794423acdd734d37be4207833069ba61d934d49fde99b09d0dfa59123e2"))
    out.mkdir(parents=True)
    for name,data in leaves.items():
        path=out/name;path.parent.mkdir(exist_ok=True);path.write_bytes(data)
    print(json.dumps({name:{"bytes":len(data),"sha256":sha(data)} for name,data in sorted(leaves.items())},indent=2))
if __name__=="__main__":main(Path(sys.argv[1]))
