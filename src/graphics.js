import {DEFAULT_FISHEYE,DEFAULT_WIDE_FISHEYE,MAX_FISHEYE,normalizeFisheye,normalizeWideFisheye} from './lens-optics.js'
// Approximate browser hints choose a starting budget only. No model list,
// GPU fingerprint, storage or network lookup. Missing hints are common.
export function detectDevice(nav={}){
  const android=nav.userAgentData?.platform==='Android'||/\bAndroid\b/i.test(nav.userAgent||'')
  const ios=/\b(?:iPhone|iPad|iPod)\b/i.test(nav.userAgent||'')||
    nav.platform==='MacIntel'&&nav.maxTouchPoints>1
  const memory=Number(nav.deviceMemory)||0,cores=Number(nav.hardwareConcurrency)||0
  const compact=android&&((memory>0&&memory<=4)||(cores>0&&cores<=4))
  const medium=android&&!compact&&(!memory||!cores||cores<=6)
  return {android,ios,tier:compact?'compact':medium?'balanced':'standard'}
}
const defaults={
  target:'auto',aa:'auto',effects:'auto',reflections:'auto',shadows:'auto',
  saver:false,pc:false,telemetry:false,adaptiveQuality:true,resolution:100
}
// Independent saved experimental controls. Group tightly coupled shaders
// honestly rather than expose switches with no rendering effect.
export const experimentalGraphicsDefaults=Object.freeze({
  surfaceMaps:true,normalMap:true,roughnessMap:true,materialAO:true,parallax:true,facadeDetail:true,carFinish:true,fresnel:true,metalFlakes:true,foliage:true,ssao:true,
  sunShadows:true,playerShadow:false,water:true,ripples:true,caustics:true,planarReflection:true,dynamicReflections:true,
  fog:true,aerialDepth:true,godRays:true,lampScattering:true,directLighting:true,headlightSurfaces:true,volumetricSmoke:true,heatHaze:false,motionBlur:true,
  bloom:true,fisheyeMode:'wide',fisheye:true,fisheyeOG:false,fisheyeWideStrength:DEFAULT_WIDE_FISHEYE,fisheyeStrength:DEFAULT_FISHEYE,aberration:false,rideVhs:false
})
const experimentalLabels={
  surfaceMaps:'Procedural surface maps (master)',normalMap:'Normal mapping',roughnessMap:'Roughness map',materialAO:'Material ambient occlusion',parallax:'Parallax occlusion',facadeDetail:'Façade relief (desktop)',carFinish:'Car clearcoat (master)',fresnel:'Fresnel rim light',metalFlakes:'Metallic flakes',
  foliage:'Leaf translucency / subsurface',ssao:'Screen ambient occlusion (desktop)',sunShadows:'Soft directional / cascaded shadows',
  playerShadow:'Player car shadow',water:'Ocean effects (master)',ripples:'Ripple simulation',caustics:'Water caustics',planarReflection:'Planar water reflection',dynamicReflections:'Dynamic car reflections (desktop)',
  fog:'Volumetric fog',aerialDepth:'Layered aerial depth (requires fog)',godRays:'Daylight god rays (requires fog)',lampScattering:'City lamp scattering (requires fog)',directLighting:'City direct material lighting',headlightSurfaces:'Vehicle headlight surfaces',volumetricSmoke:'Volumetric tyre smoke',
  heatHaze:'Exhaust heat distortion',motionBlur:'Per-object motion blur',bloom:'Emissive bloom',fisheye:'Fisheye lens',fisheyeOG:'OG fisheye',aberration:'Chromatic aberration',rideVhs:'VHS effect'
}
// One persisted choice distinguishes a deliberate Off from the two false flags
// written by every untouched legacy profile. Keep the two renderer flags as
// projections, not independent sources of truth after an explicit selection.
export function selectFisheyeMode(options,mode){
  return {...options,fisheyeMode:mode,fisheye:mode==='wide',fisheyeOG:mode==='og'}
}
export function normalizeExperimentalGraphics(source){
  const out={...experimentalGraphicsDefaults}
  for(const key of Object.keys(experimentalLabels))if(typeof source?.[key]==='boolean')out[key]=source[key]
  out.fisheyeStrength=normalizeFisheye(source?.fisheyeStrength)
  out.fisheyeWideStrength=normalizeWideFisheye(source?.fisheyeWideStrength)
  const mode=source?.fisheyeMode
  // OG had to be selected by hand. Preserve it and both saved strengths;
  // old stock profiles inherit Wide without any startup storage write.
  return selectFisheyeMode(out,mode==='off'||mode==='wide'||mode==='og'?mode:out.fisheyeOG?'og':'wide')
}
export function normalizeGraphics(source){
  const g={...defaults,experimental:normalizeExperimentalGraphics(source?.experimental)}
  for(const key of ['target','aa','effects','reflections','shadows']){
    if(groups[key].choices.some(([v])=>v===source?.[key]))g[key]=source[key]
  }
  g.saver=source?.saver===true
  g.pc=source?.pc===true
  g.telemetry=source?.telemetry===true
  g.adaptiveQuality=source?.adaptiveQuality!==false
  const scale=source?.resolution
  if(Number.isFinite(scale))g.resolution=Math.max(60,Math.min(110,Math.round(scale/5)*5))
  return g
}
export function effectiveQuality(quality,g){return g.pc===true&&!g.saver?'ultra':quality}
export function renderPlan(device,quality,g){
  const pc=g.pc===true&&!g.saver
  quality=effectiveQuality(quality,g)
  const auto=quality==='auto'
  const light=auto&&device.tier==='compact'
  const balanced=auto&&device.tier==='balanced'
  const eco=g.saver||quality==='eco'||light
  // Zero means render each animation callback, not an unbounded timer.
  const target=g.saver?30:g.target==='unlimited'?0:g.target==='auto'?(light?30:device.android?60:0):Number(g.target)
  const scale=g.saver?1:light?1.18:balanced?1.52:quality==='eco'?1.1:auto?2.1:quality==='ultra'?3:2.32
  const cap=g.saver?480000:light?610000:balanced?1210000:quality==='eco'?930000:quality==='ultra'?4200000:quality==='high'?3000000:2600000
  // Only the stock adaptive mobile profile trades supersampling for headroom.
  // An explicit slider, AA, effects or frame-rate choice retains its ceiling.
  const pcPhone=pc&&device.ios===true
  // New GPU passes are opt-in on desktop. Phone profiles keep the compact
  // PC implementation, even when the owner locks adaptive quality off.
  const pcTier=!pc?'off':device.ios||device.android?'compact':'full'
  const phoneAuto=auto&&!g.saver&&g.adaptiveQuality!==false&&(device.ios||device.android)&&
    g.resolution===100&&g.target==='auto'&&g.aa==='auto'&&g.effects==='auto'&&g.shadows==='auto'&&g.reflections==='auto'
  // A high/ultra iPhone at an untouched Auto surface can start at 4.2M
  // pixels *and* 4x MSAA. The adaptive switch authorizes a safer starting
  // surface; explicit AA, resolution and target choices remain untouched.
  const iosWideHighAuto=device.ios&&!pc&&!g.saver&&g.adaptiveQuality!==false&&
    (quality==='high'||quality==='ultra')&&g.resolution===100&&g.target==='auto'&&g.aa==='auto'&&
    g.effects==='auto'&&g.shadows==='auto'&&g.reflections==='auto'
  return {target,eco,scale,cap,light,balanced,phoneAuto,iosWideHighAuto,pc,pcPhone,pcTier,experimental:g.experimental??experimentalGraphicsDefaults,pcEffects:pc&&g.effects!=='low',adaptiveQuality:g.adaptiveQuality!==false,lowFx:g.saver||g.effects==='low'||eco&&g.effects!=='full',
    resolution:g.saver?1:g.resolution/100,aa:g.saver?'fxaa':g.aa,shadows:g.saver?'near':g.shadows,
    simple:g.reflections==='simple'||g.saver||g.reflections==='auto'&&eco}
}

