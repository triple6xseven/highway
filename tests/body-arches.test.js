import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'
import {fitPart,signaturePart} from '../src/body-kit.js'

test('all fitted signature arches clear the visible tyre envelope through the steering rack sweep',t=>{
  let closest=Infinity,samples=0
  for(let id=0;id<33;id++){
    const c=makeCar(0x2988cf,'hero',id)
    const mesh=c.children[0].children[0],stock=mesh.geometry.attributes.position.count
    try{
      c.userData.customize(0x2988cf,false,0xffffff,'',fitPart(0,2,signaturePart(2)))
      const {index,attributes:{position:p}}=mesh.geometry
      for(const rack of [-.57,-.39,-.21,0,.21,.39,.57]){
        c.userData.drive(rack)
        const wheels=c.userData.wheels.map(w=>[w.position,Math.sin(w.rotation.y),Math.cos(w.rotation.y)])
        for(let i=0;i<index.count;i+=3){
          const j=index.getX(i),k=index.getX(i+1),l=index.getX(i+2)
          if(j<stock)continue
          // Sample triangle interiors, not just vertices. The 16cm lateral
          // cylinder contains the widest stock rubber; its radius is 33.8cm.
          for(let m=0;m<=4;m++)for(let n=0;n<=4-m;n++){
            const a=m*.25,b=n*.25,c=1-a-b
            const x=a*p.getX(j)+b*p.getX(k)+c*p.getX(l)
            const y=a*p.getY(j)+b*p.getY(k)+c*p.getY(l)
            const z=a*p.getZ(j)+b*p.getZ(k)+c*p.getZ(l)
            for(const [w,sin,cos] of wheels){
              const dz=z-w.z
              if(Math.abs(dz)>.50)continue
              const dx=x-w.x
              if(Math.abs(cos*dx-sin*dz)>=.16)continue
              const r=Math.hypot(y-w.y,sin*dx+cos*dz)
              closest=Math.min(closest,r);samples++
              assert.ok(r>.338,`car ${id} rack ${rack} tyre radius ${r}`)
            }
          }
        }
      }
    }finally{c.userData.release()}
  }
  assert(samples>10000)
  t.diagnostic(JSON.stringify({fleet:33,steeringAngles:7,envelopeSamples:samples,nearestRadialMetres:closest}))
})
