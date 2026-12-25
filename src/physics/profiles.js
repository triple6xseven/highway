import {collection,bingoId,ramanchikId} from '../collection.js'
import {horsepower,validateUpgradeParts,applyUpgradeParts,validateAdvancedSettings,applyAdvancedSettings} from './upgrade-parts.js'
// Array order is the existing garage, save and network vehicle ID.
export const PROFILE_VERSION = 1
export const TUNING_VERSION = 2
const radians = Math.PI / 180

function define(config) {
  config.curve.forEach(Object.freeze)
  Object.freeze(config.curve)
  Object.freeze(config.gears)
  return Object.freeze({...config, hp:horsepower(config)})
}

const stockProfiles = [
  define({
    name:'Veloce', description:'Mid-engine V12', style:'Brake in a straight line. Feed in power as the road opens.',
    drift:'Quick to rotate on lift-off. Unwind the wheel early to catch a slide.',
    mass:1460, wheelbase:2.64, frontWeight:.43, cgHeight:.46, track:1.67, inertia:2100,
    drive:'RWD', driveFront:0, torque:680, idle:900, redline:8400,
    curve:[[900,.49],[2400,.73],[4200,.90],[6100,1],[7600,.95],[8400,.81]],
    gears:[3.05,2.13,1.58,1.24,1.01,.84], finalDrive:3.85, radius:.345, efficiency:.90,
    engineBrake:74, turbo:0, shiftTime:.125, diff:.46,
    grip:1.22, balance:0, brakeBias:.58, lock:34*radians, steeringRate:3.25,
    stiffness:11.5, damping:.72, drag:.66
  }),
  define({
    name:'Kaido', description:'Twin-turbo six', style:'Use short throttle pulses to link corners in this light coupe.',
    drift:'Low inertia helps reverse a slide quickly. Soften your inputs on the way out.',
    mass:1210, wheelbase:2.52, frontWeight:.51, cgHeight:.48, track:1.55, inertia:1540,
    drive:'RWD', driveFront:0, torque:505, idle:850, redline:7800,
    curve:[[850,.39],[2100,.67],[3200,.94],[4100,1],[5700,.98],[6800,.88],[7800,.72]],
    gears:[3.42,2.23,1.62,1.27,1.03,.86], finalDrive:3.92, radius:.325, efficiency:.89,
    engineBrake:56, turbo:.21, shiftTime:.16, diff:.61,
    grip:1.14, balance:0, brakeBias:.61, lock:39*radians, steeringRate:3.65,
    stiffness:10.3, damping:.66, drag:.63
  }),
  define({
    name:'Riot', description:'Supercharged V8', style:'Give this heavy coupe room to slow down and turn in.',
    drift:'Strong low-end torque breaks rear grip. Countersteer early to manage its inertia.',
    mass:1790, wheelbase:2.83, frontWeight:.55, cgHeight:.55, track:1.64, inertia:3060,
    drive:'RWD', driveFront:0, torque:810, idle:800, redline:6800,
    curve:[[800,.66],[1700,.88],[2800,.98],[3700,1],[5000,.95],[6100,.84],[6800,.71]],
    gears:[2.91,2.01,1.48,1.16,.94,.77], finalDrive:3.36, radius:.35, efficiency:.88,
    engineBrake:86, turbo:0, shiftTime:.205, diff:.58,
    grip:1.10, balance:0, brakeBias:.64, lock:36*radians, steeringRate:2.3,
    stiffness:9.4, damping:.62, drag:.79
  }),
  define({
    name:'Orbit', description:'Twin-turbo wagon', style:'Use the driven front wheels to pull out of a bend under power.',
    drift:'All-wheel drive helps straighten slides. Try a short handbrake entry.',
    mass:1835, wheelbase:2.88, frontWeight:.56, cgHeight:.56, track:1.65, inertia:3210,
    drive:'AWD', driveFront:.42, torque:675, idle:800, redline:7400,
    curve:[[800,.43],[1900,.79],[2900,1],[4700,1],[5900,.92],[6800,.81],[7400,.68]],
    gears:[3.5,2.27,1.65,1.29,1.03,.83], finalDrive:3.63, radius:.342, efficiency:.84,
    engineBrake:72, turbo:.27, shiftTime:.145, diff:.38,
    grip:1.17, balance:0, brakeBias:.65, lock:33*radians, steeringRate:2.65,
    stiffness:9.8, damping:.78, drag:.76
  }),
  define({
    name:'Vesper', description:'Track V10', style:'Carry speed into the apex with precise steering and smooth braking.',
    drift:'High grip and short steering travel leave little room to rescue a wide slide.',
    mass:1265, wheelbase:2.57, frontWeight:.46, cgHeight:.41, track:1.69, inertia:1630,
    drive:'RWD', driveFront:0, torque:555, idle:1050, redline:9250,
    curve:[[1050,.38],[3000,.61],[4900,.80],[6500,.95],[7400,1],[8750,.94],[9250,.86]],
    gears:[3.18,2.27,1.74,1.37,1.13,.97], finalDrive:4.08, radius:.339, efficiency:.91,
    engineBrake:69, turbo:0, shiftTime:.10, diff:.42,
    grip:1.33, balance:0, brakeBias:.59, lock:31*radians, steeringRate:3.8,
    stiffness:13.6, damping:.74, drag:.73
  })
]

