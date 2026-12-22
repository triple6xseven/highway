// node tests/bench-fleet-launch.mjs /path/to/previous-main
// Exercise the actual production mode constructors, not just garage claims.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {driverBench} from './bench-zxc-driver.mjs'
const before=process.argv[2];assert.ok(before,'supply an archive checkout')
const pct=(a,b)=>100*(a-b)/a
const round=n=>+n.toFixed(2)
function summary(values){
  const v=values.toSorted((a,b)=>a-b),mid=(v.length-1)/2
  return {min:round(v[0]),median:round((v[Math.floor(mid)]+v[Math.ceil(mid)])/2),max:round(v.at(-1))}
}
const pair=await Promise.all([before,'.'].map(p=>driverBench(p,1)))
const street=await Promise.all([before,'.'].map(async p=>(await import(pathToFileURL(resolve(p,'src/physics/bench.js')))).measureFleet()))
const diffs={},out=[]
for(let id=0;id<pair[0].count;id++){
  const [a,b]=street.map(s=>s[id]);assert.equal(a.name,b.name)
  const modes={}
  for(const mode of ['highway','city','pass'])for(const preset of ['sport','pro']){
    let times;try{times=pair.map(x=>x.launch(mode,preset,id))}catch(e){throw Error(a.name+' '+mode+'/'+preset,{cause:e})}const gain=pct(...times)
    if(id===31)assert.equal(times[0],times[1]);else (diffs[mode+'/'+preset]??=[]).push(gain)
    modes[mode+'/'+preset]=times.map(round)
  }
  if(id===31)assert.deepEqual(a,b);else{
    (diffs.street??=[]).push(pct(a.secondsTo100,b.secondsTo100));
    (diffs.secondsSaved??=[]).push(a.secondsTo100-b.secondsTo100)
  }
  out.push({id,name:b.name,street:[a.secondsTo100,b.secondsTo100],stop:[a.stopMetres,b.stopMetres],peak:[a.peakKmh,b.peakKmh],modes})
}
console.log(JSON.stringify({gains:Object.fromEntries(Object.entries(diffs).map(([k,v])=>[k,summary(v)])),out},null,2))
