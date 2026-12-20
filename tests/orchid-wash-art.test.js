import test from 'node:test'
import assert from 'node:assert/strict'
import {TileWriter} from '../src/city/blocks-view.js'
import {chunks,chunkIndex} from '../src/city/blocks.js'
import {streetscape} from '../src/city/monuments.js'
import {paintOrchidWash} from '../src/city/orchid-wash-art.js'
import {elevation,street} from '../src/city/atlas.js'
import {sites} from '../src/city/street-plan.js'
import {lineX,trails} from '../src/city/trails.js'

const trail=trails.find(t=>t.id==='orchid')
const scene=chunks[chunkIndex(trail.x,-780)]
const packed=g=>g.index.array.byteLength+g.attributes.position.array.byteLength+g.attributes.tint.array.byteLength

test('Orchid Wash spends only the previous skyline budget, keeping its giant orchid',()=>{
  const mesh=new TileWriter()
  let lights=0,stamps=0
  mesh.glow=()=>lights++
  mesh.brush=()=>stamps++
  streetscape(mesh,scene)
  const g=mesh.finish()
  assert.ok(g.index.count/3<340)
  assert.ok(packed(g)<10232)
  assert.equal(lights,8)
  assert.equal(stamps,2)
  assert.equal(paintOrchidWash({},chunks[chunkIndex(trail.x,-660)]),false)
  assert.equal(paintOrchidWash({},chunks[chunkIndex(trails[2].x,-780)]),false)
})

test('Orchid Wash banks hug the terrain and no face crosses the clear dirt line or any solid',()=>{
  const mesh=new TileWriter()
  assert.ok(paintOrchidWash(mesh,scene))
  const {index,attributes:{position:p,tint}}=mesh.finish(),xs=[],zs=[]
  for(let i=0;i<index.count;i+=3){
    const triangle=[]
    for(let j=0;j<3;j++){
      const n=index.getX(i+j),x=p.getX(n),z=p.getZ(n)
      triangle.push([x,p.getY(n),z])
      xs.push(x);zs.push(z)
      assert.ok(x>=trail.x+Math.abs(trail.swing)+12,'protected winding trail corridor')
      assert.equal(tint.getW(n),0,'only the existing untextured matte finish')
    }
    const [[a,b,c],[d,e,f],[u,v,w]]=triangle
    for(let s=0;s<=1;s+=.2)for(let t=0;t+s<=1.001;t+=.2){
      const x=a+(d-a)*s+(u-a)*t,y=b+(e-b)*s+(v-b)*t,z=c+(f-c)*s+(w-c)*t
      assert.ok(x-lineX(trail,z)>15&&street(x,z)>25)
      if(i<54)assert.ok(Math.abs(y-elevation(x,z)-.027)<.0001,'follow both triangles of the terrain grid')
    }
  }
  const [l,r,n,s]=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]
  for(const {x,z,w,d} of scene.nearby)
    assert.ok(x+w*.5<l||x-w*.5>r||z+d*.5<n||z-d*.5>s)
  for(const {x,z,w,d,radius=Math.hypot(w,d)} of sites)
    assert.ok(x+radius<l||x-radius>r||z+radius<n||z-radius>s)
})
