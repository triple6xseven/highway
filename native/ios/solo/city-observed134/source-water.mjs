import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const [source,dir]=process.argv.slice(2),hash=b=>createHash('sha256').update(b).digest('hex')
const raw=fs.readFileSync(path.join(dir,'summary.json'));assert.equal(hash(raw),'2b137e3284e3638e1efb7ce3a0afd08a37e66a98b13fe457b89e3c662b386210');const d=JSON.parse(raw),{oceanDepth}=await import(pathToFileURL(path.resolve(source,'src/city/atlas.js')).href)
let totalDepth=0,totalFull=0
for(const q of d.receipts){const r=fs.readFileSync(path.join(dir,q.label+'.json'));assert.equal(hash(r),q.sha256);const t=JSON.parse(r);let first=null,peak=0,wet=0,full=0,minY=Infinity,wetOwners=new Set()
 for(const [i,row]of t.rows.entries()){const p=row.state,depth=oceanDepth(p.x,p.z);minY=Math.min(minY,p.y);if(depth>0){wet++;wetOwners.add(p.owner);first??={tick:i+1,owner:p.owner,x:p.x,z:p.z,y:p.y,depth}}if(depth===1)full++;peak=Math.max(peak,depth)}
 totalDepth+=wet;totalFull+=full;console.log('SOUTH134_SOURCE_WATER',JSON.stringify({label:q.label,ticks:q.ticks,depthTicks:wet,fullDepthTicks:full,peak,minY,first,owners:[...wetOwners].sort((a,b)=>a-b)}))}
console.log('SOUTH134_SOURCE_WATER_DONE',totalDepth,totalFull,'originalOceanDepthOnly=true')
