import {createDevCameraRig} from '../dev-cameras.js'
import {replayInk} from '../replay/print.js'
import {liveTread,treadSmoke} from './tyre-cue.js'
import {chaseMountAllowed,cityChaseBearing} from '../chase-mount.js'
import {chassisPose} from '../tumble-presentation.js'
import {updateHeadlightSurface,roadHeadlightPower} from '../pc-headlight-surface.js'
import {hangarView} from './hangar-models.js'
import {bike,heli} from './test-rides.js'
import {commitCityProjection,passChase} from './pass-camera.js'
import {makeRidge} from './ridge-view.js'
import {sameRoad,ridgeOf,crest} from './climbs.js'
import {tougeCourse,mountainSampler} from '../touge-track.js'
import {pcDirectionalShadow} from '../pc-shadows.js'
import {sampleRoad,ridgeSurfaceAtPose,roadFloor} from './ridge-road.js'
import {floorAt} from './drive.js'
import {makeRelics} from './relic-view.js'
import {makeReefBoundary} from './reef-boundary.js'
import {buildMeets} from './meet-view.js'
import {skyRail} from './skyrail.js'
import {makeSkylineFerries} from './skyline-ferries.js'
import {lightNames} from './light-names.js'
import {lastLightView} from './light-view.js'
import {makeCityTraffic} from './traffic-view.js'
import {createObjectMotionBlur} from '../pc-object-motion.js'
import {stockRackLift} from '../mountain-camera.js'
import {DriveCamera} from '../drive-camera.js'
import {NitroView} from '../nitro-view.js'
import * as T from 'three'
import {ghostCoverage} from '../online-pause.js'
import {positionShot} from '../replay/cameras.js'
import {opacityAt} from '../visibility.js'
import {makeKeep} from './keep.js'
import {makeStreetProps} from './street-view.js'
import {makeTide} from './tide.js'
import {tideField} from './ocean.js'
import {makeAtmosphere} from './air.js'
import {raceBeacon} from './beacons.js'
import {makeMarkers} from './markers.js'
import {bakeStreetLight} from './ink.js'
import {groundSteps} from './paving.js'
import {makePalms} from './nightlife.js'
import {Geometry} from './prop-geometry.js'
import {makeBlocks,facadeMaterial} from './blocks-view.js'
import {angle,clamp,elevation,smooth,wrap,size} from './atlas.js'
import {boomLength} from './walls.js'
import {makeSkid} from '../skid.js'
import {makeEffects} from '../effects.js'
import {makeCar,trimCars} from '../cars.js'
import {rims} from '../garage.js'
import {paintOf,driverMark,positionDriver} from '../paint.js'
import {SteeringPose} from '../steering-pose.js'
import {cityTakeoffPose,cityBodyPitch} from './takeoff-pose.js'
import {makeWaterfallContact} from './waterfall-contact-view.js'

// Dev mounts measure their height over the road. Native banked contact
// already owns a signed world gradient: use it on both lateral and forward
// booms instead of asking the smoothed car pitch to describe the deck.
// Legacy road and street expressions remain exactly as before.
export function cityDevGroundY(p,ground,x,z){
  if(!p.ridge)return elevation(x,z)
  if(ground.banked)return p.altitude-p.airY+(x-p.x)*ground.gx+(z-p.z)*ground.gz
  return p.altitude-p.airY+((z-p.z)*(-Math.cos(p.azimuth))+(x-p.x)*Math.sin(p.azimuth))*p.grade
}

// Dev rigs either take their entire boom or retain the stock camera. A
// divided road has no continuous scalar width: even a legal eye can have
// crossed an inner rail on its way from the car to a merging boulevard.
// Reuse one projection and bounds scratch per viewport, never the player.
export function createCityDevClearance(){
  const pose={},contact={},bounds={}
  return (p,ground,x,y,z,shelters)=>{
    const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz)
    if(len<.001)return 1
    if(p.ridge){
      const branch=ridgeOf(p)?.branch
      if(branch){
        const steps=Math.ceil(len)
        if(!Number.isFinite(steps)||steps>24)return 0
        pose.ridge=p.ridge
        for(let i=1;i<=steps;i++){
          const t=i/steps
          pose.x=p.x+dx*t;pose.z=p.z+dz*t;pose.climb=p.climb
          roadFloor(pose,contact)
          const row=branch.motionBounds(p.climb,ground.side,pose.climb,bounds)
          // Submetre checks protect the ray; the larger eye inset
          // also leaves room for a landscape near-plane corner.
          const inset=i===steps?.60:.30
          if(!row||contact.side<row.min+inset||contact.side>row.max-inset)return 0
        }
        return 1
      }
      const {fx,fz,side,width}=ground,lateral=fx*dz-fz*dx
      return Math.abs(lateral)<.001?1:clamp((width-.39-Math.sign(lateral)*side)/Math.abs(lateral),0,1)
    }
    return clamp(boomLength(p,-dx/len,dz/len,p.altitude+1.12,y-(p.altitude+1.12),len,shelters)/len,0,1)
  }
}

