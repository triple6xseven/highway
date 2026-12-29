#!/usr/bin/env python3
"""Join raw original driver stage probes and the independent analytic proof."""
from pathlib import Path
import gzip,hashlib,json,sys
assert len(sys.argv)==5,'MESA_STAGES SWIFT_STAGES MESA_WORLD_PROOF OUTPUT'
ma,gl,proof,out=map(Path,sys.argv[1:]);sha=lambda x:hashlib.sha256(x).hexdigest();ar,br,pr=[gzip.decompress(p.read_bytes()) for p in (ma,gl,proof)];m,g,p=[json.loads(r) for r in (ar,br,pr)]
assert sha(ar)=='53c63c0c66729df91cbca081c4699b6b3eabd2af8239e190ce2519dad1fbebaf' and sha(br)=='f43306d53be54233e5e873d1b3f734bea8a6e02629e53df0d24b14ce8977eb88' and sha(pr)=='47f4f8a44134fc6eacc85e0e54684ff1e72e7f742753a507dfddf14b78d3fd4d'
assert m['stages']==g['stages'] and m['x40SHA']==g['x40SHA']==p['x40SHA'];frames=[];refs={f['frame']:f for f in p['frames']};targets={792:(145,142),801:(772,168),827:(582,142),831:(468,233)}
for a,b in zip(m['frames'],g['frames'],strict=True):
 assert a['frame']==b['frame'] and b['baseline']['rawMismatch']==0 and b['baseline']['matches']==len(b['probes'])*4
 c=refs[a['frame']];probes=[];known=targets[a['frame']]
 for u,v,w in zip(a['probes'],b['probes'],c['probes'],strict=True):
  assert (u['x'],u['y'])==(v['x'],v['y'])==(w['x'],w['y']) and len(u['values'])==len(v['values'])==len(m['stages'])==18
  probes.append(dict(x=u['x'],y=u['y'],mesa=u['values'],swiftshader=v['values'],analytic=w['analytic'],analyticDepth=w['analyticDepth'],triangle=w['triangle'],reported=(u['x'],u['y'])==known))
 frames.append(dict(frame=a['frame'],probes=probes))
assert len(frames)==4 and sum(len(f['probes']) for f in frames)==3488 and sum(sum(p['reported'] for p in f['probes']) for f in frames)==4
wire=(json.dumps(dict(schema=1,x40SHA=m['x40SHA'],mesaStagesSHA=sha(ar),swiftshaderStagesSHA=sha(br),worldProofSHA=sha(pr),stages=m['stages'],frames=frames),separators=(',',':'))+'\n').encode();out.write_bytes(gzip.compress(wire,compresslevel=9,mtime=0));print('X43_STAGE_PAIR',len(wire),sha(wire),len(out.read_bytes()),sha(out.read_bytes()))