// Manual lock keeps level zero; it cannot bypass the mobile compatibility
// tier. Adaptive level one retires all extra passes before level two sheds
// the PC materials. Shadow-related passes also honor the selected shadow mode.
export function pcEffectBudget(plan,level){
  const active=plan.pcEffects===true&&!plan.lowFx&&level<2
  const heavy=active&&level===0
  const desktopFull=heavy&&plan.pcTier==='full'
  const e=plan.experimental??experimentalGraphicsDefaults
  const worldShadows=desktopFull&&plan.shadows==='auto'&&e.sunShadows
  // These optional passes inherit the same full-PC gate; the ordinary
  // reflections, smoke, facade shading and motion paths remain unchanged.
  // Simple reflections must never schedule the new scene capture.
  const dynamicCarReflection=desktopFull&&!plan.simple&&e.dynamicReflections&&e.carFinish
  return {active,heavy,desktopFull,ambientOcclusion:desktopFull&&e.ssao,
    environmentCasters:worldShadows,shadowedFog:worldShadows,extraMotionActors:desktopFull&&e.motionBlur,
    dynamicCarReflection,illuminatedSmoke:desktopFull&&e.volumetricSmoke,facadeRelief:desktopFull&&e.facadeDetail,highwayFleetMotion:desktopFull&&e.motionBlur}
}

