"""Execute the original TileWriter and original damage animation owners."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
owner,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
q=owner/'native/ios/city-lab/frame/helios-render-coverage-x36/capture.mjs'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(q)=='c869a0240881d18bd22e3348419ff5687f5a2961cfb601dc5206edd4d5d2d60d'
s=q.read_text().split(' const ids=[133,134,135,136')[0]
s=s.replace("const root=fileURLToPath(new URL('../../../../../',import.meta.url))","const root="+json.dumps(str(owner)))
tail=r'''
 const {cityShelters}=await import(modulePath('src/city/tape-beach-shelter-plan.js'))
 const shelter=await import(modulePath('src/city/tape-beach-shelter-render.js'))
 const gate=await import(modulePath('src/city/marble-gate.js'))
 const arch=await import(modulePath('src/city/marble-gate-fall.js'))
 assert.equal(sha(raw(grid.heights)),'d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090')
 const shadeRows=cityShelters.map(s=>{
   const tile=blocks.chunks.findIndex(t=>t.x===s.tileX&&t.z===s.tileZ),m=detail[tile],st=m.userData.shelter
   assert.equal(st.shade,s)
   const points=st.pieces.map(p=>Array.from(p))
   return {id:s.id,tile,x:s.x,z:s.z,side:s.side,posts:s.posts.map(p=>[p.foundation.x,p.foundation.y,p.foundation.z]),bench:[s.legs[0].x,s.legs[0].y,s.z],points}
 })
 const archTile=detail.findIndex(m=>m.userData.marbleArch)
 assert.equal(archTile,167)
 const geometry=detail[archTile].geometry
 const geometryRows=(g)=>{
  const p=g.attributes.position.array,t=g.attributes.tint.array,ix=g.index.array,seen=new Set(),r=[]
  for(const id of ix){const k=t[4*id+3];if((k>=160&&k<184)||(k>=200&&k<228)){if(seen.has(id))continue;seen.add(id);r.push({id,tag:k,position:Array.from(p.subarray(id*3,id*3+3))})}}
  return r
 }
 const archInfo={tile:archTile,x:gate.marbleMeet.x,y:gate.marbleGateY,z:gate.marbleGateZ,posts:gate.marbleSupports.map(p=>p.x),ids:streetPlan.marbleSupportIds}
 const sourceShapes=[{tile:archTile,vertices:geometryRows(geometry)},...shadeRows.map(s=>({tile:s.tile,vertices:geometryRows(detail[s.tile].geometry)}))]
 const wire={schema:1,heightSHA:sha(raw(grid.heights)),arch:archInfo,shades:shadeRows,shapes:sourceShapes,archCases:[],shelterCases:[]}
 const vecs=[[0,0],[44,0],[-13,21],[0,-30],[90,60],[-44,0],[0,44],[.125,-.875]]
 const ages=[-1,0,.001,.12,.35,.8,1.35,2.2-5e-9,2.2,16.58-.0001,16.58,48,120]
 const serialize=matrices=>matrices.map(m=>m.elements.slice())
 for(const id of archInfo.ids)for(const [vx,vz] of vecs)for(const age of ages)for(const reduced of [false,true]){
   const at=10,time=at+age,hit={id,at,vx,vz},active=new Map([[id,hit]])
   // Include stale left hit with fresh right, and an absent event when rebuilt.
   if(id===archInfo.ids[1])active.set(archInfo.ids[0],{id:archInfo.ids[0],at:time-17,vx:99,vz:99})
   const matrices=arch.archMatrices(),state={hit:null,t:0}
   arch.updateArch(state,active,time,reduced,matrices)
   wire.archCases.push({time,reduced,hits:[...active.values()],matrices:serialize(matrices)})
 }
 for(const s of shadeRows)for(const [vx,vz] of vecs)for(const age of ages)for(const reduced of [false,true]){
   // Original source uses an event at one of the visible structural footings.
   for(const z of [s.z-3.025,s.z+3.025,s.z+2160+4]){
     const at=10,time=at+age,event={id:s.id,at,vx,vz,z}
     const matrices=shelter.shelterMatrices(),state=detail[s.tile].userData.shelter
     state.event=null;state.progress=0
     shelter.updateShelterTile(state,event,time,reduced,matrices)
     wire.shelterCases.push({id:s.id,time,reduced,event,matrices:serialize(matrices.slice(s.id*4,s.id*4+4))})
     // Rebuild must return all four parts to identity, independent of old matrix.
     if(age===120&&reduced){shelter.updateShelterTile(state,null,time,reduced,matrices);wire.shelterCases.push({id:s.id,time,reduced,event:null,matrices:serialize(matrices.slice(s.id*4,s.id*4+4))})}
   }
 }
 const b=Buffer.from(JSON.stringify(wire)+'\n');await writeFile(output,b,{flag:'wx'})
 console.log('ASHLEY_FACADE_DYNAMIC_SOURCE_PASS shelters='+shadeRows.length+' archCases='+wire.archCases.length+' shelterCases='+wire.shelterCases.length+' vertices='+sourceShapes.reduce((n,r)=>n+r.vertices.length,0)+' sha='+sha(b))
}finally{delete globalThis.document;await rm(work,{recursive:true,force:true})}
'''
with tempfile.TemporaryDirectory(prefix='hwy-facade-damage-src-') as name:
 p=Path(name)/'replay.mjs';p.write_text(s+tail)
 subprocess.run(['node',p,out],check=True)
