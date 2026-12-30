"""Actual original uninterrupted travel/City.step, fixed named starts."""
import hashlib,sys,subprocess,tempfile
from pathlib import Path
owner,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
p=owner/'native/ios/city-lab/world/vehicle-session/tests/generate-session-oracle.mjs'
b=p.read_bytes()
assert hashlib.sha256(b).hexdigest()=='86b52a077920e09f32b268b84c065d110b9c167819d1142815096c67fe79b2ef'
import re
s=b.decode().split(' const starts=')[0]
s=re.sub(r"from '(\.\./[^']+)'",lambda m:"from '"+(p.parent/m[1]).resolve().as_uri()+"'",s)
s=s.replace("const root=fileURLToPath(new URL('../../../../../../',import.meta.url))","const root="+repr(str(owner)+'/'))
s+=r"""
 const traces=[]
 const footprint=(p,r)=>[...new Set([-r,r].flatMap(dx=>[-r,r].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b)
 const sealed=[126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,148,149,150,151,154,162,163,164,165,167,168,169,170,171,180,182,183,185,186,187,188,189,190]
 for(const [name,x,z,azimuth,n,throttle,owners] of [
  ['damageCenter',-447,75,0,600,.4,[167,149]],
  ['damageFoot',-452.9,75,0,443,.4,[167]],
  ['damageShelter',-555,-24,Math.PI/2,366,1,[148]]
 ]){
  const g=city({x,z,azimuth}),initial=snapshot(g,0),rows=[]
  const raw={throttle,brake:0,steer:0,handbrake:0,nitro:false}
  for(let i=1;i<=n;i++){
   assert(footprint(g.player,9).every(id=>sealed.includes(id)))
   g.step(dt,raw)
   assert(!g.player.airborne&&!g.player.ridge)
   rows.push({command:raw,expected:snapshot(g,i),shelter:g.streets.shelters[3]??null})
  }
  assert.deepEqual([...new Set(rows.map(r=>blocks.chunkIndex(r.expected.pose.body.x,r.expected.pose.body.z)))],owners)
  if(name==='damageCenter'){assert.equal(g.hits,0);assert.equal(g.streets.total,0)}
  if(name==='damageFoot'){assert.equal(g.hits,0);assert.deepEqual([...g.streets.active.keys()],[11308]);assert.equal(rows[411].expected.streetHistory.total,0)}
  if(name==='damageShelter'){assert.equal(g.hits,1);assert.equal(g.streets.shelters[3].id,3);assert.equal(rows[334].shelter,null);assert.equal(g.streets.total,0)}
  traces.push({name,start:name,initial,rows,blocked:null})
  console.log('ASHLEY_DAMAGE_DRIVE_SOURCE',name,rows.length,owners.join(','),g.hits,g.streets.total)
 }
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces,probes:[],contactKinds:[]})+'\n',{flag:'wx'})
 }finally{await rm(work,{recursive:true,force:true})}
"""
with tempfile.TemporaryDirectory(prefix='damage-drive-original-') as d:
 q=Path(d)/'capture.mjs';q.write_text(s)
 subprocess.run(['node',q,out,'--recover'],check=True)
print('ASHLEY_DAMAGE_DRIVE_SOURCE_SHA',hashlib.sha256(out.read_bytes()).hexdigest())
