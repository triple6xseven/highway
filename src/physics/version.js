import { PROFILE_VERSION, TUNING_VERSION } from './profiles.js'

// Classic uses the original checkpoint layout. Keep that format readable.
export const versions=Object.freeze({
  physics:2, profiles:PROFILE_VERSION, tuning:TUNING_VERSION, course:1,
  scoring:2, conditions:1, save:2
})
export const ruleset=Object.values(versions).join('.')
// The Free Roam score and pre-v2 Switchback checkpoints still use the
// original board. A resumed run keeps the scoring algorithm it began with.
export const firstRuleset='2.1.1.1.1.1.2'
export const rulesetFor=race=>race.course?ruleset+'-'+race.course.id+race.course.version:race.judge?ruleset:firstRuleset
export const presetName=value=>value==='sport'||value==='pro'?value:'classic'
export const stepSeconds=1/120
// Classic snapshots retain their tighter bound. Tuned modern cars can exceed
// 85 m/s with a long downhill run and boost.
export const travelLimit=physics=>['sport','pro','personal'].includes(physics)?140:86

// Accumulate fractional ticks even on 90 Hz screens. A suspension isn't a
// series of fresh inputs. The caller pauses the session when this returns -1.
export class TickClock {
  remainder=0
  ticks=0
  interruptions=0
  reset(){this.remainder=this.ticks=0}
  add(seconds){
    if(!Number.isFinite(seconds)||seconds<0||seconds>.5){
      this.interruptions++
      this.remainder=0
      return -1
    }
    const due=this.remainder+seconds*120
    const count=Math.floor(due+1e-9)
    this.remainder=due-count
    this.ticks+=count
    return count
  }
}
