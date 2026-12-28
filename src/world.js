import {sizeDrawingSurface,coalesceSurfaceResize} from './ios-drawing-surface.js'
import {basslineRide} from './pass-audio-route.js'
import {localLightUniforms} from './pc-local-light.js'
import {headlightSurfaceUniforms,updateHeadlightSurface,roadHeadlightPower} from './pc-headlight-surface.js'
import {applyGhostFinish,releaseGhostFinish} from './ghost-finish-render.js'
import {replayInk} from './replay/print.js'
import {createRecoveryCrests} from './recovery-crest.js'
import {createRecoveryWarm} from './recovery-warm.js'
import {damageFlicker} from './visual-grace.js'
import {ChaseMount,chaseMountAllowed} from './chase-mount.js'
import {chassisPose} from './tumble-presentation.js'
import {nearHighwaySupport,supportHighwayWheels} from './highway-wheel-support.js'
import {sceneryOwner} from './scenery-owner.js'
import {lazyScene} from './lazy-scene.js'
import {cityScenePreparation,releaseCityMaps} from './city-scene-preparation.js'
import {echoPaint,leaderCar} from './leader-car.js'
import {createGhostDriftSmoke,liveGhostSmoking} from './ghost-drift-smoke.js'
import {ghostCoverage} from './online-pause.js'
import { Visibility,ranges,opacityAt } from './visibility.js'
import {framePassFog} from './pass-atmosphere.js'
import {DriveCamera} from './drive-camera.js'
import {NitroView} from './nitro-view.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from './island-assets.js'
import { makeMeetPlaza } from './meet-plaza.js'
import {passIndex} from './touge-track.js'
import {MountainChaseLead,OrbitalHorizonLean,mountainChaseAllowed,mountainDepth,mountainSpan,mountainZoom,mountainYaw,stockRackLift} from './mountain-camera.js'
import {orbitalOrientation} from './physics/orbital-contact.js'
import {skies as mountainSkies} from './touge-sky.js'
import { makeTouge } from './touge-scenery.js'
import {orbitalFarCamera} from './touge-orbital-distance.js'
import {RoadScene,SceneryRoot} from './scenery-root.js'
import { surface,applyMusicScene } from './surface.js'
import {prepareAsphalt} from './asphalt.js'
import { coastline } from './coast.js'
import { rims } from './garage.js'
import {paintOf,driverMark,positionDriver} from './paint.js'
import { makeCar,makeTraffic,trimCars } from './cars.js'
import {airborneContact,contactProfile,updateContactProfile} from './car-contact.js'
import { makeHorizon } from './horizon.js'
import {rearFacing,positionShot} from './replay/cameras.js'
import {rainCurtain} from './rain.js'
import { makeLens } from './lens.js'
import {createDevCameraRig,isRigCamera} from './dev-cameras.js'
import {makePcAtmosphere} from './pc-atmosphere.js'
import {makePcShadows,pcDirectionalShadow} from './pc-shadows.js'
import {makePcEnvironmentReflection} from './pc-environment-reflection.js'
import {createObjectMotionBlur} from './pc-object-motion.js'
import {setPcCitySurface,releasePcCitySurface} from './city/pc-surface.js'
import { makeFauna } from './fauna.js'
import { makeSkid } from './skid.js'
import { headingAt } from './drift-track.js'
import { makeRamps } from './ramps.js'
import { makeDistricts,depthAt,magicAt } from './districts.js'
import { makeAbbey } from './abbey.js'
import { makeWraiths } from './wraiths.js'
import { makeEffects } from './effects.js'
import {createEffectShaderWarm} from './effect-shader-warm.js'
import { Arcade } from './arcade.js'
import { arcadeHeight } from './arcade-track.js'
import { makeArcadeCity } from './arcade-city.js'
import { makePrisms } from './prisms.js'
import { FrameBudget } from './frame-budget.js'
import {detectDevice,effectiveQuality,normalizeGraphics,pcEffectBudget,renderCeiling,renderPlan,stockWidePhoneSurface,adaptiveWideHighPhoneSurface,wetRoadRelief,sceneAA} from './graphics.js'
import {makeCabin,inCabin} from './cabin.js'
import {DriverSeat} from './driver-seat.js'
import {getSetup} from './physics/profiles.js'
import {createCockpit} from './cockpit.js'
import { SteeringPose } from './steering-pose.js'

const clamp=T.MathUtils.clamp
const tint=[0x4cd5fa,0xffbb33,0xc17afa]
const damp=T.MathUtils.damp
const cityVisuals=lazyScene(()=>import('./city/view.js'))

function releaseRenderer(renderer){
  try{renderer.dispose()}finally{
    // An OS-induced loss already discarded this generation.
    if(!renderer.getContext().isContextLost())renderer.forceContextLoss()
  }
}
const abortReason=signal=>signal.reason??new DOMException('World startup aborted','AbortError')