// Link the slowest programs while the driver is still in the menu.
// Delay the tiled city, lighting atlas and full building meshes until entry.
export function* cityShellSteps(u,desktopFacades=false,sliced=true){
  const scene=new T.Scene()
  scene.fog=new T.Fog(0x26193f,1600,2000)
  u.groundTint={value:new T.Vector3()}
  const sky=makeAtmosphere(scene,u)
  u.carEye={value:new T.Vector3()}
  if(sliced)yield
  const ground=yield* groundSteps(scene,u,desktopFacades,sliced)
  if(sliced)yield
  const markers=makeMarkers(scene,u),facade=facadeMaterial(u,false,desktopFacades)
  return {scene,sky,ground,markers,facade}
}
export function* makeCityView(u,lens,camera,cabin,overlay,visibility,islands,rain,shell,rim,gl,seatCamera,signal,crests,pcAir,pcShadows,pcEnvironment,mobileResidency=false){
  const {scene,sky,ground,markers,facade}=shell
  gl.canvas.addEventListener('webglcontextlost',()=>{if(gl.isContextLost())ground.releaseGPU()},{signal})
  const shadowSun=new T.Vector3(),smokeSun=new T.Vector3()
  const devRig=createDevCameraRig(),devClearance=createCityDevClearance()
  let devCameraActive=false
  // The city root is fixed at identity. Skip off-screen subtrees, including
  // parked vehicle variants. Newly visible roots update before submission.
  scene.updateMatrixWorld(true)
  scene.matrixWorldAutoUpdate=false
  yield
  const brush=yield* bakeStreetLight(u)
  yield
  u.tideMap.value=yield* tideField()
  yield
  const keep=yield* makeKeep(scene,u,brush)
  yield
  const inner=facadeMaterial(u,true,!!facade.defines.FACADE_RELIEF)
  const blocks=yield* makeBlocks(scene,u,brush,facade,inner,gl,signal)
  yield
  const palms=yield* makePalms(scene,u,islands.palm,brush)
  yield
  const props=yield* makeStreetProps(scene,u,brush)
  yield
  const tide=makeTide(scene,u,islands,brush)
  yield
  const boundary=makeReefBoundary(scene,u)
  const space={wrap,angle}
  const rack=new SteeringPose(),peerGround={}
  yield
  const traffic=makeCityTraffic(scene,u)
  const shuttle=skyRail(scene,facade,Geometry)
  const ferries=makeSkylineFerries(scene,facade)
  yield
  const meets=buildMeets(scene,facade)
  const relics=makeRelics(scene)
  const beacon=raceBeacon(scene,facade,Geometry)
  const arena=lastLightView(scene,u,Geometry),names=lightNames(anchor=>lens.projectOptics(anchor))
  let naming=false
  const town=new T.Group()
  town.add(...scene.children)
  town.matrixAutoUpdate=town.matrixWorldAutoUpdate=false
  scene.add(town)
  yield
  const ridge=makeRidge(scene,u,facade,inner,mobileResidency)
  yield
  const skid=makeSkid(scene,null,space,u.pcSmokeFx??u.pcHeavyEffects,u.pcIlluminatedSmoke,smokeSun),jets=makeEffects(scene),waterfall=makeWaterfallContact(scene,signal)
  const hangar=hangarView(scene,u)
  const riders=Array.from({length:3},()=>({rack:new SteeringPose(),cache:[]}))
  let pcMotion,pcMotionTaps=0,pcReflectActive=false
  function releaseReflection(){if(pcReflectActive){pcEnvironment?.dispose();pcReflectActive=false}}
  function releaseMotion(){pcMotionTaps=0;pcMotion?.dispose();pcMotion=undefined}
  const riderStream=u.cityRiders={prepared:0}
  const defaultTags=[...document.querySelectorAll('#names i')]
  let tags=defaultTags
  const anchor=new T.Vector3()
  // Use Three's regular attribute upload path without rendering a second car.
  // The proxy shares buffers and never disposes the model's attributes.
  const warmGeometry=new T.BufferGeometry()
  warmGeometry.setDrawRange(0,0)
  warmGeometry.boundingSphere=new T.Sphere(new T.Vector3(),1)
  const warmMesh=new T.Mesh(warmGeometry,facade)
  warmMesh.visible=warmMesh.frustumCulled=false
  warmMesh.matrixAutoUpdate=warmMesh.matrixWorldAutoUpdate=false
  scene.add(warmMesh)
  let uploaded=new WeakSet()
  function clearRiderProxy(){
    warmMesh.visible=false
    for(const name in warmGeometry.attributes)warmGeometry.deleteAttribute(name)
    warmGeometry.setIndex(null)
    warmMesh.material=facade
  }
  function releaseRiders(){
    releaseMotion()
    // Detach borrowed car attributes before dropping the proxy's own VAO.
    // Disposing while they were still attached could delete a shared buffer.
    clearRiderProxy()
    warmGeometry.dispose()
    uploaded=new WeakSet()
    for(const rider of riders){
      if(rider.active){
        rider.skid(null,0,0,false)
        rider.jet.retire()
      }
      for(const car of rider.cache)car?.userData.release?.()
      rider.cache.length=0
      rider.active=false
      rider.ready=rider.model=rider.peer=rider.finish=null
    }
  }
  function prepareRider(slot,id,friend){
    let car=slot.cache[id]
    if(!car){
      car=slot.cache[id]=makeCar(0xffffff,'hero',id,u,true)
      car.visible=false
      scene.add(car)
      trimCars(slot.cache,id)
      return true
    }
    if(car.userData.kit!==(friend.kit||0)){
      car.userData.customize(paintOf(friend),friend.stripe,rims[friend.rim][1],friend.plate,friend.kit,replayInk(friend))
      car.userData.remoteNitroLook=friend.nitroLook??null
      return true
    }
    let geometry
    let material
    car.traverse(object=>{
      if(!geometry&&object.isMesh&&!uploaded.has(object.geometry)){
        geometry=object.geometry
        material=object.material
      }
    })
    if(geometry){
      for(const name in geometry.attributes)warmGeometry.setAttribute(name,geometry.attributes[name])
      warmGeometry.setIndex(geometry.index)
      warmMesh.material=material
      warmMesh.visible=true
      uploaded.add(geometry)
      return true
    }
    if(!slot.jet){
      slot.jet=makeEffects(scene,true)
      return true
    }
    if(!slot.skid){
      slot.skid=makeSkid(scene,null,space,u.pcSmokeFx??u.pcHeavyEffects,u.pcIlluminatedSmoke,smokeSun)
      return true
    }
    trimCars(slot.cache,id) // a prepared cache hit is the latest selection too
    slot.ready=car
    return false
  }
  let nextRider=0
  function nameplate(i,peer,car,w,h){
    const tag=tags[i]
    if(!tag)return
    if(naming){
      if(!tag.hidden)tag.hidden=true
      const normal=car.userData.tallWing?3.12:1.55
      if(car.visible)names.mark(peer.remoteSeat,car.position.x,car.position.y+(crests?.labelHeight(1+i,normal)??normal),car.position.z,peer.gap)
      return
    }
    let shown=false
    if(car.visible&&peer.gap<110){
      anchor.copy(car.position)
      const normal=peer.remote.prototype===heli||car.userData.tallWing?3.12:2.25
      anchor.y+=crests?.labelHeight(1+i,normal)??normal
      anchor.project(camera)
      lens.projectOptics(anchor)
      if(anchor.z<1&&anchor.z>0&&Math.abs(anchor.x)<1&&Math.abs(anchor.y)<1){
        shown=true
        driverMark(tag,peer.friend,peer.gap)
        const name=peer.friend.nick+(peer.away?' · Ghost':'')
        if(tag.textContent!==name)tag.textContent=name
        positionDriver(riders,i,tag,w,h,anchor.x,anchor.y)
      }
    }
    if(tag.hidden===shown)tag.hidden=!shown
  }
  function friends(game,dt,eco,reduced,w,h){
    const now=performance.now()
    let prepared=false
    if(warmMesh.visible)clearRiderProxy()
    for(let n=0;n<riders.length;n++){
      const i=(nextRider+n)%riders.length
      const slot=riders[i],peer=(game.localRiders??game.match?.drivers)?.[i]
      if(!peer?.previous||peer.remote.prototype||now-peer.lastReceived>=1700||peer.gap>=u.reach.value+205)continue
      const id=peer.friend.variant
      if(slot.ready===slot.cache[id]&&slot.ready)continue
      if(prepareRider(slot,id,peer.friend)){
        riderStream.prepared++
        prepared=true
        nextRider=(i+1)%riders.length
        break
      }
    }
    for(let i=0;i<riders.length;i++){
      const slot=riders[i],peer=(game.localRiders??game.match?.drivers)?.[i]
      slot.tag=false
      const friend=peer?.friend
      const ride=peer?.remote?.prototype
      const visible=peer?.previous&&sameRoad(peer.remote,game.player)&&peer.gap<u.reach.value&&now-peer.lastReceived<1700&&
        (ride||slot.ready&&slot.ready===slot.cache[friend.variant])
      if(slot.model)slot.model.visible=false
      if(!visible||ride){
        crests?.hide(1+i)
        if(!visible&&tags[i]&&!tags[i].hidden)tags[i].hidden=true
        if(!peer)slot.peer=null
        if(slot.active){
          slot.skid(null,0,0,false)
          slot.jet.retire()
          slot.active=false
        }
        if(visible){
          const p=peer.remote
          const opacity=opacityAt(peer.gap,u.reach.value,.6)*opacityAt(now-peer.lastReceived,1700,.48)
          const craft=hangar.place(i+1,p,paintOf(friend),game.player.x+wrap(p.x-game.player.x),
            game.player.z+wrap(p.z-game.player.z),dt,peer.gap>1.25?opacity*ghostCoverage(peer,now):0)
          nameplate(i,peer,craft,w,h)
        }
        continue
      }
      slot.active=true
      const warp=peer.previous.warp||0
      const changed=slot.peer!==peer||slot.model!==slot.ready||slot.warp!==warp
      if(changed)slot.skid(null,0,0,false)
      slot.warp=warp
      if(changed||slot.finish!==friend){
        slot.finish=friend
        slot.model=slot.ready
        slot.model.userData.customize(paintOf(friend),friend.stripe,rims[friend.rim][1],friend.plate,friend.kit,replayInk(friend))
        slot.model.userData.remoteNitroLook=friend.nitroLook??null
      }
      const car=slot.model,p=peer.remote
      const tread=liveTread(peer,now)
      slot.rack.update(p,dt,changed,reduced,game.time,undefined,tread)
      slot.peer=peer
      // A trailing driver can pass directly between a chase camera and the
      // car. Fade just the obstructing model, including during an orbit.
      let coverage=opacityAt(peer.gap,u.reach.value,.6)*opacityAt(now-peer.lastReceived,1700,.48)
      if(peer.gap<14&&Math.abs(p.altitude-game.player.altitude)<2){
        const x=wrap(camera.position.x-game.player.x),z=wrap(camera.position.z-game.player.z)
        const a=wrap(p.x-game.player.x),b=wrap(p.z-game.player.z),r=Math.hypot(x,z)
        if(r>2.7&&a*x+b*z>1.75*r)coverage*=Math.min(1,Math.max(0,Math.abs(a*z-b*x)/r-1.08))
      }
      car.userData.coverage.set(0,coverage*ghostCoverage(peer,now))
      car.visible=peer.gap>1.25&&coverage>.001
      car.children[0].position.y=.347+(p.strut||0)
      car.userData.drive(slot.rack.angle,slot.rack.frontSpin,p.brake,p.roll,p.pitch,slot.rack.rearSpin)
      let gx=0,gz=0
      const ridge=p.ridge&&ridgeOf(p),banked=!!ridge&&mountainSampler(ridge.index).banked
      if(p.tumblePitch!=null&&(p.tumbleRoll||p.tumblePitch)&&p.airY<3.1){
        if(ridge){
          if(banked&&ridgeSurfaceAtPose(p,peerGround)?.banked){gx=peerGround.gx;gz=peerGround.gz}
          else{sampleRoad(ridge,p.climb,peerGround);gx=peerGround.fx*peerGround.grade;gz=peerGround.fz*peerGround.grade}
        }else{
          floorAt(p.x,p.z,p.altitude,peerGround,game.streets?.shelters);gx=peerGround.gx;gz=peerGround.gz
        }
      }
      chassisPose(car,p,game.player.x+wrap(p.x-game.player.x),p.altitude,game.player.z+wrap(p.z-game.player.z),
        p.airPitch,-p.azimuth,banked?p.bank||0:0,p.airPitch,p.airY,undefined,p.tumbleRoll,p.tumblePitch,gx,gz)
      crests?.draw(scene,1+i,car,p.recoveryFx,reduced)
      nameplate(i,peer,car,w,h)
      car.userData.shadow.visible=!peer.away&&peer.gap<u.shadowRange.value&&p.airY<.1&&Math.max(Math.abs(p.tumbleRoll||0),Math.abs(p.tumblePitch||0))<.12
      slot.skid(p,dt,u.submerged.value,!peer.away&&car.visible&&peer.gap<(eco?36:78),true,reduced,game.player,undefined,treadSmoke(tread,p.v))
      slot.jet.update(car,p,dt,false,reduced,!car.visible||peer.away,eco,u.submerged.value,false,p.nitro,changed)
    }
    return prepared
  }
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),target=new T.Vector3()
  const mount=new DriveCamera(),mountainChase=passChase(),nitroView=new NitroView()
  let drive=0,roadRush=0,boom=9,yaw=0,base=0,last=null,warp=-1,previousView='',ignoreLaunch=null
  function render(g,hero,view,w,h,quality,dt,flow,reduced,emerald,eco,shake,look,pacer,leader,passLens,summit,chaseMount,flightPose,devCamera='off'){
    tags=g.splitTags??defaultTags
    const p=g.player
    const test=p.prototype,air=test>bike
    hangar.begin()
    const newRide=g!==last||g.warps!==warp
    if(newRide)releaseReflection()
    // The held rear view is an actual mount change even though the saved
    // preference is untouched. Never interpolate a cockpit/bonnet heading
    // from the reverse shot on the first frame after releasing the mirror.
    const effectiveView=g.lookBack?'rear':view
    const reset=newRide||effectiveView!==previousView
    last=g;warp=g.warps;previousView=effectiveView
    const fp=(view==='cockpit'||view==='driver')&&!g.lookBack
    const fromSeat=fp&&view==='driver'&&!test
    if(fromSeat)seatCamera.update(p,dt,reset,reduced,look,rim?.side)
    const bonnet=view==='bonnet'&&!g.lookBack
    const close=view==='close'&&!g.lookBack
    const comfort=reduced?0:1,portrait=w/h<1
    if(hero.parent!==scene)scene.add(hero)
    u.clock.value+=dt
    u.reach.value=visibility.city
    u.horizonRange.value=Math.min(680,visibility.skyline)
    camera.near=fp||bonnet||g.cinematic ? .1 : .23
    camera.far=915
    u.passRoad.value=0
    u.distanceM.value=p.s%960
    u.flow.value=flow
    u.nitro.value=p.nitro
    u.lift.value=p.airY
    u.carEye.value.set(p.brake,0,0)
    rack.update(p,dt,reset,reduced,g.time,g.setup.radius)
    const exterior=!fp&&!bonnet&&g.shot!=='rear'
    hero.visible=exterior&&!test
    const body=flightPose?.body
    const showFlight=!reset&&hero.visible&&!g.lookBack&&!g.cinematic&&
      (body||flightPose?.rise||flightPose?.pitch||flightPose?.roll||flightPose?.end)
    if(exterior&&test)hangar.place(0,p,hero.userData.paint,p.x,p.z,dt)
    hero.children[0].position.y=.347+p.strut
    const launch=cityTakeoffPose(g)
    if(reset||!exterior||test||g.cinematic||g.lookBack)ignoreLaunch=launch
    const roadPitch=cityBodyPitch(g,launch===ignoreLaunch?null:launch)
    hero.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll,p.pitch,rack.rearSpin)
    chassisPose(hero,p,p.x,p.altitude,p.z,roadPitch,-p.azimuth,p.bank,p.airPitch-p.grade,p.airY,g.setup.cgHeight,
      p.tumbleRoll,p.tumblePitch,g.ground.gx,g.ground.gz)
    hero.userData.shadow.visible=!!(u.playerShadow?.value??1)&&u.shadowRange.value>0&&p.airY<.1&&Math.max(Math.abs(p.tumbleRoll||0),Math.abs(p.tumblePitch||0))<.12
    hero.userData.lamps(u.lampOrigin.value,u.lampSpread.value)
    // Heading is unreliable at rest and wraps at a half turn. Weight the
    // velocity by forward alignment so reversing or a spin never snaps
    // the chase mount across the tail.
    const trail=air?0:p.ridge?clamp(p.slip,-1.2,1.2):
      Math.sin(p.slip)*smooth(.9,6.1,p.v)*(1-.52*smooth(1.38,2.7,Math.abs(p.slip)))
    const direction=p.azimuth+(showFlight?body?.yaw||0:0)-(fp||p.reverse?0:trail*.44)+(g.lookBack?Math.PI:0)
    const vertical=p.altitude+.45*(p.strut+(showFlight?body?.heave||0:0))*comfort+(showFlight?flightPose.rise:0)
    if(reset){yaw=direction;base=vertical}
    else{
      // Catch the first turn promptly, but ride out small tyre corrections.
      const error=angle(direction-yaw)
      const rate=fp?35:11.5+5*smooth(.06,.38,Math.abs(error))
      yaw=angle(yaw+error*-Math.expm1(-dt*rate))
      base=T.MathUtils.damp(base,vertical,p.airborne?13:19,dt)
    }
    const cinema=chaseMount&&chaseMountAllowed(view,reduced,look||g.lookBack||test||g.cinematic||g.splitTags)
    if(cinema)chaseMount.update(g,dt,cityChaseBearing(p,direction),0,w,h,reset)
    else chaseMount?.off()
    const turn=look?.yaw||0,tilt=look?.pitch||0
    const bearing=(cinema?chaseMount.yaw:yaw)+(fp||bonnet?0:turn)+(cinema?chaseMount.shoulder/7:0)
    const sn=Math.sin(bearing),cs=Math.cos(bearing)
    const hot=p.adrenaline
    const speed=clamp((p.v-5)/(hot?65:48),0,1)
    drive=reset?speed:T.MathUtils.damp(drive,speed,5,dt)
    const push=nitroView.update(p.nitro,dt,!reduced,newRide)
    const rushing=smooth(27,65,p.v)
    roadRush=reset?rushing:T.MathUtils.damp(roadRush,rushing,7,dt)
    camera.fov=(fp?64:portrait?64:53)+comfort*((fp||bonnet?12:7)*drive+4*roadRush+(hot?8.2+1.5*(p.afterglow||0):6.2)*push)
    if(cinema)camera.fov=(portrait?64:53)+2.5*drive+chaseMount.lens+(hot?6:4.8)*push
    if(fromSeat){
      const {eye,offset}=seatCamera
      camera.fov=seatCamera.fov+(portrait?12:0)
      camera.position.set(p.x+eye*sn+offset*cs,p.altitude+seatCamera.height,p.z-eye*cs+offset*sn)
      camera.rotation.set(p.airPitch*.88-seatCamera.tilt-.059,-yaw-seatCamera.yaw,p.bank*.34*comfort+seatCamera.roll,'YXZ')
    }else if(fp||bonnet){
      const forward=bonnet?1.65:.30
      const seat=fp&&!test&&rim?.side!=='center'?(rim?.side==='right'?1:-1)*(emerald==='3d'?.28:.43):0
      camera.position.set(p.x+forward*sn+seat*cs,p.altitude+(test===heli?1.57:bonnet?.88:1.23)+p.strut*.42*comfort,p.z-forward*cs+seat*sn)
      camera.rotation.set(p.airPitch*.8-tilt*.58,-yaw-Math.tanh(turn*.82)*1.17,(air?p.roll:p.bank+p.roll)*.35*comfort,'YXZ')
    }else{
      const wing=!test&&hero.userData.tallWing&&!g.lookBack?1:0
      const chase=air?(portrait?17:11.2):test===bike?(portrait?5.85:4.7):portrait?7.53:6.14
      let length=chase*(close?.84:1)+wing*(portrait?.83:1.54)+comfort*(.16*push-.32*drive)+(cinema?chaseMount.distance+chaseMount.portraitReach:0)
      const eye=air?(portrait?6.32:4.3):test===bike?2.06:portrait?2.78:2.32
      const baseEye=eye+(cinema?chaseMount.height:0)+wing*(portrait?.94:1.26)-comfort*(.28*drive+.09*push+.15*roadRush)
      const height=baseEye+(wing?stockRackLift(length,baseEye):0)+Math.sin(tilt)*length
      length*=Math.cos(tilt)
      const grade=p.grade*Math.cos(turn)*(g.lookBack?-1:1)
      const want=length
      let reach=length
      if(!p.ridge){
        reach=boomLength(p,sn,cs,base+1.12,height-grade*length-1.12,length,g.streets?.shelters)
      }else if(p.climb<98){
        const {fx,fz,side,width}=g.ground
        const lateral=fz*sn+fx*cs
        if(Math.abs(lateral)>.001)reach=Math.min(length,Math.max(.25,(width-.39-Math.sign(lateral)*side)/Math.abs(lateral)))
      }
      // Pull in before the lens clips, then ease out past the corner.
      // Rise above the rear glass on short booms instead of entering it.
      boom=reset?reach:Math.min(reach,T.MathUtils.damp(boom,reach,5.6,dt))
      length=boom
      const squeezed=1-smooth(1.35,Math.min(want,5.15),length)
      const rise=Math.max(height,2.4*squeezed)+squeezed*.93-grade*length
      if(squeezed>0&&!p.ridge)length=boom=Math.min(boom,boomLength(p,sn,cs,base+1.12,rise-1.12,length,g.streets?.shelters))
      const x=p.x-length*sn,z=p.z+length*cs
      camera.position.set(x,Math.max(p.ridge?base-2:elevation(x,z)+.71,base+rise),z)
      const ahead=(air?7:5)+(cinema?chaseMount.pace.value*1.6:0)-3.85*squeezed
      target.set(p.x+ahead*sn,base+(air?1.18+p.airPitch*1.6:.91)+wing*.43+ahead*(grade-Math.sin(tilt)),p.z-ahead*cs)
      // Raise the gaze on the long castle approach. The road and bonnet
      // stay aligned while the upper gallery enters the top of the frame.
      const court=Math.abs(wrap(p.x-480))
      if(court<65&&!g.lookBack&&!p.ridge){
        const dz=wrap(p.z-480)
        const arrival=T.MathUtils.smoothstep(dz,76,200)*(1-T.MathUtils.smoothstep(dz,238,298))
        const facing=T.MathUtils.smoothstep(cs,.38,.97)
        target.y+=1.74*arrival*facing*(1-T.MathUtils.smoothstep(court,14,65))
      }
      camera.lookAt(target)
      camera.rotateZ(cinema?chaseMount.horizon:(test===heli?p.bank:p.roll)*comfort*(test?.115:.34))
    }
    const offset=mountainChase(g,camera,w,h,look,close,hero.userData.tallWing,dt,comfort,flow,reset,passLens&&!fp&&!bonnet&&!test&&!g.cinematic,push,view,cinema?chaseMount:null)
    mount.apply(camera,p,dt,shake&&!!comfort&&!g.cinematic&&!g.lookBack,reset,fp||bonnet,true,push)
    if(g.cinematic)positionShot(camera,g)
    devCameraActive=false
    if(devCamera!=='off'&&view==='chase'&&!test&&!g.lookBack&&!g.cinematic&&!g.worldReplay&&!g.splitTags&&!look){
      devCameraActive=devRig.apply(camera,devCamera,{x:p.x,y:p.altitude,z:p.z,heading:p.azimuth,speed:p.v,slip:p.slip,dt,reset,reduced,
        grade:p.grade,tallWing:hero.userData.tallWing,
        groundY:(x,z)=>cityDevGroundY(p,g.ground,x,z),
        clearance:(x,y,z)=>devClearance(p,g.ground,x,y,z,g.streets?.shelters)})
    }else devRig.reset()
    camera.fov=lens.framedFov(camera.fov)
    commitCityProjection(camera,w,h,devCameraActive?undefined:offset)
    camera.updateMatrixWorld()
    const viewProjection=matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    rain.apply(scene,g,eco,reduced,dt)
    u.tideTime.value=g.time*(reduced ? .31 : 1)
    try{
      town.visible=!ridge(g,camera,visibility,reduced,summit,viewProjection)

      if(town.visible){
        // The connected valley uses its own local planes. Last Light also
        // rejects ridge frames, so only the visible City uses these planes.
        frustum.setFromProjectionMatrix(viewProjection)
        scene.fog.near=1600
        scene.fog.far=2000
        sky(p,camera,eco)
      }
      // Derive the directional light from the actual authored sky, not
      // a permanent sun painted onto every City/valley car.
      const gate=town.visible?null:ridgeOf(p),course=gate?tougeCourse(1,gate.index):null
      const indoors=!!course?.tunnel(crest-p.climb)||!!(p.ridge&&p.climb<110)||
        town.visible&&Math.abs(p.x-640)<19&&p.z>=33&&p.z<=103&&p.altitude<25
      const shadowStrength=u.pcHeavyEffects?.value?pcDirectionalShadow(u,town.visible?'city':'pass',gate?.index??-1,
        indoors,shadowSun,gate?.dir<0?Math.PI:0):0
      if(shadowStrength>0)smokeSun.copy(shadowSun);else smokeSun.set(0,0,0)
      naming=names.begin(g,camera,w,h)
      const busy=friends(g,dt,eco,reduced,w,h)
      beacon(g)
      arena(g,camera,frustum,reduced,names)
      if(naming)names.finish()
      if(leader)pacer.draw(scene,leader,p,null,w,h,reduced,eco)
      if(town.visible){
        blocks(p,eco,frustum,camera.position,busy,dt,reset,g,reduced)
        keep(g,frustum,eco,reduced)
        palms(g,frustum,eco,reduced)
        props(g,camera,frustum,eco,reduced,!!(u.pcLampFx?.value||u.pcDirectFx?.value)&&!eco&&u.submerged.value<.05)
        tide(g,camera.position,frustum,eco,reduced)
        boundary(p)
        ground(p,frustum,camera.position)
        traffic(g,frustum,eco,reduced)
        shuttle(g,frustum)
        ferries(g,camera.position,frustum,eco,reduced)
        meets(g,frustum,eco)
        relics(g,frustum,reduced)
        markers(g,frustum,eco,reduced)
        for(const root of town.children)if(root.visible&&root.matrixWorldAutoUpdate)root.updateMatrixWorld()
      }else blocks.hide()
      if(u.pcLocalLightCount){
        let count=0
        if(town.visible&&u.pcDirectFx?.value&&!eco&&u.submerged.value<.05){
          u.pcLocalLights.value=props.airLights
          const limit=u.pcFullEffects?.value?3:2
          while(count<limit&&props.airLights[count].w>.001)count++
          if(count){
            const b=u.pcLocalLightBounds.value,first=props.airLights[0]
            b.set(first.x,first.z,first.x,first.z)
            for(let i=1;i<count;i++){
              const v=props.airLights[i]
              b.x=Math.min(b.x,v.x);b.y=Math.min(b.y,v.z)
              b.z=Math.max(b.z,v.x);b.w=Math.max(b.w,v.z)
            }
            b.x-=18;b.y-=18;b.z+=18;b.w+=18
          }
        }
        u.pcLocalLightCount.value=count
      }
      waterfall.update(p,dt,newRide,town.visible&&!g.cinematic&&!test,eco,reduced)
      skid(p,dt,u.submerged.value,!reset&&!test,eco,reduced)
      jets.update(hero,p,dt,fp||g.shot==='rear',reduced,!!test,eco,u.submerged.value,false,push,reset,!!g.match?.localAway||!hero.visible)
      const trafficRush=g.trafficFlow?Math.min(.18,g.trafficFlow.combo*.033)*clamp(g.trafficFlow.until-g.trafficFlow.clock,0,1):0
      for(const root of scene.children)if(root.visible&&root.matrixWorldAutoUpdate)root.updateMatrixWorld()
      // Effects, collision and lamps use the authoritative tick above. Only
      // present the fractional pose during submission, never to the solver.
      const x=hero.position.x,y=hero.position.y,z=hero.position.z,pitch=hero.rotation.x,heading=hero.rotation.y,roll=hero.rotation.z
      if(showFlight){
        chassisPose(hero,p,p.x,p.altitude+flightPose.rise,p.z,roadPitch+flightPose.pitch,-p.azimuth-(body?.yaw||0),p.bank,
          p.airPitch-p.grade+flightPose.pitch,p.airY+flightPose.rise,g.setup.cgHeight,
          (p.tumbleRoll||0)+(flightPose.roll||0),(p.tumblePitch||0)+(flightPose.end||0),g.ground.gx,g.ground.gz)
        body?.apply(hero.children[0])
        hero.updateMatrixWorld(true)
        jets.attach(hero,p)
      }
      try{
        const headlight=town.visible?
          (u.pcHeadlightFx?.value&&!test&&!g.match?.localAway&&u.submerged.value<.05?1:0):
          roadHeadlightPower({enabled:u.pcHeadlightFx?.value,away:g.match?.localAway,prototype:test,
            route:gate?.index,submerged:u.submerged.value,sun:shadowStrength})
        updateHeadlightSurface(u,hero,headlight)
        crests?.draw(scene,0,hero,p.recoveryFx,reduced)
        pcAir?.update(scene,!!(u.pcFogFx??u.pcHeavyEffects)?.value,u.clock.value,u.submerged.value,(u.pcRaysFx?.value??1)&&shadowStrength>0?shadowSun:null,test||g.match?.localAway?null:hero,0,town.visible&&u.pcLampFx?.value?props.airLights:null,+(u.pcAerialFx?.value??0),Math.max(u.storm.value.z,.48*u.storm.value.x),Math.min(1,shadowStrength/.52),true)
        pcMotionTaps=0
        const motionEnabled=!!u.pcFullEffects?.value&&!!(u.pcMotionFx?.value??1)&&town.visible&&!reduced&&!test&&!g.cinematic&&!g.lookBack&&!fp&&!bonnet
        if(motionEnabled){
          pcMotion??=createObjectMotionBlur(scene,null,{capacity:5,worldPeriod:size})
          if(pcMotion.begin(camera,0,dt,u.resolution.value,true,reset)){
            for(let i=0;i<riders.length;i++){
              const slot=riders[i],peer=slot.peer,car=slot.model
              if(slot.active&&car?.visible&&peer&&!peer.away)
                pcMotionTaps+=pcMotion.observeWorld(i,car,car.position,peer,slot.warp??0)
            }
            for(let i=0;i<2;i++){
              const candidate=traffic.motionCandidates[i]
              if(candidate.row>=0)pcMotionTaps+=pcMotion.observeInstanceWorld(i+3,candidate.mesh,candidate.row,candidate,candidate.owner)
            }
          }
        }else releaseMotion()
        const canReflect=pcEnvironment&&!!u.pcDynamicReflection?.value&&!test&&!g.lookBack&&!fp&&!bonnet&&hero.visible&&u.abyss.value<.05
        const castSun=pcShadows&&!!(u.pcSunFx??u.pcHeavyEffects)?.value&&shadowStrength>0&&u.shadowRange.value>38
        const passFrame=!town.visible&&(canReflect||castSun&&u.pcFullEffects?.value)?ridge.reflectionFrame():null
        const reflectionEnabled=canReflect&&(town.visible||!!passFrame?.sources.length)
        if(!reflectionEnabled)releaseReflection();else pcReflectActive=true
        if(!castSun&&pcShadows?.uniforms.pcShadowNear.value)pcShadows.dispose()
        const prepass=castSun||reflectionEnabled||headlight>0&&!town.visible?()=>{
          if(castSun)pcShadows.draw(true,camera,[(u.playerShadow?.value??1)?hero:null,...riders.map(r=>r.model)],shadowSun,
            town.visible&&u.pcFullEffects?.value?[...blocks.shadowCasters(),...palms.shadowCasters()]:[],shadowStrength,
            u.pcFullEffects?.value?passFrame:null)
          if(reflectionEnabled)pcEnvironment.draw(true,scene,camera,hero,{sources:town.visible?[...blocks.shadowCasters(),...palms.shadowCasters()]:[],
            passSources:passFrame?.sources,frame:passFrame,time:g.time,epoch:g.warps})
          if(castSun&&passFrame&&u.pcFullEffects?.value)ridge.shadowReceivers()
          if(headlight>0&&!town.visible)ridge.headlightReceivers()
        }:undefined
        if((u.pcHeatFx??u.pcHeavyEffects)?.value&&!reduced&&!test&&!g.lookBack&&!fp&&!bonnet&&hero.visible&&u.submerged.value<.05)
          lens.heat(camera,hero,u.clock.value,Math.min(1,.18+.78*Math.max(0,p.nitro||0)+.18*Math.min(1,(p.v||0)/40)))
        lens.draw(scene,camera,eco||u.pcEffects?.value?0:comfort*(fromSeat?.43:1)*((bonnet?.43:close?.43:.39)*drive+.18*roadRush+trafficRush),
          fromSeat?renderer=>seatCamera.render(renderer,p,rack.angle,hero.userData.paint,u.submerged.value,w,h,g.setup?.redline):
          fp&&!test&&emerald==='3d'?renderer=>cabin(renderer,p,rack.angle,u.submerged.value>.55,w,h,reduced,g.time,look):undefined,prepass)
      }finally{
        pcMotion?.end()
        if(showFlight){
          body?.restore(hero.children[0])
          hero.position.set(x,y,z);hero.rotation.set(pitch,heading,roll,'YXZ');hero.updateMatrixWorld(true)
        }
      }
    }finally{
      ridge.finish()
    }
    if(fp&&!test&&!fromSeat)overlay(p,rack.angle,emerald,reduced,look)
    let visible=Number(hero.visible)+hangar.visible()
    for(const rider of riders)if(rider.model?.visible)visible++
    return visible
  }
  render.warmEffects=warm=>warm(jets.shaderMeshes,scene)
  render.effectMeshes=jets.shaderMeshes
  render.releasePc=()=>{palms.releasePc();releaseMotion();releaseReflection()}
  render.devCameraActive=()=>devCameraActive
  render.resetDevCamera=()=>devRig.reset()
  render.releaseMotion=releaseMotion
  render.motionTaps=()=>pcMotionTaps
  render.warmHangar=type=>hangar.warm(type,lens.uploadGeometry)
  render.restoreGPU=()=>{
    releaseMotion()
    waterfall.clear()
    hangar.resetGPU()
    uploaded=new WeakSet()
    for(const rider of riders)rider.ready=null
  }
  render.resume=park=>ridge.resume(park,visibility.valley)
  render.menu=ridge.menu
  render.finish=ridge.finish
  render.pausePreview=ridge.pausePreview
  function releaseRide(){
    releaseReflection()
    palms.releasePc()
    // The ready City shell survives a mode change, not the previous ride.
    // Keep quick Home visits warm; the owner calls this on release or after
    // its existing idle grace and tile drain, never on a connected-ridge view.
    last=ignoreLaunch=null
    for(const tag of tags)if(tag&&!tag.hidden)tag.hidden=true
    tags=defaultTags
    naming=false
    names.clear()
    jets.retire()
    releaseRiders()
    waterfall.clear()
    hangar.begin()
    hangar.parkGPU()
  }
  render.trim=()=>{
    if(ridge.trim()||blocks.trim())return true
    releaseRide()
    return false
  }
  render.release=()=>{
    ridge.release()
    blocks.release()
    releaseRide()
  }
  render.resetTags=()=>{tags=defaultTags;last=null}
  render.loseHangarGPU=hangar.parkGPU
  render.retireEffects=()=>{jets.retire();for(const rider of riders)rider.jet?.retire()}
  render.parkGPU=()=>{
    releaseMotion();releaseReflection()
    palms.releasePc()
    render.retireEffects()
    hangar.parkGPU()
    ridge.parkGPU()
    blocks.release()
  }
  render.releaseCars=releaseRide
  return render
}
