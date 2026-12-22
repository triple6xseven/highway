// node tests/bench-tyre-compounds.mjs [checkout=.]
// Compare on the same Kaido chassis. Tyre force rig holds axle load and
// slip velocity steady; acceleration and stopping distances use the complete
// fixed-step vehicle, including weight transfer, ABS, gearbox and aero.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export async function tyreBench(root='.'){
  const load=n=>import(pathToFileURL(resolve(root,'src/physics',n+'.js')).href)
  const [{getSetup,tuneParts,tuneAdvanced,tuneCustom},{initVehicle,stepVehicle},{tire},{loadAxles},{stepSeconds:dt}]=
    await Promise.all(['profiles','vehicle','tires','suspension','version'].map(load))
  const road={preset:'sport',grip:1},gas={throttle:1},variant=1
  const get=(parts,advanced,custom)=>{
    let tune
    if(custom)tune=tuneCustom(null,custom)
    if(parts)tune=tuneParts(tune,parts)
    if(advanced)tune=tuneAdvanced(tune,advanced)
    if((parts||advanced||custom)&&!tune)throw Error('tuning was rejected')
    return getSetup(variant,tune)
  }
  function roadTest(parts,advanced,custom,brake=.55){
    const setup=get(parts,advanced,custom),p=initVehicle({})
    let i=0,shifts=0,roll=0,firstUpshiftKmh=null
    while(p.v<100/3.6&&i<1800){
      stepVehicle(p,dt,gas,setup,road);if(p.shift>0){
        shifts++;firstUpshiftKmh??=p.v*3.6
      }
      i++
    }
    if(i===1800)throw Error('launch did not finish')
    const ticks=i
    // Independent rolling stop: every brake combination starts at exactly
    // 100 km/h with the same initial wheel state, not the next launch tick.
    const braking=initVehicle({v:100/3.6}),from=braking.s
    i=0
    while(braking.v>0&&i++<2400)stepVehicle(braking,dt,{brake},setup,road)
    if(braking.v!==0)throw Error('vehicle did not stop')
    const stop=braking.s-from
    const corner=initVehicle({v:20})
    const rackTest=initVehicle({v:8})
    stepVehicle(rackTest,dt,{steer:1},setup,road)
    const high=initVehicle({v:40})
    for(let n=0;n<240;n++)stepVehicle(high,dt,gas,setup,road)
    for(i=0;i<80;i++){
      stepVehicle(corner,dt,{throttle:.4,steer:i<45?.62:-.25},setup,road)
      roll=Math.max(roll,Math.abs(corner.roll))
    }
    return {launch:ticks*dt,stop,firstUpshiftKmh,shifting:shifts*dt,peakRoll:roll,initialRack:rackTest.dynamics.wheelAngle,passingKmh:high.v*3.6,slip:corner.slip,yaw:corner.yaw}
  }
  function rig(parts,advanced,custom){
    const setup=get(parts,advanced,custom)
    return [true,false].map(front=>[.02,.08,.2,.4].map(alpha=>{
      const p=initVehicle({v:20}),d=p.dynamics
      loadAxles(p,d,setup,road,dt)
      // Repeated samples integrate tread relaxation; no force or slip state
      // is pre-filled. The imposed wheel-centre speed is the same in all runs.
      for(let i=0;i<120;i++)tire(d,p,setup,road,front,20,20*Math.tan(alpha),dt)
      return -(front?d.frontFy:d.rearFy)
    }))
  }
  return {roadTest,rig}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const b=await tyreBench(process.argv[2]||'.')
  const rows={}
  for(const compound of ['street','sport','grip','drift','drag']){
    const parts={compound}
    rows[compound]={...b.roadTest(parts),cornerForceN:b.rig(parts)}
  }
  console.log(JSON.stringify(rows,null,2))
}
