// Use actual committed Drift.guardrail and collision functions, not a second
// reimplementation of the contact math or stock vehicle data.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const generated=new URL('../StockRailData.generated.swift',import.meta.url)
const lockFile=new URL('rail-oracle-lock.json',import.meta.url)
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const action=process.argv[2],output=process.argv[3]
assert(['--check','--write'].includes(action)&&process.argv.length<5,'Use --check or --write [output.json]')
let revision=sourceRevision
try{git('cat-file','-e',revision+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),sourceTree,'Missing exact source pin; fetch '+sourceRevision)
const dir=await mkdtemp(join(tmpdir(),'stock-rail-oracle-'))
try{
  const archive=join(dir,'oracle.tar')
  git('archive','--format=tar','-o',archive,revision,'src')
  execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=path=>import(pathToFileURL(join(dir,'src',path)).href)
  const [{Drift},{startPass},{profiles,getSetup},{railContact,railReach,settleImpact},{stepSeconds,ruleset},{tougeCourse}]=await Promise.all([
    load('drift.js'),load('touge-run.js'),load('physics/profiles.js'),load('physics/collision.js'),load('physics/version.js'),load('touge-track.js')])
  const course=tougeCourse(1,0)
  assert.deepEqual([course.index,course.direction,course.layout,course.version,course.halfWidth,course.divided,course.banked],[0,1,1,4,6.4,false,false])
  assert.equal(stepSeconds,1/120)
  const stock=profiles.map((p,id)=>{const s=getSetup(id,null);assert.deepEqual(s,p);return s})
  assert.equal(stock.length,33)
  assert.equal(stock[31].name,'ZXC mobile')
  const finite=x=>{assert(Number.isFinite(x));return String(x)}
  const rows=stock.map(setup=>`        StockRailProfile(name: ${JSON.stringify(setup.name)}, mass: ${finite(setup.mass)}, inertia: ${finite(setup.inertia)})`)
  const collisionSource=await readFile(join(dir,'src/physics/collision.js'),'utf8')
  assert(collisionSource.includes('const radius=.36,width=.90,length=2.17\n'))
  const driftSource=await readFile(join(dir,'src/drift.js'),'utf8')
  assert(driftSource.includes('if(this.course&&this.handling)return railContact(this,fromX)'))
  const clockSpan='    this.cooldown = Math.max(0, this.cooldown-dt)\n    p.impact = Math.max(0, p.impact-this.impactPeak*dt/.32)\n'
  assert.equal(driftSource.split(clockSpan).length,2)
  const advanceClock=new Function('p','dt',clockSpan)
  const swift='// Generated from pinned getSetup(id, null). Do not hand-edit.\nenum StockRailData {\n'+
    `    static let sourceRevision = "${sourceRevision}"\n    static let ruleset = "${ruleset}"\n`+
    '    static let profiles: [StockRailProfile] = [\n'+rows.join(',\n')+'\n    ]\n}\n'
  const paths=['src/physics/collision.js','src/drift.js','src/physics/profiles.js','src/physics/session.js','src/physics/version.js','src/touge-track.js','src/mountain-contract.js']
  const lock=JSON.stringify({schemaVersion:1,sourceRevision,sourceTree,ruleset,sourceBlobs:Object.fromEntries(paths.map(path=>[path,git('rev-parse',revision+':'+path)])),
    route:{index:0,layout:1,direction:1,courseVersion:4,halfWidth:6.4},sharedRoundedFootprint:{radius:.36,width:.90,length:2.17},
    clockSpanSHA256:sha(clockSpan),stockProfileSHA256:sha(swift)},null,2)+'\n'
  if(action==='--write'){await writeFile(generated,swift);await writeFile(lockFile,lock)}
  else{assert.equal(await readFile(generated,'utf8'),swift);assert.equal(await readFile(lockFile,'utf8'),lock)}

  const bodyKeys=['s','x','v','vx','yaw','heading','slip','rollRate','pitchRate','impact','impactSpeed','railGap','airborne','prototype','bodyContact','tumbleRoll','tumblePitch']
  const dynamicsKeys=['yawRate','longitudinal','lateral','frontFlex','rearFlex']
  const chainKeys=['chain','comboTime','grace','entry','links','direction','multiplier','drifting']
  const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]??null]))
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
  function state(overrides={},other={}){
    const body={s:124.3,x:0,v:25,vx:0,yaw:0,rollRate:.26,pitchRate:-.13,impact:.28,impactSpeed:5,railGap:null,
      airborne:false,prototype:false,bodyContact:false,tumbleRoll:0,tumblePitch:0,...overrides}
    body.heading=Math.atan2(body.vx,body.v)
    body.slip=wrap(body.yaw-body.heading)
    const c=Math.cos(body.yaw),s=Math.sin(body.yaw)
    return {body,dynamics:{yawRate:other.yawRate??.3,longitudinal:body.v*c+body.vx*s,lateral:body.vx*c-body.v*s,frontFlex:.13,rearFlex:-.22},
      chain:{chain:120,comboTime:2.9,grace:.45,entry:.2,links:2,direction:-1,multiplier:3,drifting:true},hits:3,cooldown:other.cooldown??0,impactPeak:.4}
  }
  function makeGame(vehicleID,handling){
    const g=new Drift(668,vehicleID)
    assert(startPass(g,'practice',1,{index:0,preset:handling}))
    assert.deepEqual(g.setup,stock[vehicleID])
    assert.equal(g.handling,handling)
    return g
  }
  function hydrate(g,state){
    Object.assign(g.player,state.body)
    if(state.body.railGap==null)delete g.player.railGap
    Object.assign(g.player.dynamics,state.dynamics)
    Object.assign(g,state.chain,{hits:state.hits,cooldown:state.cooldown,impactPeak:state.impactPeak})
    g.curvature=g.course.curvature(g.player.s)
  }
  function capture(g){return {body:pick(g.player,bodyKeys),dynamics:pick(g.player.dynamics,dynamicsKeys),chain:pick(g,chainKeys),hits:g.hits,cooldown:g.cooldown,impactPeak:g.impactPeak}}
  const caseList=[]
  const add=(kind,body,other={},fromX=null)=>{const s=state(body,other);caseList.push({kind,initial:s,input:{fromX:fromX??s.body.x,curvature:course.curvature(s.body.s)}})}
  add('clear',{x:0,v:30,vx:2,yaw:.14})
  add('old-outside-new-clear',{x:0,v:30,vx:-2,yaw:-.14},{},8)
  for(const side of [-1,1]){
    const edge=course.halfWidth-railReach(1,0)
    add('just-clear',{x:side*(edge-1e-8),vx:side*2},{},side*(edge+.1))
    add('tangent',{x:side*edge,v:25,vx:side*2},{},side*(edge-.2))
    add('crossed',{x:side*(edge+1e-8),vx:side*3},{},side*(edge-.1))
    add('hard-diagonal',{x:side*7,v:50,vx:side*15,yaw:side*.8,s:322.1},{yawRate:side*1.8},side*2)
    add('opposing-corner',{x:side*6.1,v:32,vx:side*4,yaw:-side*.5,s:1014},{yawRate:-side*2},side*2)
    add('inward-glance',{x:side*6,v:18,vx:-side*3,yaw:0},{yawRate:0},side*5.2)
    add('stationary-contact',{x:side*6,v:0,vx:0,yaw:0},{yawRate:0},side*4.9)
    add('cooldown-scrape',{x:side*6,v:20,vx:side*4,yaw:side*.2},{cooldown:.31,yawRate:.6},side*5)
    add('old-other-side',{x:side*6,v:20,vx:side*4,yaw:side*.2},{cooldown:.31,yawRate:.6},-side*6)
    add('rearmed',{x:side*6,v:20,vx:side*4,yaw:side*.2},{cooldown:0,yawRate:.6},side*5)
    add('negative-cooldown',{x:side*6,v:20,vx:side*4,yaw:side*.2},{cooldown:-.01,yawRate:.6},side*5)
    add('near-pi',{x:side*6,v:2,vx:side*4,yaw:side*(Math.PI-1e-6),s:1810},{yawRate:-side*2},side*5)
    add('stopped-glide',{x:side*6,v:0,vx:side*8,yaw:side*.8,s:322.1},{yawRate:side*3},side*5)
    add('past-finish',{x:side*6,v:20,vx:side*4,yaw:side*.2,s:2400.5},{},side*5)
  }
  let seed=0x5da7d45b
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<32;i++){
    const side=rnd()<.5?-1:1,yaw=(rnd()*2-1)*Math.PI
    const x=side*(course.halfWidth-railReach(Math.cos(yaw),Math.sin(yaw))+(rnd()*2-1)*.7)
    add('seeded',{x,v:rnd()*100,vx:(rnd()*2-1)*18,yaw,s:rnd()*2400},{yawRate:(rnd()*2-1)*3,cooldown:i%3===0?.12:0},(rnd()*2-1)*7)
  }
  const coverage={touched:0,clear:0,left:0,right:0,newHit:0,cooldownContact:0,stationaryReset:0,approachPositive:0,inwardGlance:0,oldPositionInvariant:0,negativeCooldown:0,settle:0,clockTicks:0,clockExpired:0}
  const scenarios=[]
  for(const [vehicleID,setup] of stock.entries())for(const handling of ['sport','pro','noobies']){
    const g=makeGame(vehicleID,handling),direct=makeGame(vehicleID,handling)
    const cases=[]
    for(const row of caseList){
      const {initial,input,kind}=row
      hydrate(g,initial);hydrate(direct,initial)
      assert.equal(g.curvature,input.curvature)
      // Actual guardrail path must match an independent call to railContact.
      const touched=g.guardrail(input.fromX),expected=capture(g),newHit=expected.hits!==initial.hits
      assert.equal(railContact(direct,input.fromX),touched)
      assert.deepEqual(capture(direct),expected)
      assert.equal(expected.body.s,initial.body.s)
      assert.equal(expected.body.yaw,initial.body.yaw,'modern rail may not settle yaw')
      assert.equal(expected.dynamics.frontFlex,initial.dynamics.frontFlex)
      assert.equal(expected.dynamics.rearFlex,initial.dynamics.rearFlex)
      assert.equal(newHit,touched&&initial.cooldown<=0)
      if(touched){
        coverage.touched++
        if(initial.body.x<0)coverage.left++;else coverage.right++
        assert.equal(expected.cooldown,.62)
        assert.equal(expected.body.railGap,0)
        if(newHit){
          coverage.newHit++
          assert.deepEqual(expected.chain,{chain:0,comboTime:0,grace:0,entry:0,links:0,direction:0,multiplier:1,drifting:false})
          if(expected.body.impactSpeed>0)coverage.approachPositive++
          if(initial.cooldown<0)coverage.negativeCooldown++
          if(kind==='stationary-contact'){assert.equal(expected.body.impactSpeed,0);coverage.stationaryReset++}
        }else{
          coverage.cooldownContact++
          assert.equal(expected.body.impact,initial.body.impact)
          assert.equal(expected.body.impactSpeed,initial.body.impactSpeed)
          assert.deepEqual(expected.chain,initial.chain)
        }
        if(kind==='inward-glance'){
          assert.equal(expected.body.v,initial.body.v);assert.equal(expected.body.vx,initial.body.vx)
          assert.equal(expected.body.impactSpeed,0);coverage.inwardGlance++
        }
      }else{
        coverage.clear++
        assert.deepEqual({...expected,body:{...expected.body,railGap:initial.body.railGap}},initial)
      }
      if(kind==='old-other-side'){
        const previous=cases.at(-1)
        assert.equal(previous.kind,'cooldown-scrape')
        assert.deepEqual(previous.expected,expected,'Canyon contact must use new position, not prior corridor')
        coverage.oldPositionInvariant++
      }
      cases.push({...row,expected,resolution:{touched,newHit}})
    }
    scenarios.push({vehicleID,vehicleName:setup.name,handling,cases})
    if(handling==='noobies'){
      const [sport,pro,noobies]=scenarios.slice(-3)
      assert.deepEqual(sport.cases,noobies.cases);assert.deepEqual(pro.cases,noobies.cases,'Current rail geometry is handling-independent')
    }
  }
  // The explicitly separate modern settleImpact helper, never implicitly
  // used by current Canyon rail. Check standstill and low speed max(1,v).
  const settleCases=[],clockCases=[]
  for(const handling of ['sport','pro','noobies']){
    const g=makeGame(31,handling)
    for(const [v,vx] of [[0,0],[0,4],[.2,-2],[.9,1],[1,1],[55,-6]]){
      const initial=state({v,vx,yaw:1.2,x:3},{yawRate:-1.9,cooldown:.31})
      hydrate(g,initial);settleImpact(g.player)
      const expected=capture(g)
      assert.equal(expected.body.s,initial.body.s);assert.equal(expected.body.x,initial.body.x)
      assert.equal(expected.body.slip,0);assert.equal(expected.dynamics.yawRate,0)
      assert.equal(expected.dynamics.frontFlex,0);assert.equal(expected.dynamics.rearFlex,0)
      settleCases.push({vehicleID:31,handling,initial,expected});coverage.settle++
    }
    const initial=state({impact:.92},{cooldown:.62})
    hydrate(g,initial);g.impactPeak=.92;initial.impactPeak=.92
    const rows=[]
    for(let i=0;i<80;i++){
      advanceClock.call(g,g.player,stepSeconds)
      const expected=capture(g)
      rows.push(expected);coverage.clockTicks++
      if(expected.cooldown===0)coverage.clockExpired++
    }
    assert.equal(rows[73].cooldown>0,true);assert.equal(rows[74].cooldown,0)
    assert.equal(rows.at(-1).body.impact,0)
    clockCases.push({vehicleID:31,handling,initial,rows})
  }
  assert(Object.values(coverage).every(n=>n>0),JSON.stringify(coverage))
  const result={schemaVersion:1,sourceRevision,ruleset,coverage,scenarios,settleCases,clockCases}
  const bytes=JSON.stringify(result)
  if(output)await writeFile(output,bytes)
  console.log(JSON.stringify({scenarios:scenarios.length,railCases:scenarios.reduce((n,s)=>n+s.cases.length,0),coverage,bytes:Buffer.byteLength(bytes),localSHA256:sha(bytes)}))
}finally{await rm(dir,{recursive:true,force:true})}
