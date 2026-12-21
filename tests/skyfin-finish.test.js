import assert from 'node:assert/strict'
import test from 'node:test'
import {Color,Raycaster} from 'three'
import {makeCar,vehicleParts} from '../src/cars.js'
import {garageFinish,models,rims} from '../src/garage.js'
import {paintOf} from '../src/paint.js'
import {profile} from '../src/duel.js'
import {skyfinFinish} from '../src/skyfin-finish.js'

const slot=models.findIndex(x=>x[0]==='Skyfin')
test('Skyfin showroom keeps the existing palette and never repaints old saves',()=>{
  assert.equal(slot,28)
  const fresh=garageFinish(slot)
  assert.deepEqual(fresh,{paint:3,rim:3,stripe:false,coat:0x9954cd,kit:0})
  assert.equal(paintOf(profile({variant:slot,...fresh})),0x9954cd)
  assert.deepEqual(rims[fresh.rim],['Ice',0x70fffb])
  // An old default-looking slot is indistinguishable from deliberate Plasma.
  const old=garageFinish(slot,{paint:3,rim:3,stripe:false})
  assert.equal(old.coat,undefined);assert.equal(paintOf(old),0x8841ff)
  const custom={paint:2,rim:1,stripe:true,coat:0x1246ab,kit:0xb65,ink:'acdeb9087dfe0071'}
  assert.deepEqual(garageFinish(slot,custom),custom)
  assert.deepEqual(garageFinish(slot,fresh),fresh)
  assert.equal(garageFinish(31).coat,0xc2cbd8)
})

test('factory lacquer hugs the door and hood, leaves glass alone and remains printable',()=>{
  const sideX=(z,y)=>.946+.04*z*z+.03*y,hoodY=(z,x)=>.81+.08*z+.02*x
  const p=new vehicleParts.Panels();skyfinFinish(p,vehicleParts,sideX,hoodY)
  const g=p.geometry(),{position,finish,normal}=g.attributes
  try{
    assert.deepEqual(Object.keys(g.attributes).sort(),['finish','normal','position'])
    assert.equal(g.groups.length,0);assert.ok(g.index.count>0 && g.index.count/3<=480)
    const mirrored=new Set(),hoodInk=new Set(),doorInk=new Set();let left=0,right=0
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      assert.equal(finish.getW(i),6,'owner art must project on top')
      const pigment=new Color(finish.getX(i),finish.getY(i),finish.getZ(i)).getHex()
      if(z < -1){
        assert.ok(Math.abs(y-hoodY(z,Math.abs(x))-.004)<.00001)
        assert.ok(normal.getY(i)>.98);assert.ok(z>=-2.0 && z< -1.05)
        hoodInk.add(pigment)
      }else{
        const lift=Math.abs(x)-sideX(z,y)
        assert.ok(Math.abs(lift-.006)<.00001||Math.abs(lift-.010)<.00001)
        assert.ok(normal.getX(i)*Math.sign(x)>.98);assert.ok(z<1.61 && y>.22 && y<.85)
        if(z>1)assert.ok(Math.hypot(y-.339,z-1.38)>.39,'wheel must clear the painted arch')
        doorInk.add(pigment)
      }
      if(x===0)continue
      const key=[Math.abs(x),y,z,pigment].join(':')
      if(x<0){mirrored.add(key);left++}else{assert.ok(mirrored.has(key));right++}
    }
    assert.equal(left,right);assert.equal(hoodInk.size,3);assert.equal(doorInk.size,5)
  }finally{g.dispose()}
})

test('mounted bonnet shows both violet and forked green flames; markings reach the door skin',()=>{
  const car=makeCar(paintOf(garageFinish(slot)),'hero',slot)
  try{
    car.updateMatrixWorld(true)
    const body=car.children[0].children[0],finish=body.geometry.attributes.finish
    const ray=new Raycaster(),paintAt=(x,y,z,dx,dy)=>{
      ray.ray.origin.set(x,y,z);ray.ray.direction.set(dx,dy,0)
      const {face}=ray.intersectObject(body,false)[0],i=face.a
      return finish.getW(i)<0?'coat':new Color(finish.getX(i),finish.getY(i),finish.getZ(i)).getHex()
    }
    const pigments=new Set([0x64e67c,0x89f475,0xa6f7a4]);let green=0,base=0,hits=0
    for(let row=0;row<18;row++)for(let col=0;col<20;col++){
      const pigment=paintAt(.92*(col+.5)/20,3,-2.08+(row+.5)/18,0,-1)
      if(pigments.has(pigment))green++;if(pigment==='coat')base++;hits++
    }
    assert.ok(green/hits>.43&&green/hits<.64,'green cannot blanket the violet bonnet')
    assert.ok(base/hits>.31,'enough exposed, customizable primary paint')
    const colors=new Set()
    for(let row=0;row<9;row++)for(let col=0;col<18;col++)
      colors.add(paintAt(3,.23+.49*(row+.5)/9,-.94+1.88*(col+.5)/18,-1,0))
    for(const c of [0xdad7e4,0xa7e1d4,0xe38a48,'coat'])assert.ok(colors.has(c),'missing side colour: '+c)
  }finally{car.userData.release()}
})
