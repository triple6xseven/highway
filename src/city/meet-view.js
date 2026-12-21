import * as T from 'three'
import {archMode,marbleMeet} from './marble-gate.js'
import {paintSunsetGate} from './sunset-gate.js'
import {block,elevation,meetSpots,wrap} from './atlas.js'
import {slots,parked,parkedHidden} from './parked.js'
import {Geometry} from './prop-geometry.js'

const slate=0x342445,ivory=0xccabc2,deep=0x1b1530
const ring=Math.PI*2

function tiles(mesh,m){
  const at=(x,z)=>[x,elevation(x,z)+.041,z]
  for(let i=0;i<8;i++){
    const a=m.z-15+i*3.75,b=a+3.75
    mesh.quad(at(m.x-7,a),at(m.x+7,a),at(m.x+7,b),at(m.x-7,b),i%2?0x584058:0x4c3655,4)
  }
  for(const s of [-1,1]){
    for(const z of [-14,-6,6,14]){
      const x=m.x+7.5*s,Z=m.z+z
      // The lantern is an independent breakable street prop.
      mesh.brush(x,Z,4,5,3,.81)
    }
  }
  const z=m.z-16.5,y=elevation(m.x,z)
  if(!paintSunsetGate(mesh,m,z,y)){
    const finish=(part,kind=0)=>m===marbleMeet?archMode(part,kind):kind
    for(const s of [-1,1]){
      const x=m.x+5.9*s,part=s<0?1:2
      mesh.box(x,elevation(x,z)-.2,z,.79,5.4,.85,slate,finish(part,4))
      mesh.box(x,y+3.85,z,1.52,.38,1.66,ivory,finish(part))
      mesh.box(x,y+4.27,z,1.16,.057,1.04,m.ink,finish(part,2))
    }
    mesh.box(m.x,y+4.30,z,12.6,.41,1.00,slate,finish(0))
    mesh.box(m.x,y+4.33,z+.508,10.84,.086,.041,m.accent,finish(0,2))
    for(let j=0;j<7;j++){
      const x=m.x-4.1+j*1.36
      const a=[x,y+4,z],b=[x+.24,y+3.51,z],c=[x,y+3.12,z],d=[x-.24,y+3.51,z]
      mesh.quad(a,b,c,d,m.ink,finish(0,7))
      mesh.quad([x,y+4,z-.13],[x,y+3.5,z+.16],[x,y+3.12,z-.13],[x,y+3.5,z-.38],m.accent,finish(0,7))
    }
  }
  for(let i=0;i<22;i++){
    const x=m.x-7+14*i/21,Z=m.z-16.2
    const p0=at(x,Z)
    mesh.box(p0[0],p0[1],p0[2],.14,.026,.72,m.accent,2)
  }
}

export function paintMeet(mesh,tile){
  for(const m of meetSpots)if(Math.abs(m.x-tile.x+.001)<block*.5&&Math.abs(m.z-tile.z+.001)<block*.5)tiles(mesh,m)
}

function silhouette(style,color){
  const mesh=new Geometry()
  const glass=0x252641,black=0x131221
  const p=[
    [-2.06,.81,.56],[-1.85,.94,.64],[-.81,.96,.72],[.64,.976,.77],[1.61,.969,.77],[2.14,.91,.63]
  ]
  for(let i=1;i<p.length;i++){
    const [a,x,y]=p[i-1],[b,X,Y]=p[i]
    mesh.quad([-x,y,a],[x,y,a],[X,Y,b],[-X,Y,b],color,7)
    for(const s of [-1,1])mesh.quad([s*x,y,a],[s*X,Y,b],[s*(X-.07),.27,b],[s*(x-.07),.27,a],color,7)
  }
  const z=style===2?-.40:style===1?.49:.1
  const h=style===2?1.09:style===1?1.39:1.24
  const a=[[-.77,.72,z-.99],[.77,.72,z-.99],[.77,.76,z+1.13],[-.77,.76,z+1.13]]
  const b=[[-.60,h,z-.41],[.60,h,z-.41],[.61,h-.026,z+.49],[-.61,h-.026,z+.49]]
  for(let i=0;i<4;i++){const j=(i+1)%4;mesh.quad(a[i],a[j],b[j],b[i],glass,7)}
  mesh.quad(...b,color,7)
  for(const s of [-1,1]){
    mesh.box(s*.66,.45,2.147,.45,.086,.018,0xff4962,2)
    mesh.box(s*.63,.47,-2.083,.37,.061,.022,0xf5ebff,2)
    for(const z of [-1.25,1.36]){
      for(let i=0;i<10;i++){
        const a=i*ring/10,b=(i+1)*ring/10
        const pt=(ax,r,x)=>[s*x,.30+r*Math.sin(ax),z+r*Math.cos(ax)]
        mesh.quad(pt(a,.289,.822),pt(b,.289,.822),pt(b,.289,1.00),pt(a,.289,1.00),black)
        mesh.quad(pt(a,.288,1.009),pt(b,.288,1.009),pt(b,.195,1.012),pt(a,.195,1.012),black)
        mesh.quad(pt(a,.193,1.013),pt(b,.193,1.013),pt(b,.081,1.013),pt(a,.081,1.013),ivory,7)
      }
    }
  }
  mesh.box(0,.27,2.129,1.62,.31,.06,slate)
  mesh.box(0,.25,-2.047,1.66,.25,.07,slate)
  if(style===2)mesh.box(0,.94,1.55,1.77,.071,.32,color,7)
  return mesh.finish()
}

export function buildMeets(scene,material){
  const colors=[0xff627e,0x93f4d0,0x8e77ce,0xeccd80]
  const batches=colors.map((color,i)=>{
    const mesh=new T.InstancedMesh(silhouette(i%3,color),material,parked.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.visible=false
    scene.add(mesh)
    return mesh
  })
  const visibleIds=batches.map(()=>new Int32Array(parked.length).fill(-1))
  const dirty=new Uint8Array(batches.length)
  const matrix=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),3.4)
  return (g,frustum,low)=>{
    const p=g.player,r=low?86:135
    dirty.fill(0)
    for(const mesh of batches)mesh.count=0
    for(const {m,cars} of slots){
      if(Math.hypot(wrap(m.x-p.x),wrap(m.z-p.z))>r+42)continue
      for(const car of cars){
        if(parkedHidden(g.trafficFlow,car.id))continue
        const x=p.x+wrap(car.x-p.x),z=p.z+wrap(car.z-p.z)
        sphere.center.set(x,car.y+.81,z)
        if(!frustum.intersectsSphere(sphere))continue
        const mesh=batches[car.color],index=mesh.count++
        // A visible slot can change when a car explodes or the city wraps.
        const data=mesh.instanceMatrix.array,offset=index*16
        if(visibleIds[car.color][index]===car.id&&data[offset+12]===Math.fround(x)&&data[offset+14]===Math.fround(z))continue
        visibleIds[car.color][index]=car.id
        dirty[car.color]=1
        matrix.makeRotationY(car.angle+(car.side<0?Math.PI:0)).setPosition(x,car.y,z)
        mesh.setMatrixAt(index,matrix)
      }
    }
    for(let i=0;i<batches.length;i++){
      const mesh=batches[i]
      mesh.visible=mesh.count>0
      if(mesh.visible&&dirty[i]){
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
        mesh.instanceMatrix.needsUpdate=true
      }
    }
  }
}
