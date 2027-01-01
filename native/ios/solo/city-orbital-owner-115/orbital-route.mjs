import {writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [pin,out]=process.argv.slice(2)
const load=p=>import(pathToFileURL(join(resolve(pin),'src',p+'.js')).href)
const [{City},{setWeather},{chunkIndex},{street}]=await Promise.all(['city/drive','conditions','city/blocks','city/atlas'].map(load))
const allowed=new Set([126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,148,149,150,151,154,162,163,164,165,167,168,169,170,171,180,182,183,185,186,187,188,189,190])
const extend=process.env.EXTEND==='1'
if(extend)allowed.add(115)
const turnX=Number(process.env.TURN_X??'-222'), northX=Number(process.env.NORTH_X??'-229'),speed=Number(process.env.CRUISE??'7')
const g=new City(668,31,'sport');setWeather(g,'clear')
const p=g.player,d=p.dynamics
assert(p.x===0&&p.z===127&&p.v===0&&p.s===0)
const initialWarp=g.warps
let phase=0,rows=[],owners=[chunkIndex(p.x,p.z)],first133=0,streetTicks=0,wall=0,hits=0,traffic=0,air=0,minX=p.x,maxX=p.x,peak=0,failure=''
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
for(let i=1;i<=18000;i++){
 if(phase===0&&p.x<turnX)phase=1
 let tx=p.x-15,tz=110
 if(phase===1){tx=northX;tz=p.z-15}
 const heading=Math.atan2(tx-p.x,-(tz-p.z))
 const error=angle(heading-p.azimuth)-.22*d.yawRate
 const command={throttle:p.v<speed?.4:0,brake:p.v>speed+1?.4:0,steer:Math.abs(error)>.035?Math.sign(error):0,handbrake:0,nitro:false}
 g.step(1/120,command)
 const id=chunkIndex(p.x,p.z),need=[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b)
 if(id!==owners.at(-1))owners.push(id)
 if(!first133&&id===133)first133=i
 if(!need.every(t=>allowed.has(t))){failure='missing-halo:' + need.filter(t=>!allowed.has(t));break}
 if(p.airborne||p.ridge){failure='flight-ridge';break}
 peak=Math.max(peak,p.v);minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x)
 const kind=g.ground.structure?Number.isInteger(g.ground.structure.serial)?(g.ground.structure.mouthRail?'rail:':'solid:')+g.ground.structure.serial:'pool':'terrain'
 const roadDistance=street(p.x,p.z);if(roadDistance<13)streetTicks++
 if(g.hits||g.streets.total||g.trafficFlow.destroyed){wall=g.hits;hits=g.streets.total;traffic=g.trafficFlow.destroyed}
 rows.push({command,state:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,ground:kind,hits:g.hits,reverse:!!p.reverse,owner:id,airborne:!!p.airborne,gear:p.gear,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance}})
 if(first133&&p.z<=(extend ? -265:-180))break
}
console.log(JSON.stringify({turnX,northX,speed,ticks:rows.length,owners,first133,streetTicks,peak,final:[p.x,p.z],phase,failure,wall,hits,traffic,air,warp:g.warps,sourceNoTravel:g.warps===initialWarp}))
if(out&&first133&&p.z<=(extend ? -265:-180)&&!failure&&g.warps===initialWarp)await writeFile(out,JSON.stringify({owners,first133,rows,sourceNoTravel:true})+'\n',{flag:'wx'})
