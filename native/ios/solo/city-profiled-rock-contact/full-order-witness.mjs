// Actual full original bodyWallCandidates/walls over the same source probes.
// This is an evidence-only obstruction check: no multi-wall or flight is
// converted to a qualified native commit by this isolated component.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const root=path.resolve(process.argv[2]),dir=path.resolve(process.argv[3]),target=process.argv[4]
const url=n=>pathToFileURL(path.join(root,'src/city',n)).href
const text=fs.readFileSync(path.join(root,'src/city','walls.js'),'utf8')
assert.equal(createHash('sha256').update(text).digest('hex'),'ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1')
const original=await import(url('walls.js')),{City}=await import(url('drive.js')),{chunkIndex}=await import(url('blocks.js')),{setWeather}=await import(pathToFileURL(path.join(root,'src/conditions.js')).href)
let observed=text
function edit(from,to){assert.equal(observed.split(from).length,2);observed=observed.replace(from,to)}
edit('function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){','function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){\n __hits.push({serial:__current,nx,nz,depth,hasSolid:solid!==undefined,hasVertical:bottom!==undefined||top!==undefined});')
edit('    const b=nearby[i]','    const b=nearby[i];__current=b.serial')
observed=observed.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url('walls.js')).href+"'")
const witness=await import('data:text/javascript;base64,'+Buffer.from(observed+'\nlet __hits=[],__current=-1;export function collect(){const h=__hits;__hits=[];return h}').toString('base64'))
const t=new City(668,31,'sport');setWeather(t,'clear')
function hydrate(o){const b=o.body,h=o.history,d={...t.player.dynamics,yawRate:b.yawRate,bankRate:b.bankRate,endRate:b.endRate}
 const p={...t.player,...b,dynamics:d,hits:h.hits,invulnerable:h.invulnerable,impact:h.impact,impactSpeed:h.impactSpeed,scrape:h.scrape,hitArm:h.hitArm??undefined,hitSide:h.hitSide??undefined}
 return {player:p,hits:h.gameHits,bump:h.bump,time:0,setup:t.setup,surface:t.surface,streets:t.streets}}
function state(g){const p=g.player,d=p.dynamics
 return {body:Object.assign(Object.fromEntries(['x','z','altitude','mx','mz','azimuth','s','rollRate','pitchRate','airV','airborne','reverse','tumbleRoll','tumblePitch'].map(k=>[k,p[k]])),{yawRate:d.yawRate,bankRate:d.bankRate,endRate:d.endRate}),history:{hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}
}
const counters={total:0,sourceSame:0,sourceDifferent:0,fullClear:0,fullSingle:0,fullMulti:0,fullMultiIncludesSelected:0,foreignInitialOwner:0,fullTip:0,fullSelectedButOrderedOther:0},samples={crossOwner:[],multi:[],different:[],trip:[]}
for(const name of fs.readdirSync(dir).filter(n=>n.startsWith('walls-')).sort())for(const r of JSON.parse(fs.readFileSync(path.join(dir,name)))){
 const o=r.input,body=o.body,g=hydrate(o),twin=hydrate(o),ids=original.bodyWallCandidates(body.x,body.z).map(x=>x.serial)
 witness.walls(g,body.altitude);const hits=witness.collect();original.walls(twin,body.altitude);const full=state(twin);assert.deepEqual(state(g),full)
 const order=hits.map(h=>ids.indexOf(h.serial));assert(order.every((x,i)=>x>=0&&(!i||x>order[i-1])))
 counters.total++
 const initialOwner=chunkIndex(body.x,body.z),row={serial:r.serial,owner:r.owner,initialOwner,input:o,isolatedPart:r.part,fullHits:hits,ids,full}
 if(initialOwner!==r.owner){counters.foreignInitialOwner++;if(samples.crossOwner.length<12)samples.crossOwner.push(row)}
 if(JSON.stringify(r.expected)===JSON.stringify(full))counters.sourceSame++
 else {counters.sourceDifferent++;if(samples.different.length<12)samples.different.push(row)}
 if(hits.length===0)counters.fullClear++
 else if(hits.length===1)counters.fullSingle++
 else {counters.fullMulti++;if(hits.some(h=>h.serial===r.serial))counters.fullMultiIncludesSelected++;if(samples.multi.length<12)samples.multi.push(row)}
 if(hits.some(h=>h.serial===r.serial)&&hits.some(h=>h.serial!==r.serial))counters.fullSelectedButOrderedOther++
 if(full.body.bankRate!==0||full.body.endRate!==0){counters.fullTip++;if(samples.trip.length<12)samples.trip.push(row)}
}
assert.equal(counters.total,77430)
fs.writeFileSync(target,JSON.stringify({counters,samples}),{flag:'wx'})
console.log(JSON.stringify(counters))
