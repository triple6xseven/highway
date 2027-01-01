#!/usr/bin/env python3
"""Read-only observer instrumentation in independent scratch copy."""
from pathlib import Path
import hashlib,sys,shutil
root=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve()
b=(root/'src/fauna.js').read_bytes()
assert hashlib.sha256(b).hexdigest()=='ef9e1c699340b46c1ae13c8df87e5fbb9ea4d15f41416dd4e07194fadf8ade69'
s=b.decode()
a='if(!whales.visible){scatter=0;return}'
c='scatter=T.MathUtils.damp(scatter,action,action>scatter?6:1.75,dt)'
e='        place(shoals,d+spread*5.2*drift,fx,fy,1.57+side*'
assert s.count(a)==s.count(c)==s.count(e)==1
s=s.replace(a,'if(!whales.visible){scatter=0;globalThis.__shoalScatter(scatter,lastTime,dt,false);return}').replace(c,c+'\n    globalThis.__shoalScatter(scatter,lastTime,dt,true)').replace(e,'        globalThis.__shoalIdentity(n,i,shoals.count)\n'+e)
assert hashlib.sha256(s.encode()).hexdigest()=='5782113bc68bd0bf86ae99645d12dd1fa815a1057d52ac969501228ba9222559'
assert out!=root and root not in out.parents
(out/'src').mkdir(parents=True,exist_ok=True)
shutil.copyfile(root/'package.json',out/'package.json')
for target,link in [(root/'node_modules',out/'node_modules'),(root/'src/city',out/'src/city')]:
 if link.is_symlink():assert link.resolve()==target.resolve()
 else:assert not link.exists();link.symlink_to(target,target_is_directory=True)
(out/'src/fauna.js').write_text(s)
