import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Vector4} from 'three'
import {pcDirectionalShadow} from '../src/pc-shadows.js'
import {setWeather} from '../src/conditions.js'
const u={twilight:{value:.34},dusk:{value:0},submerged:{value:0},abyss:{value:0},magic:{value:0},storm:{value:new Vector4()},squall:{value:new Vector4()}}
function clean(){u.twilight.value=.34;u.dusk.value=u.submerged.value=u.abyss.value=u.magic.value=0;u.storm.value.setScalar(0);u.squall.value.setScalar(0)}
test('City and highway sun shadows respond continuously to the authored night/water/weather grades',()=>{
  clean();const dir=new Vector3(),sun=pcDirectionalShadow(u,'city',-1,false,dir);assert.equal(sun,.52);assert(Math.abs(dir.length()-1)<1e-12)
  const city=Array.from({length:101},(_,i)=>{u.twilight.value=.34+.66*i/100;return pcDirectionalShadow(u,'city',-1,false,dir)})
  assert(city.every((s,i)=>i===0||s<=city[i-1]+1e-12));assert(city[50]>0&&city[50]<sun);assert.equal(city.at(-1),0);assert.equal(dir.length(),0)
  clean();assert.equal(pcDirectionalShadow(u,'highway'),.42)
  u.dusk.value=.8;assert(pcDirectionalShadow(u,'highway')>0&&pcDirectionalShadow(u,'highway')<.42)
  u.dusk.value=1;assert.equal(pcDirectionalShadow(u,'highway'),0)
  clean();u.submerged.value=.3;assert(pcDirectionalShadow(u,'city')<sun);u.submerged.value=.65;assert.equal(pcDirectionalShadow(u,'city'),0)
  clean();u.abyss.value=.8;assert.equal(pcDirectionalShadow(u,'city'),0);clean();u.magic.value=.8;assert.equal(pcDirectionalShadow(u,'highway'),0)
  clean();u.storm.value.y=1;assert.equal(pcDirectionalShadow(u,'city'),sun,'wet roads are not necessarily clouded');assert.equal(pcDirectionalShadow(u,'city',-1,true,dir),0);assert.equal(dir.length(),0)
  for(const mode of ['rain','mist']){clean();const game={seed:5,time:0};setWeather(game,mode);const w=game.weather;u.storm.value.set(w.rain,w.wet,w.fog,w.dusk);assert.equal(pcDirectionalShadow(u,'city'),0);assert.equal(pcDirectionalShadow(u,'pass',3),0)}
  clean();u.storm.value.w=.5;assert(pcDirectionalShadow(u,'city')>0&&pcDirectionalShadow(u,'city')<sun)
})
test('only actual directional-sun courses cast, and the world axis follows the authored sky yaw, never camera orbit',()=>{
  clean();const direction=new Vector3(),expected=[3,8,11]
  for(let i=0;i<17;i++){
    const strength=pcDirectionalShadow(u,'pass',i,false,direction)
    assert.equal(strength>0,expected.includes(i),`course ${i}`)
    assert.equal(direction.length()>0,expected.includes(i))
  }
  const origin=new Vector3(),rotated=new Vector3(),a=pcDirectionalShadow(u,'pass',3,false,origin,0),b=pcDirectionalShadow(u,'pass',3,false,rotated,Math.PI/2)
  assert.equal(a,b);assert(origin.distanceTo(new Vector3(.48,.16,-1).normalize())<1e-12)
  assert(rotated.distanceTo(origin.clone().applyAxisAngle(new Vector3(0,1,0),Math.PI/2))<1e-12)
  assert.equal(pcDirectionalShadow(u,'pass',3,true,rotated,0),0);assert.equal(rotated.length(),0)
  for(const invalid of [-1,17,NaN,'__proto__',null])assert.equal(pcDirectionalShadow(u,'pass',invalid,false,rotated),0)
})
