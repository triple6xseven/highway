import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [pin,route,out]=process.argv.slice(2)
const load=p=>import(pathToFileURL(join(resolve(pin),'src',p+'.js')).href)
const [{City},{setWeather},{chunkIndex}]=await Promise.all(['city/drive','conditions','city/blocks'].map(load))
const raw=await readFile(route)
assert.equal(createHash('sha256').update(raw).digest('hex'),'99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf')
const ref=JSON.parse(raw),g=new City(668,31,'sport')
setWeather(g,'clear')
const p=g.player
assert(p.x===0&&p.z===127&&p.v===0&&p.s===0)
const initialWarp=g.warps
for(const row of ref.rows){
 g.step(1/120,row.command)
 const q=row.state
 assert.deepEqual([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,p.dynamics.yawRate,p.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s])
}
assert(g.warps===initialWarp)
const recovery=g.recoveryPoint()
assert(recovery)
const owner=chunkIndex(recovery.x,recovery.z)
assert([189,188,170,169,151,133,115].includes(owner))
const payload={ticks:ref.rows.length,x:recovery.x,z:recovery.z,azimuth:recovery.azimuth,owner,sourceNoTravel:true}
await writeFile(out,JSON.stringify(payload)+'\n',{flag:'wx'})
console.log(JSON.stringify(payload))
