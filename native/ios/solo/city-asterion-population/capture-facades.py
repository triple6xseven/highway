"""Generate exact original geometry for every missing conservative facade."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
owner,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
q=owner/'native/ios/city-lab/frame/helios-render-coverage-x36/capture.mjs'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(q)=='c869a0240881d18bd22e3348419ff5687f5a2961cfb601dc5206edd4d5d2d60d'
s=q.read_text().split(' const ids=[133,134,135,136')[0]
s=s.replace("const root=fileURLToPath(new URL('../../../../../',import.meta.url))","const root="+json.dumps(str(owner)))
tail=r'''
 const ids=[126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,149,150,151,154,162,163,164,165,168,169,170,171,180,182,183,185,186,187,188,189,190]
 const envelope={}
 for(const id of ids){const c=blocks.chunks[id],possible=[]
  for(const m of manifest.rows){let near=false
   for(const tx of [-2160,0,2160])for(const tz of [-2160,0,2160]){if(near)continue
    for(let j=0;j<m.window.length;j+=6){const b=m.window,dx=Math.max(0,b[j]+tx-.035-(c.x+60),c.x-60-b[j+3]-tx-.035),dz=Math.max(0,b[j+2]+tz-.035-(c.z+60),c.z-60-b[j+5]-tz-.035)
     if(Math.hypot(dx,dz)<=305.76+6.14+1e-8){near=true;break}
    }
   }if(near)possible.push(m.id)
  }envelope[id]=possible
 }
 const conservative=sorted(new Set(Object.values(envelope).flat()))
 const old=JSON.parse(await readFile(join(root,'native/ios/city-lab/frame/helios-facade-loader-x36/SupplementReceipt.v1.json')))
 const oldRows=new Map(old.records.map(r=>[r.id,r]))
 assert.equal(old.geometrySHA256,'7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7')
 const streams=[],records=[];let offset=0,baseCount=0,oldCount=0
 for(const id of conservative){
  const g=detail[id].geometry,m=manifest.rows[id],p=g.attributes.position.array,t=g.attributes.tint.array,ix=g.index.array
  assert.equal(p.length/3,m.vertices);assert.equal(ix.length,m.indices);assert.equal(ix.BYTES_PER_ELEMENT,m.indexStride)
  const vb=Buffer.alloc(m.vertices*16);for(let i=0;i<m.vertices;i++){for(let j=0;j<3;j++)vb.writeFloatLE(p[i*3+j],16*i+4*j);vb.set(t.subarray(4*i,4*i+4),16*i+12)}
  const ib=raw(ix),vh=sha(vb),ih=sha(ib)
  if(m.packed){assert.equal(vh,m.vertexSHA256);assert.equal(ih,m.indexSHA256);baseCount++;continue}
  if(oldRows.has(id)){const o=oldRows.get(id);assert.equal(vh,o.vertexSHA256);assert.equal(ih,o.indexSHA256);oldCount++;continue}
  const kinds={};for(let i=0;i<ix.length;i+=3){const k=t[4*ix[i]+3];assert(k===t[4*ix[i+1]+3]&&k===t[4*ix[i+2]+3]);kinds[k]=(kinds[k]??0)+3}
  records.push({id,vertexOffset:offset,indexOffset:offset+vb.length,vertices:m.vertices,indices:m.indices,indexStride:m.indexStride,vertexSHA256:vh,indexSHA256:ih,originalPositionSHA256:sha(raw(p)),originalTintSHA256:sha(raw(t)),kinds})
  const pad=Buffer.alloc((4-ib.length%4)%4);streams.push(vb,ib,pad);offset+=vb.length+ib.length+pad.length
 }
 const blob=Buffer.concat(streams);assert.equal(conservative.length,167);assert.equal(baseCount,90);assert.equal(oldCount,8);assert.equal(records.length,69)
 const receipt={schema:1,kind:'city.buildings.asterion.supplement',sourceRevision:pin,sourceTree:tree,three:187,baseManifestSHA256:sha(manifestBytes),baseGeometrySHA256:manifest.geometrySHA256,priorSupplementSHA256:old.geometrySHA256,geometryBytes:blob.length,geometrySHA256:sha(blob),conservative,records}
 const wire=Buffer.from(JSON.stringify(receipt)+'\n')
 await writeFile(output,wire,{flag:'wx'});await writeFile(assetOutput,blob,{flag:'wx'})
 console.log('ASHLEY_ASTERION_FACADES_ASSET_PASS base='+baseCount+' old='+oldCount+' added='+records.length+' bytes='+blob.length+' sha='+sha(blob)+' receipt='+sha(wire))
}finally{delete globalThis.document;await rm(work,{recursive:true,force:true})}
'''
out.mkdir()
with tempfile.TemporaryDirectory(prefix='asterion-facade-src-') as name:
 p=Path(name)/'replay.mjs';p.write_text(s+tail)
 subprocess.run(['node',p,out/'AsterionFacadeReceipt.json',out/'AsterionFacades.native.bin'],check=True)
