import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {optics} from '../src/illumination.js'

function inspect(check){
  const car=makeCar(0x9d643c,'hero',29)
  try {
    car.updateMatrixWorld(true)
    const body=car.children[0].children[0],g=body.geometry
    const ray=new Raycaster(),point=new Vector3(),direction=new Vector3()
    const sample=(x,y,z,dx,dy,dz)=>{
      ray.set(point.set(x,y,z),direction.set(dx,dy,dz))
      const [hit]=ray.intersectObject(body,false)
      assert.ok(hit,'body has an open seam along the sample ray')
      return {p:hit.point,finish:g.attributes.finish.getW(hit.face.a)}
    }
    check(car,g,sample)
  } finally {car.userData.release()}
}

test('Nightclaw hood has two sunk extractor wells with separated vanes and an intact outer flank',()=>{
  inspect((_,g,sample)=>{
    assert.ok(g.attributes.position.count<=7416&&g.index.count/3<=5786,'stock indexed body budget')
    for(const s of [-1,1]){
      const down=(x,z)=>sample(s*x,3,z,0,-1,0)
      for(const z of [-1.62,-1.46,-1.22,-1.12,-.99]){
        const floor=down(.30,z),spine=down(.10,z)
        assert.equal(floor.finish,0,'clear line of sight to the dark duct floor')
        assert.ok(spine.finish<0&&spine.p.y-floor.p.y>.070,'actual relief, not a black decal')
      }
      for(const z of [-1.57,-1.34,-1.18,-1.07]){
        const vane=down(.30,z)
        assert.ok(vane.finish>0&&vane.finish<1)
        assert.ok(vane.p.y-down(.30,z-.05).p.y>.028,'folded blade stands proud of the well')
      }
      for(const z of [-1.93,-1.84,-1.45,-1.09,-.86]){
        for(const x of [.58,.62,.65,.685])assert.ok(down(x,z).p.y>.8,'hood meets both fenders')
      }
    }
  })
})

test('Nightclaw brake mask retains three separated relief optics inside each existing light socket',()=>{
  inspect((car,_,sample)=>{
    const [[cx,cy,cz,rx]]=optics[29]
    for(const side of [-1,1]) {
      const rear=x=>sample(side*x,cy+.017,3,0,0,-1)
      for(const [x,gap] of [[.34,.41],[.54,.595],[.73,.77]]){
        const core=rear(x),carrier=rear(gap)
        assert.equal(core.finish,2,'each moulded core must follow the existing brake shader')
        assert.equal(carrier.finish,0,'smoked separation must not light up with the brake')
        assert.ok(core.p.z-carrier.p.z>.011,'blade projects out of its socket')
        assert.ok(Math.abs(core.p.z-cz)<.014&&Math.abs(x-cx)<rx,'still registered to the reflection and glow')
      }
      const [x,y,z]=car.userData.exhaust.find(([x])=>Math.sign(x)===side)
      const outlet=sample(x,y,3,0,0,-1)
      assert.ok(Math.abs(outlet.p.z-z)<.02,'outlet still lines up with exhaust effects')
    }
  })
})
