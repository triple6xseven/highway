// Test only: three distinct real Three frusta at original t0 and the next
// 120 canonical original raw control ticks. No original audio is accessed.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,mkdtemp,realpath,symlink,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
assert.equal(process.platform+' '+process.arch+' '+process.version+' '+process.versions.v8,'linux x64 v24.24.0 13.6.233.17-node.66')
const [file,out]=process.argv.slice(2),bytes=await readFile(file)
const hash=v=>createHash('sha256').update(v).digest('hex')
assert.equal(hash(bytes),'02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7')
const tr=JSON.parse(bytes).traces.find(t=>t.name==='recover-initial-twice')
assert.equal(tr.recoveries.length,2);assert.equal(tr.rows.length,120)
const dir=await mkdtemp(join(tmpdir(),'x29-cut-camera-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(dir,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules')); await symlink(deps,join(dir,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(dir,p)).href)
 const [T,grid,atlas,surface,v]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/grid.js'),load('src/city/atlas.js'),load('src/city/surface-tiles.js'),load('src/visibility.js')])
 assert.equal(T.REVISION,'187')
 const scene=new T.Scene(),u={reach:{value:0},resolution:{value:new T.Vector2()}},draw=surface.surfaceTiles(scene,new T.MeshBasicMaterial(),u,new T.MeshBasicMaterial()),vis=new v.Visibility({detail:{value:0}})
 const bits=x=>{const b=Buffer.alloc(4);b.writeFloatLE(x);return b.readUInt32LE()}
 function camera(state,yaw,portrait=false){
  const {x,z,azimuth}=state.pose.body,angle=azimuth+yaw,w=portrait?393:852,h=portrait?852:393,y=atlas.elevation(x,z),dx=Math.sin(angle),dz=Math.cos(angle)
  vis.mode='auto';vis.update(0,'eco',0);u.reach.value=vis.city;u.resolution.value.set(w,h)
  const eye=new T.Vector3(x-dx*6.14,y+2.32,z-dz*6.14),c=new T.PerspectiveCamera(53,w/h,.23,915)
  c.position.copy(eye);c.lookAt(x+dx*18,y+1,z+dz*18);c.updateMatrixWorld(true)
  const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
  draw({x,z},f,eye)
  const bins=scene.children.map(({geometry:g})=>Array.from({length:g.instanceCount},(_,i)=>{
   const a=g.attributes.tileOrigin.array,wx=a[2*i],wz=a[2*i+1],col=(grid.wrap(wx)+1050)/60,row=(grid.wrap(wz)+1050)/60
   return [row*36+col,Math.floor(row/2)*18+Math.floor(col/2),bits(wx),bits(wz)]
  }))
  return {x,z,tick:state.ticks,warp:state.recoveryWarp,azimuth,eye:eye.toArray(),planes:f.planes.map(p=>[...p.normal.toArray(),p.constant]),reach:vis.city,width:w,height:h,bins}
 }
 const shots=tr.recoveries.map(a=>({before:camera(a.before,0),rotate:camera(a.before,.94,true),after:camera(a.after,0)}))
 assert.deepEqual(shots[0].before.bins,shots[1].after.bins)
 assert.notDeepEqual(shots[0].before.bins,shots[0].rotate.bins)
 const rows=tr.rows.map((r,i)=>({raw:r.command,camera:camera(r.expected,.006*i,i%19===0)}))
 const s=JSON.stringify({pin,tree,shots,rows});await writeFile(resolve(out),s,{flag:'wx'})
 console.log('CITY_CUT_SOURCE_PASS '+JSON.stringify({shots:6,rows:rows.length,sha256:hash(s)}))
}finally{await rm(dir,{recursive:true,force:true})}
