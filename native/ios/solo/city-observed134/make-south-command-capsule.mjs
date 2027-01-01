import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const [dir,out]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex')
const summaryRaw=fs.readFileSync(path.join(dir,'summary.json'));assert.equal(sha(summaryRaw),'2b137e3284e3638e1efb7ce3a0afd08a37e66a98b13fe457b89e3c662b386210');const summary=JSON.parse(summaryRaw)
let originalBytes=0,totalTicks=0,totalRuns=0,commandsCompared=0
const routes=summary.receipts.map(({label,sha256})=>{
 const raw=fs.readFileSync(path.join(dir,label+'.json'));assert.equal(sha(raw),sha256);const tape=JSON.parse(raw);assert.equal(JSON.stringify(tape)+'\n',raw.toString());assert(tape.sourceNoTravel&&tape.sourcePressureAfterPrefix===0&&tape.sourcePressureInProposedOwners===0)
 const {rows,...meta}=tape,runs=[];assert.equal(meta.ticks,rows.length)
 for(const row of rows){const c=row.command;assert([0,.4].includes(c.throttle)&&[0,.4].includes(c.brake)&&[-1,0,1].includes(c.steer)&&c.handbrake===0&&!c.nitro);const code=c.steer+1+3*(c.throttle!==0)+6*(c.brake!==0),last=runs.at(-1);if(last&&last[0]===code&&last[1]<65535)last[1]++;else runs.push([code,1])}
 const data=Buffer.alloc(runs.length*3);runs.forEach(([code,count],i)=>{data[i*3]=code;data.writeUInt16LE(count,i*3+1)})
 // Literal commands independently decode back to exactly the original
 // already verified per-tick command values, including prior prefix order.
 let tick=0;for(let i=0;i<data.length;i+=3){const code=data[i],count=data.readUInt16LE(i+1);for(let n=0;n<count;n++){const steer=code%3-1,throttle=Math.floor(code/3)%2*.4,brake=Math.floor(code/6)*.4;const decoded=tick<meta.sourcePrefixTicks?{steer,throttle,brake,handbrake:0,nitro:false}:{throttle,brake,steer,handbrake:0,nitro:false};assert.equal(JSON.stringify(decoded),JSON.stringify(rows[tick].command));tick++;commandsCompared++}}
 assert.equal(tick,rows.length);originalBytes+=raw.length;totalTicks+=rows.length;totalRuns+=runs.length;return {label,sha256,ticks:rows.length,runs:runs.length,commands:data.toString('base64'),meta}
})
const bytes=Buffer.from(JSON.stringify({schema:1,encoding:'u8 command (steer+1 +3*gas +6*brake), u16le repeat; gas/brake=.4',originalRevision:summary.sourceRevision,originalTree:summary.sourceTree,sourceSummarySHA:sha(summaryRaw),routes})+'\n');fs.writeFileSync(out,bytes,{flag:'wx'});console.log(JSON.stringify({sha256:sha(bytes),bytes:bytes.length,originalBytes,totalTicks,totalRuns,commandsCompared}))
