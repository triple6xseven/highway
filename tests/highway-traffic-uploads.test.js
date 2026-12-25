import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,Scene} from 'three'
import {makeTraffic} from '../src/cars.js'
import {mockBufferUploads} from './mock-buffer-uploads.js'

const colors=[0xddddff,0x4973a6,0xc6749a,0x348e92].map(hex=>new Color(hex).toArray().map(Math.fround))
function fixture(){
  const scene=new Scene(),gl=mockBufferUploads(),player={s:600,x:0}
  const tick=makeTraffic(scene,{},(d,x,out)=>out.set(x,0,-d))
  const [a,b,c,shadow]=scene.children,bodies=[a,b,c]
  let full=0,bytes=0
  function upload(field){
    const before=gl.calls.length,gpu=gl.upload(field),call=gl.calls[before]
    if(call?.type!=='allocate'){
      full+=field.array.byteLength
      bytes+=call?.bytes??0
    }
    return gpu
  }
  function frame(cars,draw=true,rear=false,followers=[]){
    tick(cars,player,false,false,false,rear,followers)
    if(!draw)return
    const visible=(rear?cars.concat(followers):cars).filter(car=>{
      const depth=(car.s-player.s)*(rear?-1:1)
      return car.alive!==false&&depth>=-15&&depth<300
    }).slice(0,40)
    for(let i=0;i<3;i++){
      const rows=visible.filter(car=>car.id%40%3===i)
      assert.equal(bodies[i].count,rows.length)
      if(!rows.length)continue
      const gpu=upload(bodies[i].geometry.attributes.livery)
      const expected=rows.flatMap(car=>[...colors[car.id%40%4],Math.fround(car.brake||0)])
      assert.deepEqual(Array.from(gpu.subarray(0,rows.length*4)),expected)
    }
    const shadows=visible.filter(car=>!car.airY&&Math.abs(car.s-player.s)<116)
    assert.equal(shadow.count,shadows.length)
    if(shadows.length){
      const gpu=upload(shadow.instanceMatrix)
      for(let i=0;i<shadows.length;i++){
        assert.equal(gpu[i*16+12],Math.fround(shadows[i].x))
        assert.equal(gpu[i*16+14],Math.fround(player.s-shadows[i].s))
      }
    }
  }
  return {gl,bodies,shadow,frame,stats:()=>({bytes,full})}
}

test('traffic paint and brake rows survive skipped draws, rear view, pool reuse and context restoration',()=>{
  const {frame,bodies,shadow,gl}=fixture()
  const cars=[1,4,7,10,13].map((id,i)=>({id,s:620+17*i,x:i+1}))
  frame(cars)
  const field=bodies[1].geometry.attributes.livery,version=field.version
  frame(cars)
  assert.equal(field.version,version,'steady traffic should not publish its colors again')
  cars[0].brake=.13
  frame(cars,false)
  cars[4].brake=.87
  frame(cars) // both rows must reach the GPU even though the first submission was skipped
  cars[0].alive=false
  frame(cars)
  frame(cars,true,true,[{id:50,s:515,x:-2},{id:47,s:555,x:4,brake:.6}])
  frame([],true)
  frame(cars)
  gl.drop(field)
  gl.drop(shadow.instanceMatrix)
  frame(cars)
})

test('moving Highway traffic sends changing paint/brakes and visible shadow transforms, not full pools',t=>{
  const {frame,stats}=fixture()
  const cars=Array.from({length:12},(_,i)=>({id:i,s:616+16*i,x:(i%4-1.5)*3.8,airY:i===2?2:0}))
  for(let f=0;f<120;f++){
    for(const car of cars)car.s+=.035
    cars[4].brake=f>=38&&f<67?.7:0
    frame(cars)
  }
  const {bytes,full}=stats()
  t.diagnostic('120 frames, warmed traffic paint/brake and shadow-buffer bytes: '+bytes+' vs '+full+' full')
  assert(bytes>0&&bytes<full/3)
})

test('desktop fleet motion candidates follow visible opaque actor identity through row compaction',()=>{
  const flag={value:0},scene=new Scene(),player={s:600,x:0},tick=makeTraffic(scene,{pcFleetMotion:flag},(d,x,out)=>out.set(x,0,-d))
  const cars=[{id:0,s:650,x:1},{id:3,s:625,x:2,brake:.7},{id:1,s:615,x:-2},{id:2,s:850,x:3},{id:5,s:900,x:1}]
  const candidates=tick.motionCandidates
  tick(cars,player,false,false,false);assert(candidates.every(c=>c.row===-1))
  flag.value=1;tick(cars,player,false,false,false)
  assert.deepEqual(candidates.map(c=>[c.owner,c.row]),[[3,1],[1,0],[-1,-1]])
  assert.equal(candidates[0].mesh.geometry.attributes.hwOpacity.getX(1),1)
  assert.equal(candidates[0].mesh.geometry.attributes.livery.getW(1),Math.fround(.7))
  cars[0].alive=false;tick(cars,player,false,false,false)
  assert.equal(candidates[0].owner,3);assert.equal(candidates[0].row,0)
  assert.equal(candidates[0].mesh.geometry.attributes.livery.getW(0),Math.fround(.7))
  tick([],player,true,false,false);assert(candidates.every(c=>c.row===-1))
  tick([],player,false,false,false,true,[{id:3,s:575,x:1}])
  assert.equal(candidates[0].epoch,1)
  flag.value=0;tick(cars,player,false,false,false);assert(candidates.every(c=>c.row===-1))
})
