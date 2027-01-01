#!/usr/bin/env python3
"""Replay only the sealed data/graph overlays; never run a second host Swift or JS route replay."""
from pathlib import Path
import hashlib,json,subprocess,sys,zipfile
sha=lambda b:hashlib.sha256(b).hexdigest()
def pinned(p,h):
    b=p.read_bytes();assert sha(b)==h,p;return b
def run(*a):subprocess.run(list(map(str,a)),check=True)
def graph(p):
    rows={q.name:sha(q.read_bytes()) for q in p.iterdir()};assert len(rows)==344
    return sha((json.dumps(rows,sort_keys=True,separators=(',',':'))+'\n').encode())
repo,owner,selected,generated,donor,full,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert not out.exists() and repo not in out.parents and owner not in out.parents
assert subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()=='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
assert subprocess.check_output(['git','-C',str(owner),'rev-parse','9c9b6057e748332cb172de3b7a96a4158debb9c6:src'],text=True).strip()=='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
b=repo/'native/ios/solo'
lanes={'source':'74fc58106532d6a11c35f6b8b91dd942387b18995e8a39dc15e3e8104f03317e',
       'native':'0db73702a0617dd1bc27e573ffa561537eb0c110b38bb259335aca71163171b2',
       'visual':'c7a343d7467e9fc05422b196ecb1bd21248723f5253705904c76b373c22ed349',
       'apple':'2515d145dd3237ba9b7dd452643c9850d9f0f3ca1d9bb53fa669c21565eaf95a'}
for lane,h in lanes.items():
    folder=b/f'city-boundary152-{lane}';m=pinned(folder/'SHA256SUMS',h)
    for line in m.decode().splitlines():
        checksum,name=line.split();p=folder/name
        assert p.is_file() and not p.is_symlink() and p.parent==folder
        pinned(p,checksum)
assert graph(selected)=='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
pinned(donor,'ccfa3507dcd68d36fd5f387414fa1e519bd689a9e0cac51c38c1cfa91d6bb2d1')
with zipfile.ZipFile(donor) as z:
    names=z.namelist();assert len(names)==len(set(names))==122
    old=z.read('Payload/HighwayNative.app/CityHeliosPhysicalAssetsX44/terrain-asterion-48.json')
assert sha(old)=='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949' and old==generated.read_bytes()
out.mkdir();(out/'donor-wave48.json').write_bytes(old)
source=b/'city-boundary152-source'
run(sys.executable,'-B',source/'build_delta.py',out/'donor-wave48.json',full/'collision-source.json',full/'height.bin',full/'height.json',out/'delta.json')
pinned(out/'delta.json','ccc46bf1b66585772f8901f965f00a3c8b2ce7e9cd42cf40f0d90c604ba71e02')
physical=out/'physical';physical.mkdir()
run(sys.executable,'-B',b/'city-boundary152-native/prepare.py',selected,out/'donor-wave48.json',out/'delta.json',out/'native-graph',physical)
archive=physical/'terrain-private-48-plus-152.json';pinned(archive,'6ddca7e3190643742c1082875e61dd58796282ab7755d1655cf3e3f0cfef2063')
assert graph(out/'native-graph')=='6eec6cdfbe6976f6a10bd14b29de7b56dc60e1bc56513696020eb8656b0f69f1'
run(sys.executable,'-B',b/'city-boundary152-visual/prepare.py',out/'native-graph',out/'visual-graph')
assert graph(out/'visual-graph')=='ade563322a8a869ea1386687587bbe1edbcac7b8bb14f7dc86c241a833daaa61'
report={'owner':'c2400efa5cdf94075fe21b2c36635b503bda8bf2','originalTree':'b6ee798ba74c022ec92094864d083bbe56fb7cd1','donor58Run':53082162423,'donor58SHA':sha(donor.read_bytes()),'oldArchiveSHA':sha(old),'deltaSHA':sha((out/'delta.json').read_bytes()),'privateArchiveSHA':sha(archive.read_bytes()),'originalGraph':graph(selected),'nativeGraph':graph(out/'native-graph'),'visualGraph':graph(out/'visual-graph'),'laneManifests':lanes,'actualAppleSDK':False,'actualMetal':False,'productActivation':False}
(out/'reconstruction.json').write_text(json.dumps(report,sort_keys=True,indent=2)+'\n')
print('CITY152_CI_RECONSTRUCTION_PASS selected58=exact oldWave=exact privateArchive=exact visualGraph=exact noSwiftReplay=true noProduct=true',flush=True)
