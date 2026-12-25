import { PROFILE_VERSION, TUNING_VERSION } from './profiles.js'

// Classic uses the original checkpoint layout. Keep that format readable.
export const versions=Object.freeze({
  physics:3, profiles:PROFILE_VERSION, tuning:TUNING_VERSION, course:1,
  scoring:2, conditions:1, save:2
})
// HWG1 is a positional/paint format, also checked by the deployed records
// worker. Version the input integrator independently of those wire bytes.
// Historic IDs are on disk (and in the board names). Do not reconstruct
// them from today's tuning schema: V2 is a garage format, not a new board.
export const axleRuleset='3.1.1.1.2.1.2'
export const airRuleset=axleRuleset+'-air2'
export const zxcRuleset=airRuleset+'-zxc2'
export const tuneRuleset=zxcRuleset+'-tune2'
export const drive3Ruleset=tuneRuleset+'-drive3'
export const end2Ruleset=drive3Ruleset+'-end2'
export const supportRuleset=end2Ruleset+'-support2'
// The previous Sport rack is still needed for archived inputs and Noobies.
export const sportRuleset=supportRuleset+'-sport2'
// Pass touchdown previously attenuated only the forward component. Keep that
// impulse available to stored inputs, even when their handling preset is Sport.
export const contactRuleset=sportRuleset+'-contact2'
export const bodyRuleset=contactRuleset+'-body2'
// Freeze the launch/contact revision for saved runs and input ghosts.
export const crestRuleset=bodyRuleset+'-crest2'
export const pivotRuleset=crestRuleset+'-pivot2'
// The taxi Race-engine swap changes only eligible tuned solo inputs.
export const taxiRuleset=pivotRuleset+'-taxi2'
// A rolling, physically settled drift can re-enter scoring after a spin.
// Freeze earlier input tapes: this latch also participates in low-speed forces.
export const rejoinRuleset=taxiRuleset+'-rejoin2'
// The earlier catch required a nearly straight pose, and the score judge
// treated +pi to -pi as a discontinuity. A new revision preserves all
// existing tapes and saves while allowing an actual controlled catch.
export const ruleset=rejoinRuleset+'-catch3'
export const hasCatchRules=version=>version===ruleset
export const hasRollingRecoveryRules=version=>version===rejoinRuleset||hasCatchRules(version)
export const hasTaxiTuneRules=version=>version===taxiRuleset||hasRollingRecoveryRules(version)
export const hasPivotRules=version=>version===pivotRuleset||hasTaxiTuneRules(version)
export const hasCrestRules=version=>version===crestRuleset||hasPivotRules(version)
export const hasBodyContactRules=version=>version===bodyRuleset||hasCrestRules(version)
export const hasContactRules=version=>version===contactRuleset||hasBodyContactRules(version)
export const hasDriverSport=version=>version===sportRuleset||hasContactRules(version)
export const continuousSupport=version=>version===supportRuleset||hasDriverSport(version)
export const hasEndRules=version=>version===end2Ruleset||continuousSupport(version)
// The released Drive3 fleet, Raw tune, two-pedal controls and side roll
// still apply to its recorded inputs. Only the newer integrator flips endwise.
export const hasDrive3Rules=version=>version===drive3Ruleset||hasEndRules(version)
// Tune2 was the first release with parts and advanced settings. Drive3
// changes stock fleet forces and adds handling features, not a new HWG1 format.
export const hasWorkshopRules=version=>version===tuneRuleset||hasDrive3Rules(version)
// Air2 introduced free chassis rotation and the revised Bingo; ZXC changed
// later. A stored input stream selects both its forces and its chassis model.
export const hasAirRules=version=>version===airRuleset||version===zxcRuleset||hasWorkshopRules(version)
export const hasAxleRules=version=>version===axleRuleset||hasAirRules(version)
// A resumed run keeps the axle model and scoring board it began with.
// Revision 2 used separate keys before and after the Drift judge shipped.
export const firstRuleset='2.1.1.1.1.1.2'
export const previousRuleset='2.1.1.1.2.1.2'
const driveVersion=race=>race.surface?.version||(race.course?ruleset:firstRuleset)
const keyFor=(race,version)=>race.course?version+'-'+race.course.id+race.course.version:version
export const rulesetFor=race=>keyFor(race,driveVersion(race))
// A public record is a result, not a stream of commands. Keep these revisions
// in the existing board without changing the identity stored on any input tape.
export function scoreRulesetFor(race){
  const version=driveVersion(race)
  return keyFor(race,hasAirRules(version)?axleRuleset:version)
}
export const presetName=value=>value==='sport'||value==='pro'||value==='noobies'?value:'classic'
export const stepSeconds=1/120
// Classic snapshots retain their tighter bound. Tuned modern cars can exceed
// 85 m/s with a long downhill run and boost.
export const travelLimit=physics=>['sport','pro','noobies','personal'].includes(physics)?140:86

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
