"""Use original Three street renderer on exact original physical corridor
snapshots with controlled comparison cameras. No changes to original code
except the pinned read-only instrumentation of its data."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
owner,corridor,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
q=owner/'native/ios/city-lab/frame/helios-product-street-x44'
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
raw=(q/'capture.mjs').read_text()
assert digest(q/'capture.mjs')=='ebe707efcec83c569bbf5de77ae70f52a7b44a6112e0a59e38381efb1202487f'
assert digest(corridor)=='f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b'
s=raw.split(' const receipt=(row,options={})=>')[0]
s=s.replace("const root=fileURLToPath(new URL('../../../../../',import.meta.url))","const root="+json.dumps(str(owner)))
s=s.replace("new URL('../helios-product-visual-admission-x41/SourceDynamic.v1.json.gz',import.meta.url)",json.dumps(str(q.parent/'helios-product-visual-admission-x41/SourceDynamic.v1.json.gz')))
s=s.replace("const mode=process.argv[2];assert(['--write','--check'].includes(mode))","const mode='--check'")
tail=r'''
 assert.equal(sha(pack),'e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960')
 const oracle=JSON.parse(await readFile(process.argv[2])).traces[0]
 const selections=new Set([0,1,100,700,1400,1600,2460])
 for(let i=0;i<oracle.rows.length;i++){
   const h=oracle.rows[i].expected.streetHistory
   if(h.active.length>0&&i%20===0)selections.add(i+1)
   if(h.total!==(i?oracle.rows[i-1].expected.streetHistory.total:0))for(let j=-2;j<=2;j++)selections.add(i+1+j)
 }
 const actual=[]
 function capture(state,tick,label,override){
   const b=state.pose.body,eye=new T.Vector3(b.x+12,b.altitude+7,b.z+8)
   const camera=new T.PerspectiveCamera(53,896/414,.08,915)
   camera.position.copy(eye);camera.lookAt(b.x-18,b.altitude+1,b.z-1);camera.updateMatrixWorld()
   const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   const frustum=new T.Frustum().setFromProjectionMatrix(clip)
   const time=override?.time??state.pose.time
   const hit=override?.hits??state.streetHistory.active
   const hits=new Map(hit.map(h=>[h.id,h]))
   draw({time,player:{x:b.x,z:b.z,altitude:b.altitude},trafficFlow:{clock:state.trafficHistory.clock},streets:{active:hits}},camera,frustum,true,true,false)
   const batches=[]
   for(const name of modelNames){
     const {mesh,state,ids}=instances[name];if(!mesh.count)continue
     const n=mesh.count,m=mesh.instanceMatrix.array,c=mesh.instanceColor.array,a=state.array,buf=Buffer.alloc(n*96)
     for(let i=0;i<n;i++){
       for(let j=0;j<16;j++)buf.writeFloatLE(m[i*16+j],i*96+j*4)
       for(let j=0;j<3;j++)buf.writeFloatLE(c[i*3+j],i*96+64+j*4)
       for(let j=0;j<4;j++)buf.writeFloatLE(a[i*4+j],i*96+80+j*4)
     }
     batches.push({kind:name,ids:Array.from(ids.subarray(0,n)),matrixTintEventSHA:sha(buf)})
   }
   const indices=Array.from(g.index.array.subarray(g.drawRange.start,g.drawRange.start+g.drawRange.count))
   const glow=Buffer.alloc(indices.length*32)
   for(let j=0;j<indices.length;j++){
     const i=indices[j]
     for(let k=0;k<3;k++)glow.writeFloatLE(v.array[i*3+k],j*32+k*4)
     glow.writeFloatLE(e.array[i],j*32+12)
     for(let k=0;k<3;k++)glow.writeFloatLE(Math.fround(t.array[i*3+k]/255),j*32+16+k*4)
   }
   return {tick,label,time,clock:state.trafficHistory.clock,body:[b.x,b.altitude,b.z],eye:eye.toArray(),planes:frustum.planes.map(p=>[...p.normal.toArray(),p.constant]),hits:hit,batches,glowIDs:indices.map(i=>glowIDs[i]),glowSHA:sha(glow)}
 }
 for(const tick of [...selections].sort((a,b)=>a-b)){
   const state=tick===0?oracle.initial:oracle.rows[tick-1].expected
   actual.push(capture(state,tick,'actualCorridor'))
 }
 // Positive visual-only lamp and regrowth control on an actual source
 // camera/location. This is not a fabricated physical collision witness.
 const state=oracle.rows[1699].expected
 const base=capture(state,1700,'controlBaseline',{time:0,hits:[]})
 const lamp=base.batches.find(b=>b.kind==='lamp'||b.kind==='farLamp')?.ids[0]
 assert(lamp!==undefined&&bulbIndex.has(lamp))
 actual.push(base)
 for(const time of [0,1,15.999,16,16.28,16.56,16.58]){
    actual.push(capture(state,1700,'controlLamp',{time,hits:[{id:lamp,seq:1,at:0,vx:-17,vz:3,sound:'metal'}]}))
 }
 actual.push(capture(state,1700,'controlRestored',{time:17,hits:[]}))
 const witness={schema:1,sourceRevision:pin,sourceTree:tree,corridorSHA:sha(await readFile(process.argv[2])),lamp,rows:actual}
 const bytes=Buffer.from(JSON.stringify(witness)+'\n')
 await writeFile(process.argv[3],bytes,{flag:'wx'})
 console.log('ASHLEY_STREET_DYNAMIC_SOURCE_PASS frames='+actual.length+' sourceSHA='+sha(bytes)+' lamp='+lamp)
}finally{await rm(work,{recursive:true,force:true})}
'''
with tempfile.TemporaryDirectory(prefix='street-damage-source-') as name:
 p=Path(name)/'capture.mjs';p.write_text(s+tail)
 subprocess.run(['node',str(p),str(corridor),str(out)],check=True)
