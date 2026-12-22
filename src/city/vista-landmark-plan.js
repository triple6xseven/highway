import {elevation} from './atlas.js'

// Grounded masonry/metal parts of each scenic marker. Keep the low
// pedestal and the narrow mast separate: no collision box around the
// vanes, suspended lanterns or open crescent.
function landmark(id,x,z,dimensions){
  const y=elevation(x,z)
  const supports=dimensions.map(([up,w,h,d])=>Object.freeze({x,y:y+up,z,w,h,d,kind:'sceneProp',vistaSupport:id}))
  return Object.freeze({id,x,z,supports:Object.freeze(supports)})
}
export const vistaLandmarks=Object.freeze([
  // Two metres farther onto the verge: the real mast no longer masks
  // the station's upper slats from the signed northbound arrival.
  landmark('windglass',860,-937,[[-.10,2.4,.43,2.2],[.29,.32,4.76,.36]]),
  landmark('copper',821,268,[[-.10,2.55,.37,2],[.23,.36,4.30,.42]]),
  landmark('moonchalk',702,754,[[-.08,2.75,.41,2.15],[.31,1.56,.54,1.48],[.78,.42,1.24,.47]])
])
