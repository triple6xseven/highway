"""Actual source atmosphere particle uniforms, exact original camera tape."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
owner,frame,pop,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
q=owner/'native/ios/city-lab/frame/helios-material-camera-x37/capture-material.mjs'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(q)=='9560f25b07c26b155111de5b56750f09024e5d58318e37b450a4786a49c39530'
assert sha(frame)=='29bafe87ed1165e600958c823eb2bf28250f0dfde7b2e90fc2253995429c2ba5'
assert sha(pop)=='661f68da18df32e80c5d6b757592eb06b358fedc73cb6115059cc0ffbdac6498'
s=q.read_text().split(" const rows=JSON.parse(")[0]
s=s.replace("const root=fileURLToPath(new URL('../../../../../',import.meta.url))","const root="+json.dumps(str(owner)))
s=s.replace("const [output]=process.argv.slice(2)","const [frame,pop,output]=process.argv.slice(2)")
s='\n'.join(line for line in s.splitlines() if not line.startswith('const witness='))
tail=r'''
 const source=JSON.parse(await readFile(frame)).traces[0].rows,population=JSON.parse(await readFile(pop)).rows
 assert.equal(source.length,2461);assert.equal(population.length,source.length)
 const ctx=make()
 const particles=c=>{const p=c.scene.children[1];assert(p.isPoints&&p.geometry.attributes.position.count===384&&p.material.vertexShader.includes('uniform float clock,phase,flicker'));return p}
 const point=particles(ctx),array=point.geometry.attributes.position.array
 const seedWords=Array.from(new Uint32Array(array.buffer,array.byteOffset,array.length))
 const rawSeed=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
 const verticesSHA=hash(rawSeed(array))
 const vertexShader=point.material.vertexShader,fragmentShader=point.material.fragmentShader
 function sample(c,x,z,clock,eco,eye,view,projection,tick){
   const {u,scene,sky,r,camera}=c,p={x,z,nitro:0,airY:0,brake:0},g={player:p,time:clock}
   u.clock.value=clock;camera.position.fromArray(eye)
   r.apply(scene,g,true,true,0);sky(p,camera,eco)
   const snow=particles(c),m=snow.material.uniforms
   return {tick,x,z,clock,eco,mask:masks(x,z).slice(0,5),eye,view,projection,visible:snow.visible,
     words:snow.visible?[m.clock.value,m.phase.value,m.flicker.value,m.fade.value,...m.shade.value.toArray()].map(Math.fround):null,
     count:snow.visible?snow.geometry.drawRange.count:0}
 }
 let clock=0
 const actual=source.map((r,i)=>{
   clock+=r.dt;assert.equal(Math.fround(clock),r.material[12][0])
   const v=sample(ctx,r.state.x,r.state.z,clock,true,r.camera.eye,r.camera.view,r.camera.glProjection,r.tick)
   assert.equal(v.visible,population[i].ordered.some(x=>x[0]==='atmosphere.biomeParticles'))
   return v
 })
 // Controlled visual-only path across every authored contributor, invisible
 // spans, wrap seam, long gap, repeated time and explicit backward clock.
 const controlled=[],cc=make(),centres=[[900,-660],[-840,-660],[-840,60],[-840,780],[0,-900]]
 let time=0
 for(let k=0;k<centres.length;k++){
   const [cx,cz]=centres[k]
   for(let j=0;j<=120;j++){
     const x=grid.wrap(cx-330+j*5.5),z=grid.wrap(cz+Math.sin(j*.1)*70)
     time+=j===40?.6:j===65?0:j===80?-.07:1/60
     const y=grid.elevation(x,z)+3,eye=[x,y,z+6],c=new T.PerspectiveCamera(53,896/414,.23,915)
     c.position.fromArray(eye);c.lookAt(x,y-.8,z-5);c.updateMatrixWorld(true)
     controlled.push(sample(cc,x,z,time,j%3!==0,eye,c.matrixWorldInverse.toArray(),c.projectionMatrix.toArray(),controlled.length))
   }
   for(let j=0;j<4;j++){time+=.2;controlled.push(sample(cc,0,0,time,true,[0,3,6],new T.Matrix4().toArray(),new T.Matrix4().toArray(),controlled.length))}
 }
 const b=Buffer.from(JSON.stringify({schema:1,sourceRevision:pin,sourceTree:tree,verticesSHA,seedWords,vertexShader,fragmentShader,actual,controlled})+'\n')
 await writeFile(output,b,{flag:'wx'})
 console.log('ASHLEY_BIOME_AIR_SOURCE_PASS frames='+actual.length+' visible='+actual.filter(x=>x.visible).length+' controlled='+controlled.length+' controlledVisible='+controlled.filter(x=>x.visible).length+' seeds='+seedWords.length+' seedSHA='+verticesSHA+' sha='+hash(b))
}finally{await rm(work,{recursive:true,force:true})}
'''
with tempfile.TemporaryDirectory(prefix='hwy-air-source-') as name:
 p=Path(name)/'replay.mjs';p.write_text(s+tail)
 subprocess.run(['node',p,frame,pop,out],check=True)
