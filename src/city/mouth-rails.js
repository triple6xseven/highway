import {clamp,elevation,wrap} from './atlas.js'
import {mouthFlareEnd,mouthFlareSlope,mouthGuardWidth,mouthGuardHeight,sideAt} from './climbs.js'
import {mouthHeight} from './ridge-road.js'

const bankDepth=.51

// The ordinary City collision index uses enclosing axis-aligned bounds.
// Only the two walls of the first portal sector use a local rotated frame;
// the long tunnel and the timed ridge rails keep their existing solvers.
function lowerGuard(g,side,from,to,flare){
  const slope=flare?mouthFlareSlope:0,c=1/Math.hypot(1,slope),s=-side*g.dir*slope*c
  const w=mouthGuardWidth*c,d=(to-from)/c,mid=(from+to)*.5
  const x=g.x+side*(sideAt(mid)+c*w*.5),z=g.z+g.dir*mid-side*s*w*.5
  let low=Infinity,high=-Infinity
  for(let n=from;n<=to;n+=2){
    for(const delta of [0,mouthGuardWidth]){
      const y=mouthHeight(g,n,g.x+side*(sideAt(n)+delta))
      low=Math.min(low,y);high=Math.max(high,y)
    }
  }
  const y=low-bankDepth-.08
  return {x,z,y,w:w*c+d*Math.abs(s),d:d*c+w*Math.abs(s),h:high+mouthGuardHeight+.08-y,
    kind:'portal',mouthRail:{g,side,from,to,c,s,hw:w*.5,hd:d*.5}}
}

export function mouthRailSolids(g,side){
  return [lowerGuard(g,side,0,mouthFlareEnd,true),lowerGuard(g,side,mouthFlareEnd,18,false)]
}

export function mouthRailContains(solid,x,z,margin=0){
  const {c,s,hw,hd}=solid.mouthRail
  const X=wrap(x-solid.x),Z=wrap(z-solid.z)
  return Math.abs(X*c-Z*s)<hw+margin&&Math.abs(X*s+Z*c)<hd+margin
}

export function mouthRailTopAt(solid,x,z){
  const {g,from,to,c,s,hw,hd}=solid.mouthRail
  const X=wrap(x-solid.x),Z=wrap(z-solid.z)
  const u=clamp(X*c-Z*s,-hw,hw),v=clamp(X*s+Z*c,-hd,hd)
  const station=clamp(wrap(solid.z+v*c-u*s-g.z)*g.dir,from,to)
  return mouthHeight(g,station,solid.x+u*c+v*s)+mouthGuardHeight
}

export const mouthRailThickness=mouthGuardHeight+bankDepth

// Street props are a persistent wire/replay ID table. Use the former
// placement-only exclusion (never the old collider) while generating them.
export function legacyMouthPropClearance(solid,x,y,z,margin){
  const {g,side}=solid.mouthRail
  const bottom=elevation(g.x,g.z)-1
  return y>bottom&&y<bottom+2.4&&
    Math.abs(wrap(x-g.x-side*7.1))<.32+margin&&Math.abs(wrap(z-g.z-g.dir*12))<6.5+margin
}
