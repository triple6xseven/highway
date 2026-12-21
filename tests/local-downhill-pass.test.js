import test from 'node:test'
import assert from 'node:assert/strict'
import {boardKey} from '../bridge/leaderboard.js'
import {quickRules} from '../src/drive-profile.js'
import {matchRules} from '../src/duel.js'
import {practiceLines,unpackLines} from '../src/pass-ghosts.js'
import {Drift} from '../src/drift.js'
import {activatePass,startPass,stepPass} from '../src/touge-run.js'
import {followRoad} from './pilot.js'
import {climbs} from '../src/city/climbs.js'
import {passes,passIndex,selectPass,sharedPassCount,isLocalPass,tougeCourse,tougeLength,tougeHalfWidth,tougeKnots,tougeRanges} from '../src/touge-track.js'
import {skies} from '../src/touge-sky.js'

test('three new 2.4 km solo routes append as discoverable City passes without renumbering the originals',()=>{
  const legacy=['Midnight Touge','Saffron Ridge','Foxfire Steps','Pearl Viaduct','Violet Fang','Cloud Orchard','Ember Circuit','Last Aurora']
  const next=['Saltglass Causeway','Kestrel Shelf','Vesper Relay']
  assert.deepEqual(passes.map(([name])=>name),[...legacy,...next,'Sunline FM','Lantern Rest','Black Sun','Orbital Descent'])
  assert.deepEqual(climbs.map(g=>g.name),[...legacy,...next])
  assert.equal(skies.length,passes.length)
  assert(passes.slice(0,8).every(([,k])=>k.length===25))
  assert.deepEqual(passes.slice(8,11).map(([,k])=>k.length),[16,26,23])
  assert.equal(tougeHalfWidth,6.4)
  assert.equal(tougeLength,2400)
  const prior=passIndex
  const peak=[],sectors=new Set()
  try{
    for(let i=sharedPassCount;i<climbs.length;i++){
      selectPass(i)
      const down=tougeCourse(1),up=tougeCourse(-1)
      assert(isLocalPass(i))
      sectors.add(down.section(0).name)
      assert.equal(down.layout,2)
      const knots=tougeKnots(i),ranges=tougeRanges(i)
      assert.equal(knots[0][0],0)
      assert.equal(knots.at(-1)[0],tougeLength)
      assert(knots.every(([s],n)=>n===0||s>knots[n-1][0]))
      assert(Math.abs(down.height(0)-down.height(down.length)-[31,171.6,120][i-8])<1e-8)
      for(const rows of Object.values(ranges)){
        for(const [j,[from,to]] of rows.entries()){
          assert(from>=0&&from<to&&to<=tougeLength)
          if(j)assert(from>=rows[j-1][1])
        }
      }
      assert.equal(down.tunnel(979),false)
      assert.equal(down.tunnel([1000,1830,1240][i-8]),i!==8)
      assert.equal(down.bridge([900,1200,1460][i-8]),true)

      assert.equal(down.heading(0),down.heading(down.length))
      assert.equal(down.grade(0),down.grade(down.length))
      let max=0
      for(let s=0;s<=down.length;s++){
        max=Math.max(max,Math.abs(down.curvature(s)))
        assert(Math.cos(down.heading(s))>.24,'Each course must advance rather than loop back into itself')
        assert(Math.abs(down.curvature(s)+up.curvature(down.length-s))<1e-10)
      }
      peak.push(max)
    }
    assert.equal(sectors.size,3)
    assert(!sectors.has('Moon Gate'))
    assert(peak[0]<.010&&peak[1]>.032&&peak[2]>.017&&peak[2]<.020)
  }finally{selectPass(prior)}
})

test('new solo course IDs cannot leak into legacy online sessions, records or reference tapes',async()=>{
  for(let i=sharedPassCount;i<passes.length;i++){
    assert.equal(quickRules({mountainPass:i},-4).pass,undefined)
    assert.equal(matchRules({length:-4,pass:i}).pass,undefined)
    assert.equal(boardKey(new URL('https://example.test/records-v1/descent2/clear/standard/'+i)),null)
    assert.equal(await practiceLines(i,1),null)
    assert.deepEqual(unpackLines(new ArrayBuffer(0),i,1),{time:null,drift:null})
  }
  assert.equal(isLocalPass(200),false)
  assert.equal(quickRules({mountainPass:7},-4).pass,7)
  assert.equal(matchRules({length:-4,pass:7}).pass,7)
  assert(boardKey(new URL('https://example.test/records-v1/descent2/clear/standard/7')))
})

test('all seven solo routes are drivable cleanly in both directions',()=>{
  const legacy=passIndex
  try{
    for(let i=sharedPassCount;i<passes.length;i++)for(const direction of [1,-1]){
      selectPass(i)
      const g=new Drift(668,1)
      assert(startPass(g,'practice',direction))
      assert(activatePass(g,{throttle:.6}))
      let tick=0
      while(tick++<23000&&g.player.s<g.course.length){
        g.step(1/120,followRoad(g,g.course.curvature,15))
        stepPass(g)
      }
      assert(g.player.s>=g.course.length,passes[i][0]+' '+direction)
      assert.equal(g.hits,0,passes[i][0]+' '+direction)
    }
  }finally{selectPass(legacy)}
})
