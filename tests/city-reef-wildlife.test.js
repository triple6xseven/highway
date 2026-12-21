import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Matrix4,Scene,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from '../src/island-assets.js'
import {makeFauna} from '../src/fauna.js'
import {makeTide} from '../src/city/tide.js'
import {mantaPockets,reefSwim,whalePockets} from '../src/city/reef-wildlife.js'
import {block,cell,elevation,oceanDepth,reefCenter,street,wrap} from '../src/city/atlas.js'
import {obstacles} from '../src/city/blocks.js'

const asset=new URL('../public/islands.glb',import.meta.url)
const island=async()=>{
  const f=await readFile(asset)
  return islandGeometry(await new GLTFLoader().parseAsync(f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength),''))
}
const at=(d,x,to)=>to.set(x*1.52,5,-d)
const whaleScene=()=>{
  const scene=new Scene(),clock={value:0}
  const tick=makeFauna(scene,{clock,flow:{value:0}},at,true)
  const [sharks]=scene.children
  return {sharks,clock,tick}
}
function radiusAndDrop(mesh,isManta){
  const pos=mesh.attributes.position
  let radius=0,drop=0
  for(let i=0;i<pos.count;i++){
    const sx=pos.getX(i),px=Math.abs(sx),py=pos.getY(i),pz=pos.getZ(i)
    // Bounds cover all animation phases, including combined bank +
    // foreshortening. They are intentionally wider than sampled poses.
    const tip=Math.max(0,pz-2),amt=(px*.2)**2
    const tail=Math.max(0,Math.min(1,.41-sx*.0535))**2
    const X=isManta?px+.22*tip:px+.6*tail
    const Z=isManta?Math.abs(pz):Math.abs(pz)+2.75*tail
    const plus=isManta?2.37*amt+.18*tip:.73
    const minus=isManta?1.69*amt+.18*tip:.73
    radius=Math.max(radius,Math.hypot(X,Math.max(Math.abs(py+plus),Math.abs(py-minus)),Z))
    drop=Math.max(drop,minus-py+X*Math.sin(.058)+(isManta?Z*Math.sin(.052):0))
  }
  return {radius,drop}
}
function clearance(pocket,{radius,drop}){
  // The footprint is a compact rectangle strictly inside a paved grid
  // block. In this part of the reef every transverse road is straight.
  const dx=pocket.rx+pocket.scale*radius
  const dz=pocket.rz+pocket.scale*radius
  assert(Math.max(dx,dz)<block*.5-11.46,'full deformed body leaves the open-water pocket')
  assert.equal(street(pocket.x,pocket.z),block*.5)
  assert(oceanDepth(pocket.x,pocket.z)>.75)
  const points=(a,b)=>Array.from({length:Math.ceil(b/cell)-Math.floor(a/cell)+1},(_,i)=>(Math.floor(a/cell)+i)*cell)
  let floor=-Infinity
  // Every surface triangle stays below its highest lattice corner.
  for(const x of points(pocket.x-dx,pocket.x+dx))for(const z of points(pocket.z-dz,pocket.z+dz))
    floor=Math.max(floor,elevation(x,z))
  for(const b of obstacles){
    if(Math.abs(wrap(b.x-pocket.x))>b.w/2+dx||Math.abs(wrap(b.z-pocket.z))>b.d/2+dz)continue
    floor=Math.max(floor,b.top)
  }
  const belly=pocket.y-1.25-pocket.scale*drop
  assert(belly>floor+1.6,`body at ${pocket.x},${pocket.z} clears floor/roofs by only ${belly-floor}m`)
  return belly-floor
}
test('reef sharks and the real glTF manta stay out of both streets and the car envelope',async()=>{
  const {sharks}=whaleScene(),{manta}=await island()
  const whaleBounds=radiusAndDrop(sharks.geometry,false),mantaBounds=radiusAndDrop(manta,true)
  for(const p of whalePockets)clearance(p,whaleBounds)
  for(const p of mantaPockets)clearance(p,mantaBounds)
})
test('actual renderer batches still show animals at the old crossings, now in a different block',async()=>{
  const v=new Vector3(),m=new Matrix4()
  const {sharks,clock,tick}=whaleScene()
  // Previous shader-deformed whale vertex reached 0.614 m above the
  // pavement on x=120 at this station (t=5.25s).
  const sharkCrossing={x:120,z:-533.461}
  const s=175+reefCenter-wrap(sharkCrossing.z+reefCenter)
  clock.value=5.25
  tick({...sharkCrossing,s,nitro:0,airY:0},.88,false,false)
  assert(sharks.visible&&sharks.count>0)
  for(let i=0;i<sharks.count;i++){
    sharks.getMatrixAt(i,m)
    v.setFromMatrixPosition(m)
    const p=whalePockets.find(row=>Math.abs(v.x-row.x)<=row.rx+.001&&Math.abs(v.z+sharkCrossing.z-row.z)<=row.rz+.001&&Math.abs(v.y-row.y)<=1.251)
    assert(p,'rendered shark left its reserved water volume')
    const expected=reefSwim(p,clock.value,{})
    assert(Math.abs(v.x-expected.x)<.001&&Math.abs(v.z+sharkCrossing.z-expected.z)<.001)
  }
  // Old glTF manta wing swept through the centre of x=0 at t=68.75s.
  const rayCrossing={x:0,z:-641.814}
  const {manta}=await island(),world=new Scene(),u={abyss:{value:1},tideTime:{value:68.75}}
  const update=makeTide(world,u,{manta},()=>{})
  update({player:rayCrossing},new Vector3(rayCrossing.x,3,rayCrossing.z),{intersectsBox:()=>false,intersectsSphere:()=>false},false,false)
  const rays=world.children[0].children.find(mesh=>mesh.geometry===manta)
  assert(rays.visible&&rays.count>0)
  for(let i=0;i<rays.count;i++){
    rays.getMatrixAt(i,m)
    const p=mantaPockets[m.elements[3]],expected=reefSwim(p,u.tideTime.value,{})
    v.setFromMatrixPosition(m)
    assert(Math.abs(wrap(v.x-expected.x))<.001&&Math.abs(wrap(v.z-expected.z))<.001)
    assert(Math.abs(v.y-expected.y)<.001)
  }
})
test('reef paths close smoothly and have fixed world addresses across the map seam',()=>{
  for(const p of [...whalePockets,...mantaPockets]){
    assert.deepEqual(reefSwim(p,p.period,{}),reefSwim(p,0,{}))
    const a=reefSwim(p,p.period-.0001,{}),b=reefSwim(p,.0001,{})
    assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.001)
  }
  const {sharks,clock,tick}=whaleScene(),m=new Matrix4()
  clock.value=5.25
  const collect=z=>{
    tick({x:-180,z,s:175+reefCenter-wrap(z+reefCenter)},.88,false,false)
    const out=[]
    for(let i=0;i<sharks.count;i++){
      sharks.getMatrixAt(i,m)
      out.push([m.elements[12],m.elements[13],wrap(m.elements[14]+z)])
    }
    return out
  }
  const from=collect(1079.99),to=collect(-1079.99)
  assert(from.length>0&&from.length===to.length)
  for(let i=0;i<from.length;i++)assert(Math.hypot(...from[i].map((x,j)=>x-to[i][j]))<.001)
})
