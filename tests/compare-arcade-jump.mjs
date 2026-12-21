import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const [first,second]=process.argv.slice(2).filter(s=>!s.startsWith('--'))
const gate=process.argv.includes('--expect-smoother')
assert(first,'Supply the baseline receipt and optionally a candidate receipt')
const load=p=>JSON.parse(readFileSync(p,'utf8'))
const base=load(first),head=second?load(second):[]
const percentile=(v,n)=>[...v].sort((a,b)=>a-b)[Math.floor((v.length-1)*n)]
const motion=(rows,field)=>{
  const raw=rows.map(field),delta=raw.slice(1,-1).map((b,i)=>Math.abs(raw[i]+raw[i+2]-2*b))
  return {peak:Math.max(...delta),median:percentile(delta,.5),p95:percentile(delta,.95)}
}
function summarize(doc){
  const flight=doc.ticks.filter(t=>t.airborne&&t.flight>.06)
  const dv=flight.slice(1).map((t,i)=>t.vy-flight[i].vy)
  const body={}
  for(const name of ['rest','ground','ramp','rise','fall','land','settled']){
    const frames=doc.frames.filter(f=>f.tag===name)
    assert(frames.length>4)
    body[name]={frames:frames.length,ticksPerFrame:[...new Set(frames.slice(1).map((f,i)=>f.k-frames[i].k))].sort(),
      metres:motion(frames,a=>a.point[0][1]),relativeShell:motion(frames,a=>a.point[0][1]-a.body[1]),
      fixedPixels:motion(frames,a=>202.5*a.fixed[0][1]),chasePixels:motion(frames,a=>202.5*a.chase[0][1])}
  }
  return {fps:doc.fps,body,flight:{start:doc.ticks.find(t=>t.airborne).s,land:doc.ticks.find(t=>t.land===1).s,
    peak:Math.max(...flight.map(t=>t.y)),gravityRange: [Math.min(...dv)*120,Math.max(...dv)*120],maxLoads:Math.max(...flight.map(t=>t.front+t.rear))}}
}
function nearTickParity(a,b){
  const move=x=>x.ticks.slice(x.ticks.findIndex(t=>t.throttle>.5)).filter(t=>t.s<169)
  const x=move(a),y=move(b),keys=['s','v','x','y','alt','vy','pitch','roll','airPitch','angle','rate','heave','front','rear','airborne','land','hits']
  const worst={},n=Math.min(x.length,y.length)
  for(const k of keys){
    if(k==='airborne')worst[k]=x.slice(0,n).filter((t,i)=>t[k]!==y[i][k]).length
    else worst[k]=Math.max(...x.slice(0,n).map((t,i)=>Math.abs((t[k]??0)-(y[i][k]??0))))
  }
  return {baseTicks:x.length,candidateTicks:y.length,maxAbsoluteByField:worst}
}
for(const a of base){
  const b=head.find(x=>x.fps===a.fps),before=summarize(a),after=b?summarize(b):null
  const matchedPhysics=b?nearTickParity(a,b):null
  console.log(JSON.stringify({fps:a.fps,base:before,candidate:after,matchedPhysics}))
  if(gate){
    assert(matchedPhysics,'A matched candidate trace is required')
    assert.equal(matchedPhysics.baseTicks,matchedPhysics.candidateTicks)
    assert(Object.values(matchedPhysics.maxAbsoluteByField).every(n=>n===0),'Render fix changed fixed-step physics')
    for(const phase of ['rest','ground','ramp']){
      assert.equal(after.body[phase].frames,before.body[phase].frames)
      assert.deepEqual(after.body[phase].ticksPerFrame,before.body[phase].ticksPerFrame)
      for(const field of ['metres','relativeShell','fixedPixels','chasePixels'])for(const q of ['peak','median','p95'])
        assert(Math.abs(after.body[phase][field][q]-before.body[phase][field][q])<1e-9,phase+' changed before airborne')
    }
    if(a.fps===90)for(const metric of ['metres','fixedPixels','chasePixels'])
      assert(after.body.fall[metric].p95<before.body.fall[metric].p95*.5,'Expected less high-frequency descent motion')
  }
}
