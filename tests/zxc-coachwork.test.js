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
      const lip=front(.03,.655),floor=front(.09,.655),blade=front(.067,.655),bridge=front(.023,.655)
      assert(lip.tag>0&&lip.tag<1&&floor.tag===0&&blade.tag>0&&blade.tag<1)
      assert(floor.p.z-blade.p.z>.025&&floor.p.z-lip.p.z>.042,'vertical blade and rim project out of the black floor')
      assert(bridge.tag===6&&bridge.p.z>lip.p.z+.04,'body-coloured nose between the two rims')
      const main=front(.16,.325),wall=front(.55,.325),brakeDuct=front(.749,.325)
      assert(main.tag===0&&brakeDuct.tag===0&&wall.tag<0)
      // The whole fascia turns back at the shoulders. Measure recess depth
      // against each duct's own painted upper and lower lip, at the same x.
      for(const [x,well,y0,y1] of [[.16,main,.225,.425],[.749,brakeDuct,.225,.425]]){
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
      for(const [x,y] of [[.49,.681],[.70,.69],[.85,.70]])assert.equal(rear(x,y).tag,2,'boot and fender brake sections both light up')
      for(const [x,y] of [[.5,.741],[.85,.789]])assert(rear(x,y).tag>0&&rear(x,y).tag<1,'clear indicator is independent of braking')
      assert(rear(.629,.716).tag<.12,'the deep boot shut separates two lens housings')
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
    const stock=ys();assert(stock.every(({p,tag})=>p.y>1.20&&p.y<1.26&&tag>=0&&tag<.1))
    car.userData.customize(0xc5c8cb,false,0xffffff,'ZXC',fitPart(0,4,1))
    assert(ys().every(({p})=>p.y<1),'both the foil and the uprights are cut from the stock mesh')
  })
})

test('ZXC boot is a stamped silver well with wrapped lamps and a full cobalt lower valance',()=>{
  stock((_,sample)=>{
    for(const s of [-1,1]){
      const rear=(x,y)=>sample([s*x,y,3],[0,0,-1])
      const floor=rear(.28,.701),cheek=rear(.413,.701),handle=rear(.23,.840),glyph=rear(.14,.706)
      assert(floor.tag<0&&cheek.tag<0&&handle.tag<0,'all sides of the well retain the garage body colour')
      assert.equal(glyph.tag,4,'owner plate still visible and on the recessed mounting surface')
      assert(cheek.p.z-floor.p.z>.048&&handle.p.z-glyph.p.z>.04&&glyph.p.z-floor.p.z>.018)
      assert.equal(rear(.32,.234).tag,6,'solid central factory-lacquer bumper')
      // The GTR widebody has inset brake-air grilles, not exhausts.
      // Specific grille depth and mesh probes live in zxc-e46-period-rear.
      assert.equal(rear(.32,.282).tag,6,'no projecting central exhaust rim')
      assert(rear(.32,.517).p.z-rear(.32,.422).p.z>.033,
        'the projected horizontal rub beam has its own recessed wash below')
      assert(rear(.32,.180).p.z-rear(.32,.325).p.z>.019,
        'the trailing lower lip stands outside the lower bumper plane')
      // Sweep through the corner from the boot centre toward the rear arch:
      // no gap to the cabin/undertray where the coloured fascia turns.
      for(const y of [.23,.34,.49,.537]){
        let previous,previousTag
        for(let i=0;i<=45;i++){
          const theta=i*Math.PI/90,dx=s*Math.sin(theta),dz=Math.cos(theta)
          const hit=sample([3*dx,y,1.81+3*dz],[-dx,0,-dz])
          assert(hit.tag===6||hit.tag>=0&&hit.tag<.35,'blue stamped bumper or distinct recessed graphite grille')
          if(previous){
            // A ray leaving the deeper lower cooling channel may jump
            // from its graphite floor to the pressed outer skin. Everywhere
            // else retain the continuous painted-surface tolerance.
            const channel=y===.23&&(hit.tag===6)!==(previousTag===6)
            assert(previous.distanceTo(hit.p)<(channel?.12:hit.tag===6&&previousTag===6?.062:.09),
              'bumper corner has a break beyond the recessed grille')
          }
          previous=hit.p;previousTag=hit.tag
        }
      }
      for(const z of [2.093,2.104,2.120]){
        const lens=sample([2*s,.706,z],[-s,0,0])
        assert.equal(lens.tag,2,'brake lens returns onto the actual rear quarter')
      }
    }
  })
})
