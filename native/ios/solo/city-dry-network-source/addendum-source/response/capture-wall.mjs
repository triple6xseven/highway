import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url'
const [source,ledgerFile,out]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex'),read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(sha(b),h,p);return b},load=p=>import(pathToFileURL(path.resolve(source,p)).href)
const ledger=JSON.parse(read(ledgerFile,'c442bac636cfc32f642d7fcfc65b0250157c26b0dfd7ffad21f1a307b741a788'));for(const [p,h]of Object.entries(ledger.sourcePins))read(path.join(source,p),h)
const [atlas,blocks,orchid,profile,drive,original,conditions]=await Promise.all(['src/city/atlas.js','src/city/blocks.js','src/city/orchid-stems.js','src/city/column-profile.js','src/city/drive.js','src/city/walls.js','src/conditions.js'].map(load))
const p=path.join(source,'src/city/walls.js');let s=fs.readFileSync(p,'utf8');function edit(a,b){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
edit('function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){','function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){\n  __hits.push({serial:__serial,nx,nz,depth,forward,right,low,high,hasSolid:solid!==undefined,hasVertical:bottom!==undefined||top!==undefined});')
edit('    const b=nearby[i]','    const b=nearby[i];__serial=b.serial')
s=s.replace(/from '(\.\.?\/[^']+)'/g,(_,p0)=>"from '"+new URL(p0,pathToFileURL(p)).href+"'");const observed=await import('data:text/javascript;base64,'+Buffer.from(s+'\nlet __hits=[],__serial=-1;export function collect(){const h=__hits;__hits=[];return h}').toString('base64'))
const t=new drive.City(668,31,'sport');conditions.setWeather(t,'clear');assert(t.setup.name==='ZXC mobile'&&t.setup.mass===1345&&t.setup.inertia===1980)
const keys=['x','z','altitude','mx','mz','azimuth','s','rollRate','pitchRate','airV','airborne','reverse','tumbleRoll','tumblePitch']
function state(g){const p=g.player,d=p.dynamics,b=Object.fromEntries(keys.map(k=>[k,p[k]]));Object.assign(b,{yawRate:d.yawRate,bankRate:d.bankRate,endRate:d.endRate});return {body:b,history:{hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}}
function hydrate(o){const b=o.body,h=o.history,d={...t.player.dynamics,yawRate:b.yawRate,bankRate:b.bankRate,endRate:b.endRate};const p={...t.player,...b,dynamics:d,hits:h.hits,invulnerable:h.invulnerable,impact:h.impact,impactSpeed:h.impactSpeed,scrape:h.scrape,hitArm:h.hitArm??undefined,hitSide:h.hitSide??undefined};return {player:p,hits:h.gameHits,bump:h.bump,time:0,setup:t.setup,surface:t.surface,streets:t.streets}}
function input(x,z,y,a,mx,mz,yaw=0,cool=0){return {body:{x,z,altitude:y,mx,mz,azimuth:a,s:73.25,yawRate:yaw,rollRate:.1,pitchRate:-.08,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0},history:{hits:2,gameHits:2,invulnerable:cool,impact:.35,impactSpeed:6.25,scrape:0,bump:56.2,hitArm:.15,hitSide:-1}}}
const walls=[],changed=[],multi=[],count={cases:0,clear:0,hit:0,projection:0,counted:0,scraped:0,tip:0,fullChanged:0,fullMulti:0,foreignInitialOwner:0}
const R=.135,L=2.38-R,W=1.14-R,wrap=atlas.wrap,shape=profile.columnShape(7)
function wall(b,x,z,a,mx,mz,y,yaw,cool,group){
 x=wrap(x);z=wrap(z);const old=input(x,z,y,a,mx,mz,yaw,cool),g=hydrate(old),twin=hydrate(old)
 observed.walls(g,y,[b]);original.walls(twin,y,[b]);assert.deepEqual(state(g),state(twin));const hits=observed.collect();assert(hits.length<=1);const expected=state(twin),hit=hits[0]??null
 if(hit){assert.equal(hit.serial,b.serial);assert(!hit.hasVertical&&!hit.hasSolid);count.hit++;assert(expected.body.bankRate===0&&expected.body.endRate===0);if(expected.body.mx===old.body.mx&&expected.body.mz===old.body.mz&&expected.body.yawRate===old.body.yawRate)count.projection++;if(expected.history.gameHits>old.history.gameHits)count.counted++;if(expected.history.scrape>0)count.scraped++}else count.clear++
 count.cases++
 const full=hydrate(old),fullObs=hydrate(old),candidates=original.bodyWallCandidates(x,z).map(b=>b.serial)
 original.walls(full,y);observed.walls(fullObs,y);assert.deepEqual(state(full),state(fullObs));const fullHits=observed.collect(),fullState=state(full)
 if(blocks.chunkIndex(x,z)!==blocks.chunkIndex(b.x,b.z))count.foreignInitialOwner++
 if(JSON.stringify(expected)!==JSON.stringify(fullState)){count.fullChanged++;if(changed.length<12)changed.push({serial:b.serial,group,input:old,candidates,isolated:hit,fullHits,fullState})}
 if(fullHits.length>1){count.fullMulti++;if(multi.length<12)multi.push({serial:b.serial,group,input:old,candidates,fullHits,fullState})}
 walls.push({serial:b.serial,owner:blocks.chunkIndex(b.x,b.z),group,input:old,expected,hit})
}
for(let id=1163;id<=1170;id++){
 const b=blocks.obstacles[id],o=b.orchidStem;assert(o)
 for(const a of [0,Math.PI/2,-.8,.45,Math.PI])for(const [nx,nz]of shape.faces){
  const ex=R+L*Math.abs(Math.sin(a)*nx-Math.cos(a)*nz)+W*Math.abs(Math.cos(a)*nx+Math.sin(a)*nz)
  for(const ht of [.01,.54,.97]){const r=(o.base+(o.tip-o.base)*ht)*shape.apothem
   for(const overlap of [-.12,.24]){const dist=r+ex-overlap,x=b.x+nx*dist,z=b.z+nz*dist;for(const speed of [-2,6,28])wall(b,x,z,a,-nx*speed+nz*.8,-nz*speed-nx*.8,b.y+b.h*ht,.15,speed===28?.1:0,'sweptFace')}
  }
 }
 for(const y of [b.y-1.36,b.y-1.35,b.y-1.34,b.top-.036,b.top-.035,b.top-.034,b.top+.01])
  wall(b,b.x,b.z,0,-5,0,y,0,0,'vertical')
}
assert(count.cases===8*(5*7*3*2*3+7)&&count.hit>0&&count.clear>0&&count.projection>0&&count.counted>0&&count.tip===0)
const doc={schema:1,sourceRevision:ledger.sourceRevision,sourceTree:ledger.sourceTree,sourceOnly:true,ledgerSHA:sha(fs.readFileSync(ledgerFile)),counts:count,walls,changedExamples:changed,multiExamples:multi}
const bytes=Buffer.from(JSON.stringify(doc)+'\n');fs.writeFileSync(out,bytes);console.log('ORIGINAL_ORCHID_SHAPED_WALL_SOURCE_PASS',JSON.stringify({count,bytes:bytes.length,sha:sha(bytes)}))
