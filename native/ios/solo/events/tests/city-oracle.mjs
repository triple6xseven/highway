import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {dailyRide,DailyAttempt,dailyBook} from '../../../../../src/city/daily.js'
import {CityChallenges} from '../../../../../src/city/challenges.js'
import {localBook} from '../../../../../src/city/records.js'
import {eventById} from '../../../../../src/city/atlas.js'
const dayMS=86400000,dt=1/30,out=process.argv[2];mkdirSync(out,{recursive:true})
const frame=(g,previous)=>({previous,current:{x:g.player.x,z:g.player.z},time:g.time,dt,v:g.player.v,airY:g.player.airY,impact:g.player.impact,invulnerable:g.player.invulnerable,airborne:g.player.airborne,reverse:g.player.reverse,hits:g.hits,warp:g.warps})
function game(route){
 return {time:0,hits:0,warps:1,lastStop:route.spot,ground:{},player:{x:route.gates[0].x,z:route.gates[0].z+2,v:30,airY:0,tank:0,impact:0,invulnerable:0,airborne:false,reverse:false,landings:0,mz:-30,altitude:0}}
}
function pilot(g,route,mode,i){
 let p=g.player,at=route.gates.findIndex(q=>p.z>=q.z);if(at<0)at=route.gates.length-1
 const q=route.gates[at]
 switch(mode){
  case 'park':return
  case 'contact':if(i>20)g.hits++;break
  case 'warp':if(i===20)g.warps++;break
  case 'miss':if(i<1)p.x+=10;break
 }
 const dist=p.z-q.z
 if(dist>0)p.x+=(q.x-p.x)/Math.max(1,dist)
 p.z-=1
}
const daily=[]
for(const [day,mode] of [...Array.from({length:7},(_,i)=>[i,'drive']),[2,'contact'],[3,'warp'],[4,'park'],[5,'miss']]){
 const route=dailyRide(day*dayMS),g=game(route),book=dailyBook(null),run=new DailyAttempt(route,g,book),rows=[]
 for(let i=0;i<3000&&!['done','failed'].includes(run.status);i++){
  const previous={x:g.player.x,z:g.player.z};pilot(g,route,mode,i)
  if(mode==='miss' && i<=2)g.player.x=route.gates[0].x+route.gates[0].width
  g.time+=dt;run.tick(g,previous.x,previous.z,dt)
  rows.push({f:frame(g,previous),expected:{phase:run.status,next:run.next,elapsed:run.elapsed,reason:run.reason??null,resultMS:run.status==='done'?book.best(day):null}})
 }
 if(mode==='drive')assert.equal(run.status,'done');else assert.equal(run.status,'failed')
 daily.push({day,mode,route:{spot:route.spot,title:route.title,gates:route.gates.map(({x,z,width,order,index})=>({x,z,width,order,index}))},rows})
}
const timed=[]
for(const id of ['pulse','slalom']){
 const route={spot:id,gates:eventById[id].gates},g=game(route),book=localBook(null),judge=new CityChallenges(book,'Mira',true,()=>{}),rows=[]
 judge.reset(g)
 for(let i=0;i<1800;i++){
  const prev={x:g.player.x,z:g.player.z};pilot(g,route,'drive',i);g.time+=dt
  g.player.tank=0;g.player.empty=true
  judge.tick(g,prev.x,prev.z,dt)
  const score=judge.result?.kind===id?judge.result.value:null
  rows.push({f:frame(g,prev),count:judge[id],credit:g.player.tank,result:score})
  if(score!==null)break
 }
 assert(rows.at(-1).result);timed.push({id,rows})
}
writeFileSync(out+'/city.json',JSON.stringify({daily,timed}))
console.log('SOLO_CITY_TAPES_PASS daily='+daily.length+' dailyTicks='+daily.reduce((n,r)=>n+r.rows.length,0)+' timedTicks='+timed.reduce((n,r)=>n+r.rows.length,0))
