import {SKATE_CAMERAS,createTripod} from './skate-camera-lab.js'

// Camera-lab mounts, in vehicle-local metres. Positive rail = driver's right;
// positive boom = behind the car. These never move the actor or change its controls.
// Height / aim are measured above the deck, not from the car mesh's visual centre.
function shot(id,label,description,rail,boom,height,ahead,aim,lens,motion='locked'){
  return Object.freeze({id,label,description,rail,boom,height,ahead,aim,lens,motion})
}
export const DEV_CAMERAS=Object.freeze([
  shot('road-skimmer','Road skimmer','Low beside the rear wheel. Judge the kerb by its speed.',1.78,3.8,.57,9,.57,73),
  shot('tele-chase','Telephoto chase','High, tight and calm. Read traffic in layers.',0,7.6,3.85,3.8,.76,42),
  shot('left-shoulder','Left shoulder','Look past the left pillar into the next lane.',-1.42,4.55,1.88,7,.98,57),
  shot('right-shoulder','Right shoulder','Mirror the mount to compare sightlines on right-hand turns.',1.42,4.55,1.88,7,.98,57),
  shot('chin-mount','Bumper bullet','A low lens in front of the grille; no bonnet across the road.',0,-3.05,.72,17,.81,81),
  shot('roof-line','Roof line','Forward from the roof, with a level horizon and little nose.',0,-.82,2.1,14,1.24,68),
  shot('arch-cam','Wheel arch','Watch the front left fender trace the inside of a corner.',-1.55,-.56,.91,9,.82,74),
  shot('quarter-panel','Rear three-quarter','Stand away from the right flank; read body angle against the road.',3.7,3.1,1.65,3,.93,61),
  shot('drift-pivot','Drift pivot','Swing outside a slide and keep the exit in the frame.',.15,5.25,2.05,4,.83,64,'slip'),
  shot('apex-scout','Apex scout','Look into a turn before the car reaches the apex.',-.32,3.45,3.12,12,1.12,59,'turn'),
  shot('plan-view','Overhead trace','A steep trailing view of tyre paths and lane changes.',0,2.9,8.35,2.7,.32,58),
  shot('wide-sling','Velocity sling','A wide low chase that opens its lens and falls back under speed.',-.42,5.15,1.5,8,1.06,72,'rush'),
  shot('axle-study','Axle study','Close, side-on tracking for watching wheel angle and countersteer.',-3.85,1.52,1.12,1.85,.78,66)
])
const byId=new Map([...DEV_CAMERAS,...SKATE_CAMERAS].map(p=>[p.id,p]))
export const isRigCamera=id=>byId.has(id)
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a))
const num=(n,d=0)=>Number.isFinite(n)?n:d

