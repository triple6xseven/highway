// node tests/bench-zxc-driver.mjs [checkout=.] [optional-reference-checkout]
// Measured simulation time, never wall-clock time or a power/weight estimate.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const zxc=31,deg=180/Math.PI
const pedal=Object.freeze({throttle:1,boost:true,nitro:false}) // Classic calls the gas button "boost".
export async function driverBench(root='.',passIndex=0){
  const load=name=>import(pathToFileURL(resolve(root,'src',name+'.js')).href)
  const [{Arcade},{City},{Drift},{activatePass,passCommand,startPass,stepPass},{chooseDrive},
    {stepSeconds:dt},{setWeather},{measureCar},{profiles}]=await Promise.all(
    ['arcade','city/drive','drift','touge-run','physics/session','physics/version','conditions','physics/bench','physics/profiles'].map(load))
  function entry(mode,preset,id,cityZ=220,tuning=null){
    let game
    if(mode==='city'){
      game=new City(8274,id,preset,tuning)
      assert(game.travel('drift',0,{x:-480,z:cityZ,azimuth:0}))
    }else if(mode==='highway'){
      game=new Arcade(8274,id)
      assert(chooseDrive(game,preset))
    }else{
      game=new Drift(668,id)
      assert(startPass(game,'practice',1,{index:passIndex,preset}))
    }
    setWeather(game,'clear')
    return game
  }
  function tick(game,input){
    if(game.pass){
      assert(activatePass(game,input))
      game.step(dt,passCommand(game,input))
      stepPass(game)
    }else game.step(dt,input)
  }
  function accelerate(game,target){
    const p=game.player
    assert.equal(p.v,0);assert.equal(p.vx,0);assert.equal(p.nitro,0)
    let n=0
    while(p.v<target&&n<1800){
      tick(game,pedal);n++
      assert.equal(p.nitro,0);assert(!p.airborne&&p.alive&&!game.hits)
    }
    assert.ok(p.v>=target)
    return n*dt
  }
  const launch=(mode,preset,id=zxc)=>accelerate(entry(mode,preset,id),100/3.6)
  function slide(preset='sport',catchInput=-.7,sign=1,id=zxc){
    const game=entry('city',preset,id,205),p=game.player
    // Identical approach speed is earned under full throttle. Never seed the
    // slip, wheels, pose or scoring state; measure the angle of the real car.
    accelerate(game,19)
    let peak=0,useful=0,maxDelta=0,unexpectedLock=0,previous=p.slip,fork=-1,catchAngle
    for(let i=0;i<420;i++){
      const t=i*dt
      // Fork the input, not the car: the driver sees the same first 17-degree
      // slide in every pass and can catch it or keep pushing into the bend.
      if(fork<0&&p.slip*sign>.30)fork=i
      const steering=fork<0?1:i-fork<54?catchInput:0
      tick(game,{steer:sign*steering,throttle:fork<0?.58:.25,
        handbrake:+(fork<0&&t>.12&&t<.29),nitro:false})
      // City reports slip relative to world-space direction of travel.
      const physical=Math.atan2(Math.sin(p.azimuth-Math.atan2(p.mx,-p.mz)),
        Math.cos(p.azimuth-Math.atan2(p.mx,-p.mz)))
      assert(Math.abs(physical-p.slip)<1e-10)
      assert(p.alive&&!p.airborne&&!p.nitro&&!game.hits)
      const angle=Math.abs(physical*deg)
      peak=Math.max(peak,angle)
      if(angle>=10&&angle<=65)useful++
      const change=physical-previous
      maxDelta=Math.max(maxDelta,Math.abs(Math.atan2(Math.sin(change),Math.cos(change)))*deg)
      previous=physical
      if(steering>0)unexpectedLock=Math.max(unexpectedLock,-p.steer*sign)
      if(i===fork+53&&fork>=0)catchAngle=physical*deg*sign
    }
    assert(fork>=0&&Number.isFinite(catchAngle),'must break rear traction under the driver’s controls')
    return {entrySeconds:fork*dt,peakDeg:peak,heldSeconds:useful*dt,maxStepDeg:maxDelta,
      opposingRack:unexpectedLock,catchAngle,endDeg:Math.abs(p.slip)*deg,endKmh:p.v*3.6,x:p.x,z:p.z}
  }
  // Full gas and a short e-brake flick: catch a power slide using actual
  // steering, then let the rack and tyre loads settle on a clear Temple street.
  function powerSlide(preset='pro',flick=true,sign=1,tuning=null,catchAt=0){
    const game=entry('city',preset,zxc,190,tuning),p=game.player
    accelerate(game,17)
    let held=0,peak=0,arc=0,catchAngle,catching=false,recovered=false
    for(let i=0;i<420;i++){
      const t=i*dt
      // A driver-led catch reacts to the measured tail angle rather than
      // holding into the corner until a fixed time in every tyre setup.
      if(catchAt&&p.slip*deg*sign>=catchAt)catching=true
      if(catching&&p.slip*deg*sign<6)recovered=true
      const steer=catchAt?(recovered?0:catching?-.56:.7):t<1.4?.7:t<2?-.48:0
      const throttle=catchAt?(recovered?.52:catching?.33:1):t<1.4?1:t<2?.36:.48
      tick(game,{throttle,steer:sign*steer,handbrake:+(flick&&!catching&&t>.12&&t<.29),nitro:false})
      assert(!p.airborne&&p.nitro===0)
      const angle=Math.abs(p.slip)*deg
      if(t<1.4){
        if(angle>=8&&angle<65)held++
        arc+=Math.abs(p.dynamics.yawRate)*dt*deg
      }
      peak=Math.max(peak,angle)
      if(i===239)catchAngle=p.slip*deg*sign
    }
    return {heldSeconds:held*dt,peakDeg:peak,arcDeg:arc,catchAngle,endDeg:Math.abs(p.slip)*deg,endKmh:p.v*3.6,hits:game.hits}
  }
  function passTurn(preset){
    const game=entry('pass',preset,zxc),p=game.player
    accelerate(game,16)
    let peak=0
    for(let i=0;i<117;i++){
      const t=i*dt
      tick(game,{throttle:t<.4?.7:.4,steer:t<.4?.7:t<.73?-.35:0,handbrake:+(t>.09&&t<.25)})
      const angle=Math.abs(p.slip)*deg
      peak=Math.max(peak,angle)
    }
    return {peakDeg:peak,endDeg:Math.abs(p.slip)*deg,hits:game.hits,ticks:game.pass.ticks}
  }
  // Development-only cross-revision check: actual mode steps, non-constant
  // steering/pedals and sampled trajectories, not deep equality of setup data.
  function trace(id){
    const samples=[]
    for(const mode of ['highway','city','pass']){
      const game=entry(mode,'sport',id),p=game.player
      for(let i=0;i<600;i++){
        tick(game,{throttle:i<360?1:.56,steer:i<240?0:.28*Math.sin((i-240)/54),
          handbrake:+(i>=305&&i<341),nitro:false})
        if((i+1)%24===0)samples.push([p.s,p.x,p.z??null,p.v,p.vx,p.slip,p.yaw,p.azimuth??null,p.gear,p.rpm])
      }
    }
    return samples
  }
  return {launch,slide,powerSlide,passTurn,trace,count:profiles.length,garage:()=>measureCar(zxc)}
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const current=await driverBench(process.argv[2]||'.')
  const result={dryStreet:current.garage(),secondsTo100:{},citySlide:{}}
  for(const mode of ['city','highway','pass']){
    result.secondsTo100[mode]={}
    for(const preset of mode==='highway'?['sport','pro','classic']:['sport','pro']){
      result.secondsTo100[mode][preset]=current.launch(mode,preset)
    }
  }
  for(const preset of ['sport','pro'])result.citySlide[preset]={countersteer:current.slide(preset),heldTurn:current.slide(preset,.8),
    fullGas:current.powerSlide(preset),withoutHandbrake:current.powerSlide(preset,false),mountain:current.passTurn(preset)}
  if(process.argv[3]){
    const before=await driverBench(process.argv[3]);let unchanged=0
    assert.equal(current.count,before.count)
    for(let id=0;id<current.count;id++){
      if(id===zxc)continue
      assert.deepEqual(current.trace(id),before.trace(id),'other garage slot '+id+' changed')
      unchanged++
    }
    result.otherSlotsWithIdenticalTraces=unchanged
  }
  console.log(JSON.stringify(result,null,2))
}
