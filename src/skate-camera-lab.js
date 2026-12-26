// Reference: True Axis describes custom framing and fixed/follow tripod modes
// for its replay editor: https://play.google.com/store/apps/details?id=com.trueaxis.trueskate
// These are original live-shot behaviours, not its presets, lens math or assets.
// Original live-action rigs: a trailing filmer, a physical roadside plant,
// a side dolly, a drift arc, a two-key crane, and a reverse lead. They never
// consume input or alter a saved view. Units are metres in the car's frame.
function shot(id,label,description,rail,boom,height,ahead,aim,lens,motion){
  return Object.freeze({id,label,description,rail,boom,height,ahead,aim,lens,motion})
}
export const SKATE_CAMERAS=Object.freeze([
  shot('lab-push-line','Push line','An ankle-high follow shot. The filmer falls back as the car pulls away and catches up on the brakes.',-.84,4.35,.56,1.8,.72,80,'push'),
  shot('lab-curb-tripod','Curb tripod','A planted roadside lens pans as the car passes. The tripod slides to a new mark before the car leaves frame.',3.1,-3.45,1.03,.15,.78,64,'tripod'),
  shot('lab-rail-dolly','Rail dolly','Travel alongside the car at window height. The operator looks towards the exit on bends.',-3.85,.3,1.37,1.4,.86,69,'rail'),
  shot('lab-pocket-arc','Pocket arc','The lens moves around the tail on a constant-radius arm. Hold a drift to see the flank come into view.',0,4.1,.94,1.05,.78,75,'arc'),
  shot('lab-crane-drop','Crane drop','A high establishing shot descends towards the outside shoulder as speed rises. Brake to lift the crane.',-1.6,6.6,5.6,2.1,.68,54,'crane'),
  shot('lab-nose-pull','Nose pullback','A front three-quarter tracking shot looking back at the driver. For filming, not reading the road ahead.',1.8,-5.7,1.01,-.4,.79,58,'lead')
])
const ids=new Set(SKATE_CAMERAS.map(c=>c.id))
export const isSkateCamera=id=>ids.has(id)

// A fixed tripod cannot track indefinitely in a live, unedited race. Hold the
// eye within a 4 m slack region, then dolly continuously rather than cutting to
// a new anchor every few frames. On a rebased road z=0 but distance advances.
export function createTripod(){
  let px=0,pz=0,distance=NaN
  return function plant(out,x,z,travel,dt,reset){
    const road=Number.isFinite(travel),origin=road?travel:0
    z-=origin
    if(reset||road!==Number.isFinite(distance)||(road&&Math.abs(travel-distance)>18)){
      px=x;pz=z
    }else{
      const dx=x-px,dz=z-pz,d=Math.hypot(dx,dz)
      if(d>4){
        const follow=Math.max((1-4/d)*-Math.expm1(-10*dt),1-8/d)
        px+=dx*follow;pz+=dz*follow
      }
    }
    distance=road?travel:NaN;out.x=px;out.z=pz+origin
  }
}