export function stockWidePhoneSurface(plan,dpr,width,height,singleView=true){
  if(!plan.phoneAuto||!singleView)return false
  const aspect=width/height
  // A zoomed/installed phone can report more than 540 CSS px on its
  // short side. Include that wider, high-density band without pulling
  // in standard tablet proportions, split seats or filming surfaces.
  return height<=540&&aspect>=1.55||height<=600&&aspect>=2&&dpr>=2
}

// Untouched Auto surface controls on a high-density iOS landscape view.
export function adaptiveWideHighPhoneSurface(plan,dpr,width,height,singleView=true){
  return !!plan.iosWideHighAuto&&dpr>=2&&singleView&&(height<=540&&width/height>=1.55||height<=600&&width/height>=2)
}

// Auto AA is permission to choose the compatible sampling path, not a
// request for 4× MSAA. On a dense wide Apple display an Ultra locked
// 4.2M-pixel surface can allocate 16.8M samples before the existing FXAA.
// Keep the exact resolution and all effects; explicit MSAA remains 2×.
export function sceneAA(plan,device,dpr,w,h,singleView,width,height,pressure=false){
  if(pressure&&plan.aa!=='none'||adaptiveWideHighPhoneSurface(plan,dpr,w,h,singleView))return 'fxaa'
  const wide=singleView&&dpr>=2&&(h<=540&&w/h>=1.55||h<=600&&w/h>=2)
  if(device.ios&&wide&&plan.aa==='auto'&&width*height>=2500000)return 'fxaa'
  return plan.aa
}

// A downpour on ordinary streets can exhaust the same last surface as a
// mountain. Eligibility alone never changes quality when rain starts.
export function wetRoadRelief(plan,device,dpr,width,height,singleView,rain,active){
  return device.ios&&(stockWidePhoneSurface(plan,dpr,width,height,singleView)||adaptiveWideHighPhoneSurface(plan,dpr,width,height,singleView))&&
    (rain>=.2||active)
}

export function renderCeiling(plan,quality,dpr,width,height,singleView=true){
  const pixels=Math.sqrt(plan.cap/(width*height))
  // Wide phone views submit more of the horizon to the 3D scene *and* to
  // its full-screen resolve. Keep both passes below the old 2.1x startup
  // spike, instead of waiting several slow windows to reduce the surface.
  // The HUD and controls are DOM/CSS, independent of this buffer.
  // The PC overlay on iOS should not begin by allocating a desktop-sized
  // float/MSAA surface. Keep the saved slider and explicit quality lock;
  // the adaptive PC starting budget is an independent ceiling.
  const scale=plan.pcPhone&&plan.adaptiveQuality?Math.min(plan.scale,2):
    stockWidePhoneSurface(plan,dpr,width,height,singleView)?Math.min(plan.scale,1.75):
    adaptiveWideHighPhoneSurface(plan,dpr,width,height,singleView)?Math.min(plan.scale,2):plan.scale
  const requested=Math.min(Math.max(quality==='ultra'||plan.pc?2:1.25,dpr),scale,pixels)*plan.resolution
  // Keep the existing adaptive scale (including its 110% headroom), but
  // do not reserve that headroom permanently when automatic relief is off.
  return plan.adaptiveQuality?requested:Math.min(requested,pixels)
}

