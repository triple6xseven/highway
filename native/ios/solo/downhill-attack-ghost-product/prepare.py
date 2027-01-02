#!/usr/bin/env python3
"""Compose the exactly qualified disjoint source overlays, then UI-only refinement."""
import hashlib,json,sys
from pathlib import Path
here=Path(__file__).resolve().parent
ghost,city,out=map(Path,sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def read(p):return {f.name:f.read_bytes() for f in p.glob('*.swift') if f.is_file() and not f.is_symlink()}
def digest(d):return H(C({n:H(v) for n,v in d.items()}))
original=read(ghost);other=read(city);f=dict(original)
assert len(f)==453 and digest(f)=='74b431775b0a92584f88992542dcf4b8336e66282c02074cadb7b61b08be5cd0'
assert len(other)==451 and digest(other)=='ac03996dc175a81bc1792d9b3d2c17e1b636115b4be33895792ef2d924b6feac'
leaf='CityGroundedWallResponse.swift'
assert H(f[leaf])=='4a0da87ee35eb13909809ba2a9404ad70e12c642f20fb965bf181b06a8de308f'
assert H(other[leaf])=='0266f2c18bfbcac6e1f1c6af27a678d4c2abf9f8777aa332cb0801c1f806111e'
f[leaf]=other[leaf]
def edit(n,a,b):
 p=n+'.swift';s=f[p].decode();assert s.count(a)==1,(n,a[:100],s.count(a));f[p]=s.replace(a,b,1).encode()
ui=here/'ui-overlay.py';exec(compile(ui.read_text(),str(ui),'exec'))
changed=sorted(n for n,v in f.items() if original.get(n)!=v)
assert changed==['CanyonModeStageController.swift','CityGroundedWallResponse.swift','OriginalNativeMenuController.swift']
# City's exact full selected independent source roster remains unchanged.
# Both source graphs retain shared files and only the distinct Downhill UI
# and ghost changes plus the narrow City leaf differ; never copy other files.
cityDiff=sorted(n for n,v in f.items()if other.get(n)!=v)
assert all(n.startswith(('Grounded','NativeDownhill','NativeSolo','NativeStage','OriginalNativeMenu','ZxcSport','ZxcLive','NativeRenderer','CanyonModeStage','GhostVisibility','UnifiedNativeModeApplication')) for n in cityDiff),cityDiff
out.mkdir();[(out/n).write_bytes(v)for n,v in f.items()]
print(json.dumps({'baseGhost':digest(original),'baseCity':digest(other),'candidate':digest(f),'leaves':len(f),'changedFromGhost':changed,'changedFromCity':cityDiff},sort_keys=True))
