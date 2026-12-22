import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'

function stock(check){
  const car=makeCar(0xc5c8cb,'hero',31,{closeCarDetail:true},true)
  try{
    car.userData.drive();car.updateMatrixWorld(true)
    const mesh=car.children[0].children[0],ray=new Raycaster()
    const sample=(pt,dir)=>{
      ray.set(new Vector3(...pt),new Vector3(...dir))
      const hit=ray.intersectObject(mesh,false)[0]
      assert(hit,'sample ray must reach the attached body')
      return {p:hit.point,tag:mesh.geometry.attributes.finish.getW(hit.face.a)}
    }
    check(car,sample)
  }finally{car.userData.release()}
}

test('E46 nose has two separate framed kidney wells with blades and real inset lower ducts',()=>{
  stock((_,sample)=>{
    for(const s of [-1,1]){
      const front=(x,y)=>sample([s*x,y,-3],[0,0,1])
      const lip=front(.03,.736),floor=front(.09,.736),blade=front(.077,.736),bridge=front(.02,.736)
      assert(lip.tag>0&&lip.tag<1&&floor.tag===0&&blade.tag>0&&blade.tag<1)
      assert(floor.p.z-blade.p.z>.025&&floor.p.z-lip.p.z>.042,'vertical blade and rim project out of the black floor')
      assert(bridge.tag===6&&bridge.p.z>lip.p.z+.04,'body-coloured nose between the two rims')
      const main=front(.16,.35),wall=front(.62,.35),brakeDuct=front(.749,.32)
      assert(main.tag===0&&brakeDuct.tag===0&&wall.tag<0)
      // The whole fascia turns back at the shoulders. Measure recess depth
      // against each duct's own painted upper and lower lip, at the same x.
      for(const [x,well,y0,y1] of [[.16,main,.236,.450],[.749,brakeDuct,.238,.395]]){
        for(const y of [y0,y1]){
          const lip=front(x,y)
          assert(lip.tag<0&&well.p.z-lip.p.z>.075,'duct must be recessed inside the painted bumper')
        }
      }
    }
  })
})

test('E46 retains split rectangular brake and indicator clusters, two open side pipes and a modelled cabin behind the glass',()=>{
  stock((_,sample)=>{
    for(const s of [-1,1]){
      const rear=(x,y)=>sample([s*x,y,3],[0,0,-1])
      for(const [x,y] of [[.49,.71],[.70,.69]])assert.equal(rear(x,y).tag,2,'boot and fender brake sections both light up')
      for(const [x,y] of [[.5,.75],[.85,.78]])assert(rear(x,y).tag>0&&rear(x,y).tag<1,'clear indicator is independent of braking')
      assert.notEqual(rear(.635,.716).tag,2,'the boot shut separates the two lamp sections')
    }
    for(const z of [.53,.688]){
      const bore=sample([2,.237,z],[-1,0,0]),rim=sample([2,.286,z],[-1,0,0])
      assert.equal(bore.tag,0);assert(rim.tag>0&&rim.tag<1&&rim.p.x-bore.p.x>.016)
    }
    // This helper probes only the opaque body. Behind the transparent
    // windscreen there must still be a dashboard, not a painted bonnet
    // or an empty hole to the road. Exterior pane coverage is tested separately.
    const dash=sample([.29,3,-.58],[0,-1,0]),floor=sample([0,3,.91],[0,-1,0])
    assert(dash.tag>=0&&dash.tag<1&&dash.p.y<.92)
    assert(floor.tag===0&&floor.p.y<.54)
  })
})

test('the wide black stock wing is removable throughout its span',()=>{
  stock((car,sample)=>{
    const ys=()=>[-.94,-.35,0,.35,.94].map(x=>sample([x,3,2.088],[0,-1,0]))
    const stock=ys();assert(stock.every(({p,tag})=>p.y>1.44&&tag>=0&&tag<.1))
    car.userData.customize(0xc5c8cb,false,0xffffff,'ZXC',fitPart(0,4,1))
    assert(ys().every(({p})=>p.y<1),'both the foil and the uprights are cut from the stock mesh')
  })
})
