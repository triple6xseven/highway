import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [root,descriptor,nullOracle,out]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex')
const raw=fs.readFileSync(descriptor),oracle=fs.readFileSync(nullOracle)
assert.equal(hash(raw),'6c6f227e340a3124bc421d2da9632eee1f217df3c1dbe00b97bdb29bc9f42385')
assert.equal(hash(oracle),'91da7065b889bd41fb8a660eb639cf3fb797555aba51c5d5d642ae58a7aac794')
const ids=new Set(JSON.parse(raw).statics.filter(r=>r.review==='nullRockComponent').map(r=>r.serial));assert.equal(ids.size,23)
const url=n=>pathToFileURL(path.resolve(root,'src/city',n)).href
const text=fs.readFileSync(path.resolve(root,'src/city/walls.js'),'utf8');assert.equal(hash(text),'ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1')
const original=await import(url('walls.js')),{City}=await import(url('drive.js')),{chunkIndex}=await import(url('blocks.js')),{setWeather}=await import(pathToFileURL(path.resolve(root,'src/conditions.js')).href)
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
const counts={total:0,fullSame:0,fullDifferent:0,fullMulti:0,fullTip:0,foreignInitial:0,crossProjection:0},rows=[]
for(const r of JSON.parse(oracle).walls)if(ids.has(r.serial)){
 const o=r.input,p=o.body,g=hydrate(o),twin=hydrate(o),list=original.bodyWallCandidates(p.x,p.z).map(x=>x.serial)
 witness.walls(g,p.altitude);const hits=witness.collect();original.walls(twin,p.altitude);const full=state(twin);assert.deepEqual(state(g),full)
 const order=hits.map(h=>list.indexOf(h.serial));assert(order.every((x,i)=>x>=0&&(!i||x>order[i-1])))
 const initial=chunkIndex(p.x,p.z),isolatedAfter=chunkIndex(r.expected.body.x,r.expected.body.z),fullAfter=chunkIndex(full.body.x,full.body.z)
 const same=JSON.stringify(r.expected)===JSON.stringify(full),fullTip=!!(full.body.bankRate||full.body.endRate),multi=hits.length>1
 counts.total++;counts[same?'fullSame':'fullDifferent']++;if(multi)counts.fullMulti++;if(fullTip)counts.fullTip++;if(initial!==r.owner)counts.foreignInitial++;if(fullAfter!==initial)counts.crossProjection++
 rows.push({serial:r.serial,owner:r.owner,initial,isolatedAfter,fullAfter,fullIDs:hits.map(q=>q.serial),fullSame:same,fullTip,isolatedHit:!!r.hit,isolatedTip:r.tip,rounded:r.hit?.rounded??false,projection:r.projection})
}
assert.equal(counts.total,23*511)
fs.writeFileSync(out,JSON.stringify({counts,rows})+'\n',{flag:'wx'})
console.log(JSON.stringify(counts))