export async function makeWorld(canvas,dash,rim,device=detectDevice(),graphics=normalizeGraphics(),initialQuality='auto',startup,whenVisible){
  if(startup?.aborted)throw abortReason(startup)
  const plan=renderPlan(device,initialQuality,graphics)
  // Only the fullscreen lens touches the default framebuffer. All 3D
  // passes, including the cockpit, have their own depth attachment.
  const renderer=new T.WebGLRenderer({canvas,antialias:false,depth:false,alpha:false,powerPreference:'high-performance'})
  const lifetime=new AbortController(),{signal}=lifetime
  function discard(){
    if(signal.aborted)return
    lifetime.abort()
    releaseRenderer(renderer)
  }
  let rejectAbort
  const cancelled=startup&&new Promise((_,reject)=>{rejectAbort=reject})
  function abort(){
    // The abandoned canvas is no longer useful even if an image or model
    // loader is still waiting for its shared same-origin response.
    try{discard()}catch(error){rejectAbort(error);return}
    rejectAbort(abortReason(startup))
  }
  startup?.addEventListener('abort',abort,{once:true})
  try{
    if(startup?.aborted)throw abortReason(startup)
    const assets=Promise.all([
      // This packaged, same-origin texture is also the CSS portrait. Match
      // normal image loading so Chromium can reuse one response for both.
      new T.TextureLoader().setCrossOrigin(undefined).loadAsync('./zxc.webp'),
      new GLTFLoader().loadAsync('./islands.glb').then(gltf=>{
        if(signal.aborted)throw abortReason(signal)
        return islandGeometry(gltf)
      }),
      fetch('./road.wasm',{signal}).then(r=>r.arrayBuffer()).then(b=>{
        if(signal.aborted)throw abortReason(signal)
        return WebAssembly.instantiate(b)
      })
    ])
    const [art,islands,{instance}]=await (cancelled?Promise.race([assets,cancelled]):assets)
    // A loader may finish after the page was parked. Model/scene assembly
    // stays off that page until it really returns, or its owner closes.
    async function visibleOwner(){
      if(startup?.aborted)throw abortReason(startup)
      const visible=whenVisible?.()
      if(visible!==undefined&&!(await (cancelled?Promise.race([visible,cancelled]):visible)))
        throw new DOMException('World owner closed','AbortError')
      if(startup?.aborted)throw abortReason(startup)
    }
    await visibleOwner()
    const texture=prepareAsphalt(async()=>{
      if(globalThis.scheduler?.yield)await globalThis.scheduler.yield()
      else await new Promise(resolve=>setTimeout(resolve,0))
      await visibleOwner()
    })
    const grain=await (cancelled?Promise.race([texture,cancelled]):texture)
    await visibleOwner()
    return assembleWorld({renderer,canvas,dash,rim,device,graphics,initialQuality,plan,art,islands,wasm:instance.exports,lifetime,grain})
  }catch(error){
    // Ownership is still here until a complete World reaches the caller.
    // Abort, parse, semantic validation and late setup failures all release it.
    discard()
    throw error
  }finally{
    // After assembly, the caller owns the live World (including transfer).
    startup?.removeEventListener('abort',abort)
  }
}
function assembleWorld({renderer,canvas,dash,rim,device,graphics,initialQuality,plan,art,islands,wasm,lifetime,grain}){
  const scene=new RoadScene()
  // These three container transforms are permanently identity. A per-frame
  // local composition would invalidate every static child in the render tree.
  scene.matrixAutoUpdate=false
  const camera=new T.PerspectiveCamera(54,1,.1,520)
  const devRig=createDevCameraRig()
  let devCamera='off',devCameraActive=false
  function setDevCamera(id){
    devCamera=isRigCamera(id)?id:'off'
    devCameraActive=false
    devRig.reset()
    cityScene.render?.resetDevCamera?.()
    dirty=true
  }
  scene.fog=new T.Fog(0xf478a3,45,338)
  const lens=makeLens(renderer,{mobileSafePc:device.ios===true})
  const pcAir=makePcAtmosphere({mobileSafe:device.ios===true||device.android===true})
  const road=surface(scene,wasm,grain)
  const {u,at}=road
  u.pcEffects={value:0}
  u.pcHeavyEffects={value:0}
  u.pcFullEffects={value:0}
  u.pcIlluminatedSmoke={value:0}
  u.pcFacadeDetail={value:0}
  u.pcDynamicReflection={value:0}
  u.pcFleetMotion={value:0}
  for(const key of ['pcSurfaceDetail','pcNormalMap','pcRoughnessMap','pcMaterialAO','pcParallaxFx','pcCarFinish','pcFresnel','pcMetalFlakes','pcFoliage','pcSunFx','pcWaterFx','pcRipplesFx','pcCausticsFx','pcPlanarFx','pcFogFx','pcAerialFx','pcRaysFx','pcLampFx','pcDirectFx','pcHeadlightFx','pcSmokeFx','pcHeatFx','pcMotionFx','playerShadow'])u[key]={value:0}
  localLightUniforms(u)
  headlightSurfaceUniforms(u)
  let experimentalReport={}
  const pcShadows=makePcShadows(renderer)
  const pcEnvironment=makePcEnvironmentReflection(renderer)
  pcAir.setShadows(pcShadows.uniforms)
  const shadowSun=new T.Vector3(),smokeSun=new T.Vector3()
  Object.assign(u,pcShadows.uniforms,pcEnvironment.uniforms)
  let pcMotion,pcMotionTaps=0,releaseCityPc=()=>{},releaseCityMotion=()=>{}
  function clearPcMotion(){pcMotionTaps=0;if(pcMotion){pcMotion.dispose();pcMotion=undefined}}
  const phone=!!(device.ios||device.android)
  const rain=rainCurtain(u,lens,phone)
  const visibility=new Visibility(u)
  u.rough.value.anisotropy=Math.min(device.tier==='compact'?2:4,renderer.capabilities.getMaxAnisotropy())
  // Scenery generators scan increasing kilometre marks. Move their starting
  // point back, then translate their offsets to the same signed road coordinates
  // as the cars. The same bridges, islands and gates remain at the same stations.
  function scenery(){
    let offset=0
    const origin={s:0,airY:0,nitro:0}
    function sample(d,x,out){return at(d-offset,x,out)}
    function roadside(d,x,out){return sample(d,x+Math.sign(x)*u.wide.value*7.6,out)}
    roadside.yaw=d=>at.yaw(d-offset)
    roadside.depth=sample.depth=d=>Math.abs(d-offset)
    return {sample,roadside,from(p,span){
      offset=span
      if(!offset)return p
      origin.s=p.s-offset
      origin.airY=p.airY
      origin.nitro=p.nitro
      return origin
    }}
  }
  const cityView=scenery(),lifeView=scenery(),abbeyView=scenery()
  const original=new SceneryRoot(),mountains=new SceneryRoot()
  original.matrixAutoUpdate=mountains.matrixAutoUpdate=false
  scene.add(original,mountains)
  let touge,plaza
  const centre=new T.Vector3(),eye=new T.Vector3()
  const coast=coastline(original,islands,{u,at:cityView.roadside,visibility})
  const prisms=makePrisms(scene,u,at)
  const city=makeArcadeCity(original,u,cityView.sample,visibility)
  const sky=makeHorizon(original,u)
  const districts=makeDistricts(original,u,cityView.roadside,islands.palm,visibility)
  const animals=makeFauna(original,u,lifeView.sample)
  const abbey=makeAbbey(original,u,abbeyView.roadside)
  const spirits=makeWraiths(original,u,lifeView.roadside)
  const nightFog=new T.Color(0x063452)
  const nightSky=new T.Vector3(.025,.205,.322)
  const effects=makeEffects(scene)
  const ramps=makeRamps(scene,at,visibility)
  const skid=makeSkid(scene,at,null,u.pcSmokeFx,u.pcIlluminatedSmoke,smokeSun)
  const paintDepth=device.ios||device.android?null:{value:0}
  const contactDetail=contactProfile(device)
  // The replay keeps its original paint/contact profile. Only the player's
  // car, also shown in the garage, opts into close-up detailing.
  const replaySky=paintDepth?Object.assign(Object.create(u),{paintDepth,contactProfile:contactDetail}):u
  const heroSky=Object.assign(Object.create(replaySky),{closeCarDetail:true})
  const cars=[makeCar(0xff3721,'hero',0,heroSky,true)]
  const seatCamera=new DriverSeat(rim)
  let garageHero=cars[0],filmCar,filmVariant,filmMode,filmFinish,garageRedline
  function customize(index,color,stripe,rims,plate,kit,ink,nitroCosmetic=null){
    if(garageHero!==cars[index])garageHero.removeFromParent()
    garageHero.visible=false
    if(!cars[index]){
      cars[index]=makeCar(0xff3721,'hero',index,heroSky,true)
    }
    garageHero=cars[index]
    seatCamera.redline=garageRedline=getSetup(index).redline
    trimCars(cars,index)
    if(!garageHero.parent)scene.add(garageHero)
    garageHero.visible=true
    garageHero.userData.customize(color,stripe,rims,plate,kit,ink)
    // Local cosmetics belong to the displayed car. Replay and remote
    // models never derive them from score, physics or driver packets.
    garageHero.userData.nitroLook=nitroCosmetic
  }
  customize(0,0xff3527,false,0xffffff)
  function playbackCar(race){
    const mode=race.worldReplay?'world':race.replayFinish?'instant':null
    if(!mode){
      filmCar?.removeFromParent()
      seatCamera.redline=garageRedline
      return garageHero
    }
    garageHero.removeFromParent()
    const {variant}=race.replayFinish??race.player
    if(filmVariant!==variant||filmMode!==mode){
      if(filmCar){releaseGhostFinish(filmCar);filmCar.userData.release()}
      filmCar=makeCar(0x45daca,'hero',variant,mode==='instant'?heroSky:replaySky,true)
      filmVariant=variant
      filmMode=mode
      filmFinish=null
    }
    if(mode==='world')applyGhostFinish(filmCar,race.recordedAppearance??null)
    else if(filmFinish!==race.replayFinish){
      const f=filmFinish=race.replayFinish
      filmCar.userData.customize(f.coat,f.stripe,f.rimColor,f.plate,f.kit,replayInk(f))
      filmCar.userData.nitroLook=f.nitroLook??null
    }
    seatCamera.redline=race.setup?.redline??getSetup(variant).redline
    return filmCar
  }
  art.colorSpace=T.SRGBColorSpace
  // The menu portrait is never drawn during a ride, including City. Keep
  // the existing pixels for Home, but do not retain its mip chain on the
  // GPU through a long ride. A short grace avoids reuploads on quick trips.
  let portraitIdleAt=0,portraitRetired=false
  function retainMenuPortrait(menu){
    if(menu){portraitIdleAt=0;portraitRetired=false;return}
    if(portraitRetired)return
    const now=performance.now()
    if(!portraitIdleAt)portraitIdleAt=now+4000
    else if(now>=portraitIdleAt){portraitRetired=true;art.dispose()}
  }
  const driver=new T.Mesh(new T.PlaneGeometry(.947,1.894),new T.MeshBasicMaterial({
    map:art,transparent:true,alphaTest:.02,depthWrite:false,fog:false
  }))
  const shade=new T.Mesh(new T.PlaneGeometry(1.4,.74).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(.006,.002,.024,.91*(1.-smoothstep(.0,.5,distance(p,vec2(.5)))));}'
  }))
  driver.renderOrder=4
  shade.renderOrder=2
  scene.add(driver,shade)
  const groundShadow=airborneContact()
  scene.add(groundShadow)
  const skyFog=new T.Color(0xf478a3),deepFog=new T.Color(0x263679)
  let land=0,landings=0,air=0,flightCamera=0
  let kick=0,kickRate=0,shock=0,shockRate=0,impacts=0
  const bots=tint.slice(0,3).map(color=>makeCar(color,'rival',0,u))
  // A slot owns its materials so two identical models can have different
  // paint. Geometry is shared by makeCar. Reuse the three single-mesh bots
  // for distant drivers instead of drawing wheels at subpixel sizes.
  const slots=bots.map(bot=>({
    cache:[],model:null,display:bot,friend:null,jet:null,rack:new SteeringPose(),smoke:createGhostDriftSmoke(at,u.pcSmokeFx,u.pcIlluminatedSmoke,smokeSun),
    farPaint:bot.children[0].children[0].material.uniforms.paintColor.value,
    x:0,y:0,tag:false
  }))
  function setChallenger(slot,i,friend,echo){
    slot.smoke.retire()
    if(slot.model)slot.model.visible=false
    slot.friend=friend
    slot.model=null
    slot.display=bots[i]
    slot.farPaint.setHex(friend?paintOf(friend):tint[i])
    if(!friend)return
    const n=friend.variant
    let car=slot.cache[n]
    if(!car){
      car=slot.cache[n]=makeCar(0xffffff,'hero',n,u)
      car.visible=false
      scene.add(car)
    }
    car.userData.customize(paintOf(friend),friend.stripe,rims[friend.rim][1],friend.plate,friend.kit,replayInk(friend))
    car.userData.remoteNitroLook=friend.nitroLook??null
    trimCars(slot.cache,n)
    slot.model=car
    if(!echo&&!slot.jet)slot.jet=makeEffects(scene,true)
    echoPaint(car,echo,i===0)
  }
  const crests=createRecoveryCrests()
  const pacer=leaderCar(u,camera,crests,at,lens.projectOptics,()=>lens.activeFisheye()!==0)
  const traffic=makeTraffic(scene,u,at,visibility)
  scene.add(...cars,...bots)
  let legacyCabin,classicCabin
  function cabin(renderer,p,angle,water,w,h,quiet,time,look){
    legacyCabin??=makeCabin(rim)
    legacyCabin(renderer,p,angle,water,w,h,quiet,time,look)
  }
  function classicView(){
    classicCabin??=createCockpit(dash,rim)
    classicCabin.resize(w,h,Math.min(devicePixelRatio,1.65),quality)
    return classicCabin
  }
  function overlay(p,angle,theme,quiet,look){
    if(theme==='3d')return
    classicView().draw(angle,p.v*3.6,p.rpm,p.gear,quiet?0:p.roll,quiet?0:p.pitch,theme==='emerald',p,look)
  }
  dash.hidden=true
  const rack=new SteeringPose()
  const tmp=new T.Vector3()
  const chaseLead=new MountainChaseLead(),chaseMount=new ChaseMount()
  let chaseX=-1.9, yaw=0, tilt=0, elasticity=0
  let w=1,h=1,aspect=1,quality=effectiveQuality(initialQuality,graphics),baseQuality=initialQuality,dirty=false,visibleTraffic=0,visibleVehicles=0,lightFx=false
  const desktopFacades=!device.ios&&!device.android
  if(desktopFacades)u.facadeRelief={value:0}
  const budget=new FrameBudget()
  let pending=0,nextQuality,mountainRide=false,roadDriving=false,wetRoadActive=false,surfaceSuspended=false,renderAA='none'
  const minimum=()=>(device.tier==='compact'||graphics.saver) ? .68 : .8
  budget.reset(plan.target,minimum(),plan.adaptiveQuality)
  const maximum=()=>renderCeiling(plan,quality,devicePixelRatio,w,h,singleView)
  function updateWideRelief(){
    // Thermal recovery may outlast the rain, but a dry street must not
    // inherit the extra floor simply by arriving from a mountain pass.
    wetRoadActive=roadDriving&&!mountainRide&&wetRoadRelief(plan,device,devicePixelRatio,w,h,singleView,
      u.storm.value.x,wetRoadActive&&budget.wideRelief)
    return budget.setWidePass((mountainRide||wetRoadActive)&&device.ios&&w>=730&&aspect>=1.55&&!viewport&&!filmFormat&&
      graphics.target==='auto'&&plan.adaptiveQuality&&!graphics.saver)
  }
  // Reuse a single scene, multisample target and anti-alias pass.
  // Coalesce rapid presets so the driver sees one buffer resize at rest.
  function size(){
    if(surfaceSuspended)return
    if(nextQuality){
      const previous=maximum()
      baseQuality=nextQuality
      nextQuality=null
      quality=effectiveQuality(baseQuality,graphics)
      plan=renderPlan(device,baseQuality,graphics)
      budget.reconfigure(plan.target,minimum(),previous,maximum(),plan.adaptiveQuality,graphics.target==='auto')
    }
    updateWideRelief()
    const ratio=budget.scale(maximum())
    const width=Math.round(w*ratio),height=Math.round(h*ratio)
    const pressure=budget.level>=2
    lightFx=plan.lowFx||pressure
    const pc=pcEffectBudget(plan,budget.level)
    u.pcEffects.value=+pc.active
    u.pcHeavyEffects.value=+pc.heavy
    u.pcFullEffects.value=+pc.desktopFull
    u.pcIlluminatedSmoke.value=+pc.illuminatedSmoke
    u.pcFacadeDetail.value=+pc.facadeRelief
    u.pcDynamicReflection.value=+pc.dynamicCarReflection
    if(!pc.dynamicCarReflection)pcEnvironment.dispose()
    u.pcFleetMotion.value=+pc.highwayFleetMotion
    const e=plan.experimental
    u.pcSurfaceDetail.value=+(pc.active&&e.surfaceMaps)
    u.pcNormalMap.value=+(u.pcSurfaceDetail.value&&e.normalMap)
    u.pcRoughnessMap.value=+(u.pcSurfaceDetail.value&&e.roughnessMap)
    u.pcMaterialAO.value=+(u.pcSurfaceDetail.value&&e.materialAO)
    u.pcParallaxFx.value=+(u.pcSurfaceDetail.value&&e.parallax)
    u.pcCarFinish.value=+(pc.active&&e.carFinish)
    u.pcFresnel.value=+(u.pcCarFinish.value&&e.fresnel)
    u.pcMetalFlakes.value=+(u.pcCarFinish.value&&e.metalFlakes)
    u.pcFoliage.value=+(pc.active&&e.foliage)
    u.pcSunFx.value=+(pc.heavy&&e.sunShadows)
    u.pcRipplesFx.value=+(pc.heavy&&e.water&&e.ripples)
    u.pcCausticsFx.value=+(pc.heavy&&e.water&&e.caustics)
    u.pcPlanarFx.value=+(pc.heavy&&e.water&&e.planarReflection&&!plan.simple)
    u.pcWaterFx.value=+(!!(u.pcRipplesFx.value||u.pcCausticsFx.value||u.pcPlanarFx.value))
    u.pcFogFx.value=+(pc.heavy&&e.fog)
    u.pcAerialFx.value=+(pc.heavy&&e.fog&&e.aerialDepth)
    u.pcRaysFx.value=+(pc.heavy&&e.fog&&e.godRays)
    u.pcLampFx.value=+(pc.heavy&&e.fog&&e.lampScattering)
    u.pcDirectFx.value=+(pc.heavy&&e.directLighting)
    u.pcHeadlightFx.value=+(pc.heavy&&e.headlightSurfaces)
    if(!u.pcHeadlightFx.value)u.pcHeadlampFrame.value.w=0
    if(!u.pcDirectFx.value)u.pcLocalLightCount.value=0
    u.pcSmokeFx.value=+(pc.heavy&&e.volumetricSmoke)
    u.pcHeatFx.value=+(pc.heavy&&e.heatHaze)
    u.pcMotionFx.value=+(pc.heavy&&e.motionBlur)
    u.playerShadow.value=+e.playerShadow
    experimentalReport={surfaceMaps:!!u.pcSurfaceDetail.value,normalMap:!!u.pcNormalMap.value,roughnessMap:!!u.pcRoughnessMap.value,materialAO:!!u.pcMaterialAO.value,parallax:!!u.pcParallaxFx.value,carFinish:!!u.pcCarFinish.value,fresnel:!!u.pcFresnel.value,metalFlakes:!!u.pcMetalFlakes.value,foliage:!!u.pcFoliage.value,
      sunShadows:!!u.pcSunFx.value,water:!!u.pcWaterFx.value,ripples:!!u.pcRipplesFx.value,caustics:!!u.pcCausticsFx.value,planarReflection:!!u.pcPlanarFx.value,fog:!!u.pcFogFx.value,aerialDepth:!!u.pcAerialFx.value,godRays:!!u.pcRaysFx.value,lampScattering:!!u.pcLampFx.value,directLighting:!!u.pcDirectFx.value,headlightSurfaces:!!u.pcHeadlightFx.value,
      volumetricSmoke:!!u.pcSmokeFx.value,heatHaze:!!u.pcHeatFx.value,motionBlur:!!u.pcMotionFx.value,
      playerShadow:!!u.playerShadow.value,ssao:pc.ambientOcclusion,facadeDetail:pc.facadeRelief,
      dynamicReflections:pc.dynamicCarReflection,bloom:pc.active&&e.bloom,fisheye:e.fisheye,fisheyeOG:e.fisheyeOG,fisheyeWideStrength:e.fisheyeWideStrength,fisheyeStrength:e.fisheyeStrength,aberration:e.aberration,rideVhs:e.rideVhs}
    road.setPcEffects(!!u.pcEffects.value)
    setPcCitySurface(u,!!u.pcEffects.value)
    if(!pc.active)releaseCityPc()
    if(!pc.extraMotionActors)releaseCityMotion()
    if(!u.pcFogFx.value)pcAir.dispose()
    if(!u.pcWaterFx.value)sky.releasePc()
    if(!u.pcMotionFx.value)clearPcMotion()
    if(!u.pcSunFx.value||plan.shadows!=='auto')pcShadows.dispose()
    lens.setOptics({fisheye:e.fisheye,fisheyeOG:e.fisheyeOG,fisheyeWideStrength:e.fisheyeWideStrength,fisheyeStrength:e.fisheyeStrength,aberration:e.aberration})
    renderAA=sceneAA(plan,device,devicePixelRatio,w,h,singleView,width,height,pressure)
    lens.resize(width,height,pressure||plan.eco?'eco':quality,renderAA,!!u.pcEffects.value,pc.ambientOcclusion,{bloom:e.bloom,depthHeat:pc.desktopFull&&e.heatHaze,depthSmoke:pc.illuminatedSmoke})
    // Lens targets drop their old attachments synchronously; Three creates
    // replacements on draw. Release them before asking for the new canvas.
    sizeDrawingSurface(renderer,canvas,width,height,device.ios)
    u.resolution.value.set(width,height)
    u.detail.value=pressure||plan.eco?0:quality==='ultra'?2:quality==='high'||(quality==='auto'&&plan.scale>=1.8)?1:0
    if(desktopFacades)u.facadeRelief.value=!lightFx&&!plan.eco&&(quality==='high'||quality==='ultra')?1:0
    if(paintDepth)paintDepth.value=+(!lightFx&&u.detail.value>0)
    u.fullMirror.value=pressure||plan.simple?0:1
    u.shadowRange.value=plan.shadows==='off'?0:pressure||plan.eco||plan.shadows==='near'?38:116
    updateContactProfile(contactDetail,quality,pressure,plan)
    if(!plan.adaptiveQuality)visibility.update(0,plan.eco?'eco':quality,0)
    dirty=true
    pending=0
    budget.rest()
  }
  let filmFormat=0,viewport=null,rideTiming=null,singleView=true
  function resize(){
    if(surfaceSuspended)return false
    const trace=rideTiming?.betweenFrames?rideTiming:null
    const started=trace?performance.now():0
    const x=filmFormat?filmFormat>1?1024:576:viewport?.clientWidth||innerWidth
    const stage=viewport?.clientHeight||(document.documentElement.classList.contains('installed')?canvas.clientHeight||innerHeight:innerHeight)
    const y=filmFormat?filmFormat>1?576:1024:stage
    const single=!viewport&&!filmFormat
    if(w===x&&h===y&&singleView===single)return false
    singleView=single
    w=Math.max(1,x)
    h=Math.max(1,y)
    aspect=w/h; u.aspect.value=aspect
    camera.aspect=aspect
    size()
    if(trace)trace.viewportResize(performance.now()-started)
    return true
  }
  function retireEffects(){
    effects.retire()
    for(const slot of slots){slot.jet?.retire();slot.smoke.retire()}
    pacer.park()
    cityScene.render?.retireEffects?.()
  }
  function suspendSurface(){
    if(surfaceSuspended||lifetime.signal.aborted)return
    retireEffects()
    surfaceSuspended=true
    chaseMount.off()
    classicCabin?.release()
    seatCamera.parkGPU()
    rain.park()
    crests.clear()
    lens.shrink()
    pcAir.dispose()
    sky.releasePc()
    pcShadows.dispose()
    pcEnvironment.dispose()
    clearPcMotion()
    releaseCityPc()
    renderer.setSize(1,1,false)
    if(!gl.isContextLost()){
      // These GPU allocations can be repopulated from their existing CPU
      // data. Do not lose the context, rebuild the city or detach the ride.
      // Re-upload immutable pixels on the next foreground draw.
      if(!portraitRetired){art.dispose();portraitRetired=true}
      u.rough.value.dispose()
      releaseCityMaps(u)
      cityScene.render?.parkGPU()
      touge?.parkGPU()
    }
  }
  function resumeSurface(){
    if(!surfaceSuspended||lifetime.signal.aborted)return false
    surfaceSuspended=false
    if(!resize())size()
    return true
  }
  function setQuality(q,immediate=false){
    nextQuality=q
    // Quality lock changes must not wait behind the usual preset debounce.
    if(immediate||plan.pc!==(graphics.pc===true&&!graphics.saver)||plan.adaptiveQuality!==(graphics.adaptiveQuality!==false))size()
    else pending=.24
  }
  function adapt(dt,driving,mountain=false,phoneCadence=false,callbackRate=0){
    adaptResolution(dt,driving,mountain,phoneCadence,callbackRate)
    const resized=dirty
    dirty=false
    return resized
  }
  function adaptResolution(dt,driving,mountain,phoneCadence,callbackRate){
    mountainRide=mountain
    roadDriving=driving
    if(updateWideRelief()){size();return}
    if(pending){
      pending-=dt
      if(pending<=0)size()
      return
    }
    if(!driving)budget.rest()
    else{
      // Stock landscape City can also have one material step left at
      // level 4. Measure it before slowing presentation to 30 Hz.
      const phoneSurface=mountain&&(device.ios||device.android)&&!graphics.saver||
        stockWidePhoneSurface(plan,devicePixelRatio,w,h,singleView)||adaptiveWideHighPhoneSurface(plan,devicePixelRatio,w,h,singleView)||plan.pcPhone&&plan.adaptiveQuality
      if(budget.sample(dt,graphics.target==='auto',phoneSurface?maximum():0,phoneCadence,callbackRate,device.ios&&singleView&&w>=730&&aspect>=1.55))size()
    }
  }
  resize()
  let rear=false,facingBehind=false,lastWarps=0,paintedDeck=null
  const heroDeck={},heroPlane={},otherDeck={},otherPlane={},cameraDeck={}
  const orbitalHorizon=new OrbitalHorizonLean()
  function pose(model,car,s,steering,low=0,high=1){
    const d=car.s-s
    const depth=facingBehind?-d:d
    const cover=Math.min(high,opacityAt(depth,visibility.traffic,.73))
    model.visible=depth>=-15 && cover>low+.001 && car.alive!==false
    if(!model.visible)return
    model.userData.coverage.set(low,cover)
    at(d,car.x,model.position)
    at(d+1,car.x,tmp).sub(model.position)
    model.position.y+=car.airY||0
    model.children[0].position.y=.347+(car.dynamics?.deflection??car.strut??0)
    model.userData.shadow.visible=!car.airY&&low===0&&u.shadowRange.value>Math.abs(d)
    if(paintedDeck){
      paintedDeck.surface(car.s,car.x,otherDeck)
      orbitalOrientation(otherDeck,car.yaw||0,otherPlane)
      const airborne=car.airborne||car.airY>.05
      model.rotation.set((airborne?Math.atan(otherDeck.grade):otherPlane.pitch)+(car.airPitch||0),
        -Math.atan2(tmp.x,-tmp.z)-(car.yaw||0),airborne?(car.bank??otherPlane.roll):otherPlane.roll,'YXZ')
    }else model.rotation.set(Math.atan(tmp.y)+(car.airPitch||0),-Math.atan2(tmp.x,-tmp.z)-(car.yaw||0),0,'YXZ')
    model.userData.drive(steering?.angle,steering?.frontSpin,car.brake,car.roll,car.pitch,steering?.rearSpin)
    if(car.tumbleRoll||car.tumblePitch){
      const inv=1/(Math.hypot(tmp.x,tmp.z)||1),fx=tmp.x*inv,fz=tmp.z*inv
      const rise=paintedDeck?otherDeck.grade:tmp.y*inv,cross=paintedDeck?otherDeck.crossSlope:0
      const o=model.rotation,v=model.position
      chassisPose(model,car,v.x,v.y,v.z,o.x,o.y,o.z,car.airPitch||0,car.airY,undefined,car.tumbleRoll,car.tumblePitch,rise*fx-cross*fz,rise*fz+cross*fx)
      model.userData.shadow.visible=false
    }
  }
  const mount=new DriveCamera(),nitroView=new NitroView()
  let shakeRoad=true,passLens=false
  const gl=renderer.getContext()
  const warmEffectOptions={
    enabled:()=>renderer.extensions.has('KHR_parallel_shader_compile'),
    lost:()=>gl.isContextLost(),
    link:(mesh,destination)=>lens.linkEffect(mesh,camera,destination,destination===scene),
    owns:program=>renderer.info.programs.includes(program)
  }
  const effectWarm=createEffectShaderWarm(warmEffectOptions),rainWarm=createEffectShaderWarm(warmEffectOptions)
  const recoveryWarm=createRecoveryWarm({
    prepare:()=>crests.prepareLocal(),uploadTexture:map=>renderer.initTexture(map),
    uploadGeometry:geometry=>lens.uploadGeometry(geometry),
    link:(sprite,destination)=>lens.linkEffect(sprite,camera,destination,true),
    owns:program=>renderer.info.programs.includes(program),lost:()=>gl.isContextLost()
  })
  const cityScene=cityScenePreparation({
    assets:cityVisuals,
    *build(visuals,sliced,shellReady){
      const lifetime=new AbortController()
      // Cover both an interrupted generator and a fully constructed scene.
      lifetime.signal.addEventListener('abort',()=>{releasePcCitySurface(u);releaseCityMaps(u,true)},{once:true})
      let complete=false
      try{
        const shell=yield* visuals.cityShellSteps(u,desktopFacades,sliced)
        shellReady(shell.scene)
        const render=yield* visuals.makeCityView(u,lens,camera,cabin,overlay,visibility,islands,rain,shell,rim,gl,seatCamera,lifetime.signal,crests,pcAir,pcShadows,pcEnvironment,phone)
        complete=typeof render==='function'
        return {scene:shell.scene,render,dispose:()=>lifetime.abort()}
      }finally{if(!complete)lifetime.abort()}
    },
    compile:(scene,programs,first)=>lens.warm(scene,camera,programs,first),
    parallel:()=>renderer.extensions.has('KHR_parallel_shader_compile'),
    hasProgram:program=>renderer.info.programs.includes(program),
    upload(key){
      if(gl.isContextLost())return false
      const map=u[key]?.value
      if(map?.isTexture)renderer.initTexture(map)
      return !gl.isContextLost()
    },
    contextLost:()=>gl.isContextLost(),
    failed:error=>console.error('City scene setup failed',error)
  })
  releaseCityPc=()=>cityScene.render?.releasePc?.()
  releaseCityMotion=()=>cityScene.render?.releaseMotion?.()
  function warmCity(ms=3,park=null,ride=0,prepareRecovery=false){
    if(surfaceSuspended||lifetime.signal.aborted)return false
    const deadline=performance.now()+ms
    const ready=cityScene.warm(deadline)
    const cityView3D=cityScene.render
    if(!ready){
      // Selected Hangar craft can use spare time; never gate City on it.
      if(ride&&!cityScene.linkedThisSlice&&cityScene.state==='ready'&&performance.now()<deadline)cityView3D?.warmHangar(ride)
      return false
    }
    // Only the explicit City launch calls this flag. No speculative GPU
    // calls from presence, the moving car or an ordinary menu preview.
    if(prepareRecovery&&cityView3D?.warmEffects&&!cityView3D.warmEffects((_,destination)=>recoveryWarm.step(destination,deadline)))return false
    if(!park?.ridge)return true
    if(performance.now()>=deadline)return false
    selectScenery(cityView3D)
    return cityView3D.resume(park)
  }
  // Only one set of mountain sections can be retained. A quick trip
  // through Home should not throw them away and bake them again on
  // the first frame back. Long menu visits gradually drain distant sections.
  const retainedScenery=sceneryOwner()
  const selectScenery=retainedScenery.select
  const rampFoot=new T.Vector3(),rampLip=new T.Vector3()
  let lastView='',lastRace,pcPassReflectActive=false
  const startPos=new T.Vector3(),eclipseCameraBounds={}
  let startAngle=0,startFov=0,startX=.5,startHorizon=0,startSun=0,launch=false
  const tapeBox=new T.Box3(),tapeDriver=new T.Box3(),tapePoint=new T.Vector3(),tapeRect=new T.Vector4()
  function tapeBounds(hero){
    tapeBox.setFromObject(hero)
    if(driver.visible)tapeBox.union(tapeDriver.setFromObject(driver))
    camera.updateMatrixWorld(true)
    const lo=tapeBox.min,hi=tapeBox.max
    tapeRect.set(1,1,0,0)
    for(let i=0;i<8;i++){
      tapePoint.set(i&1?hi.x:lo.x,i&2?hi.y:lo.y,i&4?hi.z:lo.z).project(camera)
      if(!Number.isFinite(tapePoint.x)||!Number.isFinite(tapePoint.y)||tapePoint.z>1)return tapeRect.set(0,0,1,1)
      const x=.5+tapePoint.x*.5,y=.5+tapePoint.y*.5
      tapeRect.x=Math.min(tapeRect.x,x);tapeRect.y=Math.min(tapeRect.y,y)
      tapeRect.z=Math.max(tapeRect.z,x);tapeRect.w=Math.max(tapeRect.w,y)
    }
    return tapeRect.set(Math.max(0,tapeRect.x-.04),Math.max(0,tapeRect.y-.04),Math.min(1,tapeRect.z+.04),Math.min(1,tapeRect.w+.04))
  }
  function draw(race,menu,view,dt,flow,reduced,abyss=false,garage=false,lookBack=false,emerald=false,studio=null,preview=null,look=null,showroom=null,leader=null,summit=null,flightPose=null,spectrum=null,titleTape=false){
    if(surfaceSuspended||lifetime.signal.aborted)return
    lens.setOpticsContext(!menu)
    if(!menu&&plan.experimental.rideVhs)lens.setRideTape(true,reduced?0:u.clock.value+dt)
    else if(!menu||!titleTape)lens.setTitleTape(false)
    // One bounded numeric frame for the actual Bassline ride, shared by
    // asphalt, architectural lights and sky. Preview/reduced motion/other
    // modes never keep the preceding station's energy or invent a tempo.
    applyMusicScene(u,spectrum,!menu&&basslineRide(race)&&!race.cinematic&&!reduced,dt)
    const hero=playbackCar(race)
    if(!leader)pacer.park()
    retainMenuPortrait(menu)
    if(rim)rim.visible=false
    const noDash=menu||!!race.player?.prototype||view!=='cockpit'||emerald==='3d'||!!studio||!!lookBack||!!race.cinematic&&rearFacing(race)
    if(dash.hidden!==noDash)dash.hidden=noDash
    visibility.update(dt,plan.eco?'eco':quality,budget.level)
    if(race.city&&!menu){
      sky.releasePc()
      clearPcMotion()
      if(!cityScene.prepare())return
      const cityView3D=cityScene.render
      selectScenery(cityView3D)
      if(lastView!=='city'){pcEnvironment.dispose();pcPassReflectActive=false;effects.retire();for(const slot of slots){slot.jet?.retire();slot.smoke.retire()}}
      lastView='city'
      orbitalHorizon.reset()
      nitroView.update(0,0,false)
      visibleTraffic=0
      visibleVehicles=cityView3D(race,hero,view,w,h,quality,dt,flow,reduced,emerald,lightFx,shakeRoad,look,pacer,leader,passLens,summit,chaseMount,flightPose,singleView?devCamera:'off')
      devCameraActive=cityView3D.devCameraActive?.()??false
      devRig.reset()
      pcMotionTaps=cityView3D.motionTaps?.()??0
      return
    }
    u.pcLocalLightCount.value=0
    u.pcHeadlampFrame.value.w=0
    if(lastView==='city'){cityScene.render?.releaseMotion?.();pcEnvironment.dispose()}
    if(menu){
      retainedScenery.current?.pausePreview?.()
      retainedScenery.menuPaint()
    }
    else if(!race.course)selectScenery(null)
    rain.apply(scene,menu?null:race,lightFx,reduced,dt)
    if(hero.parent!==scene)scene.add(hero)
    const p=race.player,s=p.s
    const match=race.match??race.ghost
    const arcade=!menu&&(race instanceof Arcade||race.freeway===true)
    const course=menu?null:race.course
    const far=course?.index===14?orbitalFarCamera:course?.index===15?720:520
    if(camera.far!==far){camera.near=.1;camera.far=far;camera.updateProjectionMatrix()}
    original.visible=!course
    mountains.visible=!!course
    const eclipse=course?.index===15
    if(eclipse)course.corridorBounds(s,p.x,eclipseCameraBounds)
    const heading=course?course.heading:headingAt
    const grade=course?Math.atan(course.grade(s)):arcade?Math.atan((arcadeHeight(s+1)-arcadeHeight(s-1))*.5):0
    const banked=paintedDeck=course?.banked===true?course:null
    const baseY=banked?banked.height(s):0
    let deckY=0,bodyGrade=grade,bodyBank=0,roadPitch=grade,roadRoll=0
    if(banked){
      banked.surface(s,p.x,heroDeck)
      orbitalOrientation(heroDeck,p.yaw,heroPlane)
      deckY=heroDeck.y-baseY
      roadPitch=heroPlane.pitch
      roadRoll=heroPlane.roll
      bodyGrade=p.airborne?Math.atan(heroDeck.grade):roadPitch
      bodyBank=p.airborne?(p.bank??roadRoll):roadRoll
    }
    const drifting=!menu&&!arcade&&race.bestChain!=null
    const showMeet=arcade&&!race.trial
    rear=race.cinematic?rearFacing(race):studio?Math.cos(studio.angle)<0:!menu&&!!lookBack
    const bonnet=!menu&&!studio&&!rear&&view==='bonnet'
    const close=view==='close'&&!rear
    const fp=!menu&&!studio&&!rear&&inCabin(view)
    const fromSeat=fp&&view==='driver'
    const nextView=race.shot|| (menu?'menu':rear?'rear':view)
    const warped=lastRace===race&&lastWarps!==(race.warps||0)
    const changed=lastView!==nextView||warped||lastRace!==race
    if(fromSeat)seatCamera.update(p,dt,changed,reduced,look,rim?.side)
    const resetRack=lastRace!==race||warped||menu
    if(resetRack&&pcPassReflectActive){pcEnvironment.dispose();pcPassReflectActive=false}
    rack.update(p,dt,resetRack,reduced,race.time,race.setup?.radius)
    if(!menu && (lastRace!==race||warped)){
      launch=!race.cinematic&&!course&&!race.lesson&&!match&&!arcade&&lastView==='menu'&&!fp&&!reduced
      chaseX=p.x
      land=yaw=tilt=elasticity=0
      kick=kickRate=shock=shockRate=0
      impacts=race.hits??p.hits??0
      air=p.airY
      landings=p.landings
    }
    if(fp||reduced)launch=false
    lastRace=race
    lastView=nextView
    lastWarps=race.warps||0
    const seed=menu?54:race.seed
    const portrait=aspect<.94
    u.clock.value+=dt
    const wet=course?0:depthAt(s,abyss)
    const magic=course?0:magicAt(s,abyss)
    u.magic.value=magic
    u.dream.value+=dt*(reduced?.14:1+.83*flow+1.4*p.nitro)
    u.finishIn.value=course?course.length-s:race.trial?1000-s:match?.rules.length>0?match.rules.length-s:-200
    const eco=lightFx
    const power=menu?0:p.nitro
    const cue=nitroView.update(power,dt,!menu&&!studio&&!reduced,resetRack)
    const hits=race.hits??p.hits??0
    if(hits>impacts&&!reduced){
      const power=clamp(p.impactSpeed/15,.12,1)
      kickRate+=Math.sign(p.x)*power*4.8
      shockRate-=power*2.7
    }
    impacts=hits
    const travel=p.dynamics?.deflection??p.strut??0
    if(p.landings>landings&&!reduced)shockRate-=p.dynamics?.touchSpeed?
      clamp(.245*p.dynamics.touchSpeed,.4,4.2):4.15
    landings=p.landings
    // Time-domain impulse response stays smooth even at very high road
    // speeds. Two damped axes settle independently of the wheel rack.
    if(reduced)kick=kickRate=shock=shockRate=0
    const elapsed=Math.min(dt,.1)
    for(let n=Math.ceil(elapsed*120),step=elapsed/Math.max(1,n);n>0;n--){
      kickRate-=step*(16*kickRate+188*kick)
      shockRate-=step*(21*shockRate+363*shock)
      kick=clamp(kick+step*kickRate,-.27,.27)
      shock=clamp(shock+step*shockRate,-.17,.17)
    }
    land=-shock*6
    air=damp(air,p.airY,13,dt)
    flightCamera=flightPose&&!changed?damp(flightCamera,flightPose.rise,13,dt):0
    const cameraAir=air+flightCamera
    u.flow.value=flow
    u.nitro.value=power
    u.abyss.value=0
    u.submerged.value=wet
    u.horizonColor.value.set(.968-.834*wet,.429-.218*wet,.63-.136*wet).lerp(nightSky,magic)
    scene.fog.color.copy(skyFog).lerp(deepFog,wet).lerp(nightFog,magic)
    if(course){
      framePassFog(scene.fog,course.index??passIndex,viewport||filmFormat?1:aspect,visibility.valley,u.storm.value.z)
      const haze=mountainSkies[course.index??passIndex][0]
      scene.fog.color.setHex(haze)
      u.horizonColor.value.set((haze>>16)/255,(haze>>8&255)/255,(haze&255)/255)
    }else{
      scene.fog.near=45-26*u.storm.value.z
      scene.fog.far=visibility.road*(.98-.19*wet)*(1-.46*u.storm.value.z)
    }
    u.dusk.value=.5-.5*Math.cos(s*.00264)
    const shadowStrength=u.pcHeavyEffects.value&&!menu?pcDirectionalShadow(u,course?'pass':'highway',
      course?.index??-1,!!course?.tunnel?.(s),shadowSun,course?course.heading(s):0):0
    if(shadowStrength>0)smokeSun.copy(shadowSun);else smokeSun.set(0,0,0)
    u.tail.value.set(p.x,p.yaw,p.brake)
    u.lift.value=air
    const behind=!!rear!==(!!look&&!fp&&!bonnet&&Math.abs(look.yaw)>Math.PI/2)
    facingBehind=behind
    road.update(s,seed,drifting,arcade,behind,course,true)
    u.plaza.value=showMeet&&s<230?1:0
    if(showMeet&&s<(behind?251:40))plaza??=makeMeetPlaza(original,at)
    plaza?.(showMeet,s,behind,!!studio)
    prisms(race,arcade&&!behind)
    skid(p,dt,wet,!warped&&(drifting||arcade||!!match||race.worldReplay&&!p.airborne),eco,reduced,undefined,banked)
    if(!course){
      const skyline=cityView.from(p,behind?visibility.road:0)
      const local=lifeView.from(p,behind?(eco?127:157):0)
      city(skyline,arcade,eco,reduced)
      coast(skyline.s,seed,menu,eco,abyss)
      districts(skyline,abyss,menu,eco)
      animals(local,Math.max(0,wet-magic),eco,menu)
      abbey(abbeyView.from(p,behind?visibility.abbey:0),magic,eco,menu,visibility.abbey)
      spirits(local,magic,eco,menu)
    }
    ramps(race,menu,wet,behind)
    hero.visible=!fp&&!bonnet&&race.shot!=='rear'&&!damageFlicker(p,reduced)
    const sprung=!changed&&hero.visible&&!studio&&!menu&&!rear&&!fp&&!bonnet?flightPose?.body:null
    const lane=p.x+(sprung?.lane||0)
    const rollBody=p.tumbleRoll||0,endBody=p.tumblePitch||0
    const bodyTilt=Math.max(Math.abs(rollBody),Math.abs(endBody)),heroY=banked?deckY+p.airY:p.airY
    const fitting=garage&&showroom?.body
    // An inspected angle belongs to the garage, not to the mesh being fitted.
    // Finish/Specs keep their character and composition; driving and Home never borrow the pose.
    const orbit=garage&&(fitting||showroom?.orbitHeld)
    if(orbit){
      const offset=showroom.turn-showroom.angle
      const remaining=reduced?0:Math.exp(-15*dt)
      // Stay on the target's turn count even when the shortest arc crosses ±π.
      showroom.angle=showroom.dragging?showroom.turn:
        showroom.turn-Math.atan2(Math.sin(offset),Math.cos(offset))*remaining
      showroom.lift=showroom.tilt+((showroom.lift||0)-showroom.tilt)*remaining
    }
    const modelYaw=orbit?showroom.angle:-p.yaw
    hero.children[0].position.y=.347+travel+shock*(p.dynamics ? .15 : .47)
    const rev=garage&&preview&&!reduced?preview:null
    hero.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll+(rev?.roll||0),p.pitch+shock*.19+(rev?.pitch||0),rack.rearSpin)
    const supportX=banked?heroDeck.crossSlope:0,supportZ=banked?-heroDeck.grade:bodyTilt?-Math.tan(grade):0
    chassisPose(hero,p,p.x,heroY,0,bodyGrade+p.airPitch,modelYaw,bodyBank,p.airPitch,p.airY,race.setup?.cgHeight,rollBody,endBody,supportX,supportZ)
    hero.userData.shadow.visible=!!u.playerShadow.value&&u.shadowRange.value>0&&p.airY<.1&&bodyTilt<.12
    groundShadow.visible=!!u.playerShadow.value&&u.shadowRange.value>0&&!menu&&(p.airY>=.1||bodyTilt>=.12)&&race.shot!=='rear'
    groundShadow.position.x=p.x
    groundShadow.position.y=.018+deckY
    groundShadow.rotation.set(roadPitch,-p.yaw,roadRoll,'YXZ')
    groundShadow.scale.setScalar(1+air*.057)
    groundShadow.material.uniforms.shade.value=Math.exp(-.162*air)
    hero.userData.lamps(u.lampOrigin.value,u.lampSpread.value)
    effects.update(hero,rev||p,dt,fp||race.shot==='rear',reduced,menu,eco,wet,!!rev,cue,changed,!!match?.localAway||!hero.visible)
    driver.visible=shade.visible=menu&&!fitting
    // Instant replay has immutable accepted motion samples but no ongoing
    // road packet timestamps. Its visual effects follow the film clock.
    const recordedPeer=!!race.cinematic&&Number.isFinite(race.presentAt)
    for(let i=0;i<3;i++){
      const driver=race.localRiders?race.localRiders[i]:i===0?match:match?.extras?.[i-1]
      const slot=slots[i],echo=!!race.ghost
      if(slot.friend!==driver?.friend)setChallenger(slot,i,driver?.friend,echo)
      if(!driver){
        crests.hide(1+i)
        if(menu||match||!race.bots[i])bots[i].visible=false
        else pose(bots[i],race.bots[i],s)
        slot.jet?.retire()
        slot.smoke.retire()
        slot.jetPeer=null
        continue
      }
      const car=driver.remote
      slot.rack.update(car,dt,resetRack,reduced,race.time)
      const depth=(car.s-s)*u.direction.value
      const dx=Math.abs(car.x-p.x)
      const overlap=Math.abs(depth)<4.4&&dx<1.9&&Math.abs(car.airY-p.airY)<1.2
      const behind=!race.cinematic&&!studio&&arcade&&!fp&&depth< -3.85&&dx<2.06
      const detail=echo?1:opacityAt(depth,60+50*visibility.factor,.68)
      const close=slot.model,far=bots[i]
      close.visible=far.visible=false
      slot.display=detail>=.5?close:far
      if(!overlap&&!behind&&!damageFlicker(car,reduced)){
        const alpha=driver?ghostCoverage(driver,performance.now()):1
        if(detail>.001)pose(close,car,s,slot.rack,0,detail*alpha)
        if(detail<.999)pose(far,car,s,slot.rack,detail*alpha,alpha)
      }
      crests.draw(scene,1+i,slot.display,car.recoveryFx,reduced)
      if(echo||driver?.away)close.userData.shadow.visible=false
      if(changed)slot.smoke.retire()
      slot.smoke.update(scene,car,p,{time:(recordedPeer?race.presentAt:race.time)*1000,source:driver,
        epoch:recordedPeer?race.warps:driver.previous?.warp??driver.previous?.warps??0,
        enabled:!menu&&close.visible&&detail>=.5&&(echo||recordedPeer||liveGhostSmoking(driver,performance.now()))&&!driver.away,
        eco,reduced,opacity:close.userData.coverage.y,wet})
      const noJet=echo||driver?.away||detail<.5||!close.visible||depth<0||!car.nitro
      if(slot.jet){
        const warp=driver.previous?.warp||0
        const resetJet=changed||slot.jetPeer!==driver||slot.jetWarp!==warp
        slot.jetPeer=driver;slot.jetWarp=warp
        slot.jet.update(close,car,dt,false,reduced,noJet,eco,wet,false,car.nitro,resetJet)
      }
    }
    visibleTraffic=traffic(race.traffic,p,menu,eco,arcade,behind,race.rearTraffic)
    visibleVehicles=visibleTraffic+Number(hero.visible)
    for(let i=0;i<3;i++)if(bots[i].visible||slots[i].model?.visible)visibleVehicles++
    let targetX=.5, horizon=.406
    const comfort=reduced?0:1
    if(menu){
      chaseMount.off()
      const pan=orbit?0:Math.sin(u.clock.value*.23)*.025*comfort
      const angle=(portrait?.173:.38)+pan
      const depth=portrait?7.8:7.03
      const wideShowroom=!portrait&&!fitting&&!showroom?.split
      // Reserve space for the tallest stock silhouette at wide aspect
      // ratios, with the same lens and optical centre for every car.
      const span=fitting?(portrait?Math.max(7.23,5.79/aspect):Math.max(4.49,10.75/aspect)):
        portrait ? Math.max(6.7,5.04/aspect):Math.max(wideShowroom?4.3:4.04,8.05/aspect)
      camera.fov=2*Math.atan(span/(2*depth))*180/Math.PI
      camera.position.set(p.x-depth*Math.sin(angle),portrait?1.64:1.26,depth*Math.cos(angle))
      camera.rotation.set(0,-angle,0,'YXZ')
      if(fitting&&showroom.lift){
        const lift=showroom.lift
        camera.position.set(p.x-depth*Math.sin(angle)*Math.cos(lift),.69+depth*Math.sin(lift),
          depth*Math.cos(angle)*Math.cos(lift))
        camera.rotation.x=-lift
      }
      targetX=fitting?(portrait?.5:.704):portrait?.568:aspect<1.38?.679:.67
      horizon=portrait?(garage?clamp(.228-(aspect-.46)*.5,.14,.24):clamp(.466-(aspect-.46)*.15,.42,.466)):wideShowroom?Math.max(.455,.022+2.20/span):.455
      if(showroom?.split){
        camera.fov=2*Math.atan(Math.max(4.75,6.45/aspect)/(2*depth))*180/Math.PI
        targetX=.5
        horizon=clamp(.377+(1-aspect)*.1,.328,.441)
      }
      u.sun.value=portrait?.50:.575
      driver.position.set(p.x-(portrait?1.59:1.58),.953,portrait?1.14:.93)
      driver.rotation.y=-angle
      shade.position.set(driver.position.x-.055,.008,driver.position.z)
      startPos.copy(camera.position)
      startAngle=angle
      startFov=camera.fov
      startX=targetX
      startHorizon=horizon
      startSun=u.sun.value
    }else{
      const boost=clamp((p.v-25)/49,0,1)
      if(changed){chaseX=p.x;yaw=tilt=0;elasticity=boost}
      elasticity=damp(elasticity,boost,3,dt)
      chaseX=damp(chaseX,lane,arcade?14:11,dt)
      const headingNow=course?heading(s):0
      const bend=course?heading(s+14)-headingNow:0
      const roadLook=drifting?(course?bend*.57:(heading(s+20)-heading(s))*.41):0
      // Wrapped body angles can jump by 2π during a full spin. Following
      // their lateral projection keeps both cameras continuous across it.
      const drawnYaw=p.yaw+(sprung?.yaw||0)
      const body=p.dynamics?Math.sin(drawnYaw):drawnYaw
      const slide=p.dynamics?Math.sin(p.slip):p.slip
      const nose=course&&!fp?mountainYaw(p.heading,p.slip,bend):drifting ? (fp?body*.45:p.heading*.28+slide*.075)+roadLook : body*(fp?.47:arcade?.28:.19)
      const cinema=chaseMountAllowed(view,reduced,viewport||look||rear||studio||race.cinematic||p.prototype)
      yaw=damp(yaw,nose,drifting?11:9,dt)
      if(cinema)chaseMount.update(race,dt,nose,lane,w,h,changed)
      else chaseMount.off()
      const frameYaw=cinema?chaseMount.yaw:yaw
      tilt=damp(tilt,p.roll+(sprung?.roll||0),5.5,dt)
      const span=mountainSpan(aspect)
      const lensSpeed=cinema?elasticity*.46:elasticity
      const zoom=course?mountainZoom(p.slip,lensSpeed,cue,flow,land,comfort):1+(arcade?.047+comfort*lensSpeed*.082:0)+(drifting?.086+Math.abs(p.slip)*.08:0)+comfort*(lensSpeed*.137+cue*.116+flow*.032-land*.07)
      camera.fov=2*Math.atan(span*(fp?.571:.493)*zoom)*180/Math.PI+(cinema?chaseMount.lens:0)
      const heave=comfort*((travel+(sprung?.heave||0))*.39+(shakeRoad?shock*.75:0))
      let rackPitch=0
      if(fromSeat){
        camera.fov=seatCamera.fov+(portrait?12:0)
        camera.position.set(p.x+seatCamera.offset,seatCamera.height+p.airY+.23*Math.tan(grade),-seatCamera.eye)
        horizon=.421-.016*Math.min(2,p.airY)
      }else if(fp||bonnet){
        const seat=bonnet||!rim||rim.side==='center'?0:rim?.side==='right'?1:-1
        camera.position.set(p.x+seat*(emerald==='3d'?.28:.49),(bonnet?.86:1.116)+heave*.43+p.airY+.38*Math.tan(grade),bonnet?-1.61:-.38)
        horizon=.432+p.pitch*.51*comfort-.25*p.airPitch*comfort-.013*p.airY
      }else if(rear){
        const depth=portrait?8.7:7.6
        const lateral=clamp(chaseX+depth*Math.sin(yaw)*.5,eclipse?eclipseCameraBounds.min+1.6:-15.1,eclipse?eclipseCameraBounds.max-1.6:15.1)
        const height=Math.min(4.4,3.15*span)+air*.94+heave
        camera.position.set(lateral,height+(arcade?arcadeHeight(s+depth)-arcadeHeight(s):depth*Math.tan(grade)*.89),-depth)
        horizon=(portrait?.414:.363)-air*.012-(viewport?.091:0)
      }else{
        const high=hero.userData.tallWing
        const depth=mountainDepth(close,portrait,high,viewport,comfort,cue,cameraAir)+(cinema?chaseMount.distance:0)
        const rail=cinema?chaseMount.lane+chaseMount.shoulder:chaseX
        const limit=course?.index===16?10.3:4.18
        const lateral=course?clamp(rail-depth*Math.sin(frameYaw)*.76,eclipse?eclipseCameraBounds.min+1.6:-limit,eclipse?eclipseCameraBounds.max-1.6:limit):drifting?clamp(rail-depth*Math.sin(frameYaw)*.82,-7.12,7.12):arcade?clamp(rail-depth*Math.sin(frameYaw)*.49,-15.1,15.1):rail
        const eye=Math.min(3.84,(arcade?2.79:drifting?2.74:2.35)*span)+(high?.98:0)
        const lift=high?stockRackLift(depth,eye):0
        if(lift)rackPitch=Math.atan2(lift,depth)
        camera.position.set(lateral,eye+lift+heave+cameraAir*.94+(cinema?chaseMount.height:0)-depth*Math.tan(grade)*.89,depth)
        horizon=(portrait?.428:.399)-cameraAir*.012-(viewport?(close?.107:.035):0)
      }
      if(fromSeat){
        yaw=Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw))+seatCamera.yaw
        camera.rotation.set(grade*.9+p.airPitch*.62*comfort-seatCamera.tilt,-yaw,seatCamera.roll,'YXZ')
      }else if(rear)camera.rotation.set(-grade*.88,Math.PI-yaw,-tilt*.38*comfort,'YXZ')
      else camera.rotation.set(grade*(fp?.88:.81)-rackPitch,-frameYaw,cinema?chaseMount.horizon:tilt*(fp?.51:.43)*comfort,'YXZ')
      if(mountainChaseAllowed(course,view,aspect,comfort,viewport,look,rear,studio,race)){
        chaseLead.update(heading,s,headingNow,bend,p.v,p.slip,dt,changed)
        const depth=.32*chaseLead.opening
        camera.rotation.y-=chaseLead.yaw
        const limit=course?.index===16?10.3:4.18
        camera.position.x=clamp(camera.position.x+chaseLead.shoulder,eclipse?eclipseCameraBounds.min+1.6:-limit,eclipse?eclipseCameraBounds.max-1.6:limit)
        camera.position.z+=depth
        camera.position.y+=.10*chaseLead.opening-depth*Math.tan(grade)*.89
        horizon-=.012*chaseLead.opening
      }else chaseLead.reset()
      if(shakeRoad){
        camera.position.x+=kick*(fp?.24:.74)
        camera.rotation.z+=kick*(fp?.046:.064)
      }
      u.sun.value=.5+((course?.12*Math.cos(headingNow):drifting?-.22*headingAt(s):0)+.082*Math.sin(s*.0047)+.043*Math.sin(s*.0012)-
        (fromSeat?Math.sin(yaw):frameYaw+chaseLead.yaw)*.83)/Math.max(1,aspect)
    }
    if(look&&!fromSeat){
      // Rotate the tether around the car. Only the viewpoint moves.
      // Keep rear-view, track heading, input and replay in road space.
      const turn=fp||bonnet?Math.tanh(look.yaw*.82)*1.17:look.yaw
      const pitch=look.pitch*(fp||bonnet?.58:.76)
      if(!fp&&!bonnet){
        const {x,z}=camera.position
        const sn=Math.sin(turn),cs=Math.cos(turn)
        const depth=z*Math.cos(pitch)
        camera.position.x=p.x+(x-p.x)*cs-depth*sn
        camera.position.z=(x-p.x)*sn+depth*cs
        camera.position.y+=Math.abs(z)*Math.sin(pitch)+z*(1-cs)*Math.tan(grade)*.89
        camera.position.y=Math.max(.85,camera.position.y)
        camera.rotation.x*=cs
      }
      camera.rotation.y-=turn
      camera.rotation.x-=pitch
      u.sun.value-=Math.sin(turn)*.7/Math.max(1,aspect)
    }
    if(banked&&!studio&&(!race.cinematic||race.shot==='chase'||inCabin(race.shot))){
      // Sample the height under the real camera footprint; just rolling
      // the view would let the eye drop through an outside bank on a turn.
      const at=s-camera.position.z,across=clamp(camera.position.x,-banked.halfWidth,banked.halfWidth)
      banked.surface(at,across,cameraDeck)
      const flat=fromSeat?.23*Math.tan(grade):fp||bonnet?.38*Math.tan(grade):-camera.position.z*Math.tan(grade)*.89
      camera.position.y+=cameraDeck.y-baseY-flat
      const lean=orbitalHorizon.update(heroDeck.bank,dt,changed,fp||bonnet,rear,reduced,look?.yaw)
      camera.rotateZ(lean)
    }else orbitalHorizon.reset()
    // Ease out of the title shot without delaying input or the physics clock.
    if(!menu && launch && race.time<1.12){
      const blend=(1-race.time/1.12)**3
      camera.position.lerp(startPos,blend)
      camera.rotation.y=T.MathUtils.lerp(camera.rotation.y,-startAngle,blend)
      camera.fov=T.MathUtils.lerp(camera.fov,startFov,blend)
      targetX=T.MathUtils.lerp(targetX,startX,blend)
      horizon=T.MathUtils.lerp(horizon,startHorizon,blend)
      u.sun.value=T.MathUtils.lerp(u.sun.value,startSun,blend)
    }
    if(studio){
      // Frame the selected parked car in road space. Keep the camera above
      // the deck when circling the front of a car on an uphill section.
      const group=studio.wide&&studio.group
      const vehicle=group||studio.car||p
      const d=vehicle.s-s
      at(d,vehicle.x,centre)
      centre.y+=.71+vehicle.airY
      const cs=Math.cos(studio.angle),sn=Math.sin(studio.angle)
      let radius=studio.distance*(portrait?1.37:1)
      let span=portrait?Math.max(.5,.3/aspect):.355
      if(group){
        const width=group.width*Math.abs(cs)+group.depth*Math.abs(sn)
        const depth=group.width*Math.abs(sn)+group.depth*Math.abs(cs)
        radius=clamp(2+depth*.5+width/(2*span*aspect),8,16)
        span=Math.max(span,width/(2*Math.max(3,radius-depth*.5)*aspect))
      }
      at(d-cs*radius,clamp(vehicle.x+sn*radius,-15,15),eye)
      eye.y+=studio.height+vehicle.airY
      if(studio.wide&&Math.abs(vehicle.x)<8)eye.y=Math.min(eye.y,centre.y+4.25)
      camera.position.copy(eye)
      camera.lookAt(centre)
      camera.fov=2*Math.atan(span)*180/Math.PI
      horizon=portrait?.5:group?.54:.47
      u.sun.value=.5-.39*sn
    }
    if(race.cinematic&&race.shot!=='chase'&&!inCabin(race.shot)){
      positionShot(camera,race,at)
      horizon=targetX=.5
    }
    mount.apply(camera,p,dt,shakeRoad&&!menu&&!reduced&&!studio&&!rear&&!race.cinematic,changed,fp||bonnet,false,cue)
    devCameraActive=false
    if(devCamera!=='off'&&singleView&&!menu&&!studio&&!rear&&!race.cinematic&&!race.worldReplay&&!p.prototype&&view==='chase'&&!look){
      // Appearance-only experimental mounts operate in the local road frame.
      // Ground height tracks a bank or grade; bound lateral travel to the
      // playable corridor and preserve the stock camera when not selected.
      const bounds=eclipse?eclipseCameraBounds:null
      const edge=course?(course.halfWidth|| (course.index===16?10.3:4.18)):arcade?15.1:7.12
      devCameraActive=devRig.apply(camera,devCamera,{x:p.x,y:heroY,z:0,roadTravel:s,heading:p.yaw,speed:p.v,slip:p.slip,dt,reset:changed,reduced,
        grade:Math.tan(grade),tallWing:hero.userData.tallWing,
        groundY:(x,z)=>{
          if(banked){banked.surface(s-z,clamp(x,-banked.halfWidth,banked.halfWidth),cameraDeck);return cameraDeck.y-baseY}
          return arcade?arcadeHeight(s-z)-arcadeHeight(s):-z*Math.tan(grade)
        },
        clearance:(x,y,z)=>{
          const dx=x-p.x,min=bounds?bounds.min+1.6:-edge,max=bounds?bounds.max-1.6:edge
          return dx>0?clamp((max-p.x)/dx,0,1):dx<0?clamp((min-p.x)/dx,0,1):1
        }})
      if(devCameraActive){horizon=.5;targetX=.5}
    }else devRig.reset()
    camera.fov=lens.framedFov(camera.fov)
    u.scale.value=Math.max(portrait ? 1.12:1.31,aspect*(1+Math.abs(.5-u.sun.value)*2.1))
    u.horizon.value=1-horizon-Math.tan(camera.rotation.x)*.5/Math.tan(camera.fov*Math.PI/360)
    camera.setViewOffset(w,h,(.5-targetX)*w,(.5-horizon)*h,w,h)
    if(course){
      sky.releasePc()
      road.finishMountain(camera.position)
      touge??=makeTouge(mountains,u,null,undefined,phone)
      selectScenery(touge)
      touge(camera,course,s,null,null,behind)
    }else sky(camera,s,!menu)
    // Acceleration is read from the lens framing and the car's jet. Don't
    // double-sample the whole road just because the bottle is open.
    const rush=reduced||u.pcEffects.value?0:Math.min(.46,.0018*p.v)*(bonnet?1.32:1)
    if(course&&leader)pacer.draw(scene,leader,p,pose,w,h,reduced,eco)
    const staging=menu?retainedScenery.current:null
    const showFlight=!changed&&(sprung||flightPose?.rise||flightPose?.pitch||flightPose?.roll||flightPose?.end)&&hero.visible&&!studio&&!menu&&!rear&&!fp&&!bonnet
    // Effects and lamps read the authoritative pose. Present the local
    // exterior only at submission and restore its source transform after.
    // Keep both the camera and hero in the same fractional road frame. A
    // fixed ramp is drawn along its foot/lip chord (ramps.js). Its centre
    // line, local road rise and longitudinal travel must all move together;
    // moving Y alone would leave the tyres floating over the deck.
    const deck=showFlight&&flightPose.deck,cz=camera.position.z,cx=camera.position.x,cy=camera.position.y
    let dx=0,dy=0,dz=0
    if(deck){
      const d=deck.s-s
      at(d,deck.x,rampLip);at(d-deck.length,deck.x,rampFoot)
      dz=-flightPose.advance
      dx=(rampLip.x-rampFoot.x)*flightPose.advance/deck.length
      dy=(rampLip.y-rampFoot.y)*flightPose.advance/deck.length
      camera.position.set(cx+dx,cy+dy,cz+dz)
    }
    if(showFlight){
      const pitch=p.airPitch+flightPose.pitch
      chassisPose(hero,p,lane+dx,heroY+flightPose.rise+dy,dz,bodyGrade+pitch,modelYaw-(sprung?.yaw||0),bodyBank,pitch,
        p.airY+flightPose.rise,race.setup?.cgHeight,rollBody+(flightPose.roll||0),endBody+(flightPose.end||0),supportX,supportZ)
    }
    const supportExterior=arcade&&!race.cinematic&&!race.worldReplay&&!race.match&&!race.openLAN&&!race.localRiders?.length&&hero.visible&&!studio&&!rear&&
      nearHighwaySupport(race.surface?.version,p,hero.position.y)&&supportHighwayWheels(hero,at,tmp,grade)
    try{
      sprung?.apply(hero.children[0])
      if(showFlight||supportExterior||sprung)effects.attach(hero,rev||p)
      staging?.menu?.(scene)
      crests.draw(scene,0,hero,menu?0:p.recoveryFx,reduced)
      // Standalone routes with an authored solar axis use that axis.
      // The Highway disk is camera-framed: use its actual optical direction,
      // not the unrelated stationary shadow direction.
      const aerial=!!u.pcAerialFx.value
      const light=aerial&&u.pcRaysFx.value&&shadowStrength>0?
        (course?shadowSun:sky.sunDirection()):null
      const weatherFog=Math.max(u.storm.value.z,.48*u.storm.value.x)
      pcAir.update(scene,!!u.pcFogFx.value&&!menu&&course?.index!==14,u.clock.value,u.submerged.value,
        light,match?.localAway?null:hero,s,null,+aerial,weatherFog,Math.min(1,shadowStrength/.42),!!course)
      pcMotionTaps=0
      const pcMotionEnabled=!!u.pcMotionFx.value&&!menu&&!reduced&&!studio&&!race.cinematic&&!race.ghost&&!race.worldReplay
      if(pcMotionEnabled)pcMotion??=createObjectMotionBlur(scene,at,{capacity:phone?3:6})
      if(pcMotionEnabled&&pcMotion.begin(camera,s,dt,u.resolution.value,true,changed)){
        for(let i=0;i<3;i++){
          const remote=race.localRiders?race.localRiders[i]:i===0?match:match?.extras?.[i-1]
          if(remote&&!remote.away)pcMotionTaps+=pcMotion.observe(i,slots[i].display,remote.remote,remote,remote.previous?.warp??0)
          else if(!remote&&!match&&race.bots[i])pcMotionTaps+=pcMotion.observe(i,bots[i],race.bots[i],race,0)
        }
        if(u.pcFleetMotion.value)for(let i=0;i<3;i++){
          const candidate=traffic.motionCandidates[i]
          if(candidate.row>=0)pcMotionTaps+=pcMotion.observeInstanceRoad(3+i,candidate.mesh,candidate.row,candidate,candidate.owner,candidate.epoch)
        }
      }else if(!pcMotionEnabled)clearPcMotion()
      const headlightPower=roadHeadlightPower({enabled:u.pcHeadlightFx.value,menu,studio,away:match?.localAway,
        prototype:p.prototype,route:course?.index,submerged:u.submerged.value,sun:shadowStrength})
      if(headlightPower>0)updateHeadlightSurface(u,hero,headlightPower)
      const castSun=!!u.pcSunFx.value&&!menu&&!studio&&shadowStrength>0&&u.shadowRange.value>38
      const canReflect=course&&u.pcDynamicReflection.value&&!menu&&!studio&&!rear&&!fp&&!bonnet&&hero.visible&&u.submerged.value<.05
      const passFrame=course&&(canReflect||castSun&&u.pcFullEffects.value)?touge?.reflectionFrame():null
      const reflectionEnabled=canReflect&&!!passFrame?.sources.length
      if(!reflectionEnabled&&pcPassReflectActive){pcEnvironment.dispose();pcPassReflectActive=false}
      else if(reflectionEnabled)pcPassReflectActive=true
      if(!castSun&&pcShadows.uniforms.pcShadowNear.value)pcShadows.dispose()
      const prepass=castSun||reflectionEnabled||headlightPower>0&&course?()=>{
        if(castSun)pcShadows.draw(true,camera,[u.playerShadow.value?hero:null,...bots,...slots.map(slot=>slot.model)],shadowSun,[],shadowStrength,
          u.pcFullEffects.value?passFrame:null)
        if(reflectionEnabled)pcEnvironment.draw(true,scene,camera,hero,{passSources:passFrame.sources,frame:passFrame,time:race.time,epoch:race.warps})
        if(castSun&&passFrame&&u.pcFullEffects.value)touge.shadowReceivers()
        if(headlightPower>0&&course)touge?.headlightReceivers()
      }:undefined
      if(u.pcHeatFx.value&&!menu&&!reduced&&!studio&&!rear&&!fp&&!bonnet&&hero.visible&&u.submerged.value<.05)
        lens.heat(camera,hero,u.clock.value,Math.min(1,.18+.78*Math.max(0,p.nitro||0)+.18*Math.min(1,(p.v||0)/40)))
      if(titleTape&&menu)lens.setTitleTape(true,reduced?0:u.clock.value,tapeBounds(hero))
      lens.draw(scene,camera,fromSeat?rush*.48:rush,
        fromSeat?renderer=>seatCamera.render(renderer,p,rack.angle,hero.userData.paint,u.submerged.value,w,h,race.setup?.redline):
        fp&&emerald==='3d'?renderer=>cabin(renderer,p,rack.angle,u.submerged.value>.55,w,h,reduced,race.time,look):undefined,prepass)
    }finally{
      pcMotion?.end()
      if(deck){camera.position.set(cx,cy,cz);camera.updateMatrixWorld()}
      sprung?.restore(hero.children[0])
      if(showFlight||supportExterior){
        chassisPose(hero,p,p.x,heroY,0,bodyGrade+p.airPitch,modelYaw,bodyBank,p.airPitch,p.airY,race.setup?.cgHeight,rollBody,endBody,supportX,supportZ)
      }
      staging?.finish?.()
    }
    if(fp&&!fromSeat)overlay(p,rack.angle,emerald,reduced,look)
  }
  function markers(labels){
    for(let i=0;i<3;i++){
      const slot=slots[i],model=slot.display,label=labels[i]
      slot.tag=false
      if(!model.visible){
        if(!label.hidden)label.hidden=true
        continue
      }
      tmp.copy(model.position)
      tmp.y+=crests.labelHeight(1+i,1.55)
      tmp.project(camera)
      lens.projectOptics?.(tmp)
      const depth=-model.position.z*u.direction.value
      // Keep the follower's marker on screen even when a steep grade
      // temporarily takes their car above the horizon or past the bonnet.
      if(rear&&slot.friend){
        tmp.y=clamp(tmp.y,-.24,.54)
        tmp.x=clamp(tmp.x,-.74,.74)
      }
      const show=depth>(rear?-.5:.75) && depth<(rear?300:55) &&
        Math.abs(tmp.x)<.92 && tmp.y<.56 && tmp.z<1
      if(label.hidden===show)label.hidden=!show
      if(!show)continue
      driverMark(label,slot.friend,Math.abs(depth))
      if(slot.friend&&label.textContent!==slot.friend.nick)label.textContent=slot.friend.nick
      positionDriver(slots,i,label,w,h,tmp.x,tmp.y)
    }
  }
  function setRange(mode){
    visibility.mode=ranges.includes(mode)?mode:'auto'
    dirty=true
  }
  const {signal}=lifetime
  const layoutResize=device.ios?coalesceSurfaceResize(resize,fn=>requestAnimationFrame(fn),id=>cancelAnimationFrame(id)):null
  const onResize=layoutResize?.request??resize
  if(layoutResize)signal.addEventListener('abort',layoutResize.close,{once:true})
  window.addEventListener('resize',onResize,{signal})
  canvas.addEventListener('webglcontextlost',lens.releaseLostGPU,{signal})
  canvas.addEventListener('webglcontextlost',()=>{pcAir.dispose();sky.releasePc();clearPcMotion();pcShadows.dispose();pcEnvironment.dispose();releaseCityPc()},{signal})
  canvas.addEventListener('webglcontextlost',()=>{if(gl.isContextLost())touge?.loseFarGPU()},{signal})
  canvas.addEventListener('webglcontextlost',()=>{
    cityScene.suspend()
    // Unhook this craft generation before Three replaces its buffer cache.
    if(gl.isContextLost())cityScene.render?.loseHangarGPU()
  },{signal})
  canvas.addEventListener('webglcontextlost',effectWarm.reset,{signal})
  canvas.addEventListener('webglcontextlost',recoveryWarm.reset,{signal})
  canvas.addEventListener('webglcontextlost',()=>{
    rainWarm.reset()
    if(gl.isContextLost())rain.releaseGPU()
  },{signal})
  const observer=window.ResizeObserver?new ResizeObserver(onResize):null
  if(observer){
    // Register the inverse first: an observe failure still owns a watcher.
    signal.addEventListener('abort',()=>observer.disconnect(),{once:true})
    observer.observe(canvas)
  }
  return {renderer,draw,warmCity,trimParkedScenery:retainedScenery.staticFrame,requestCityVisuals(ms){
      return surfaceSuspended||signal.aborted?'pending':cityScene.requestDrive(ms)
    },
    warmRideEffects(city,idleGeometry=null){
      if(surfaceSuspended||signal.aborted||viewport||filmFormat||graphics.saver)return
      // The immutable rain attributes are independent of program readiness.
      // Do not upload them from the stopped City map, a live transition,
      // or a hidden page. The caller grants only a spare Home callback.
      if(!city&&rain.geometryWarmPending&&idleGeometry?.()&&!document.hidden&&!gl.isContextLost()&&rain.warmGeometry(lens.uploadGeometry))return
      // Only link one weather program on a spare menu callback, with
      // KHR_parallel_shader_compile. Never gate play on compilation.
      if(phone&&rain.allowed&&rainWarm.step(rain.shaderMeshes,scene))return
      if(w<730||aspect<1.55)return
      if(city)cityScene.render?.warmEffects(effectWarm.step)
      else effectWarm.step(effects.shaderMeshes,scene)
    },
    get cityVisualStatus(){return cityScene.state},warmGhost(shape,key){
      if(!surfaceSuspended&&!signal.aborted)pacer.warm(shape,key)
    },customize,markers,adapt,setQuality,setRange,setDevCamera,weatherEffects:rain.enable,
    viewport(node){
      viewport=node
      pacer.mount(node)
      if(!viewport)cityScene.render?.resetTags()
      resize()
    },
    suspendSurface,resumeSurface,pauseSceneryWarm:()=>{retireEffects();cityScene.render?.pausePreview()},
    dispose(){
      if(signal.aborted)return
      lifetime.abort()
      try{
        classicCabin?.release()
        pcAir.dispose()
        sky.releasePc()
        clearPcMotion()
        pcShadows.dispose()
        pcEnvironment.dispose()
        releaseCityPc()
        releasePcCitySurface(u)
        road.setPcEffects(false)
        lens.releaseGPU()
        rain.releaseGPU()
        renderer.setSize(1,1,false)
        pacer.dispose()
        crests.dispose()
        if(filmCar){releaseGhostFinish(filmCar);filmCar.userData.release()}
        selectScenery(null)
        for(const car of cars)car?.userData.release?.()
        for(const slot of slots){slot.smoke.dispose();for(const car of slot.cache)car?.userData.release?.()}
        cityScene.render?.releaseCars()
        cityScene.close()
        seatCamera.dispose()
        art.dispose()
        groundShadow.material.dispose()
      }finally{releaseRenderer(renderer)}
    },
    restoreGPU(){seatCamera.resetGPU();effectWarm.reset();rainWarm.reset();recoveryWarm.reset();cityScene.restore()},
    driverReady(redline=seatCamera.redline){return seatCamera.ready===redline},
    warmCockpit(view,theme,redline){
      if(surfaceSuspended||signal.aborted)return false
      if(view==='driver')return seatCamera.warm(renderer,lens,redline)
      if(view==='cockpit'){
        if(theme==='3d')legacyCabin??=makeCabin(rim)
        else classicView().prepare(theme==='emerald')
      }
      return true
    },
    cityCameraShake(active,downhill=false){shakeRoad=active;passLens=downhill},
    beginDeviceLab(){
      if(nextQuality)size()
      const previous={...budget},mountain=mountainRide,driving=roadDriving,wet=wetRoadActive,previousCamera=devCamera
      setDevCamera('off')
      let restored=false
      return ()=>{
        if(restored||signal.aborted)return
        restored=true
        Object.assign(budget,previous);mountainRide=mountain;roadDriving=driving;wetRoadActive=wet
        setDevCamera(previousCamera)
        if(!surfaceSuspended&&!gl.isContextLost())size()
      }
    },
    measureRide(signal,timing=null){u.rideStats=signal;rideTiming=timing},
    get target(){return budget.capped?30:plan.target},
    get requestedTarget(){return plan.target},
    get widePassPacing(){return budget.widePass},
    get load(){return budget.level},
    get passBuilt(){return u.passStream?.built??0},
    get adaptationVersion(){return budget.revision},
    get cityBuffers(){return u.cityStream},
    format(value){filmFormat=value;resize()},
    // Only the opt-in v9 recorder reads this on a newly worst draw, not
    // renderer.report(), DOM geometry or a driver query in the hot path.
    get rideRenderState(){return {renderViewport:[w,h],adaptiveQuality:plan.adaptiveQuality,
      graphicsPreset:graphics.saver?'saver':plan.pc?'pc':baseQuality,effectiveAA:renderAA==='none'?'none':lens.samples()>0?'msaa+fxaa':'fxaa',
      pcEffects:!!u.pcEffects.value,pcHeavyEffects:!!u.pcHeavyEffects.value,pcFullEffects:!!u.pcFullEffects.value,
      pcAmbientOcclusion:lens.ambientActive?.()??false,pcHeatHaze:lens.heatActive(),pcHeatDepth:lens.heatDepthActive(),
      pcReflectionReady:!!u.pcEnvironmentReady?.value,pcIlluminatedSmoke:!!u.pcIlluminatedSmoke.value,
      pcFacadeDetail:!!u.pcFacadeDetail.value,pcFleetMotion:!!u.pcFleetMotion.value,pcShadowReady:!!pcShadows.uniforms.pcShadowReady.value,titleTapeActive:lens.activeTitleTape(),rideTapeActive:lens.activeRideTape()}},
    report(){
    const {memory,render,programs}=renderer.info
    return {...memory,passStream:{...u.passStream},cityStream:{...u.cityStream},cityRiderPrep:u.cityRiders?.prepared??0,cityResident:u.cityResident?.value??0,wheel:rim?.report(),drawDistance:visibility.report(),shaders:programs.length,draws:render.calls,triangles:render.triangles,
      chaseCamera:chaseMount.armed?{boomOffset:chaseMount.distance,shoulder:chaseMount.shoulder,fov:camera.fov,bank:chaseMount.horizon,load:chaseMount.load.value}:null,
      devCamera:{selected:devCamera,active:devCameraActive,pose:devCameraActive?{position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),fov:camera.fov}:null},
      rackAngle:rack.angle,rackRate:rack.rate,visibleTraffic,visibleVehicles,
      device:{...device},weatherDraw:rain.report(),targetFps:this.target||'display',requestedFps:plan.target||'display',adaptive30:budget.capped,adaptation:{revision:budget.revision,reason:budget.reason,fps:budget.rate},relief:budget.reserve,widePassRelief:budget.wideRelief,lightFx,
      adaptiveQuality:plan.adaptiveQuality,renderScale:plan.resolution,shadows:u.shadowRange.value,reflections:!!u.fullMirror.value,aa:plan.aa,
      renderViewport:[w,h],pcTier:plan.pcTier,effectiveAA:renderAA==='none'?'none':lens.samples()>0?'msaa+fxaa':'fxaa',
      resolution:[canvas.width,canvas.height],quality,graphicsPreset:plan.pc?'pc':baseQuality,pcEffects:!!u.pcEffects.value,pcHeavyEffects:!!u.pcHeavyEffects.value,pcFullEffects:!!u.pcFullEffects.value,pcAmbientOcclusion:lens.ambientActive?.()??false,pcHeatHaze:lens.heatActive(),pcHeatDepth:lens.heatDepthActive(),pcExperimental:{...experimentalReport},pcHeadlampPower:u.pcHeadlampFrame.value.w,fisheyeActive:lens.activeFisheye(),fisheyeMode:lens.activeFisheyeMode(),cameraFov:camera.fov,titleTapeActive:lens.activeTitleTape(),rideTapeActive:lens.activeRideTape(),pcEnvironmentShadow:pcShadows.report?.()??null,pcDynamicReflection:pcEnvironment.report?.()??null,pcReflectionReady:!!u.pcEnvironmentReady?.value,pcIlluminatedSmoke:!!u.pcIlluminatedSmoke.value,pcSmokeDepth:lens.smokeDepthReport(),pcFacadeDetail:!!u.pcFacadeDetail.value,pcFleetMotion:!!u.pcFleetMotion.value,pcSunShadowStrength:pcShadows.uniforms.pcShadowStrength?.value??0,pcShadowReady:!!pcShadows.uniforms.pcShadowReady.value,pcMotionTaps,loadLevel:budget.level,samples:lens.samples()}
  }}
}
