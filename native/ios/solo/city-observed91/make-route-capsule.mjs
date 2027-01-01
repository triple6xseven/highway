import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const [dir,out]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex')
const expected=[['north-spine','d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914'],['east-glassline','5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b'],['west-lateral','6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb'],['west-bridge','b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4']]
let originalBytes=0,totalTicks=0,totalRuns=0
const routes=expected.map(([label,hash])=>{
 const raw=fs.readFileSync(path.join(dir,label+'.json'));assert.equal(sha(raw),hash);const tape=JSON.parse(raw);assert.equal(JSON.stringify(tape)+'\n',raw.toString());assert(tape.sourceNoTravel&&tape.sourceContactPressure===0&&tape.sourcePressureInProposedOwners===0)
 const {rows,...meta}=tape,runs=[];assert.equal(meta.ticks,rows.length)
 for(const row of rows){const c=row.command;assert.deepEqual(Object.keys(c),['throttle','brake','steer','handbrake','nitro']);assert([0,.4].includes(c.throttle)&&[0,.4].includes(c.brake)&&[-1,0,1].includes(c.steer)&&c.handbrake===0&&!c.nitro);const code=c.steer+1+3*(c.throttle!==0)+6*(c.brake!==0),last=runs.at(-1);if(last&&last[0]===code&&last[1]<65535)last[1]++;else runs.push([code,1])}
 const data=Buffer.alloc(runs.length*3);runs.forEach(([code,count],i)=>{data[i*3]=code;data.writeUInt16LE(count,i*3+1)});originalBytes+=raw.length;totalTicks+=rows.length;totalRuns+=runs.length;return {label,sha256:hash,ticks:rows.length,runs:runs.length,commands:data.toString('base64'),meta}
})
const bytes=Buffer.from(JSON.stringify({schema:1,encoding:'u8 command (steer+1 +3*gas +6*brake), u16le repeat; gas/brake=.4',originalRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',originalTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',routes})+'\n');fs.writeFileSync(out,bytes,{flag:'wx'});console.log(JSON.stringify({sha256:sha(bytes),bytes:bytes.length,originalBytes,totalTicks,totalRuns}))
