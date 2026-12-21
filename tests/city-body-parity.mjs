import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const roots=process.argv.slice(2)
assert.equal(roots.length,2,'Supply base and display-corrected checkout paths')
async function load(root){
 const from=name=>import(pathToFileURL(resolve(root,'src',name)).href)
 const [{City},{CityChallenges},{localBook},{snapshot,cityProtocol},{versions},{StreetRecorder}]=await Promise.all([
  from('city/drive.js'),from('city/challenges.js'),from('city/records.js'),from('city/session.js'),from('physics/version.js'),from('leader-recorder.js')])
 return {City,CityChallenges,localBook,snapshot,cityProtocol,versions,StreetRecorder,from}
}
const [a,b]=await Promise.all(roots.map(load))
const {cityTakeoffPose,cityBodyPitch}=await b.from('city/takeoff-pose.js')
assert.deepEqual(a.versions,b.versions);assert.equal(a.cityProtocol,b.cityProtocol)
const dt=1/120
function make(mod,car,style,route){
 const g=new mod.City(101,car,style), scores=[],tapes=[]
 g.recorder=new mod.StreetRecorder()
 g.events=new mod.CityChallenges(mod.localBook(undefined,()=>{},'clear',style==='adrenaline'),'Test',true,()=>{})
 g.events.submitGlobal=(kind,value,unused,spot)=>{
  scores.push({kind,value,spot})
  tapes.push(g.recorder.finish(g,kind,value)??null)
 }
 g.travel(route)
 return {g,scores,tapes}
}
let tracks=0,steps=0,takeoffs=0,countScores=0,countTapes=0,rawLaunch=0,visibleLaunch=0,rawNear=0,visibleNear=0,correctionOutside=0
for(const route of ['roofs','glass','long','sunrise'])for(const style of ['sport','pro','adrenaline'])for(let car=0;car<5;car++){
 const left=make(a,car,style,route),right=make(b,car,style,route),g=right.g
 let oldRaw,oldView,air=false,life=Infinity
 for(let t=0;t<2700;t++){
  const input={throttle:1,nitro:style==='adrenaline'}
  left.g.step(dt,input);g.step(dt,input);steps++
  assert.deepEqual(g.player,left.g.player)
  assert.deepEqual(b.snapshot(g.player),a.snapshot(left.g.player))
  assert.equal(g.time,left.g.time);assert.equal(g.hits,left.g.hits)
  const p=g.player, launch=cityTakeoffPose(g)
  const raw=p.airPitch+p.pitch, view=cityBodyPitch(g,launch)+p.pitch
  if(p.airborne&&!air){
    takeoffs++;life=0
    if(oldRaw!==undefined){
      rawLaunch=Math.max(rawLaunch,Math.abs(raw-oldRaw));visibleLaunch=Math.max(visibleLaunch,Math.abs(view-oldView))
    }
  }else life+=dt
  if(oldRaw!==undefined&&life<=.14){
    rawNear=Math.max(rawNear,Math.abs(raw-oldRaw));visibleNear=Math.max(visibleNear,Math.abs(view-oldView))
  }
  if(!launch)correctionOutside=Math.max(correctionOutside,Math.abs(view-raw))
  oldRaw=raw;oldView=view;air=p.airborne
  if(p.z< -500)break
 }
 assert.deepEqual(left.scores,right.scores);assert.deepEqual(left.tapes,right.tapes)
 countScores+=left.scores.length;countTapes+=left.tapes.filter(Boolean).length;tracks++
}
assert(countScores&&countTapes>0);assert(takeoffs>0);assert.equal(correctionOutside,0)
const deg=a=>+(a*180/Math.PI).toFixed(4)
const receipt={tracks,steps,takeoffs,countScores,countTapes,rawLaunchDeg:deg(rawLaunch),visibleLaunchDeg:deg(visibleLaunch),
 rawMaxWithin140msDeg:deg(rawNear),visibleMaxWithin140msDeg:deg(visibleNear),correctionOutside}
console.log(JSON.stringify(receipt))
