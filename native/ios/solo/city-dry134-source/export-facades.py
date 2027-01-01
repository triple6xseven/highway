#!/usr/bin/env python3
"""Read-only pinned original Three geometry exporter for conservative dry south owners 223/241."""
from pathlib import Path
import hashlib,json,subprocess,sys,tempfile
owner,resources,envelope,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
q=owner/'native/ios/city-lab/frame/helios-render-coverage-x36/capture.mjs'
assert sha(q)=='c869a0240881d18bd22e3348419ff5687f5a2961cfb601dc5206edd4d5d2d60d'
assert sha(envelope)=='2591d67033bf66c65ac5524a9019383558b7b09e8e1a813c51b71180df145a6d'
s=q.read_text().split(' const ids=[133,134,135,136')[0]
s=s.replace("const root=fileURLToPath(new URL('../../../../../',import.meta.url))","const root="+json.dumps(str(owner)))
# Source build above actual original Three makeBlocks intact. No changes to
# source generators or geometry. Extra data reads are exact old receipts.
tail=r'''
 const env=JSON.parse(await readFile(ENVFILE))
 const oldBytes=await readFile(join(RES,'CityAsterionFacadePrior/SupplementReceipt.v1.json')), old=JSON.parse(oldBytes)
 const asterionBytes=await readFile(join(RES,'CityAsterionFacades/AsterionFacadeReceipt.json')), asterion=JSON.parse(asterionBytes)
 assert.equal(sha(oldBytes),'9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226')
 assert.equal(sha(asterionBytes),'1f960c5123837cfc3d4b81702f0ac4e92642c0e5cb4ba0910ab4c5360648e76c')
 const oldRows=new Map([...old.records,...asterion.records].map(r=>[r.id,r]))
 const target=[223,241],coverage={}
 for(const id of target){
  const c=blocks.chunks[id],possible=[]
  for(const m of manifest.rows){let near=false;
   for(const tx of [-2160,0,2160])for(const tz of [-2160,0,2160]){
    if(near)continue
    for(let j=0;j<m.window.length;j+=6){const b=m.window,dx=Math.max(0,b[j]+tx-.035-(c.x+60),c.x-60-b[j+3]-tx-.035),dz=Math.max(0,b[j+2]+tz-.035-(c.z+60),c.z-60-b[j+5]-tz-.035)
     if(Math.hypot(dx,dz)<=305.76+6.14+1e-8){near=true;break}}
   }if(near)possible.push(m.id)
  }
  assert.deepEqual(possible,env.conservativeClosedOwnerLeafEnvelope[id].candidateLeafOwners);coverage[id]=possible
 }
 const conservative=sorted(new Set(Object.values(coverage).flat()))
 const missing=conservative.filter(id=>!manifest.rows[id].packed&&!oldRows.has(id))
 assert.deepEqual(missing,env.requestedDrySouthUnion)
 const streams=[],records=[];let offset=0,baseCount=0,oldCount=0
 for(const id of conservative){
  const mesh=detail[id],g=mesh.geometry,m=manifest.rows[id],p=g.attributes.position.array,t=g.attributes.tint.array,ix=g.index.array
  assert.equal(p.length/3,m.vertices);assert.equal(ix.length,m.indices);assert.equal(ix.BYTES_PER_ELEMENT,m.indexStride)
  const box=[...g.boundingBox.min.toArray(),...g.boundingBox.max.toArray()],sphere=[...g.boundingSphere.center.toArray(),g.boundingSphere.radius]
  assert.deepEqual(box,m.bounds);assert.deepEqual(sphere,m.sphere);assert.deepEqual([...mesh.userData.window.bounds],m.window)
  const vb=Buffer.alloc(m.vertices*16);for(let i=0;i<m.vertices;i++){for(let j=0;j<3;j++)vb.writeFloatLE(p[i*3+j],16*i+4*j);vb.set(t.subarray(4*i,4*i+4),16*i+12)}
  const ib=raw(ix),vh=sha(vb),ih=sha(ib)
  if(m.packed){assert.equal(vh,m.vertexSHA256);assert.equal(ih,m.indexSHA256);baseCount++;continue}
  if(oldRows.has(id)){const o=oldRows.get(id);assert.equal(vh,o.vertexSHA256);assert.equal(ih,o.indexSHA256);oldCount++;continue}
  const kinds={};let unsupportedIndices=0
  for(let i=0;i<ix.length;i+=3){const k=t[4*ix[i]+3];assert(k===t[4*ix[i+1]+3]&&k===t[4*ix[i+2]+3]);kinds[k]=(kinds[k]??0)+3;if(!(k<=23||k===32||(k>=40&&k<=56)||(k>=160&&k<184)||(k>=200&&k<228)))unsupportedIndices+=3}
  records.push({id,vertexOffset:offset,indexOffset:offset+vb.length,vertices:m.vertices,indices:m.indices,indexStride:m.indexStride,vertexSHA256:vh,indexSHA256:ih,originalPositionSHA256:sha(raw(p)),originalTintSHA256:sha(raw(t)),kinds,unsupportedIndices})
  const pad=Buffer.alloc((4-ib.length%4)%4);streams.push(vb,ib,pad);offset+=vb.length+ib.length+pad.length
 }
 const blob=Buffer.concat(streams);assert.equal(blob.length,env.unionBytes);assert.deepEqual(records.map(r=>r.id),missing)
 const receipt={schema:1,kind:'city.buildings.dry-south-physical-source-only-candidate',sourceRevision:pin,sourceTree:tree,three:187,baseManifestSHA256:sha(manifestBytes),baseGeometrySHA256:manifest.geometrySHA256,priorSupplementSHA256:old.geometrySHA256,previousAsterionSHA256:asterion.geometrySHA256,geometryBytes:blob.length,geometrySHA256:sha(blob),conservative,coverage,records,sourceOnly:true}
 const wire=Buffer.from(JSON.stringify(receipt)+'\n')
 await writeFile(output,wire,{flag:'wx'});await writeFile(assetOutput,blob,{flag:'wx'})
 console.log('DRY_SOUTH_AUTHENTIC_FACADES_PASS',JSON.stringify({baseCount,oldCount,added:records.length,bytes:blob.length,sha:sha(blob),receipt:sha(wire),ids:missing,unsupportedIndices:records.reduce((a,r)=>a+r.unsupportedIndices,0)}))
}finally{delete globalThis.document;await rm(work,{recursive:true,force:true})}
'''
tail=tail.replace('ENVFILE',json.dumps(str(envelope))).replace('RES',json.dumps(str(resources)))
out.mkdir()
with tempfile.TemporaryDirectory(prefix='dry-south-facade-src-') as name:
 p=Path(name)/'replay.mjs';p.write_text(s+tail)
 subprocess.run(['node',p,out/'DrySouthFacadeReceipt.json',out/'DrySouthFacades.native.bin'],check=True)
