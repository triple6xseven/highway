import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Scene} from 'three'
import {makeCar} from '../src/cars.js'
import {reflexRivalView} from '../src/reflex-rival-view.js'
import {reflexRivalControls} from '../src/reflex-rival-controls.js'
import {PassGhosts,unpackLines} from '../src/pass-ghosts.js'

class Node{
  children=[];style={};dataset={};attr={}
  setAttribute(name,val){this.attr[name]=val}
  append(...children){for(const c of children){c.remove();c.parentNode=this;this.children.push(c)}}
  remove(){if(!this.parentNode)return;this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null}
  addEventListener(event,fn){this[event]=fn}
}
test('real opponent uses its own chosen solid chassis and measured wheel/body states in City and standalone',t=>{
  const original=globalThis.document,root=new Node()
  globalThis.document={createElement(type){return type==='canvas'?{getContext:()=>({fillText(){}})}:new Node()},getElementById(){return root}}
  const camera=new PerspectiveCamera(65,2,.1,500),world=new Scene()
  camera.position.set(0,2,8)
  const rival=reflexRivalView({},camera)
  t.after(()=>{rival.dispose();if(original)globalThis.document=original;else delete globalThis.document})
  const p={s:0,x:0,z:0,altitude:0},live={s:18,gap:18,x:0,z:-18,altitude:0,azimuth:.37,airPitch:.2,brake:.4,roll:.11,pitch:.1,
    variant:7,rack:{angle:.16,frontSpin:1.9,rearSpin:2}}
  assert.equal(rival.draw(world,{...live,gap:180},p,null,900,450),false)
  assert.equal(world.children.length,0);assert.equal(root.children.length,0)
  assert.equal(rival.draw(world,live,p,null,900,450),true)
  const [car]=world.children,mesh=car.children[0].children[0],compare=makeCar(0,'hero',7)
  assert.equal(mesh.geometry,compare.children[0].children[0].geometry)
  compare.userData.release()
  assert.equal(mesh.material.uniforms.replay,undefined)
  assert.equal(car.rotation.y,-live.azimuth);assert.equal(car.children[0].rotation.z,live.roll)
  assert.equal(mesh.material.uniforms.braking.value,live.brake)
  assert.equal(root.children[0].children[0].textContent,'AI')
  assert.equal(root.children[0].children[1].textContent,'ReflexCore')
  let disposed=0
  mesh.material.addEventListener('dispose',()=>disposed++)
  const roadBody={...live,variant:10}
  const place=(shell,snapshot,start,rack)=>{
    assert.equal(snapshot,roadBody);assert.equal(start,p.s);assert.equal(rack,live.rack)
    shell.visible=true;shell.position.set(1,1,-17)
  }
  assert.ok(rival.draw(world,roadBody,p,place,900,450))
  assert.equal(disposed,1);assert.equal(world.children.length,1)
  assert.equal(world.children[0].position.x,1)
  assert.equal(rival.draw(world,{...live,x:0,z:-1},p,null,900,450),false)
  assert.equal(world.children.length,0);assert.ok(root.children[0].hidden)
  assert.ok(rival.draw(world,{...live,x:0,z:2.45}, {...p,azimuth:Math.PI/2},null,900,450),
    'the adjacent grid lane remains visible even at zero race gap')
  rival.dispose();assert.equal(root.children.length,0)
})
test('live rival defaults on independently of recorded ghosts, leaves official rows alone and releases only once',()=>{
  let ticks=0,stops=0,saves=0
  const pose={gap:16},driver={tick(){ticks++},pose(){return pose},clear(){stops++}}
  const profile={showLeader:false},button=new Node(),score=new Node()
  const ui=reflexRivalControls(driver,profile,()=>saves++,button,score)
  assert.equal(button.attr['aria-pressed'],'true')
  const run={active:true}
  ui.tick({},null,true);assert.equal(ticks,0,'no work in a free City ride')
  ui.tick({},run,true);assert.equal(ui.pose({},run,true),pose)
  assert.equal(score.dataset.rivalGap,'AI ↑ 15 m')
  pose.gap=-4;ui.pose({},null,true);assert.equal(score.dataset.rivalGap,'AI ↓ 5 m')
  assert.equal(ui.pose({},null,false),null);assert.equal(score.dataset.rivalGap,undefined)
  ui.tick({},run,false);ui.tick({},run,false);assert.equal(stops,1)
  button.click();assert.equal(profile.raceReflex,false);assert.equal(profile.showLeader,false)
  ui.tick({},run,true);assert.equal(ticks,1)
  assert.equal(saves,1);assert.equal(button.attr['aria-pressed'],'false')
  button.click();ui.tick({},run,true);assert.equal(ticks,2)
  pose.finished=true;ui.pose({},null,true);assert.equal(score.dataset.rivalGap,'AI ✓')
  ui.clear();ui.clear();assert.equal(stops,2);assert.equal(score.dataset.rivalGap,undefined)
  const off=new Node()
  reflexRivalControls(driver,{raceReflex:false},()=>{},off,new Node());assert.equal(off.attr['aria-pressed'],'false')
})
test('live rival suppresses only the authored stand-in, not global or personal runs',()=>{
  const bytes=Uint8Array.from(readFileSync(new URL('../public/solo-paces.hwg',import.meta.url)))
  const lines=unpackLines(bytes.buffer,3,1),pack=new PassGhosts(),g={city:false,player:{x:0}}
  const r={active:true,index:3,direction:1,lap:0,elapsed:100,previous:0}
  pack.practice(lines,true,true)
  assert.ok(pack.pace(g,r));assert.equal(pack.pace(g,r,false),undefined)
  pack.timeLocal={...lines.time,id:'local',reference:false,personal:true}
  pack.drift={...lines.drift,id:'global',reference:false}
  const first=pack.pace(g,r,false);assert.equal(first.tape,pack.timeLocal);assert.equal(first.other.tape,pack.drift)
  pack.time={...lines.time,id:'official',reference:false}
  pack.drift=pack.time
  const both=pack.pace(g,r,false);assert.equal(both.metric,'both');assert.equal(both.other,null)
})

import {rivalFilm,liveRivalResult} from '../src/reflex-rival-result.js'
test('AI result slot belongs to a verified matching film, not a network username; old layouts and other classes are excluded',()=>{
  const bytes=Uint8Array.from(readFileSync(new URL('../public/solo-paces.hwg',import.meta.url)))
  const board={index:3,city:false,direction:1,division:'standard',lines:unpackLines(bytes.buffer,3,1)}
  for(const key of ['time','drift'])for(const scope of ['all','local','class']){
    const film=rivalFilm(board,key,scope)
    assert.equal(film,board.lines[key]);assert.ok(film.leader[key]>0)
  }
  for(const change of [{previous:true},{city:true},{archive:true},{direction:-1}])
    assert.equal(rivalFilm({...board,...change},'time','all'),null)
  assert.equal(rivalFilm({...board,division:'adrenaline'},'time','class'),null)
  assert.equal(rivalFilm({...board,lines:{time:{...board.lines.time,reference:false}}},'time','all'),null)
  const race={metric:'rival',name:'ReflexCore',finished:true,valid:true,variant:1,elapsed:96437,drift:34}
  assert.deepEqual(liveRivalResult(board,race,false),{name:'ReflexCore',car:'Kaido',handling:'sport',time:96437,drift:34,index:3,direction:1,city:false})
  assert.equal(liveRivalResult(board,{...race,valid:false},false),null)
  assert.equal(liveRivalResult(board,{...race,finished:false},false),null)
  assert.equal(liveRivalResult(board,{...race,elapsed:0},false),null)
})
