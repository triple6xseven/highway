import test from 'node:test'
import {paintOf,nearestPaint} from '../src/paint.js'
import {plateText,alphabet,garagePlate,driverFinish} from '../src/plate.js'
import {fitPart,partAt} from '../src/body-kit.js'
import {profile} from '../src/duel.js'
import assert from 'node:assert/strict'
import * as T from 'three'
import { makeCar, makeTraffic } from '../src/cars.js'
import { models as garageModels } from '../src/garage.js'
import { makeRamps } from '../src/ramps.js'

test('each garage body is distinct, bounded and cached',()=>{
  const models=garageModels.map((_,i)=>makeCar(0xff3721,'hero',i))
  const body=model=>model.children[0].children[0]
  assert.equal(new Set(models.map(car=>body(car).geometry)).size,garageModels.length)
  const buffers=new Set()
  for(const model of models){
    const geometry=body(model).geometry
    for(const attr of [geometry.index,...Object.values(geometry.attributes)]){
      // A new design may reuse scratch space, never a finished body.
      const bytes=attr.array.buffer
      assert.equal(bytes.byteLength,attr.array.byteLength)
      assert.ok(!buffers.has(bytes))
      buffers.add(bytes)
    }
  }
  for(const [i,car] of models.entries()){
    const second=makeCar(0xff3721,'hero',i,{},true)
    const solid=body(second).material
    const wheels=second.children.find(o=>o.isInstancedMesh)
    // The reduced wheel program accepts only fixed trim and alloy tags.
    const finish=wheels.geometry.attributes.finish
    for(let n=0;n<finish.count;n++){
      const tag=finish.getW(n)
      assert.ok(tag>=0&&tag<=1||tag>2&&tag<=3)
    }
    second.userData.coverage.y=.36
    second.userData.drive()
    const ghost=body(second).material
    assert.notEqual(ghost,solid)
    assert.equal(wheels.material,ghost)
    assert.equal(ghost.uniforms,solid.uniforms)
    second.userData.coverage.y=1
    second.userData.drive()
    assert.equal(body(second).material,solid)
    assert.equal(wheels.material,solid)
    assert.equal(body(car).geometry,body(second).geometry)
    assert.equal(car.userData.shadow.parent,car)
    assert.equal(car.userData.exhaust.length,i===1||i>=5?2:4)
    for(const [x,y,z] of car.userData.exhaust){
      if(i===31)assert.ok(x>1&&x<1.10&&y>0&&y<.3&&z>.45&&z<.8&&car.userData.exhaustSide===1)
      else assert.ok(Math.abs(x)<.95 && y>0 && y<.3 && z>2.25)
    }
    const geometries=new Set()
    let meshes=0,triangles=0
    car.traverse(o=>{
      if(!o.isMesh)return
      meshes++
      triangles+=o.geometry.index.count*(o.isInstancedMesh?o.count:1)/3
      if(geometries.has(o.geometry))return
      geometries.add(o.geometry)
      for(const attr of Object.values(o.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
    })
    const triangleLimit=i===31?22000:13000
    assert.ok(meshes<=7 && triangles<triangleLimit)
    const attr=body(car).geometry.attributes
    let pane=0
    for(let i=0;i<attr.position.count;i++){
      if(attr.finish.getW(i)!==5)continue
      if(attr.position.getX(i)===0)assert.ok(Math.abs(attr.normal.getX(i))<.001)
      pane++
    }
    if(i===31){
      // ZXC's real transparent cabin and headlight covers share the halo
      // draw, rather than baking opaque stand-in glass into its shell.
      const optics=body(car).children[0].geometry.attributes
      let cabin=0,headlamps=0
      for(let j=0;j<optics.position.count;j++){
        const kind=optics.glazing.getX(j)
        if(kind===1)cabin++
        if(kind===2)headlamps++
        if(kind===1&&Math.abs(optics.position.getX(j))<1e-6)assert.ok(Math.abs(optics.normal.getX(j))<.002)
      }
      assert(cabin>0&&headlamps>0)
    }else assert.ok(pane>0)
    const material=body(car).material
    const {paintColor,stripe,rimColor}=material.uniforms
    const paint=paintColor.value,rim=rimColor.value,version=material.version
    for(let n=0;n<100;n++)car.userData.customize(n%2?0x12f4fe:0xdd3c2a,n%3===0,0xf6c84a)
    assert.equal(body(car).material,material)
    assert.equal(material.version,version)
    assert.equal(paintColor.value,paint)
    assert.equal(rimColor.value,rim)
    assert.equal(paint.getHex(),0x12f4fe)
    assert.equal(rim.getHex(),0xf6c84a)
    assert.equal(stripe.value,-1)
    assert.equal(body(second).material.uniforms.paintColor.value.getHex(),0xff3721)
    const stock=body(car).geometry
    car.userData.customize(0x12f4fe,true,0xf6c84a,'MOON',255)
    const kit=body(car).geometry
    assert.notEqual(kit,stock)
    assert.equal(body(second).geometry,stock)
    assert.ok(triangles+(kit.index.count-stock.index.count)/3<triangleLimit)
    assert.ok(kit.index.count>stock.index.count)
    let releases=0
    kit.addEventListener('dispose',()=>releases++)
    car.userData.customize(0xff00ff,false,0x444444,'',255)
    assert.equal(body(car).geometry,kit)
    car.userData.customize(0xff00ff,false,0x444444,'',999)
    assert.equal(body(car).geometry,stock)
    assert.equal(releases,1)
    for(const style of [1,2,3,4]){
      const chosen=fitPart(255,4,style)
      assert.equal(partAt(profile({kit:chosen}).kit,4),style)
      assert.equal(fitPart(chosen,4,0),255)
      car.userData.customize(0xff00ff,false,0x444444,'',chosen)
      const fitted=body(car).geometry
      assert.ok(triangles+(fitted.index.count-stock.index.count)/3<triangleLimit)
      if(style===1&&stock.userData.wingCuts)assert.ok(fitted.index.count<kit.index.count)
    }
    car.userData.customize(0xff00ff)
    assert.equal(body(car).geometry,stock)
    car.userData.release()
    second.userData.release()
  }
})

test('traffic keeps the three bodies, independent paint and brakes within four draws',()=>{
  const scene=new T.Scene()
  const at=(d,x,out)=>out.set(x+d*.17,.08*d,-d)
  const update=makeTraffic(scene,{},at)
  const player={s:1000,x:0}
  const traffic=Array.from({length:40},(_,id)=>({
    id,x:(id%8-3.5)*3.8,s:player.s+12+id,brake:id%2,
    airY:id===6?1.32:0,airPitch:id===6?.21:0
  }))
  update(traffic,player,false,false,true)
  assert.equal(scene.children.length,4)
  assert(scene.children.every(mesh=>mesh.visible&&mesh.isInstancedMesh))
  const [a,b,c,shadow]=scene.children
  assert.deepEqual(scene.children.map(mesh=>mesh.count),[14,13,13,39])
  const palette=[0xddddff,0x4973a6,0xc6749a,0x348e92]
  for(const [shape,mesh] of [a,b,c].entries()){
    const body=makeCar(0xffffff,'traffic',shape).children[0].children[0]
    assert.deepEqual(mesh.geometry.attributes.position.array,body.geometry.attributes.position.array)
    const tint=mesh.geometry.attributes.livery
    for(let i=0;i<mesh.count;i++){
      const car=traffic[3*i+shape]
      assert.equal(new T.Color().fromBufferAttribute(tint,i).getHex(),palette[car.id%4])
      assert.equal(tint.getW(i),car.brake)
      const m=new T.Matrix4()
      mesh.getMatrixAt(i,m)
      const d=car.s-player.s
      const pos=at(d,car.x,new T.Vector3())
      pos.y+=car.airY
      const expected=new T.Matrix4()
      if(car.airY){
        expected.makeRotationFromEuler(new T.Euler(
          Math.atan(.08)+car.airPitch,-Math.atan(.17),0,'YXZ'))
      }else{
        // Independent orthonormal basis for the plane y=-.08*z.
        // Each tyre rests on the same road, not just the centre point.
        const f=new T.Vector3(.17,.08,-1).normalize()
        const up=new T.Vector3(0,1,.08).normalize()
        expected.makeBasis(new T.Vector3().crossVectors(f,up).normalize(),up,f.negate())
      }
      expected.setPosition(pos)
      assert(m.elements.every((v,n)=>Math.abs(v-expected.elements[n])<1e-5))
    }
  }
  assert.equal(shadow.renderOrder,-2)
  const buffers=scene.children.map(mesh=>[mesh.instanceMatrix,mesh.geometry.attributes.livery])
  for(let i=0;i<120;i++)update(traffic,player,i%3===0,i%2===0,true)
  update(traffic,player,true)
  scene.children.forEach((mesh,i)=>{
    assert.equal(mesh.visible,false)
    assert.equal(mesh.instanceMatrix,buffers[i][0])
    assert.equal(mesh.geometry.attributes.livery,buffers[i][1])
  })
})

test('traffic clips distant shadows, Eco traffic and cars obscuring an Arcade player',()=>{
  const scene=new T.Scene()
  const update=makeTraffic(scene,{},(d,x,out)=>out.set(x,0,-d))
  const player={s:500,x:-1.9}
  const cars=[-16,-15,-5,-3,115,116,190,191,299,300].map((d,id)=>({
    id:40+id,x:id===1?1.9:player.x,s:player.s+d
  }))
  function counts(eco,arcade){
    update(cars,player,false,eco,arcade)
    const [a,b,c,shadow]=scene.children
    return [a.count+b.count+c.count,shadow.count]
  }
  assert.deepEqual(counts(false,false),[8,4])
  assert.deepEqual(counts(false,true),[7,3])
  assert.deepEqual(counts(true,true),[5,3])
  update([],player,false)
  assert(scene.children.every(mesh=>!mesh.visible))
})

test('fixed and moving jump batches match the road at both ends and reuse their buffers',()=>{
  const scene=new T.Scene()
  const at=(d,x,out)=>out.set(x+d*.17,.08*d,-d)
  const update=makeRamps(scene,at)
  const race={player:{s:121},time:12,ramps:[
    {s:135,x:-1.9,length:9,height:1.15,truck:false},
    {s:164,x:1.9,length:12,height:1.15,truck:true}
  ]}
  update(race,false)
  assert.equal(scene.children.length,2)
  const buffers=scene.children.map(mesh=>mesh.instanceMatrix.array)
  for(const [i,mesh] of scene.children.entries()){
    assert.equal(mesh.count,1)
    const ramp=race.ramps[i]
    const transform=new T.Matrix4()
    mesh.getMatrixAt(0,transform)
    for(const z of [0,ramp.length]){
      const foot=new T.Vector3(0,z===0?ramp.height:0,z).applyMatrix4(transform)
      const ref=at(ramp.s-race.player.s-z,ramp.x,new T.Vector3())
      if(!z)ref.y+=ramp.height
      assert.ok(foot.distanceTo(ref)<.00001)
    }
  }
  for(let i=0;i<80;i++)update(race,false)
  update(race,true)
  for(const [i,mesh] of scene.children.entries()){
    assert.equal(mesh.instanceMatrix.array,buffers[i])
    assert.equal(mesh.visible,false)
  }
})

test('one driver plate migrates across the fleet without sharing car paint or reviving reset tags',()=>{
  const saved={variant:1,tunes:[{plate:'old',paint:2},{plate:'zxc',paint:3},{}]}
  assert.equal(garagePlate(saved),'ZXC')
  assert.equal(garagePlate({...saved,variant:2}),'OLD')
  saved.plate=garagePlate(saved)
  saved.variant=0
  assert.deepEqual(driverFinish(saved),{plate:'ZXC',paint:2})
  assert.deepEqual(driverFinish(saved,1),{plate:'ZXC',paint:3})
  saved.plate=''
  assert.equal(driverFinish(saved,1).plate,'')
  assert.equal(garagePlate({tunes:{length:2}}),'')
})

test('plates are bounded, per-driver and isolated on the same body mesh',()=>{
  const text='ЖУК 666★'
  assert.equal(plateText('жук 666★junk'),text)
  assert.equal(profile({plate:'sun-01♥'}).plate,'SUN-01♥')
  assert.equal(plateText({}), '')
  assert.equal(profile({kit:170}).kit,170)
  for(const kit of [-1,1.1,'1',256,NaN])assert.equal(profile({kit}).kit,undefined)
  for(const coat of [0,0x24f485,0xffffff]){
    assert.equal(paintOf(profile({paint:nearestPaint(coat),coat})),coat)
  }
  for(const coat of [null,'#ffffff',1.2,-1,0x1000000,NaN])assert.equal(paintOf(profile({paint:2,coat})),0x1af9ec)
  const one=makeCar(0x555555,'hero',6),other=makeCar(0x123456,'hero',6)
  one.userData.customize(0x442244,false,0xffffff,text)
  for(const [car,expected] of [[one,text],[other,'HIGHWAY']]){
    const {plateLength,signs}=car.children[0].children[0].material.uniforms
    assert.equal(Array.from(signs.value.slice(0,plateLength.value),i=>alphabet[i]).join(''),expected)
    car.userData.release()
  }
})
