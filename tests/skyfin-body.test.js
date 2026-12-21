import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3,Color} from 'three'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'

test('Skyfin stock bow contains five continuous blades and is removable as one assembly',()=>{
  const car=makeCar(0x9954cd,'hero',28),body=car.children[0].children[0]
  try{
    car.updateMatrixWorld(true)
    const g=body.geometry,pos=g.attributes.position
    assert.ok(pos.count<=7664&&g.index.count/3<=5994,'stay inside the previous stock body budget')
    const cuts=g.userData.wingCuts,centre=[]
    for(let i=0;i<cuts.length;i+=2){
      for(let j=cuts[i];j<cuts[i+1];j++){
        const id=g.index.getX(j)
        if(Math.abs(pos.getX(id))<.001)centre.push(pos.getY(id))
      }
    }
    const clusters=[]
    for(const y of centre.sort((a,b)=>a-b)){
      const last=clusters.at(-1)
      if(!last||y-last[1]>.10)clusters.push([y,y]);else last[1]=y
    }
    assert.equal(clusters.length,6,'five separate aerofoils plus the arched upper rim')
    assert.ok(clusters[0][0]>1.44&&clusters[0][0]<1.55)
    assert.ok(clusters[5][1]>2.72&&clusters[5][1]<2.84)
    const ray=new Raycaster(),front=new Vector3(0,0,-1)
    for(const [lo,hi] of clusters.slice(0,5))for(const x of [-.49,-.25,0,.25,.49]){
      ray.set(new Vector3(x,(lo+hi)*.5,3),front)
      assert.ok(ray.intersectObject(body,false).some(h=>h.point.z>1.55),
        `daylight gap inside full-width blade at x=${x}, y=${lo}`)
    }
    const paint=car.userData.paint
    car.userData.customize(0x398bd4,false,0xffffff,'SKYFIN',fitPart(0,4,1))
    assert.equal(car.userData.tallWing,false)
    const bare=body.geometry
    for(const id of bare.index.array){
      assert.ok(bare.attributes.position.getY(id)<=1.51,'a detached bracket survived wing removal')
    }
    car.userData.customize(0x398bd4)
    assert.equal(body.geometry,g)
    assert.equal(paint.getHex(),0x398bd4)
  }finally{car.userData.release()}
})

test('Skyfin clears both running axles and keeps its functional tail lights and exhausts',()=>{
  const car=makeCar(0xb4e237,'hero',28)
  try{
    const {position:p,finish:f}=car.children[0].children[0].geometry.attributes
    for(const rim of car.userData.wheels){
      const {x,y,z}=rim.position
      for(let i=0;i<p.count;i++){
        const w=Math.sign(x)*p.getX(i)
        if(w<.80||w>1.16)continue
        assert.ok(Math.hypot(p.getY(i)-y,p.getZ(i)-z)>.375,'body protrudes inside the rolling tyre')
      }
    }
    for(const side of [-1,1]){
      const lit=new Set()
      let pipe=false
      for(let i=0;i<p.count;i++){
        const x=side*p.getX(i),y=p.getY(i),z=p.getZ(i)
        if(z>2.25&&z<2.28&&f.getW(i)===2&&Math.abs(y-.693)<.065){
          if(x>.52&&x<.65)lit.add('inboard')
          if(x>.69&&x<.82)lit.add('outboard')
        }
        if(Math.abs(x-.69)<.085&&Math.abs(y-.211)<.085&&Math.abs(z-2.292)<.004)pipe=true
      }
      assert.equal(lit.size,2)
      assert.ok(pipe)
    }
  }finally{car.userData.release()}
})


test('curved front aperture, six pearl lenses per side, plain tinted windscreen and projecting shoes',()=>{
  const car=makeCar(0x9954cd,'hero',28)
  try{
    const g=car.children[0].children[0].geometry,{position:p,finish:f}=g.attributes
    const ice=new Color(0xe4f6ff),black=new Color(0x0b0517)
    const matches=(i,c)=>Math.abs(f.getX(i)-c.r)<.001&&Math.abs(f.getY(i)-c.g)<.001&&Math.abs(f.getZ(i)-c.b)<.001
    const lamps=[[],[]],mouth=[[],[]],shoes=[false,false],wind=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=Math.abs(x)
      if(z<-2.0&&y>.62&&matches(i,ice))lamps[x>0?1:0].push([x,y])
      if(z<-2.19&&y<.49&&matches(i,black)){
        if(w<.001)mouth[0].push(y)
        if(w>.46&&w<.50)mouth[1].push(y)
      }
      if(y<.11&&z<-2.1&&w>1.135)shoes[0]=true
      if(y<.11&&z>2.2&&w>1.24)shoes[1]=true
      if(f.getW(i)===5&&Math.abs(x)<.41&&y>1.0&&z<-.30)wind.push(i)
    }
    for(const pts of lamps){
      // Each lathed reflector closes on its own centre; the other ring
      // vertices repeat at most twice. Do not count tiny housing highlights.
      const freq=new Map()
      for(const [x,y] of pts){const k=x+':'+y;freq.set(k,(freq.get(k)||0)+1)}
      assert.equal([...freq.values()].filter(n=>n>6).length,6)
    }
    assert.ok(mouth.every(r=>r.length>0)&&Math.min(...mouth[0])+.07<Math.min(...mouth[1]),'corners must sweep up into the bumper')
    assert.deepEqual(shoes,[true,true])
    assert.ok(wind.length>8)
    for(const i of wind)assert.ok(f.getX(i)<.02&&f.getY(i)<.02&&f.getZ(i)<.03,'no painted eyes in windscreen')
  }finally{car.userData.release()}
})
