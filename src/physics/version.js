import { PROFILE_VERSION, TUNING_VERSION } from './profiles.js'

// Classic uses the original checkpoint layout. Keep that format readable.
export const versions=Object.freeze({
  physics:2, profiles:PROFILE_VERSION, tuning:TUNING_VERSION, course:1,
  scoring:1, conditions:1, save:2
})
export const ruleset=Object.values(versions).join('.')
export const presetName=value=>value==='sport'||value==='pro'?value:'classic'
export const stepSeconds=1/120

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
