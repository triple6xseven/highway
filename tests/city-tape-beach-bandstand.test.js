import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,mapDistrict,oceanDepth,street} from '../src/city/atlas.js'
import {chunks,insideSolid} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {paintTapeBandstand} from '../src/city/tape-beach-bandstand.js'
import {tapeBandstandSolids} from '../src/city/tape-beach-bandstand-plan.js'
import {City,floorAt} from '../src/city/drive.js'
import {sites} from '../src/city/street-plan.js'
import {streetscape} from '../src/city/monuments.js'

const pack=g=>g.index.array.byteLength+g.attributes.position.array.byteLength+g.attributes.tint.array.byteLength
const pt=(g,i)=>{
  const p=g.attributes.position,j=g.index.getX(i)
  return [p.getX(j),p.getY(j),p.getZ(j)]
}

test('the Tape Beach bandstand bakes into one dry-side tile without encroaching on travel',()=>{
  const mesh=new TileWriter(),active=chunks.filter(c=>paintTapeBandstand(mesh,c))
  assert.deepEqual(active.map(c=>[c.x,c.z]),[[60,780]])
  const g=mesh.finish()
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  assert.ok(max.y-min.y>8,'shell silhouette is not a flat sign')
  assert.ok(g.index.count<=380*3&&pack(g)<8500)
  for(const x of [min.x,max.x])for(const z of [min.z,max.z]){
    assert.equal(mapDistrict(x,z),7)
    assert.ok(oceanDepth(x,z)<.06&&street(x,z)>=20)
  }
  const overlaps=(x,z,r,d)=>x+r>min.x&&x-r<max.x&&z+d>min.z&&z-d<max.z
  const local=active[0].nearby.filter(b=>overlaps(b.x,b.z,b.w/2,b.d/2))
  const shape=({x,y,z,w,d,h,kind})=>({x,y,z,w,d,h,kind})
  assert.deepEqual(local.map(shape),tapeBandstandSolids,'only the named stage and seat components occupy the plot')
  assert.ok(!sites.some(b=>overlaps(b.x,b.z,b.radius,b.radius)))
  assert.ok(max.z<770&&min.z>734+5,'leaves pull-in space and reef gate clear')

  const full=new TileWriter()
  full.brush=()=>{}
  full.glow=()=>{}
  streetscape(full,active[0])
  const combined=full.finish()
  for(let i=0;i<g.index.count;i++)assert.deepEqual(pt(combined,i),pt(g,i))
  const tint=combined.attributes.tint,kelp=[]
  for(let i=g.index.count;i<combined.index.count;i++){
    const v=combined.index.getX(i)
    if(tint.getX(v)===0x24&&tint.getY(v)===0x55&&tint.getZ(v)===0x74)kelp.push(pt(combined,i)[2])
  }
  assert.equal(kelp.length,5*6*6,'keeps all five original six-sided stalks')
  assert.ok(kelp.every(z=>z>780),'keeps the existing reef stems behind the waterfront')
  for(let i=0;i<g.index.count;i+=3){
    const a=pt(g,i),b=pt(g,i+1),c=pt(g,i+2)
    const u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k])
    assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>.0001)
  }
})

test('existing waterfront avenue and pull-in provide an unobstructed bandstand approach',()=>{
  // Straight route from the road centre through the curb and past the
  // existing breakables without touching the stage or the bench deck.
  for(let z=720;z<=734;z++){
    const y=elevation(67.5,z)
    assert.ok(Math.abs(y)<.12&&!insideSolid(67.5,y+.5,z,1.25))
    assert.ok(!sites.some(b=>Math.hypot(b.x-67.5,b.z-z)<b.radius+1.25))
  }
  // Driver eye from the moving lane towards the mouth of the shell.
  for(let i=0;i<30;i++){
    const f=i/30,x=34+(61-34)*f,z=720+(753-720)*f,y=1.62+(8.92-1.62)*f
    assert.ok(y>elevation(x,z)&&!insideSolid(x,y,z))
  }
})

const driveStraight=(x,z,goal)=>{
  const g=new City(1,0,'sport'),p=g.player
  assert(g.travel('long',0,{x,z,azimuth:Math.PI,altitude:elevation(x,z)}))
  for(let n=0;n<960&&p.z<goal&&!g.hits;n++)g.step(1/120,{throttle:.65,brake:0,steer:0})
  assert.equal(g.streets.total,0,'no street prop supplied or masked this impact')
  return g
}

test('stock car stops on the painted stage and counts a real bench impact',()=>{
  for(const [x,z,face] of [[61,740,751],[54.1,737,742.17]]){
    const g=driveStraight(x,z,770),p=g.player
    assert.equal(g.hits,1)
    assert.ok(p.mz<0,'car rebounds rather than passes through')
    assert.ok(Math.abs(p.z+2.38-face)<.03,'front bumper reaches the visible face')
    assert.equal(p.x,x)
  }
  const clear=driveStraight(45.75,740,769)
  assert.equal(clear.hits,0)
  assert.ok(clear.player.z>=769,'ordinary car can drive straight beside the pavilion')
  const note=driveStraight(67.5,720,734)
  assert.equal(note.hits,0)
  assert.ok(note.player.z>=734,'accessible note pull-in is preserved')
})

test('thin stage and bench masses leave the chamfers, under-seat space and shell air open',()=>{
  assert.ok(insideSolid(61,.5,751.001))
  assert.ok(!insideSolid(61,.5,750.999))
  assert.ok(!insideSolid(73,.5,751.01),'front chamfer is not filled by a wide box')
  assert.ok(insideSolid(73,.5,753),'wide central stage is still solid')
  assert.ok(!insideSolid(61,1.58,755),'the decorative shell does not enclose invisible volume')
  assert.equal(floorAt(61,755,2).y,.78,'upper collision surface is the stage, not the canopy')
  assert.ok(insideSolid(51.8,.74,742.68),'rendered end of the bench seat is hittable')
  assert.ok(!insideSolid(51.8,.35,742.68),'space below the overhanging bench is not a fake leg')
})