// Single cadence-guard decision for the normal ride and isolated lab.
// A manual 30 cap stays strict; Saver and compact Auto recover unused slots.
export function ridePacingGuard(limit,phoneCadence,widePass,compactAuto,phoneSaver){
  return limit===30&&(phoneCadence&&(widePass?'wide':compactAuto?'saver':true)||phoneSaver&&'saver')
}

export class Pacer{
  next=0
  hz=0
  last=0
  cadence=0
  // Auto 30 and Saver on phones are ceilings for surplus callbacks, not a
  // reason to throw away usable draws when the browser is already near
  // the target. A small allowance covers refresh jitter around 30 Hz.
  guard=false
  windowMs=0
  arrivals=0
  callbackRate=0
  slowWindows=0
  fastWindows=0
  previousWindowMs=0
  previousArrivals=0
  skipped=0
  previousSkips=0
  lastSkipped=false
  nearPairs=0
  starvedPairs=0
  passthrough=false
  lastMiss=-Infinity
  // Keep the ordinary deadline as the authoritative cadence. In phone Saver,
  // bursts of late callbacks can repeatedly reset it: a 34 Hz stream of
  // 1/2/1/3 display refreshes then produces only 17 submissions/s. A second
  // clock tracks actual 30 Hz slots spent (regular AND recovered draws).
  // It can fill a skipped callback, never move an ordinary draw later.
  saverSpentAt=0
  due(now,hz,protectSlow=false){
    if(hz!==30||protectSlow!=='saver')return this.deadline(now,hz,protectSlow)
    const step=1000/30,dt=now-this.last
    if(this.guard!=='saver'||dt<0||dt>step*2.5)this.saverSpentAt=now
    const ordinary=this.deadline(now,hz,protectSlow)
    if(!ordinary){
      // A regular panel already consumes its slots. Keep nearly two spare
      // before advancing the picture; never spend a backlog after a pause.
      if(dt<=0||this.callbackRate<=31||this.callbackRate>42||
        now-this.saverSpentAt<step*1.8)return false
      this.lastSkipped=false
    }
    this.saverSpentAt=Math.max(now-step*2.5,this.saverSpentAt)+step
    return true
  }
  deadline(now,hz,protectSlow){
    const previous=this.last
    const skipped=this.lastSkipped
    this.last=now
    this.lastSkipped=false
    const dt=now-previous
    const guard=hz===30&&protectSlow
    const changed=hz!==this.hz||guard!==this.guard
    if(changed||dt<0||dt>350){
      this.windowMs=this.arrivals=this.slowWindows=this.fastWindows=0
      this.callbackRate=0
      this.previousWindowMs=this.previousArrivals=this.nearPairs=0
      this.skipped=this.previousSkips=this.starvedPairs=0
      this.passthrough=false
    }
    this.guard=guard
    if(!hz){this.next=this.hz=0;return true}
    const step=1000/hz
    if(guard&&!changed&&dt>0&&dt<=350){
      this.windowMs+=dt
      this.arrivals++
      this.skipped+=+skipped
      if(this.windowMs>=480){
        const rate=this.callbackRate=this.arrivals*1000/this.windowMs
        this.slowWindows=rate<=hz+1?this.slowWindows+1:0
        this.fastWindows=rate>=(guard==='saver'?31.5:36)?this.fastWindows+1:0
        // Alternating faster/slower half-seconds can still average only 30
        // callbacks/s. Compare actual counts and time across both windows;
        // one isolated stall can affect only two consecutive rolling pairs.
        const paired=this.previousWindowMs>0
        const ms=this.windowMs+this.previousWindowMs,available=this.arrivals+this.previousArrivals
        const near=paired&&available*1000<=(hz+1)*ms
        this.nearPairs=near?Math.min(3,this.nearPairs+1):0
        // A slightly faster but uneven supply can still be cut in half by
        // the deadline. Detect our own skips over two real callback windows,
        // not merely a low draw rate. Regular 32 Hz and faster panels keep
        // pacing normally; this recovery only applies to Auto on phones.
        const missed=this.skipped+this.previousSkips
        const starved=paired&&available*1000<=(hz+(guard==='saver'?1:3))*ms&&
          missed*5>=available&&(available-missed)*1000<(hz-4)*ms
        this.starvedPairs=starved?Math.min(2,this.starvedPairs+1):0
        this.previousWindowMs=this.windowMs
        this.previousArrivals=this.arrivals
        this.previousSkips=this.skipped
        if(this.slowWindows>=2||this.nearPairs>=3||this.starvedPairs>=2)this.passthrough=true
        if(this.fastWindows>=2)this.passthrough=false
        this.windowMs=this.arrivals=this.skipped=0
      }
    }
    if(this.passthrough){
      this.next=now+step
      this.cadence=0
      return !!dt
    }
    if(changed||dt<0||dt>step*2.5){
      this.lastMiss=-Infinity
      this.hz=hz
      this.next=now+step
      this.cadence=0
      return true
    }
    // Draw on the refresh nearest to each target. Waiting for the exact
    // timestamp turns a small callback wobble into a whole skipped refresh.
    if(!dt)return false
    this.cadence=this.cadence?this.cadence+.14*(dt-this.cadence):dt
    const lead=Math.min(this.cadence*.5,step*.46)
    if(now+lead<this.next){
      this.lastSkipped=!!guard
      return false
    }
    // A missed frame should not buy a burst of expensive catch-up draws.
    const late=now-this.next
    // Drift towards a slightly slower panel (for example 59.94 Hz)
    // without forcing a short frame just before a long one.
    const stride=Math.round(step/this.cadence)
    const close=Math.abs(stride*this.cadence-step)<step*.055
    if(guard==='wide'&&late+.001>=step){
      // A late draw followed by a full reset can keep rejecting every
      // next short refresh even when the pass receives >30 callbacks/s.
      // Repay half a slot only after repeated whole-slot misses. Never
      // accumulate debt or change the deadline for a fixed cap.
      this.next=now+(now-this.lastMiss<=480?step*.5:step)
      this.lastMiss=now
    }else if(late>step*.48)this.next=now+step
    else this.next+=step+(close?Math.max(0,late-lead*.6)*.1:0)
    return true
  }
}

