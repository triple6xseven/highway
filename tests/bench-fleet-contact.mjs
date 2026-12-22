// node tests/bench-fleet-contact.mjs /path/to/previous-main
// No time scaling or pre-seeded skids: accelerate to 135 km/h, steer across
// both axles and brake. Compare complete physics states against that checkout.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const root=process.argv[2];assert.ok(root,'supply an archive checkout')
const dt=1/120
async function api(path){
  const at=s=>import(pathToFileURL(resolve(path,'src',s+'.js')))
  const [chassis,tyres,weather,versions,{City},{configureDrive}]=await Promise.all(['physics/profiles','physics/vehicle','conditions','physics/version','city/drive','physics/session'].map(at))
  return {...chassis,...tyres,...weather,City,configureDrive,version:versions.ruleset}
}
const pair=await Promise.all([root,'.'].map(api)),out=[],byTune=new Map()
function loadout(x,compound){
  return x.tuneAdvanced(x.tuneParts(x.selectPreset(null,'street'),
    {compound,engine:2,gearbox:2,brakes:1,suspension:1,weight:1}),{gear2:3,rearResponse:-4,rackSpeed:6})
}
const range=a=>Object.fromEntries(['min','median','max'].map((k,i)=>[k,+a.toSorted((x,y)=>x-y)[[0,(a.length-1)>>1,a.length-1][i]].toFixed(3)]))
let ticks=0,comparisons=0
for(const preset of ['sport','pro'])for(const sky of ['clear','rain'])for(const compound of ['grip','drift','drag']){
  const rows=[]
  for(let id=0;id<pair[1].profiles.length;id++){
    const sides=pair.map(x=>{
      const tune=loadout(x,compound)
      const ride={player:{variant:id}},weather={time:0,surface:{grip:1}}
      assert.ok(x.configureDrive(ride,preset,tune,{},pair[0].version))
      const setup=ride.setup,car=ride.player
      x.setWeather(weather,sky)
      return {setup,car,road:{preset,version:pair[0].version,grip:weather.surface.grip}}
    })
    let start=0,launch=0,last=0,peakSlip=0,peakLateralTransfer=0,peakBrakeFront=0
    for(let i=1;i<=3200;i++){
      const n=start?i-start:0
      const cmd=n===0?{throttle:1}:n<=48?{throttle:.45,steer:.42}:n<=96?{throttle:.3,steer:-.36}:n<=150?{throttle:.16,steer:.1}:{brake:1}
      for(let j=0;j<2;j++){const {car,setup,road}=sides[j];pair[j].stepVehicle(car,dt,cmd,setup,road)}
      ticks++;const {car:p}=sides[1],d=p.dynamics
      if(i%30===0||n===1||n===151||i===3200||n>150&&p.v===0){
        assert.deepEqual(p,sides[0].car,`${id} ${compound} ${sky} ${preset} @${i}`);comparisons++
        assert.ok(Number.isFinite(p.v+p.slip+p.roll+d.frontLoad+d.rearLoad+d.transfer))
      }
      if(!launch&&p.v*3.6>=100)launch=i*dt
      if(!start&&p.v*3.6>=135)start=i
      if(n>0&&n<=150){peakSlip=Math.max(peakSlip,Math.abs(p.slip));peakLateralTransfer=Math.max(peakLateralTransfer,Math.abs(d.transfer)/(d.frontLoad+d.rearLoad))}
      if(n===150)last=p.s
      if(n>150){peakBrakeFront=Math.max(peakBrakeFront,d.frontLoad/(d.frontLoad+d.rearLoad));if(p.v===0){assert.ok(last>0&&p.s>last);last=p.s-last;break}}
      assert.ok(i<3200,'run did not complete '+id+'/'+compound+'/'+sky+'/'+preset)
    }
    assert.ok(launch>0&&start&&peakLateralTransfer>0&&peakBrakeFront>sides[1].setup.frontWeight)
    rows.push({launch,peakSlip:peakSlip*180/Math.PI,peakLateralTransfer,peakBrakeFront,stop:last})
  }
  byTune.set(preset+'/'+sky+'/'+compound,rows)
  out.push({preset,sky,compound,launch100:range(rows.map(r=>r.launch)),peakTurnDeg:range(rows.map(r=>r.peakSlip)),peakLateralTransfer:range(rows.map(r=>r.peakLateralTransfer)),frontShareHardBrake:range(rows.map(r=>r.peakBrakeFront))})
}
// Production City entry, not injected wheel state or a reference-stat card.
let cities=0,cityComparisons=0
for(const preset of ['sport','pro'])for(const sky of ['clear','rain'])for(const compound of ['grip','drift','drag'])for(const id of [1,3,31]){
  const games=pair.map(x=>{
    const tune=loadout(x,compound),game=new x.City(8274,id,preset,tune)
    if(x.version!==pair[0].version){
      assert.ok(x.configureDrive(game,preset,tune,{},pair[0].version))
      game.surface.free=true
    }
    assert.ok(game.travel('drift',0,{x:-480,z:220,azimuth:0}))
    x.setWeather(game,sky)
    return game
  })
  let moving=0,maxSpeed=0
  for(let i=1;i<=1800;i++){
    const n=moving?i-moving:0,cmd=n===0?{throttle:1}:n<=36?{throttle:.4,steer:.3}:n<=72?{throttle:.4,steer:-.26}:{brake:1}
    for(const g of games)g.step(dt,cmd)
    const p=games[1].player;maxSpeed=Math.max(maxSpeed,p.v)
    if(i%30===0||n===1||n===73||n>73&&p.v===0){
      assert.deepEqual(p,games[0].player,'City '+[id,sky,preset,compound,i]);cityComparisons++
    }
    assert.ok(games.every(g=>g.hits===0&&g.player.alive&&!g.player.airborne))
    if(!moving&&p.v>=100/3.6)moving=i
    // Holding the City brake at rest selects reverse; stop at walking speed.
    if(n>73&&Math.abs(p.v)<.28)break
    assert.ok(i<1800,'unfinished City drive')
  }
  assert.ok(moving&&maxSpeed>=100/3.6);cities++
}
let dragQuicker=0,rainSlower=0
for(const preset of ['sport','pro'])for(const id of pair[1].profiles.keys()){
  for(const sky of ['clear','rain'])if(byTune.get(preset+'/'+sky+'/drag')[id].launch<byTune.get(preset+'/'+sky+'/grip')[id].launch)dragQuicker++
  for(const compound of ['grip','drift','drag'])if(byTune.get(preset+'/rain/'+compound)[id].launch>byTune.get(preset+'/clear/'+compound)[id].launch)rainSlower++
}
console.log(JSON.stringify({scenarios:out.length*pair[1].profiles.length,matchingTicksSampled:comparisons,totalPairedTicks:ticks,
  cityEntryScenarios:cities,cityMatchingSamples:cityComparisons,dragQuickerThanGrip:dragQuicker,rainSlowerThanDry:rainSlower,out},null,2))
