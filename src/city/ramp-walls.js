import {clamp,ramps} from './atlas.js'
import {walls} from './walls.js'

// The roof transfers have a supporting building beneath them; don't add
// new walls to those routes. The five ground ramps have painted side and
// end faces but aren't building slabs or additional landing surfaces.
const groundRamps=ramps.filter(r=>r.name!=='Lift')
const lip=.07 // half the thickness of the painted cap at the tall end
const shell={kind:'ramp-wall',x:0,z:0,w:0,d:0,y:0,top:0},candidate=[shell]

export function rampWalls(game,previousY,prior,next){
  const p=game.player
  for(const ramp of groundRamps){
    // Both samples belong to the shipping tyre solver. Don't hit the body
    // of a ramp from its own deck, or stop a launch at its own tall edge.
    if(prior.ramp===ramp||next.ramp===ramp)continue
    const across=Math.abs(p.x-ramp.x),width=ramp.w*.5
    if(across>width+3.6)continue
    const dir=ramp.dir??1,s=dir*(p.z-ramp.z)
    if(s< -3.6-lip||s>ramp.d+3.6)continue
    // The shallow end is an entry, not a blocking transverse face. Allow
    // the bonnet to enter first while the axle still samples the street.
    if(s>=ramp.d&&across<=width&&p.mz*dir<0&&Math.abs(p.mx)<=Math.abs(p.mz))continue

    // At the chassis altitude use only the cross-section with masonry
    // above it. Invert rampLevel's .14t + .86t² to find where the tapered
    // skirt disappears; a box at full ramp height over the whole run would
    // hit air next to the shallow end or while crossing above a lower side.
    const h=(p.altitude+.035-ramp.base)/ramp.h
    if(h>=1)continue
    const t=h>0?(Math.sqrt(.14*.14+4*.86*h)-.14)/(2*.86):0
    const lowerEnd=ramp.d*(1-clamp(t,0,1))
    shell.x=ramp.x;shell.w=ramp.w
    shell.z=ramp.z+dir*(lowerEnd-lip)*.5;shell.d=lowerEnd+lip
    shell.y=ramp.base;shell.top=ramp.base+ramp.h
    walls(game,previousY,candidate)
  }
}