// Input tapes recorded with ID 31 on older rulesets retain their original
// engine, tyres and rack. Keep the donor and period specifications explicit.
const legacyZxc=define({...stockProfiles[2],name:'ZXC mobile',description:'High-rev drift V8',
  mass:1345,torque:743,grip:1.235,finalDrive:3.89,wheelbase:2.705,frontWeight:.504,inertia:1980,cgHeight:.445,track:1.75,steeringRate:5.52,
  lock:49*radians,diff:.74,stiffness:10.45,damping:.73,brakeBias:.602,drag:.73,shiftTime:.086,
  idle:980,redline:8760,engineBrake:36,balance:.025,driftPack:true,
  gears:[2.74,1.976,1.54,1.259,1.075,.893],
  curve:[[980,.42],[2200,.68],[3500,.89],[4860,.99],[5780,1],[7280,.92],[8230,.82],[8760,.735]],
  style:'Quick steering, a close-ratio V8 and tall second gear. Leave room for the wide rear track.',
  drift:'Flick in on power. Release the handbrake early and feed in gas to stretch the slide.'})

// First quick-launch tune: old input tapes keep its driver-led rack on both presets.
const zxc2Profile=define({...legacyZxc,torque:900,frontWeight:.465,balance:-.05,diff:.64,driftPack:false,
  rearDriveGrip:1.61,rackTrail:.24,
  curve:[[980,.64],[2200,.85],[3500,.98],[4860,1],[5780,.99],[7280,.92],[8230,.82],[8760,.735]],
  style:'Open the throttle with the wheel straight. The rear slicks put the V8 down hard.',
  drift:'Roll into the power to loosen the tail. Catch it with opposite lock and ease off to regain grip.'})

// These chassis share engine families with the original fleet. Front load,
// flywheel response, gearing, torque delivery and steering stay model-specific.
const specials = {
  Sundial:{wheelbase:2.79,inertia:2250,frontWeight:.508,steeringRate:2.85,lock:34*radians,
    diff:.51,drag:.83,damping:.73,stiffness:11.2,shiftTime:.14,
    style:'Carry a steady arc. The long tail likes an early line through fast corners.',
    drift:'Lift gently to rotate, then balance the rear axle with steady power.'},
  // A broad turbo plateau pulls through second and third without a mid-slide
  // shift. Use the existing flow-aligning rack and limited-slip clutch; neither
  // snaps yaw to the road. Keep the donor-based Classic rules in collection.
  Bingo:{wheelbase:2.49,inertia:1550,frontWeight:.494,steeringRate:4.65,lock:47*radians,
    torque:635,turbo:.103,diff:.66,grip:1.235,brakeBias:.595,drag:.715,shiftTime:.103,
    finalDrive:3.72,engineBrake:45,damping:.72,driftPack:true,redline:8210,
    gears:[3.02,2.06,1.56,1.26,1.12,.85],
    curve:[[850,.47],[1800,.72],[2850,.93],[3920,1],[5440,.995],[6760,.925],[7590,.855],[8210,.72]],
    style:'Keep second through a corner; the broad turbo six pulls hard without an extra shift.',
    drift:'Tap the handbrake on entry, feed in throttle and let the rack unwind as the tail comes back.'},
  Nightclaw:{wheelbase:2.94,inertia:3310,frontWeight:.563,steeringRate:2.62,lock:35*radians,
    diff:.72,stiffness:10.1,drag:.82,shiftTime:.128,engineBrake:103,brakeBias:.639,
    gears:[3.15,2.06,1.51,1.19,.964,.767],
    curve:[[800,.61],[1800,.8],[3000,.93],[4360,1],[5600,.945],[6400,.894],[6800,.812]],
    style:'Unwind the steering as the blower comes in. Use the tall upper gears on straights.',
    drift:'The big rear tyres take a set before breaking loose. Feed in power as the slide settles.'},
  'ZXC mobile':{...zxc2Profile,splitDrift:true,
    drift:'Sport helps catch the tail. Pro leaves the steering in your hands; balance the slide on throttle.'},
  Emberjack:{wheelbase:2.67,inertia:1660,frontWeight:.478,cgHeight:.567,track:1.62,steeringRate:3.15,
    lock:38*radians,diff:.74,damping:.59,stiffness:8.9,brakeBias:.579,drag:.975,shiftTime:.217,
    engineBrake:79,redline:6300,gears:[2.78,1.91,1.47,1.14,.93,.797],
    curve:[[800,.72],[1550,.922],[2950,1],[4600,.93],[5550,.811],[6300,.706]],
    style:'Short shift the open V8 and brake early. The narrow front end rewards a patient turn-in.',
    drift:'Try a throttle kick in second. Catch the tail before the soft springs swing back.'},
  RAMANCHIK:{wheelbase:2.82,frontWeight:.54,cgHeight:.54,track:1.62,inertia:2640,
    drive:'RWD',driveFront:0,idle:720,redline:6450,turbo:0,radius:.336,efficiency:.875,
    curve:[[720,.44],[1700,.72],[2900,.90],[4200,1],[5100,.96],[5900,.90],[6450,.77]],
    gears:[3.47,2.1,1.43,1.09,.86,.70],shiftTime:.19,engineBrake:62,diff:.32,
    balance:-.012,brakeBias:.66,lock:35*radians,steeringRate:2.65,
    stiffness:9.1,damping:.84,drag:.78,
    style:'The long sedan likes a steady line. Ease into the gas and brake before tight city turns.',
    drift:'The rear differential favors smooth exits. Lift early and leave space to unwind.'}
}

