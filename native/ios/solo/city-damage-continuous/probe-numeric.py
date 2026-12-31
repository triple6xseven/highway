"""Small independent numeric control using actual original route inputs."""
import hashlib, os, re, subprocess, sys, tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
owner,oracle,graph=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert hashlib.sha256(oracle.read_bytes()).hexdigest()=='9eeaf2c7293d0c3d9aca6968dcdb8a300b59ff0bc884280260b69ad54fab28f9'
p=owner/'native/ios/city-lab/world/vehicle-session/tests/generate-session-oracle.mjs'
b=p.read_bytes()
assert hashlib.sha256(b).hexdigest()=='86b52a077920e09f32b268b84c065d110b9c167819d1142815096c67fe79b2ef'
s=b.decode().split(' const starts=')[0]
s=re.sub(r"from '(\.\./[^']+)'",lambda m:"from '"+(p.parent/m[1]).resolve().as_uri()+"'",s)
s=s.replace("const root=fileURLToPath(new URL('../../../../../../',import.meta.url))","const root="+repr(str(owner)+'/'))
s+=r"""
 const route=JSON.parse(await readFile(process.argv[4])).traces[0]
 const rows=[]
 for(let i=1;i<=route.rows.length;i++){
   const prev=i===1?route.initial:route.rows[i-2].expected
   const p=prev.pose.body,ground=prev.ground,v=Math.hypot(p.mx,p.mz)
   if(v<4||ground.kind!=='terrain')continue
   const span=Math.min(9,Math.max(4.5,.104*v)),dx=p.mx*span/v,dz=p.mz*span/v
   const forward=atlas.elevation(p.x+dx,p.z+dz),back=atlas.elevation(p.x-dx,p.z-dz)
   const grade=(forward-back)/(2*span),operand=1+grade*grade
   rows.push([i,operand,operand**1.5])
 }
 const gains=[25,19,14].map(rate=>1-Math.exp(-rate*dt))
 await writeFile(output,JSON.stringify({rows,gains}))
 }finally{await rm(work,{recursive:true,force:true})}
"""
# The pinned prefix verifies its original argument shape; use an explicit
# path literal for the route, rather than changing the original flag parsing.
s=s.replace('readFile(process.argv[4])','readFile('+repr(str(oracle))+')')
with tempfile.TemporaryDirectory(prefix='city-numeric-control-') as d:
 d=Path(d);capture=d/'capture.mjs';capture.write_text(s)
 data=d/'samples.json'
 subprocess.run(['node',capture,data,'--recover'],check=True)
 swift=d/'main.swift';swift.write_bytes((HERE/'NumericProbe.swift.txt').read_bytes())
 subprocess.run([os.environ.get('SWIFTC','swiftc'),'-module-cache-path',d/'modules',swift,graph/'Node24RelaxationExp.swift','-o',d/'probe'],check=True)
 subprocess.run([d/'probe',data],check=True)