// Each viewport owns one rig. Re-anchor to the *current* actor each frame, never
// integrate world position: road-space rebasing, respawn and 2-player views must
// not inherit a trail from another player. Only local presentation is smoothed.
export function createDevCameraRig(){
  const plant=createTripod(),planted={x:0,z:0}
  let lastReduced=false,last=null,lx=0,ly=0,lz=0,heading=0,sourceYaw=0,lean=0,turn=0,rush=0,recover=0
  function reset(){last=null}
  function apply(camera,id,pose){
    const mount=byId.get(id)
    if(!mount||!pose||!Number.isFinite(pose.x)||!Number.isFinite(pose.y)||
      !Number.isFinite(pose.z)||!Number.isFinite(pose.heading)){reset();return false}
    const {x,y,z}=pose,az=pose.heading,reduced=!!pose.reduced
    const dt=clamp(num(pose.dt),0,.085),pace=clamp(Math.abs(num(pose.speed))/65,0,1)
    const snap=last!==id||pose.reset||num(pose.dt)> .25||
      (x-lx)**2+(y-ly)**2+(z-lz)**2>18**2
    const replant=snap||lastReduced!==reduced
    lastReduced=reduced
    if(snap)recover=0
    const newSlip=reduced?0:clamp(num(pose.slip),-1,1)
    const steer=snap||reduced||!dt?0:clamp(shortest(az-sourceYaw)/dt,-1.6,1.6)
    if(snap){heading=az;lean=newSlip;turn=0;rush=pace}
    else{
      // First-order, expressed in seconds, not frames. The body-mounted
      // cameras track the actual nose; remote booms have more inertia at pace.
      const fixed=mount.boom<0||mount.id==='roof-line'
      heading=fixed||reduced?az:heading+shortest(az-heading)*-Math.expm1(-(14-5*pace)*dt)
      lean+= (newSlip-lean)*-Math.expm1(-8*dt)
      turn+= (steer-turn)*-Math.expm1(-5*dt)
      rush+= (pace-rush)*-Math.expm1(-3.8*dt)
    }
    if(reduced){lean=turn=0}
    sourceYaw=az;lx=x;ly=y;lz=z;last=id
    let {rail,boom,height,ahead,aim,lens}=mount,aimSide=0
    if(mount.motion==='slip'){rail-=2.55*lean;aimSide+=1.65*lean;boom+=Math.abs(lean)*.8}
    if(mount.motion==='turn'){rail-=turn*.72;aimSide+=turn*3.1}
    if(mount.motion==='rush'&&!reduced){boom+=1.35*rush;aim+=rush*.24;lens+=6*rush}
    if(mount.motion==='push'&&!reduced){
      const pull=clamp((pace-rush)*5,-1,1)
      boom+=.78*rush+1.3*pull;rail-=.45*lean;aimSide=.52*lean
    }else if(mount.motion==='rail'){
      aimSide=turn*1.6;ahead+=reduced?0:1.55*rush
    }else if(mount.motion==='arc'){
      const a=.27+.79*lean+turn*.12
      rail=4.1*Math.sin(a);boom=4.1*Math.cos(a)
    }else if(mount.motion==='crane'&&!reduced){
      const t=rush*rush*(3-2*rush)
      height-=3.95*t;rail+=3.8*t;boom-=2.2*t;lens+=10*t
    }else if(mount.motion==='lead'&&!reduced){
      boom-=1.1*rush;rail+=.6*lean
    }
    const narrow=clamp((1.22-num(camera.aspect,1.78))/.68,0,1)
    boom+=boom>0?narrow*.55:0;lens+=narrow*8
    // In a portrait split don't aim a side camera across the road and cut
    // off the exit. Keep the fender low in frame and the next lane visible.
    if(mount.id==='axle-study'||mount.id==='quarter-panel')ahead+=narrow*4
    // The operator follows the car rather than the road in a vertical skate shot.
    if(mount.motion==='rail'){ahead*=1-.76*narrow;aimSide*=1-.7*narrow}
    if(pose.tallWing&&boom>0&&Math.abs(rail)<2.9){height+=.88;aim+=.28}
    const sn=Math.sin(heading),cs=Math.cos(heading)
    let ex=x+rail*cs-boom*sn,ez=z+rail*sn+boom*cs
    const tripod=mount.motion==='tripod'&&!reduced
    if(tripod){
      plant(planted,ex,ez,pose.roadTravel,dt,replant)
      ex=planted.x;ez=planted.z;boom=(ez-z)*cs-(ex-x)*sn
      // The actor can turn into its own parked tripod; never put the eye in the body.
      if(Math.hypot(ex-x,ez-z)<2.45){recover=.09;return false}
    }
    const tx=x+aimSide*cs+ahead*sn,tz=z+aimSide*sn-ahead*cs
    const grade=clamp(num(pose.grade),-1.5,1.5)
    let ey=y-boom*grade+height,ty=y+ahead*grade+aim
    if(pose.groundY){
      // Follow banked and curved decks without dropping the lens through them.
      // Compare to ground at the CAR to preserve its altitude when airborne.
      const g0=pose.groundY(x,z)
      if(Number.isFinite(g0)){
        const ge=pose.groundY(ex,ez),gt=pose.groundY(tx,tz)
        if(Number.isFinite(ge))ey=Math.max((tripod?ge:y+ge-g0)+height,ge+Math.max(.4,num(camera.near,.23)+.14))
        if(Number.isFinite(gt))ty=y+gt-g0+aim
      }
    }
    if(pose.clearance){
      // The stock camera has already run, including its own collision and
      // near-plane padding. Never place the eye inside a car/wall when a
      // side boom is cut short: keep that stock pose instead of blending
      // *through* an obstacle. A later clear frame can use this mount again.
      const free=pose.clearance(ex,ey,ez)
      if(!Number.isFinite(free)||free<.99999){recover=.09;return false}
    }else if(Math.hypot(camera.position.x-x,camera.position.z-z)<2.65){
      // No custom ray on this surface. If even the stock chase had to retract,
      // don't cast a wider boom across the obstruction.
      recover=.09;return false
    }
    // Do not alternate mounts while a thin fence repeatedly uncovers the eye.
    if(recover>0){recover=Math.max(0,recover-dt);if(recover>0)return false}
    camera.position.set(ex,ey,ez)
    camera.lookAt(tx,ty,tz)
    camera.fov=lens
    return true
  }
  return {apply,reset}
}