const previousProfiles=Object.freeze([...stockProfiles,
  define({...stockProfiles[2],name:'Aurelia',description:'Coachbuilt V8 grand tourer',style:'Brake early and let the long chassis settle before committing to the throttle.',
    drift:'The rear axle slides progressively, but the heavier chassis carries more momentum.',
    mass:1560,wheelbase:2.76,frontWeight:.52,inertia:2110,cgHeight:.48,
    torque:700,idle:780,redline:7300,curve:[[780,.47],[2300,.77],[3900,1],[5200,.96],[6600,.87],[7300,.72]],
    gears:[2.98,2.14,1.58,1.23,1,.82],finalDrive:3.72,grip:1.21,lock:36*radians,steeringRate:3.45,drag:.78}),
  define({...stockProfiles[3],name:'Ione',description:'AWD turbine concept',style:'Use the driven front axle to follow tight openings, then straighten before deploying nitro.',
    drift:'The low centre of mass limits roll, and front drive helps pull the car out of a wide slide.',
    mass:1370,wheelbase:2.76,frontWeight:.46,inertia:1720,cgHeight:.36,
    driveFront:.30,torque:520,idle:1100,redline:9100,curve:[[1100,.36],[2800,.73],[4500,.92],[6800,1],[8200,.96],[9100,.81]],
    gears:[3.29,2.31,1.75,1.40,1.13,.91],finalDrive:3.80,grip:1.28,lock:32*radians,steeringRate:4.20,drag:.65}),
  ...collection.map(({name,description,family,mass,torque,grip,finalDrive,height})=>{
    const donor=stockProfiles[family]
    return define({...donor,name,description,mass,torque,grip,finalDrive,
      inertia:Math.round(donor.inertia*mass/donor.mass),cgHeight:height*.37,
      drag:Math.round((.34+.3*height)*100)/100,...specials[name]})
  })
])

// Keep the factory engine peaks, mass, gears, contact geometry and brake
// system. A mild low/mid-range fill gives a small engine more help coming
// onto cam/boost than a torque-rich V8; a quicker shift reduces dead time.
// AWD already uses both contact patches. RWD gets slightly more driven
// footprint under straight-line power, not a blanket grip/steering increase.
function roadResponse(car){
  const reserve=Math.min(1,Math.max(0,(.58-car.torque/car.mass)/.38))
  const fill=.18+.14*reserve
  const curve=car.curve.map(([rpm,torque])=>{
    const low=Math.min(1,Math.max(0,(.69-rpm/car.redline)/.29))
    return [rpm,torque+(1-torque)*fill*low]
  })
  return define({...car,curve,
    launchBite:car.drive==='AWD'?.025:.035+.035*(1-reserve),
    efficiency:car.efficiency*(1.021+.019*reserve),turbo:car.turbo*(.86-.10*reserve),
    shiftTime:car.shiftTime*(.87-.09*reserve)})
}
// The point of comparison, not another recipient of the launch adjustment.
export const profiles=Object.freeze(previousProfiles.map((car,id)=>id===31?car:roadResponse(car)))

