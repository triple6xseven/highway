import {elevation} from './atlas.js'

// Ground-level masonry and furniture use the same metre bounds in the
// painter and the City. The folded glaze and canopy are raised decoration,
// not a solid rectangle enclosing the drive-through paved apron.
export const glasslineCourt=Object.freeze({x:511,z:154})
const {x,z}=glasslineCourt,y=elevation(x,z)
const box=(u,h,v,w,t,d)=>Object.freeze({x:x+u,y:y+h,z:z+v,w,h:t,d,kind:'sceneProp'})
export const courtPosts=Object.freeze([box(-5.4,.035,1.43,.57,5.21,.82),box(5.18,.035,1.21,.65,5.84,.85)])
export const courtFeet=Object.freeze([box(-5.4,.035,1.43,1.3,.32,1.52),box(5.18,.035,1.21,1.43,.32,1.56)])
export const courtWall=box(-.91,.04,3.38,8.75,.58,1.1)
export const courtLegs=Object.freeze([box(-2.87,.05,1.7,.50,.66,1.47),box(2.85,.05,1.7,.50,.66,1.47)])
export const courtSeat=box(0,.70,1.7,7.15,.23,1.42)
export const courtBack=box(0,1.17,2.39,7.01,.31,.20)
export const glasslineCourtSolids=Object.freeze([...courtPosts,...courtFeet,courtWall,...courtLegs,courtSeat,courtBack])
