import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Ray} from 'three'
import {makeCar} from '../src/cars.js'
import {kitValue,fitPart,partAt,signatureKit} from '../src/body-kit-code.js'
import {spareBodyKit,toggleBodyStock} from '../src/garage-body-stock.js'
import {makeBodyLook} from '../src/garage-body-looks.js'
import {profile} from '../src/duel.js'
import {driverFinish} from '../src/plate.js'

test('both workshop part flags compose without changing old or aliasing noncanonical kit IDs',()=>{
  let total=0;const codes=new Set()
  for(let f=0;f<=5;f++)for(let s=0;s<5;s++)for(let a=0;a<5;a++)for(let r=0;r<=5;r++)for(let w=0;w<6;w++){
    const parts=[f,s,a,r,w],code=parts.reduce((c,v,i)=>fitPart(c,i,v),0)
    assert.equal(kitValue(code),code);assert.deepEqual(parts.map((_,i)=>partAt(code,i)),parts)
    assert.equal([4,3,2,1,0].reduce((c,i)=>fitPart(c,i,parts[i]),0),code)
    if(f<5&&r<5)assert.equal(code&0xc0000,0)
    codes.add(code);total++
  }
  assert.equal(total,5400);assert.equal(codes.size,total);assert.equal(fitPart(fitPart(0,0,5),3,5),0xc0000)
  for(const n of [0x41000,0x40001,0x88000,0x80080,0xfffff,0x100000])assert.equal(kitValue(n),0)
  const base=signatureKit(),kit=fitPart(fitPart(base,0,5),3,5),s={variant:32,tunes:[]}
  s.tunes[32]={kit};assert.equal(profile({...driverFinish(s),variant:32}).kit,kit)
  assert.equal(makeBodyLook(s,32,'Tidal',kit).kit,kit);assert(toggleBodyStock(s));assert.equal(spareBodyKit(s),kit)
  assert(toggleBodyStock(s));assert.equal(s.tunes[32].kit,kit)
})

const V=(x,y,z)=>new Vector3(x,y,z),hit=new Vector3()
function triangles(g,start,end,filter=()=>true){
  const pos=g.attributes.position,q=g.index.array,verts=new Map(),res=[]
  const v=i=>{if(!verts.has(i))verts.set(i,new Vector3().fromBufferAttribute(pos,i));return verts.get(i)}
  for(let i=start;i<end;i+=3){const t=[v(q[i]),v(q[i+1]),v(q[i+2])];if(t.some(filter))res.push(t)}
  return res
}
function pierces(a,b,base){
  const delta=b.clone().sub(a),length=delta.length(),ray=new Ray(a,delta.normalize())
  return base.some(t=>ray.intersectTriangle(...t,false,hit)&&hit.distanceTo(a)<=length)
}
test('on every hero shell the assemblies contact the body, leave OEM outlets/plates clear and retain one body draw',t=>{
  let fits=0,rayCount=0,minWheel=1;const faceCounts=new Set()
  for(let id=0;id<33;id++){
    const car=makeCar(0xcc688b,'hero',id,{closeCarDetail:true},true),mesh=car.children[0].children[0]
    const stock=mesh.geometry,mat=mesh.material,points=stock.attributes.position.count,indices=stock.index.count
    const renderables=()=>{let n=0;car.traverse(o=>{if(o.isMesh)n++});return n}
    const draws=renderables(),stance=()=>car.userData.wheels.map(w=>w.position.toArray()),wheels=stance()
    const tire=car.children.find(o=>o.isInstancedMesh).geometry.attributes.position
    let radius=0
    for(let i=0;i<tire.count;i++)radius=Math.max(radius,Math.hypot(tire.getX(i)*car.userData.wheels[0].scale.x,tire.getY(i),tire.getZ(i)))
    const set=code=>car.userData.customize(0xcc688b,false,0xffffff,'TIDAL',code)
    try{
      for(const slot of [0,3]){
        const front=slot===0,tag=id+' slot '+slot
        set(fitPart(0,slot,5));const g=mesh.geometry,p=g.attributes.position
        const base=triangles(stock,0,indices,v=>(front?v.z<-1.40:v.z>1.82)&&v.y<.63)
        const extra=triangles(g,indices,g.index.count);faceCounts.add(extra.length)
        assert(extra.length>=250&&extra.length<=460,tag)
        assert.equal(mat,mesh.material);assert.equal(draws,renderables());assert.equal(g.groups.length,0);assert.deepEqual(stance(),wheels)
        for(const s of [-1,1]){
          const side=extra.filter(v=>v[0].x*s>.01)
          assert(side.some(tri=>tri.some((v,i)=>pierces(v,tri[(i+1)%3],base))),tag+' floating mount '+s)
        }
        let clear=1
        for(let i=points;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
          assert(Number.isFinite(x+y+z)&&Math.abs(x)<1.07&&y>.065&&y<.34,tag+' outside body envelope')
          // Continuous yaw/spin bound around a wheel, with body pitch ±.20
          // and roll ±.22. The rod's narrow inboard carrier passes alongside
          // the front axle instead, so bound lateral separation independently.
          const hub=car.userData.wheels[front?0:2].position,dy=Math.abs(y+mesh.position.y)
          const dz=Math.abs(z)*Math.cos(.20)-(dy+Math.abs(x)*Math.sin(.22))*Math.sin(.20)-Math.abs(hub.z)
          const dx=Math.abs(hub.x)-Math.abs(x)-dy*Math.sin(.22)
          clear=Math.min(clear,Math.max(dz,dx)-radius)
        }
        assert(clear>.005,tag+' wheel sweep clearance '+clear);minWheel=Math.min(minWheel,clear)
        if(!front){
          const probes=[],q=stock.attributes.position
          if(!car.userData.exhaustSide)for(const [x,y,z] of car.userData.exhaust)
            for(const [dx,dy] of [[0,0],[.041,0],[-.041,0],[0,.041],[0,-.041]])probes.push(V(x+dx,y+dy,z-.002))
          for(let j=0;j<points;j++)if(stock.attributes.finish.getW(j)===4)probes.push(new Vector3().fromBufferAttribute(q,j))
          const dir=V(0,0,1)
          for(const pt of probes){
            const r=new Ray(pt,dir);assert(!extra.some(t=>r.intersectTriangle(...t,false,hit)),tag+' rear outlet/glyph blocked '+pt.toArray())
          }
          // No black polygon faking either bore, even from its entrance.
          for(const s of [-1,1]){
            const r=new Ray(V(.20*s,.165,2.60),V(0,0,-1))
            assert(!extra.some(t=>r.intersectTriangle(...t,false,hit)),tag+' capped or obstructed bellmouth')
          }
          rayCount+=probes.length+2
        }
        fits++
      }
      set(0);assert.equal(mesh.geometry,stock)
    }finally{car.userData.release()}
  }
  t.diagnostic(JSON.stringify({fits,rayCount,triangleDeltas:[...faceCounts],minWheelClearanceMM:+(minWheel*1000).toFixed(1)}))
})
