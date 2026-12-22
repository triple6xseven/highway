import { PROFILE_VERSION, TUNING_VERSION } from './profiles.js'

// Classic uses the original checkpoint layout. Keep that format readable.
export const versions=Object.freeze({
  physics:3, profiles:PROFILE_VERSION, tuning:TUNING_VERSION, course:1,
  scoring:2, conditions:1, save:2
})
// HWG1 is a positional/paint format, also checked by the deployed records
// worker. Version the input integrator independently of those wire bytes.
export const axleRuleset=Object.values(versions).join('.')
export const ruleset=axleRuleset+'-air2'
// A resumed run keeps the axle model and scoring board it began with.
// Revision 2 used separate keys before and after the Drift judge shipped.
export const firstRuleset='2.1.1.1.1.1.2'
export const previousRuleset='2.1.1.1.2.1.2'
export const rulesetFor=race=>race.course?(race.surface?.version||ruleset)+'-'+race.course.id+race.course.version:
  race.surface?.version||firstRuleset
// Results remain browsable after an integrator update. Keep this separate
// from simulation identity, which still gates network peers and input tapes.
export const scoreRulesetFor=race=>rulesetFor(race).replace(ruleset,axleRuleset)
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
