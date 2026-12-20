import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
// DOM-only A/B against a checkout with the original inline HUD. The test
// does not start the renderer, measure a whole frame or access any network.
import {resolve} from 'node:path'
assert(process.argv[2],'Usage: node tests/bench-drive-readouts.mjs /path/to/old-checkout')
const base=readFileSync(resolve(process.argv[2],'src/main.js'),'utf8')
const source=readFileSync(new URL('../src/drive-readouts.js',import.meta.url),'utf8').replace('export function driveReadouts','function driveReadouts')
const i=base.indexOf('  if(!race.city&&!race.course){\n    text(el(')
const j=base.indexOf('  const trafficChain',i)
assert(i>0&&j>i)
const block=base.slice(i,j).replace('mountain.render(race)','')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--disable-gpu','--disable-dev-shm-usage']})
try{
  const p=await browser.newPage()
  await p.setContent('<b id=distance></b><b id=rank></b><b id=speed></b>')
  await p.addScriptTag({content:`${source}
window.sample=()=>{
  const counts={num:0,gets:0}
  const el=id=>{counts.gets++;return document.getElementById(id)}
  const text=(node,value)=>{if(node.textContent!==String(value))node.textContent=value}
  const distance=n=>Math.floor(n).toLocaleString('en-US')+' m'
  const number=n=>{counts.num++;return Math.floor(n).toLocaleString('en-US')}
  const formatTime=n=>String(Math.floor(1000*n/120))
  const spd=el('speed'),d=el('distance'),r=el('rank')
  const old=(race,slide,wide,lap,countdown)=>{const p=race.player,match=race.match;${block}}
  const out=driveReadouts(d,r,spd,{number,distance,formatTime})
  const g={player:{},course:{length:2400},hits:0,pass:{event:'practice'}}
  const sequence=(fn,frames,read)=>{
    const seen=[]
    for(let n=0;n<frames;n++){
      const i=n%2400;g.player.s=600+i*1.1;g.player.v=25+3*Math.sin(i/90)
      g.score=i<600?0:3400+Math.floor((i-600)/14)
      fn(g,true,false,0,0)
      if(read)seen.push([d.textContent,r.textContent,spd.textContent].join('/'))
    }
    return seen
  }
  const metrics={}
  for(const [name,fn] of [['old',old],['next',out.draw]]){
    counts.num=counts.gets=0
    const values=sequence(fn,2400,true)
    metrics[name]={lookups:counts.gets,scoresFormatted:counts.num,values}
  }
  const oldMs=[],newMs=[]
  for(let k=0;k<23;k++){
    for(const baseline of k%2?[false,true]:[true,false]){
      const t=performance.now()
      sequence(baseline?old:out.draw,24000,false)
      if(k>3)(baseline?oldMs:newMs).push(performance.now()-t)
    }
  }
  metrics.old.medianMs=oldMs.sort((a,b)=>a-b)[9]
  metrics.next.medianMs=newMs.sort((a,b)=>a-b)[9]
  return metrics
}`})
  const {old,next}=await p.evaluate(()=>sample())
  assert.deepEqual(old.values,next.values)
  console.log(JSON.stringify({matched:old.values.length,framesPerTimeSample:24000,old:[old.lookups,old.scoresFormatted,old.medianMs],next:[next.lookups,next.scoresFormatted,next.medianMs]}))
}finally{await browser.close()}
