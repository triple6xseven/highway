// Install and calibrate at setup creation, never on a physics tick. Saved
// values are part IDs and integer offsets, not arbitrary forces or ratios.
const freeze=Object.freeze
const choice=(value,label,description)=>freeze({value,label,description})
const slot=(key,label,description,options)=>freeze({key,label,description,options:freeze(options)})
const stages=(stock,one,two,three)=>[stock,one,two,three].map(([label,description],value)=>choice(value,label,description))
const factory=['Factory','Retain this car’s original equipment.']
export const upgradeSlots=freeze([
  slot('compound','Tyre compound','Choose how the tyres divide grip between acceleration and cornering.',[
    choice('street','Factory','Retain the original tyres specified for this car.'),
    choice('sport','Sport road','A modest increase in braking, traction and cornering grip.'),
    choice('grip','Track grip','Highest cornering grip; stronger lateral bite makes the tail harder to loosen.'),
    choice('drift','Drift','Front bite and a lower rear cornering peak make rotation easier at the expense of stability.'),
    choice('drag','Drag radial','Strongest straight-line traction, but less side grip on both axles.')]),
  slot('engine','Engine','More torque across the power band; too much throttle can spin the driven tyres.',stages(factory,
    ['ECU tune','Increase engine output by 5%.'],['Sport engine','Increase engine output by 11%.'],['Race engine','Increase engine output by 18%.'])),
  slot('gearbox','Transmission','Reduce the torque interruption during upshifts and keep more power at the wheels.',stages(factory,
    ['Street clutch','Slightly quicker gear changes.'],['Sport gearbox','Shorter shifts and lower driveline losses.'],['Race gearbox','Quickest shifts; does not change the ratios you dial in.'])),
  slot('brakes','Brake kit','More braking torque per unit of pedal travel. Full stops still depend on tyre grip.',stages(factory,
    ['Road pads','8% more hydraulic braking authority.'],['Sport calipers','17% more hydraulic braking authority.'],['Race brakes','28% more braking authority; use a lighter pedal to trail-brake.'])),
  slot('suspension','Suspension','Stiffer, lower setups reduce roll and pitch; softer springs absorb rough surfaces better.',stages(factory,
    ['Road springs','Small increase in spring frequency and damping.'],['Sport coilovers','Firmer support and a lower centre of gravity.'],['Race coilovers','Firmest damping and the lowest centre of gravity.'])),
  slot('weight','Weight reduction','Remove mass and yaw inertia so the car accelerates and changes direction more readily.',stages(factory,
    ['Light trim','3% less mass and yaw inertia.'],['Sport lightening','7% less mass and yaw inertia.'],['Race lightening','11% less mass and yaw inertia.']))
])

const dial=(key,label,description,range,group)=>freeze({key,label,description,group,min:-range,max:range,step:1,unit:'%'})
export const advancedControls=freeze([
  dial('frontResponse','Front tyre response','Higher lateral stiffness builds front cornering force at a smaller slip angle; peak compound grip is unchanged.',15,'response'),
  dial('rearResponse','Rear tyre response','Higher lateral stiffness builds rear cornering force at a smaller slip angle; it does not add straight-line traction.',15,'response'),
  dial('rackSpeed','Steering rack rate','Adjust how quickly the wheels reach the requested steering angle, not their maximum lock.',20,'response'),
  dial('brakePressure','Brake pressure','Change service-brake effort for a given pedal input. The handbrake stays independent.',20,'response'),
  ...Array.from({length:6},(_,i)=>dial('gear'+(i+1),'Gear '+(i+1)+' ratio','Positive shortens this gear for more wheel torque; negative extends its speed range.',5,'gears'))
])

