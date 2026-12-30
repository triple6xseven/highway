"""Read-only instrumentation of original atmosphere on exact original physical snapshots."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
owner,corridor,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
q=owner/'native/ios/city-lab/frame/helios-material-camera-x37/capture-material.mjs'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(q)=='9560f25b07c26b155111de5b56750f09024e5d58318e37b450a4786a49c39530'
assert sha(corridor)=='f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b'
s=q.read_text().split(" const rows=JSON.parse(")[0]
s=s.replace("const root=fileURLToPath(new URL('../../../../../',import.meta.url))","const root="+json.dumps(str(owner)))
s=s.replace("const [output]=process.argv.slice(2)","const [corridor,output]=process.argv.slice(2)")
s='\n'.join(line for line in s.splitlines() if not line.startswith('const witness='))
tail=r'''
 const ctx=make(),{u,scene,sky,r,camera}=ctx
 const tape=JSON.parse(await readFile(corridor)),trace=tape.traces[0]
 assert.equal(tape.sourceRevision,pin);assert.equal(tape.sourceTree,tree)
 const states=[trace.initial,...trace.rows.map(r=>r.expected)]
 const tiles=[126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,149,150,151,154,162,163,164,165,168,169,170,171,180,182,183,185,186,187,188,189,190]
 const ownerOf=(x,z)=>Math.floor((x+1080)/120)+18*Math.floor((z+1080)/120)
 const sample=(x,z,tick)=>{
   assert(tiles.includes(ownerOf(x,z)))
   const g={player:{x,z,nitro:0,airY:0,brake:0},time:0}
   r.apply(scene,g,true,true,0);sky(g.player,camera,true)
   return {x,z,tick,id:ownerOf(x,z),palette:palette(u),masks:masks(x,z)}
 }
 const samples=states.map((s,i)=>sample(s.pose.body.x,s.pose.body.z,i))
 for(const id of tiles){
   const x=id%18*120-1080,z=Math.floor(id/18)*120-1080
   for(const dx of [0,15,60,105,119.999])for(const dz of [0,15,60,105,119.999])samples.push(sample(x+dx,z+dz,-1))
 }
 const bytes=Buffer.from(JSON.stringify({schema:1,sourceRevision:pin,sourceTree:tree,corridorSHA:hash(await readFile(corridor)),samples})+'\n')
 await writeFile(output,bytes,{flag:'wx'})
 console.log('ASHLEY_ASTERION_PALETTE_SOURCE_PASS actualSourceSnapshots='+states.length+' grid='+tiles.length*25+' maskActive='+samples.filter(x=>x.masks.some(v=>v>0)).length+' wetOver122='+samples.filter(x=>x.palette[12]>.122).length+' abyss='+samples.filter(x=>x.palette[13]>0).length+' sha='+hash(bytes))
}finally{await rm(work,{recursive:true,force:true})}
'''
with tempfile.TemporaryDirectory(prefix='asterion-palette-source-') as name:
 p=Path(name)/'capture.mjs';p.write_text(s+tail)
 subprocess.run(['node',str(p),str(corridor),str(out)],check=True)
