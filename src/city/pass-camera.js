import {angle,clamp,smooth} from './atlas.js'
import {ridgeOf,crest} from './climbs.js'
import {sampleRoad} from './ridge-road.js'
import {MountainChaseLead,mountainChaseAllowed,mountainChaseDistance,mountainDepth,mountainSpan,mountainZoom,mountainYaw,stockRackLift} from '../mountain-camera.js'

// Commit framing after the chase pose, suspension and replay camera have
// all run. Three's setters already update both projection matrices.
export function commitCityProjection(camera,w,h,offset){
  if(offset!==undefined)camera.setViewOffset(w,h,0,offset,w,h)
  else if(camera.view?.enabled)camera.clearViewOffset()
  else camera.updateProjectionMatrix()
}

// Transform the Downhill chase rig to a physical, bidirectional road. The
// underlying city camera keeps following the car, even during the blend.
export function passChase(){
  const here={},ahead={},farther={},corridor={},lead=new MountainChaseLead()
  let last=0,sign=0,turn=0,lane=0,tilt=0,elastic=0,slip=0
  return (g,camera,w,h,look,close,high,dt,comfort,flow,reset,enabled,boost=g.player.nitro,view=null,mount=null)=>{
    const p=g.player
    if(!enabled||!p.ridge||p.climb<38||p.climb>crest+40){
      last=0
      lead.reset()
      return
    }
    const gate=ridgeOf(p)
    sampleRoad(gate,p.climb,here)
    // Match the underlying City's travel/held takeoff bearing, not the
    // spinning shell. Otherwise a mid-air pirouette turns this rig 180°
    // even while the free City camera correctly holds the horizon.
    const facing=mount?mount.yaw:p.azimuth
    const forward=Math.sin(facing)*here.fx-Math.cos(facing)*here.fz
    reset=reset||p.ridge!==last
    // A broadside slide must not flip the entire view. On the turnaround
    // fade into the city rig and acquire the new tangent on the way out.
    // Change tangent only while its blend is *zero*. Previously ±.48
    // selected the opposite side while it still owned ~91% of the eye.
    if(reset||Math.abs(forward)>.065){
      const next=forward<0?-1:1
      if(next!==sign)reset=true
      sign=next
    }
    last=p.ridge
    const weight=smooth(38,106,p.climb)*(1-smooth(crest+11,crest+40,p.climb))*smooth(.08,mount ? .88 : .57,Math.abs(forward))
    if(!weight){last=0;lead.reset();return}
    sampleRoad(gate,p.climb+14*sign,ahead)
    const az=Math.atan2(sign*here.fx,-sign*here.fz)
    const bend=angle(Math.atan2(sign*ahead.fx,-sign*ahead.fz)-az)
    const heading=angle((mount?facing:p.azimuth-p.slip)-az)
    // Keep camera yaw and lens based on the last wheel-ground slip until
    // the recovering chase has settled. Smooth the first tyre sample
    // after touchdown on the shortest arc, including through ±π.
    if(!mount||reset)slip=mount?.recovering?0:p.slip
    else if(!mount.recovering)slip=angle(slip+angle(p.slip-slip)*-Math.expm1(-12*dt))
    const nose=mountainYaw(heading,slip,bend)
    const follow=(a,b,k)=>reset?b:a+(b-a)*-Math.expm1(-dt*k)
    turn=follow(turn,nose,11)
    lane=follow(lane,sign*g.ground.side,11)
    tilt=follow(tilt,p.roll,5.5)
    elastic=follow(elastic,clamp((p.v-25)/49,0,1),3)
    const rear=!!g.lookBack,aspect=w/h,portrait=aspect<.94,span=mountainSpan(aspect)
    const wide=mountainChaseAllowed(gate,view,aspect,comfort,g.splitTags,look,rear,null,g)
    if(wide&&!reset){
      const distance=mountainChaseDistance(p.v)
      let beyond=0
      if(distance){
        sampleRoad(gate,p.climb+distance*sign,farther)
        beyond=angle(Math.atan2(sign*farther.fx,-sign*farther.fz)-az)-bend
      }
      lead.preview(beyond,p.v,slip,dt)
    }else lead.reset()
    const oldDepth=rear?-(portrait?8.7:7.6):mountainDepth(close,portrait,high,!!g.splitTags,comfort,boost,p.airY)
    const depth=oldDepth+.32*lead.opening+(mount?.distance??0)
    const row=gate.branch?.bounds(p.climb,g.ground.side,corridor)
    const min=row?(sign>0?row.min:-row.max)+1.6:-4.18,max=row?(sign>0?row.max:-row.min)-1.6:4.18
    const lateral=clamp(lane-oldDepth*Math.sin(turn)*(rear?.5:.76)+lead.shoulder+(mount?.shoulder??0),min,max)-sign*g.ground.side
    const grade=sign*here.grade
    const pitch=(look?.pitch||0)*.76,orbit=look?.yaw||0
    const height=rear?Math.min(4.4,3.15*span):Math.min(3.84,2.74*span)+(high?.98:0)+.10*lead.opening+(mount?.height??0)
    const lift=!rear&&high?stockRackLift(depth,height):0
    const fov=2*Math.atan(span*.493*mountainZoom(slip,mount?elastic*.46:elastic,boost,flow,0,comfort))*180/Math.PI+(mount?.lens??0)
    const tether=az+orbit,sn=Math.sin(tether),cs=Math.cos(tether)
    const x=p.x+lateral*cs-depth*Math.cos(pitch)*sn
    const z=p.z+lateral*sn+depth*Math.cos(pitch)*cs
    const y=here.y+height+lift+p.airY*.94+comfort*p.strut*.39-depth*Math.cos(orbit)*grade*.89+Math.abs(depth)*Math.sin(pitch)
    const eye=camera.position,rot=camera.rotation
    eye.x+=(x-eye.x)*weight
    eye.y+=(Math.max(here.y+.85,y)-eye.y)*weight
    eye.z+=(z-eye.z)*weight
    camera.fov+=(fov-camera.fov)*weight
    const targetPitch=Math.atan(grade)*(rear?-.88:.81)*Math.cos(orbit)-pitch-(lift?Math.atan2(lift,depth):0)
    rot.reorder('YXZ')
    rot.set(rot.x+(targetPitch-rot.x)*weight,rot.y+angle((rear?Math.PI:0)-tether-turn-lead.yaw-rot.y)*weight,
      rot.z+((mount?mount.horizon:tilt*comfort*(rear?-.38:.43))-rot.z)*weight,'YXZ')
    const horizon=(rear?(portrait?.414:.363):(portrait?.428:.399))-p.airY*.012-
      (g.splitTags?(rear?.091:close?.107:.035):0)-.012*lead.opening
    return (.5-horizon)*weight*h
  }
}