const empty=freeze({}),own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key)
const ids=Object.fromEntries(upgradeSlots.map(s=>[s.key,new Set(s.options.map(o=>o.value))]))
const ranges=Object.fromEntries(advancedControls.map(c=>[c.key,c.max]))
const checkedParts=new WeakSet([empty]),checkedDials=new WeakSet([empty])
function readSparse(raw,limits,valid,stock,cache){
  if(raw===null||typeof raw!=='object'||Object.getPrototypeOf(raw)!==Object.prototype)return null
  if(cache.has(raw))return raw
  const out={}
  for(const key of Reflect.ownKeys(raw)){
    if(typeof key!=='string'||!own(limits,key))return null
    const prop=Object.getOwnPropertyDescriptor(raw,key)
    if(!prop.enumerable||!own(prop,'value')||!valid(limits[key],prop.value))return null
    if(!stock(key,prop.value))out[key]=prop.value
  }
  if(!Object.keys(out).length)return empty
  cache.add(freeze(out));return out
}
export const validateUpgradeParts=raw=>readSparse(raw,ids,(options,v)=>options.has(v),(key,v)=>key==='compound'?v==='street':v===0,checkedParts)
export const validateAdvancedSettings=raw=>readSparse(raw,ranges,(limit,v)=>Number.isInteger(v)&&Math.abs(v)<=limit,(_,v)=>v===0,checkedDials)

// Peak mechanical horsepower can fall inside a segment of the torque curve,
// not necessarily on a published RPM knot. Used by stock and modified cars.
export function horsepower({torque,curve}){
  let peak=0
  for(let i=1;i<curve.length;i++){
    const [a,u]=curve[i-1],[b,v]=curve[i],slope=(v-u)/(b-a)
    const rpm=slope<0?Math.max(a,Math.min(b,(a-u/slope)/2)):b
    peak=Math.max(peak,rpm*(u+slope*(rpm-a)))
  }
  return Math.round(peak*torque*Math.PI/30/745.699872)
}

// [longitudinal ceiling, front lateral ceiling, rear lateral ceiling]. These
// scale the existing tyre/axle model; none acts directly on yaw or speed.
const compounds={sport:[1.055,1.055,1.055],grip:[1.07,1.17,1.17],
  drift:[.98,1.04,.83],drag:[1.26,.78,.80]}
const power=[1,1.05,1.11,1.18],shifts=[1,.88,.72,.56],efficiency=[1,1.008,1.018,1.031]
const pressure=[1,1.08,1.17,1.28],spring=[1,1.04,1.09,1.14],damping=[1,1.025,1.055,1.085],height=[1,.988,.972,.952]
const weight=[1,.97,.93,.89]
export function applyUpgradeParts(base,raw){
  const parts=validateUpgradeParts(raw)
  if(!parts||parts===empty)return base
  const out={...base}
  if(parts.compound)[out.compoundLong,out.compoundFront,out.compoundRear]=compounds[parts.compound]
  if(parts.engine){out.torque*=power[parts.engine];out.hp=horsepower(out)}
  if(parts.gearbox){out.shiftTime*=shifts[parts.gearbox];out.efficiency=Math.min(.99,out.efficiency*efficiency[parts.gearbox])}
  if(parts.brakes)out.brakeGain=pressure[parts.brakes]
  if(parts.suspension){out.stiffness*=spring[parts.suspension];out.damping*=damping[parts.suspension];out.cgHeight*=height[parts.suspension]}
  if(parts.weight){out.mass*=weight[parts.weight];out.inertia*=weight[parts.weight]}
  return freeze(out)
}
export function applyAdvancedSettings(base,raw){
  const tune=validateAdvancedSettings(raw)
  if(!tune||tune===empty)return base
  const out={...base}
  if(tune.frontResponse)out.frontTireRate=1+tune.frontResponse/100
  if(tune.rearResponse)out.rearTireRate=1+tune.rearResponse/100
  if(tune.rackSpeed)out.steeringRate*=1+tune.rackSpeed/100
  if(tune.brakePressure)out.brakeGain=(base.brakeGain??1)*(1+tune.brakePressure/100)
  if(Object.keys(tune).some(key=>key.startsWith('gear'))){
    out.gears=freeze(base.gears.map((ratio,i)=>ratio*(1+(tune['gear'+(i+1)]??0)/100)))
  }
  return freeze(out)
}
