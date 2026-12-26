import {orbitGate,passesOrbitGate} from './orbit-gate.js'
import {cathedralGate,passesCathedralGate} from './cathedral-gate.js'
import {basslineDiscoveryKey} from './bassline-gate.js'

// Map markers and exploration receipts share one small catalogue. The old
// storage keys stay independent so previous builds cannot erase discoveries.
export const streetGateReceipts=Object.freeze([
  Object.freeze({gate:orbitGate,storage:'highway.city.orbit1',passes:passesOrbitGate}),
  Object.freeze({gate:cathedralGate,storage:'highway.city.cathedral1',passes:passesCathedralGate})
])
// A former landmark now leads to a genuine native road. Any discovery
// from that earlier build remains a discovery of this same course.
export const migratedStreetGates=Object.freeze({
  ridge16:basslineDiscoveryKey
})
export const streetGates=Object.freeze(streetGateReceipts.map(row=>row.gate))
const byId=new Map(streetGates.map(gate=>[gate.id,gate]))
export const streetDescent=g=>streetGates.includes(g)
export const streetGuide=id=>byId.get(id)??null
