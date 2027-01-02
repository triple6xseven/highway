#!/usr/bin/env python3
"""Actual native source packet selector; no Apple or real GPU."""
from pathlib import Path
import hashlib,json,os,subprocess,sys
here=Path(__file__).resolve().parent
assert len(sys.argv)==3,'EXACT_GRAPH FRESH_OUTPUT'
g,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists();out.mkdir()
h=lambda raw:hashlib.sha256(raw).hexdigest()
roster={p.name:h(p.read_bytes())for p in g.glob('*.swift')}
assert len(roster)==432 and h((json.dumps(roster,sort_keys=True,separators=(',',':'))+'\n').encode())=='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df'
expected=json.loads((here/'ROSTER-pins.json').read_text())
leaves=[g/n for n in expected['host']]
assert all(h(p.read_bytes())==expected['host'][p.name] for p in leaves)
flags=json.loads((here/'CANDIDATE-FLAGS.json').read_text())
cmd=[os.getenv('SWIFTC','swiftc'),'-O','-whole-module-optimization','-swift-version','5','-parse-as-library',*[x for f in flags for x in ('-D',f)],*map(str,leaves),str(here/'RealCameraEntry.swift'),str(here/'CameraAcceptanceDrive.swift'),str(here/'HostCameraPackets.swift'),'-o',str(out/'host-camera-packets')]
with (out/'host-compile.log').open('w')as f:subprocess.run(cmd,check=True,stdout=f,stderr=subprocess.STDOUT)
with (out/'host-packets.log').open('w')as f:subprocess.run([str(out/'host-camera-packets'),str(out/'packets')],check=True,stdout=f,stderr=subprocess.STDOUT)
for n in ('HOST-CAMERA-FRAMES.json','HOST-CAMERA-DRIVES.json'):(out/n).write_bytes((out/'packets'/n).read_bytes())
receipt={n:h((out/n).read_bytes())for n in ('HOST-CAMERA-FRAMES.json','HOST-CAMERA-DRIVES.json')}
(out/'HOST-CAMERA-PINS.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
print((out/'host-packets.log').read_text(),receipt)