const groups={
  target:{name:'Frame rate',choices:[['auto','Auto'],['30','30'],['60','60'],['120','120'],['unlimited','Unlimited']]},
  aa:{name:'Anti-aliasing',choices:[['auto','Auto'],['none','Off'],['fxaa','FXAA'],['msaa','2× MSAA']]},
  effects:{name:'Effects',choices:[['auto','Auto'],['low','Light'],['full','Full']]},
  reflections:{name:'Reflections',choices:[['auto','Auto'],['simple','Simple'],['full','Full']]},
  shadows:{name:'Car shadows',choices:[['auto','Auto'],['near','Nearby'],['off','Off']]}
}
const profiles=['eco','auto','high','ultra']
const title={eco:'Eco',auto:'Auto',high:'High',ultra:'Ultra',custom:'Custom',saver:'Battery saver',pc:'PC'}
const tuning=['resolution',...Object.keys(groups)]
function modified(saved){
  return tuning.some(k=>saved.graphics[k]!==defaults[k])||saved.drawDistance!=='auto'
}
export function displayProfile(saved){
  return saved.graphics.saver?'saver':saved.graphics.pc?'pc':modified(saved)?'custom':saved.quality
}
export function selectProfile(saved,id){
  const g=saved.graphics
  if(id==='saver'){g.saver=!g.saver;return}
  if(id==='pc'){g.pc=g.saver||!g.pc;g.saver=false;return}
  if(!profiles.includes(id)&&id!=='custom')return
  const backup=saved.customGraphics
  if(id==='custom'&&!profiles.includes(backup?.base))return
  if(modified(saved)&&id!=='custom'){
    saved.customGraphics={...g,base:saved.quality,range:saved.drawDistance}
  }
  // Retain the shared graphics object, and keep global toggles independent
  // of presets and the single remembered Custom setup.
  const {telemetry,adaptiveQuality,experimental}=g
  Object.assign(g,id==='custom'?normalizeGraphics(backup):defaults,{saver:false,pc:false,telemetry,adaptiveQuality,experimental:experimental??normalizeExperimentalGraphics()})
  saved.quality=id==='custom'?backup.base:id
  saved.drawDistance=id==='custom'&&['near','far'].includes(backup.range)?backup.range:'auto'
}