// The taxi's Race engine is a complete powertrain swap, not an arcade
// multiplier on the stock sedan. Keep its long wheelbase and yaw inertia.
// Earlier saved input runs select the original equivalent 18% upgrade.
const taxiRaceBase=define({...profiles[ramanchikId],
  torque:830,idle:950,redline:8210,turbo:.095,engineBrake:50,shiftTime:.115,
  curve:[[950,.54],[1800,.75],[3000,.94],[4350,1],[5650,.994],[6900,.94],[7800,.84],[8210,.74]],
  gears:[2.98,2.13,1.58,1.22,1.02,.85],finalDrive:3.58,
  grip:1.245,frontWeight:.50,balance:-.13,diff:.56,lock:42*radians,steeringRate:4.7,
  rearDriveGrip:1.39,rackTrail:.24,splitDrift:true,stiffness:10.1,damping:.79,brakeBias:.625
})


// Old verified input tapes and suspended drives can explicitly request their
// original mechanics. This immutable slot is not selectable in the showroom.
const legacySkyfin=define({...stockProfiles[1],name:'Skyfin',description:'Ladder-wing street tuner',
  mass:1190,wheelbase:2.49,inertia:1485,frontWeight:.52,cgHeight:.4958,steeringRate:3.88,lock:42*radians,
  torque:520,turbo:.163,diff:.68,grip:1.18,brakeBias:.59,drag:.81,shiftTime:.143,finalDrive:4.15,
  gears:[3.32,2.14,1.56,1.24,1,.82],
  curve:[[850,.37],[1850,.55],[3100,.97],[4400,1],[5900,.92],[7100,.86],[7800,.72]],
  style:'Keep the turbo lit with short bursts between corners. The short wheelbase turns in quickly.',
  drift:'Catch the initial slide with a small correction. Lift a little before linking the other way.'})

// Integer offsets relative to each car's Street setup. Units are percentage
// points for fractions, degrees for lock and percent for ratios / frequency.
export const tuningRanges = Object.freeze({
  balance:8, brakeBias:8, diff:25, lock:8, finalDrive:12, stiffness:18, damping:14
})
const keys = Object.keys(tuningRanges)
export const tuningPresets = Object.freeze({
  street: Object.freeze({balance:0, brakeBias:0, diff:0, lock:0, finalDrive:0, stiffness:0, damping:0}),
  drift: Object.freeze({balance:5, brakeBias:2, diff:21, lock:7, finalDrive:8, stiffness:-4, damping:-5}),
  grip: Object.freeze({balance:-1, brakeBias:1, diff:-12, lock:-2, finalDrive:3, stiffness:12, damping:6}),
  highway: Object.freeze({balance:-3, brakeBias:3, diff:-8, lock:-5, finalDrive:-10, stiffness:-9, damping:4})
})
// A ZXC-exclusive garage choice, not a global handling mode or a set of offsets.
export const ZXC_RAW_PRESET='zxc-raw'
const street = Object.freeze({version:TUNING_VERSION, preset:'street'})
const record = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key)

// Validate at the save boundary, never on a simulation tick. The optional
// custom slot survives a switch back and forth between named presets.
export function validateTuning(value,variant) {
  if (!record(value) || !has(value,'version') || (value.version !== 1 && value.version !== TUNING_VERSION) ||
      !has(value,'preset') || typeof value.preset !== 'string') return null
  const {version,preset} = value
  const custom=has(value,'custom'), parts=version===2&&has(value,'parts'), advanced=version===2&&has(value,'advanced')
  if(preset===ZXC_RAW_PRESET){
    if(version!==2||(variant!==undefined&&variant!==31))return null
  }else if (preset === 'custom' ? !custom : !has(tuningPresets,preset)) return null
  if (Object.keys(value).length !== 2+Number(custom)+Number(parts)+Number(advanced)) return null
  const result={version,preset}
  if(custom){
    const offsets=value.custom
    if (!record(offsets) || Object.keys(offsets).length !== keys.length) return null
    for (const key of keys){
      if (!has(offsets,key) || !Number.isInteger(offsets[key]) || Math.abs(offsets[key])>tuningRanges[key])return null
    }
    result.custom=Object.freeze({...offsets})
  }
  if(parts){
    const checked=validateUpgradeParts(value.parts)
    if(!checked)return null
    if(Object.keys(checked).length)result.parts=checked
  }
  if(advanced){
    const checked=validateAdvancedSettings(value.advanced)
    if(!checked)return null
    if(Object.keys(checked).length)result.advanced=checked
  }
  return Object.freeze(result)
}

