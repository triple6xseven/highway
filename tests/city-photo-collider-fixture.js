import {tapeBeachShelters} from '../src/city/tape-beach-shelter-plan.js'

const shelter=tapeBeachShelters.find(s=>s.side>0)
const {foundation}=shelter.posts.find(p=>p.foundation.z<shelter.z)
// Full stock body envelope, including the rounded bumper in city/walls.js.
const bumper=2.38,mirror=1.14
export const eastSupport=Object.freeze({
  x:foundation.x-14,z:foundation.z-.74,
  face:foundation.x-foundation.w*.5,bumper,
  // The outside mirror must still be alongside the struck foundation,
  // and must not reach the neighbouring bench's near edge. A frame-level
  // observer can see the corner shove, not the exact collision tick.
  outer:foundation.z-foundation.d*.5-mirror,
  inner:shelter.seat.z-shelter.seat.d*.5-mirror
})
