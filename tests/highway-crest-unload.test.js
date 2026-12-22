import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {arcadeHeight} from '../src/arcade-track.js'
import {chooseDrive} from '../src/physics/session.js'
import {scoreRulesetFor,contactRuleset,ruleset,stepSeconds as dt} from '../src/physics/version.js'

const archived=contactRuleset+'-body2'
const grade=s=>(arcadeHeight(s+1)-arcadeHeight(s-1))*.5
const demand=(s,v)=>(2*arcadeHeight(s)-arcadeHeight(s-1)-arcadeHeight(s+1))*v*v
const gas={throttle:.3}

function approach(s,v,variant,version){
  const g=new Arcade(23,variant,{seat:0,traffic:false})
  assert(chooseDrive(g,'sport'))
  g.surface.version=version
  Object.assign(g.player,{s,v,x:0,altitude:arcadeHeight(s)})
  return g
}

test('Highway crests unload on authored rising and descending profiles',()=>{
  for(const [s,v,id,minClear] of [[783,37,31,.27],[199,49,31,.035]]){
    const old=approach(s,v,id,archived),now=approach(s,v,id,ruleset)
    const p=now.player,q=old.player
    assert(demand(s,v)>(9.81+.00048*v*v),'the actual ribbon falls faster than available support')
    assert(demand(s,v)<1.12*(9.81+.00048*v*v),'the old grip rule would prevent this jump')
    assert.equal(scoreRulesetFor(now),scoreRulesetFor(old))
    old.step(dt,gas);now.step(dt,gas)
    assert(!q.airborne&&p.airborne)
    assert.deepEqual([p.v,p.vx,p.s,p.x],[q.v,q.vx,q.s,q.x],'the departure impulse cannot change the forward motion')
    assert.equal(p.airV,p.v*grade(p.s),'release tangent, not an injected upward kick')
    const gravity=9.81+.00048*p.v*p.v
    assert.equal(p.dynamics.flightGravity,gravity,'keep the same aerodynamic load rather than making big jumps float')
    let clearance=0,ticks=0
    while(p.s<s+32){
      const y=p.altitude,vy=p.airV,flying=p.airborne
      old.step(dt,gas)
      now.step(dt,gas)
      assert(!q.airborne,'the matched archived route stayed glued')
      if(flying&&p.airborne){
        assert(Math.abs(p.airV-vy+gravity*dt)<1e-14)
        assert(Math.abs(p.altitude-y-(vy+p.airV)*.5*dt)<1e-12)
        assert.equal(p.dynamics.frontLoad+p.dynamics.rearLoad,0)
        ticks++
      }
      clearance=Math.max(clearance,p.airY)
    }
    assert(ticks>65&&clearance>minClear)
    assert.equal(old.hits+now.hits,0)
  }
})

test('normal speeds on a convex hill and high speed on a rising concave approach keep the old grounded response',()=>{
  for(const [s,v] of [[783,30],[1161,30],[650,49]]){
    const now=approach(s,v,31,ruleset),old=approach(s,v,31,archived)
    for(let i=0;i<78;i++){
      now.step(dt,gas);old.step(dt,gas)
      assert.deepEqual(now.player,old.player)
      assert(!now.player.airborne)
      assert(demand(now.player.s,now.player.v)<9.81)
    }
  }
})


test('at the first Highway crest a marginal 43.5 m/s lifts gently; the proven 52 m/s arc stays exactly the same',()=>{
  for(const v of [28,42,43.5,52]){
    const now=approach(25,v,31,ruleset),old=approach(25,v,31,archived)
    for(const g of [now,old]){
      const p=g.player,d=p.dynamics
      p.x=-5.7
      d.longitudinal=d.frontWheel=d.rearWheel=v
    }
    const p=now.player,q=old.player
    let clearance=0,lifts=0,landings=0
    for(let i=0;i<330&&p.s<135;i++){
      const flying=p.airborne
      old.step(dt,{});now.step(dt,{})
      if(!flying&&p.airborne)lifts++
      if(flying&&!p.airborne)landings++
      clearance=Math.max(clearance,p.airY)
      // Includes all poses through the unchanged, already-valid 52 m/s
      // launch, compression and runout; no tolerance for more bounce.
      if(v!==43.5)assert.deepEqual(p,q)
      else assert(!q.airborne)
    }
    if(v===43.5){
      assert.deepEqual([lifts,landings],[1,1])
      assert(clearance>.10&&clearance<.14)
    }else if(v===52){
      assert.deepEqual([lifts,landings],[1,1])
      assert(clearance>2.40&&clearance<2.45)
    }else assert.equal(lifts,0)
  }
})