export function installGraphics(saved,device,apply){
  const panel=document.createElement('details')
  panel.id='renderOptions'
  const get=id=>document.getElementById(id)
  const quality=get('quality')
  const description=get('graphicsDescription')
  const range=get('drawDistance')
  const rows=Object.entries(groups).map(([id,{name,choices}])=>`<small>${name}</small>
    <div class="group" role="group" aria-label="${name}" data-option="${id}">
      ${choices.map(([value,text])=>`<button data-value="${value}">${text}</button>`).join('')}
    </div>`).join('')
  panel.innerHTML=`<summary>Advanced graphics <b></b></summary>
    <p id="planInfo"></p>
    <button id="adaptiveQuality" type="button" aria-describedby="adaptiveQualityInfo">Adaptive quality</button>
    <p id="adaptiveQualityInfo"></p>
    <fieldset id="renderControls">
      <label for="renderScale">Resolution<input type="range" min="60" max="110" step="5" id="renderScale"><output for="renderScale"></output></label>
      ${rows}
      <small>Draw distance</small>
    </fieldset>
    <button id="graphicsReset">Reset to Auto</button>`
  get('advancedGraphics').append(panel)
  const experimental=document.createElement('details')
  experimental.id='experimentalGraphics'
  const experimentalGroups=[
    ['Materials',['surfaceMaps','normalMap','roughnessMap','materialAO','parallax','facadeDetail','carFinish','fresnel','metalFlakes','foliage']],
    ['Lighting and reflections',['ssao','sunShadows','playerShadow','directLighting','headlightSurfaces','water','ripples','caustics','planarReflection','dynamicReflections']],
    ['Atmosphere and camera',['fog','aerialDepth','godRays','lampScattering','volumetricSmoke','heatHaze','motionBlur','bloom']]
  ]
  experimental.innerHTML=`<summary>Experimental Graphics</summary>
    <p>PC effect overrides. Player car shadow and lens distortion apply to every preset. Desktop passes remain limited on phones; choices are saved across presets.</p>
    ${experimentalGroups.map(([title,keys])=>`<details class="experimentalGroup"><summary>${title}<b class="experimentalCount"></b></summary><div class="experimentalGrid" role="group" aria-label="${title}">${keys.map(key=>
      `<button type="button" data-experimental="${key}" aria-pressed="false">${experimentalLabels[key]}</button>`).join('')}</div></details>`).join('')}
    <button id="experimentalReset" type="button">Reset experimental effects</button>
    <p>Heat distortion is off by default. Dynamic reflections require the car finish; god rays require fog. Surface maps, car clearcoat and ocean effects are master switches; the options below each master fine-tune its components.</p>`
  get('advancedGraphics').append(experimental)
  const experimentalCounts=[...experimental.querySelectorAll('.experimentalCount')]
  const optics=document.createElement('section')
  optics.id='opticsOptions'
  optics.innerHTML='<small>Camera optics</small><div class="switches">'+['fisheye','fisheyeOG','aberration','rideVhs'].map(key=>
    '<button type="button" data-experimental="'+key+'" aria-pressed="false">'+experimentalLabels[key]+'</button>').join('')+
     '</div><label class="fish-strength" for="fisheyeWideStrength">Wide camera angle <output for="fisheyeWideStrength"></output><input id="fisheyeWideStrength" type="range" min="0" max="100" step="1"><small>0 stock · 100 full wide angle</small></label><label class="fish-strength" for="fisheyeStrength">OG strength <output for="fisheyeStrength"></output><input id="fisheyeStrength" type="range" min="'+(-MAX_FISHEYE*100)+'" max="'+(MAX_FISHEYE*100)+'" step="5"><small>− inverse · 0 neutral · + barrel</small></label><button id="fisheyeReset" type="button">Reset lens strength</button><p>Wide camera changes the real field of view. OG retains the original extreme lens. Wide is on by default while driving. Turn it off for the stock camera, or select OG instead. VHS grades the ride, including City and Downhill, separately from the title demo. Text and controls stay sharp.</p>'
  get('advancedGraphics').after(optics)
  const fishRange=get('fisheyeStrength'),fishValue=fishRange.previousElementSibling
  const wideRange=get('fisheyeWideStrength'),wideValue=wideRange.previousElementSibling
  const showFish=value=>{fishValue.textContent=(value>0?'+':'')+Math.round(value*100)+'%'}
  const showWide=value=>{wideValue.textContent=Math.round(value*100)+'%'}
  wideRange.oninput=()=>showWide(wideRange.valueAsNumber/100)
  wideRange.onchange=()=>{saved.graphics.experimental={...saved.graphics.experimental,fisheyeWideStrength:wideRange.valueAsNumber/100};apply()}
  fishRange.oninput=()=>showFish(fishRange.valueAsNumber/100)
  fishRange.onchange=()=>{saved.graphics.experimental={...saved.graphics.experimental,fisheyeStrength:fishRange.valueAsNumber/100};apply()}
  get('fisheyeReset').onclick=()=>{saved.graphics.experimental={...saved.graphics.experimental,fisheyeStrength:DEFAULT_FISHEYE,fisheyeWideStrength:DEFAULT_WIDE_FISHEYE};apply()}
  const experimentalButtons=[...experimental.querySelectorAll('[data-experimental]'),...optics.querySelectorAll('[data-experimental]')]
  for(const button of experimentalButtons)button.onclick=()=>{
    const key=button.dataset.experimental,previous=saved.graphics.experimental??experimentalGraphicsDefaults
    saved.graphics.experimental=key==='fisheye'||key==='fisheyeOG'
      ? selectFisheyeMode(previous,previous[key]?'off':key==='fisheye'?'wide':'og')
      : {...previous,[key]:!previous[key]}
    apply()
  }
  get('experimentalReset').onclick=()=>{saved.graphics.experimental=normalizeExperimentalGraphics();apply()}

  const buttons=panel.querySelectorAll('button[data-value]')
  const slider=panel.querySelector('input')
  const controls=get('renderControls'),adaptive=get('adaptiveQuality')
  controls.append(range)
  function refresh(){
    const g=saved.graphics
    const e=g.experimental??experimentalGraphicsDefaults
    fishRange.value=String(Math.round(normalizeFisheye(e.fisheyeStrength)*100))
    showFish(normalizeFisheye(e.fisheyeStrength))
    wideRange.value=String(Math.round(normalizeWideFisheye(e.fisheyeWideStrength)*100))
    showWide(normalizeWideFisheye(e.fisheyeWideStrength))
    fishRange.closest('label').hidden=!e.fisheyeOG
    wideRange.closest('label').hidden=!!e.fisheyeOG
    for(const button of experimentalButtons)button.setAttribute('aria-pressed',String(e[button.dataset.experimental]))
    experimentalGroups.forEach(([,keys],i)=>{experimentalCounts[i].textContent=keys.reduce((n,key)=>n+Number(!!e[key]),0)+'/'+keys.length+' selected'})
    const active=displayProfile(saved)
    for(const button of buttons){
      const option=button.parentNode.dataset.option
      button.setAttribute('aria-pressed',String(g[option]===button.dataset.value))
    }
    for(const button of quality.children)button.setAttribute('aria-pressed',String(active===button.dataset.value))
    get('restoreCustom').hidden=active!=='custom'&&!profiles.includes(saved.customGraphics?.base)
    get('restoreCustom').setAttribute('aria-pressed',String(active==='custom'))
    for(const id of ['saver','telemetry'])get(id).setAttribute('aria-pressed',String(g[id]))
    get('pcPreset').setAttribute('aria-pressed',String(active==='pc'))
    adaptive.setAttribute('aria-pressed',String(g.adaptiveQuality))
    get('adaptiveQualityInfo').textContent=g.adaptiveQuality?
      'On. The game may lower resolution, smoothing and effects to keep driving smoother.':
      'Off. Graphics stay at your selected settings within device limits. High settings can lower FPS.'+
        ((device.ios||device.android)&&['pc','high','ultra','custom'].includes(active)?' On phones, high render resolution can cause severe slowdowns; turn Adaptive quality on for automatic relief.':'')
    controls.disabled=g.saver
    controls.hidden=g.saver
    slider.value=g.resolution
    slider.nextElementSibling.value=g.resolution+'%'
    const plan=renderPlan(device,saved.quality,g)
    const hz=plan.target?plan.target+' FPS':g.target==='unlimited'?'Unlimited':'Display FPS'
    const base=title[saved.quality]
    const profile=active==='custom'?'Custom · '+base:title[active]
    const compact=plan.pcTier==='compact'
    const pcDescription=!plan.pcEffects?'PC is selected, but Light effects turns off its enhancements. Choose Full or Auto effects to enable them.':
      compact?('PC compact: enhanced materials and lighting with the mobile effect budget. Full desktop passes are not enabled on phones. '+
        (device.ios?'Uses compatible color buffers and FXAA instead of MSAA. ':'Uses FXAA for stable HDR. ')+
        'Adaptive quality may reduce effects for smoother driving. Tap PC again to restore the previous preset.'):
        'PC full: enhanced materials, lighting and additional desktop rendering passes. Uses FXAA for stable HDR and may reduce FPS. Tap PC again to restore the previous preset.'
    const detail={eco:'Light effects and simple reflections.',auto:'Starts at a level chosen for this device.',
      high:'Detailed lighting and extra smoothing.',ultra:'Maximum detail and higher resolution.',
      saver:'30 FPS, nearby shadows and light effects. Tap again to restore settings.',
      pc:pcDescription,
      custom:'Manual settings replace the corresponding '+base+' defaults.'}
    description.firstElementChild.textContent=profile
    description.lastElementChild.textContent=detail[active]
    panel.querySelector('b').textContent=hz
    get('planInfo').textContent=g.saver?'Battery saver uses light graphics and a 30 FPS cap. Turn it off to edit the other settings.':
      (active==='pc'?'PC '+(compact?'compact':'full')+' uses Ultra as its base. ':'Auto follows '+base+'. ' )+'Selecting a preset saves manual changes under Custom. '+(g.adaptiveQuality?
        'Frame rate and resolution are ceilings. Only FPS Auto can lower the cap to 30. Resolution climbs back gradually.':
        'FPS Auto can still pace at 30 under load. A numeric FPS cap stays selected; actual FPS can be lower.')+
      (device.ios?' On dense landscape iOS, Auto AA uses FXAA for large surfaces; explicit MSAA is unchanged.':'')+
      ' Unlimited removes the game cap, not the browser/display refresh limit. Telemetry shows received callbacks.'
  }
  for(const button of buttons)button.onclick=()=>{
    if(saved.graphics.saver)return
    saved.graphics[button.parentNode.dataset.option]=button.dataset.value
    apply()
  }
  for(const button of quality.children)button.onclick=()=>choose(button.dataset.value)
  function choose(id){
    if(id===displayProfile(saved)&&id!=='saver'&&id!=='pc')return
    selectProfile(saved,id)
    apply()
  }
  get('restoreCustom').onclick=()=>choose('custom')
  get('saver').onclick=()=>choose('saver')
  get('pcPreset').onclick=()=>choose('pc')
  adaptive.onclick=()=>{
    saved.graphics.adaptiveQuality=!saved.graphics.adaptiveQuality
    apply()
  }
  get('telemetry').onclick=()=>{
    saved.graphics.telemetry=!saved.graphics.telemetry
    apply(false)
  }
  slider.oninput=()=>{slider.nextElementSibling.value=slider.value+'%'}
  slider.onchange=()=>{saved.graphics.resolution=slider.valueAsNumber;apply()}
  panel.querySelector('#graphicsReset').onclick=()=>choose('auto')
  refresh()
  return refresh
}