export function selectPreset(tuning, preset) {
  const prior = validateTuning(tuning) ?? street
  const value = {...prior, version:preset===ZXC_RAW_PRESET?2:prior.version, preset}
  if (preset === 'custom' && !prior.custom) value.custom = tuningPresets[prior.preset]??tuningPresets.street
  return validateTuning(value)
}

export function tuneCustom(tuning, changes) {
  const prior = validateTuning(tuning) ?? street
  const base = tuningPresets[prior.preset] ?? prior.custom ?? tuningPresets.street
  return validateTuning({...prior, preset:'custom', custom:{...base, ...changes}})
}

// Keep legacy tunes on their exact wire format until a v2-only control is
// used. The optional custom slot, hardware and dial settings are independent.
function tuneOptions(tuning,slot,changes){
  const prior=validateTuning(tuning)??street
  if(!record(changes))return null
  return validateTuning({...prior,version:TUNING_VERSION,[slot]:{...prior[slot],...changes}})
}
export const tuneParts=(tuning,changes)=>tuneOptions(tuning,'parts',changes)
export const tuneAdvanced=(tuning,changes)=>tuneOptions(tuning,'advanced',changes)

export function getSetup(variant, tuning, legacyBingo=false, legacyZxcTune=legacyBingo,zxc2=false,legacyFleet=false,legacyTaxiTune=false) {
  const fleet=legacyFleet?previousProfiles:profiles
  const base = legacyBingo&&variant===bingoId?legacySkyfin:
    legacyZxcTune&&variant===31?legacyZxc:zxc2&&variant===31?zxc2Profile:Number.isInteger(variant) && fleet[variant] || fleet[0]
  const valid = validateTuning(tuning,variant)
  if (!valid) return base
  // Raw is the original stock ZXC2 build, including its caster and clutch.
  // Park optional workshop parts/dials rather than deleting them or adding
  // their forces to the historical setup. Older input generations win.
  if(valid.preset===ZXC_RAW_PRESET)return variant===31&&!legacyZxcTune&&!zxc2&&!legacyFleet?zxc2Profile:base
  const equipped=variant===ramanchikId&&valid.parts?.engine===3&&!legacyFleet&&!legacyTaxiTune?taxiRaceBase:base
  let setup=equipped
  if(valid.preset!=='street'){
    const offsets = tuningPresets[valid.preset] ?? valid.custom
    setup=Object.freeze({...equipped,
      balance:equipped.balance + offsets.balance/100,
      brakeBias:equipped.brakeBias + offsets.brakeBias/100,
      diff:equipped.diff + offsets.diff/100,
      lock:equipped.lock + offsets.lock*radians,
      finalDrive:equipped.finalDrive * (1 + offsets.finalDrive/100),
      stiffness:equipped.stiffness * (1 + offsets.stiffness/100),
      damping:equipped.damping + offsets.damping/100
    })
  }
  if(valid.parts){
    setup=applyUpgradeParts(setup,valid.parts)
    // Wider rear drift tyres on the swapped taxi keep its heavy rear axle
    // progressive under power. Other compounds and cars retain their ratios.
    if(equipped===taxiRaceBase&&valid.parts.compound==='drift')
      setup=Object.freeze({...setup,compoundRear:.96})
    // On the ZXC the manual Pro rack lets the front axle fully load up.
    // Staggering the compounds and moving the balance forward can then
    // multiply the front/rear lateral peaks past a catchable breakaway.
    // Compress only the excess ratio. Keep the rear tyre's chosen grip and
    // leave the front's light-load turn-in and longitudinal force intact.
    if(setup.splitDrift&&setup.compoundRear<setup.compoundFront){
      const ratio=(1+setup.balance)*setup.compoundFront/((1-setup.balance)*setup.compoundRear)
      const excess=ratio-.97 // onset of roll-off near neutral axle balance
      if(excess>0){
        const peak=.97+excess/(1+excess/.11) // approaches 1.08; remains tuneable
        setup=Object.freeze({...setup,proFrontFalloff:1-peak/ratio})
      }
    }
  }
  return valid.advanced?applyAdvancedSettings(setup,valid.advanced):setup
}
