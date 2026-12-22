import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {configureDrive} from '../src/physics/session.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {ruleset,sportRuleset,stepSeconds as dt} from '../src/physics/version.js'

const cmd=(i,sign)=>({throttle:1,steer:i>=240&&i<336?sign:0,handbrake:+(i>=240&&i<336)})
function run(version,id,sign,handling='sport'){
  const g=new Arcade(37,id)
  assert(configureDrive(g,handling,null,{},version))
  const p=g.player,d=p.dynamics
  let begin=-1,side=0,old=null,shut=0
  for(let i=0;i<1200;i++){
    const input=cmd(i,sign)
    g.step(dt,input)
    if(i>336&&begin<0&&p.v===0){begin=i;side=p.x}
    if(begin<0)continue
    if(!d.axleTorque&&p.boost>.99)shut++
    if(i===begin+12){
      old=restoreCheckpoint(checkpoint(g))?.race
      assert(old,'mid-spin Continue must restore')
    }else if(old){
      old.step(dt,input)
      assert.deepEqual(old.player,p)
    }
    if(i>begin&&p.v>.1)return {hits:p.hits,slipM:Math.abs(p.x-side),wait:(i-begin)*dt,shut}
  }
  assert.fail('driver did not regain forward travel')
}
test('Highway Sport: holding gas after a natural spin does not power the car sideways against the one-way ribbon',()=>{
  for(const sign of [-1,1]){
    const archived=run(sportRuleset,11,sign),now=run(ruleset,11,sign)
    console.log({sign,archived,now})
    assert(archived.slipM>(sign>0?7:3.8)&&archived.wait>(sign>0?2.9:2.2)&&archived.hits===1)
    assert(now.slipM<1&&now.wait<1.5&&now.hits===0&&now.shut>12)
    const control=run(ruleset,28,sign),before=run(sportRuleset,28,sign)
    assert(control.hits===0&&control.wait<=before.wait&&control.slipM<=before.slipM)
  }
})
test('on a real Highway launch and a controlled moving slide the clutch never changes Sport or Noobies forces',()=>{
  for(const handling of ['sport','noobies','pro']){
    const old=new Arcade(37,11),now=new Arcade(37,11)
    assert(configureDrive(old,handling,null,{},sportRuleset))
    assert(configureDrive(now,handling,null,{},ruleset))
    let maxSlide=0
    for(let i=0;i<478;i++){
      const input=cmd(i,1)
      old.step(dt,input);now.step(dt,input)
      assert.deepEqual(now.player,old.player)
      maxSlide=Math.max(maxSlide,Math.abs(now.player.slip))
    }
    assert(maxSlide>.65)
  }
})
