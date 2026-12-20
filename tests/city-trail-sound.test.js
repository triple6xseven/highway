import test from 'node:test'
import assert from 'node:assert/strict'
import {angle,clamp} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'
import {trailTyre} from '../src/city/trail-sound.js'
import {lineX,trails} from '../src/city/trails.js'

const pose=(t,offset=65)=>({x:lineX(t,t.z-offset),z:t.z-offset,v:25,loose:1,prototype:0})
const tone=(p,volume=0,pitch=1250)=>{
  const o={pitch,volume}
  assert.equal(trailTyre(p,pitch,volume,o),true)
  return o
}

test('existing trail materials have distinct rolling colour and texture without overpowering slip',()=>{
  const [stone,mud,sand]=trails.map(t=>tone(pose(t)))
  assert(mud.pitch<700&&stone.pitch>850&&stone.pitch<1100&&sand.pitch>1250)
  assert(stone.volume>mud.volume&&stone.volume>sand.volume)
  const span=t=>{
    const a=Array.from({length:80},(_,i)=>tone(pose(t,21+i)).volume)
    return Math.max(...a)-Math.min(...a)
  }
  assert(span(trails[0])>3*span(trails[2]),'cinders chatter more strongly than uniform sand')
  for(const trail of trails){
    const p=pose(trail),braking=tone(p,.15,2440),rolling=tone(p)
    assert(braking.pitch>2140,'hard slip retains its original higher pitch')
    assert(braking.volume-.15<rolling.volume*.37)
    const faded=tone({...p,loose:.1})
    assert(faded.volume<=rolling.volume*.101)
    assert(tone({...p,v:5}).volume<rolling.volume*.063)
  }
})

test('normal roads, low speed, air, aircraft, Pass roads and malfunctioning poses leave the tyre mix untouched',()=>{
  const p=pose(trails[1]),out={pitch:2318,volume:.123}
  for(const patch of [
    {loose:0},{loose:undefined},{x:0},{z:0},{v:4},{v:-28},{v:NaN},
    {prototype:2},{prototype:3},{airborne:true},{airY:.15},{ridge:{id:'foxfire'}},{x:Infinity},{x:NaN},{z:undefined}
  ]){
    assert.equal(trailTyre({...p,...patch},1268,.075,out),false,JSON.stringify(patch))
    assert.deepEqual(out,{pitch:2318,volume:.123})
  }
})

test('authoritative City driving enables all three sounds under load and never in flight or on cross streets',()=>{
  const game=new City(1,28,'sport'),p=game.player
  const out={}
  for(const trail of trails){
    game.travel(trail.id)
    p.tank=.9
    let tread=0,flight=0,sealed=0
    const start=p.s
    for(let i=0;i<120*34&&p.s-start<trail.length-12;i++){
      const ahead=clamp(p.v*.83,18,37)
      const aim=Math.atan2(trail.x+(lineX(trail,p.z-ahead)-trail.x)*.5-p.x,ahead)
      const steer=clamp((angle(aim-p.azimuth)+.22*p.slip)*.985,-.46,.46)
      game.step(1/120,{throttle:p.v<(trail.id==='orchid'?27:31)?1:.05,steer,nitro:p.v<19,brake:p.v>34?.33:0})
      const active=trailTyre(p,1250,0,out)
      if(p.airborne||p.airY>.14){flight++;assert.equal(active,false)}
      else if(p.loose===0){sealed++;assert.equal(active,false)}
      else if(active){tread++;assert(out.volume>0&&out.volume<.1)}
    }
    assert(tread>600&&flight>10&&sealed>150,trail.id+` ${tread}/${flight}/${sealed}`)
    assert.equal(game.hits,0)
  }
})
