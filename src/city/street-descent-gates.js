import {orbitGate,passesOrbitGate} from './orbit-gate.js'
import {cathedralGate,passesCathedralGate} from './cathedral-gate.js'
import {basslineGate,passesBasslineGate} from './bassline-gate.js'

// Map markers and exploration receipts share one small catalogue. The old
// storage keys stay independent so previous builds cannot erase discoveries.
export const streetGateReceipts=Object.freeze([
  Object.freeze({gate:orbitGate,storage:'highway.city.orbit1',passes:passesOrbitGate}),
  Object.freeze({gate:cathedralGate,storage:'highway.city.cathedral1',passes:passesCathedralGate}),
  Object.freeze({gate:basslineGate,storage:'highway.city.bassline1',passes:passesBasslineGate})
])
export const streetGates=Object.freeze(streetGateReceipts.map(row=>row.gate))
const byId=new Map(streetGates.map(gate=>[gate.id,gate]))
export const streetDescent=g=>streetGates.includes(g)
export const streetGuide=id=>byId.get(id)??null
