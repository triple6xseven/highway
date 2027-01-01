import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const [pin,out]=process.argv.slice(2)
const load=n=>import(pathToFileURL(join(resolve(pin),'src',n+'.js')).href)
const [{City},{setWeather},{chunkIndex},{street,districtName,mapDistrict},{heliosPools}]=await Promise.all(['city/drive','conditions','city/blocks','city/atlas','city/helios-pools'].map(load))
const allowed=new Set([126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,148,149,150,151,154,162,163,164,165,167,168,169,170,171,180,182,183,185,186,187,188,189,190,205])
const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=p.dynamics
assert(p.x===0&&p.z===127&&p.azimuth===0&&p.s===0)
let owners=[chunkIndex(p.x,p.z)],first205=0,road205=0,recovery205=0,phase='sw',rows=[],oldRefusal=0,cached
for(let i=0;i<6000;i++){
 const halo=new Set()
 for(const dx of [-9,9])for(const dz of [-9,9])halo.add(chunkIndex(p.x+dx,p.z+dz))
 assert([...halo].every(x=>allowed.has(x)),'unexpected unsupported footprint')
 if(!oldRefusal&&halo.has(205))oldRefusal=i+1
 assert(!p.airborne&&!p.ridge)
 if(p.z>229)phase='road'
 const guide=phase==='sw'?-3*Math.PI/4:Math.atan2(-217-p.x,-(242-p.z))
 const angle=Math.atan2(Math.sin(guide-p.azimuth),Math.cos(guide-p.azimuth))
 const control=angle*1.35-d.yawRate*.1
 const steer=Math.abs(control)<.06?0:Math.sign(control)
 const v=Math.hypot(p.mx,p.mz),target=phase==='road'?9:Math.abs(angle)>.25?8:22
 const command={steer,throttle:v<target?0.4:0,brake:v>target+.65?0.4:0,handbrake:0,nitro:false}
 g.step(1/120,command)
 const at=chunkIndex(p.x,p.z),s=g.ground.structure
 if(owners.at(-1)!==at)owners.push(at)
 if(at===205){if(!first205)first205=i+1;if(street(p.x,p.z)<8)road205++}
 if(!recovery205&&g.recovery&&chunkIndex(g.recovery.x,g.recovery.z)===205){recovery205=i+1;cached={...g.recovery}}
 const kind=s?Number.isInteger(s.serial)?(s.mouthRail?'rail:':'solid:')+s.serial:'pool:'+heliosPools.indexOf(s):'terrain'
 rows.push({command,state:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,ground:kind,hits:g.hits,reverse:!!p.reverse,owner:at,airborne:!!p.airborne,gear:p.gear,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:street(p.x,p.z),district:districtName(p.x,p.z),zone:mapDistrict(p.x,p.z)}})
 if(recovery205&&i+1===recovery205+180)break
}
assert.deepEqual(owners,[189,188,187,205]);assert.equal(first205,1769);assert.equal(recovery205,1887);assert.equal(rows.length,2067)
assert(road205>200&&oldRefusal<first205&&!p.airborne&&!p.ridge)
assert.deepEqual(g.recovery,cached)
const recovered=g.recoveryPoint()
assert.equal(chunkIndex(recovered.x,recovered.z),205)
const delta=Math.hypot(p.x-recovered.x,p.z-recovered.z)
assert(delta>8 && delta<24)
const witness={sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',spawn:{x:0,z:127,azimuth:0,s:0},owners,first205,recovery205,road205,oldRefusal,recovery:{x:recovered.x,z:recovered.z,azimuth:recovered.azimuth,s:recovered.s},rows}
console.log('ASHLEY_EXIT205_DIGITAL_SOURCE_WITNESS',JSON.stringify({ticks:rows.length,owners,first205,recovery205,road205,oldRefusal,recovery:witness.recovery,final:[p.x,p.z],delta,hits:g.hits}))
await writeFile(out,JSON.stringify(witness)+'\n',{flag:'wx'})
