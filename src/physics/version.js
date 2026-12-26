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
// A gate belongs to its first released integrator and all later *known*
// releases. Keep an exact registry: a suffix, unknown future rule or malformed
// tape must not opt in. Current live cars take one comparison; archived cars
// use one lookup, rather than forwarding through every later gate per tick.
const lineage=[axleRuleset,airRuleset,zxcRuleset,tuneRuleset,drive3Ruleset,end2Ruleset,
  supportRuleset,sportRuleset,contactRuleset,bodyRuleset,crestRuleset,pivotRuleset,
  taxiRuleset,rejoinRuleset,ruleset]
const rank=new Map(lineage.map((id,i)=>[id,i]))
function since(first){
  const min=rank.get(first)
  return version=>version===ruleset||rank.get(version)>=min
}
export const hasCatchRules=version=>version===ruleset
export const hasRollingRecoveryRules=since(rejoinRuleset)
export const hasTaxiTuneRules=since(taxiRuleset)
export const hasPivotRules=since(pivotRuleset)
export const hasCrestRules=since(crestRuleset)
export const hasBodyContactRules=since(bodyRuleset)
export const hasContactRules=since(contactRuleset)
export const hasDriverSport=since(sportRuleset)
export const continuousSupport=since(supportRuleset)
export const hasEndRules=since(end2Ruleset)
export const hasDrive3Rules=since(drive3Ruleset)
export const hasWorkshopRules=since(tuneRuleset)
export const hasAirRules=since(airRuleset)
export const hasAxleRules=since(axleRuleset)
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
