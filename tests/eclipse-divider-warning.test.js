import test from 'node:test'
import assert from 'node:assert/strict'
import {eclipseForks,eclipseForkWarning,eclipseCorridorGap,eclipseBranchBounds} from '../src/course-design/eclipse-cathedral-contract.js'
import {climbByIndex,crest,approach} from '../src/city/climbs.js'
import {deck} from '../src/city/ridge-art.js'
import {ridgeSurface} from '../src/city/ridge-road.js'

test('both travel directions warn 80m before the almost invisible solid divider',()=>{
  for(const [,split,,,join] of eclipseForks){
    for(const dir of [-1,1]){
      const boundary=dir===1?split:join
      assert.equal(eclipseForkWarning(boundary-dir*81),false)
      for(const delta of [78,50,20,1,-.1,-20,-52])assert(eclipseForkWarning(boundary-dir*delta))
      assert.equal(eclipseCorridorGap(boundary-dir*.1),0)
      assert(eclipseCorridorGap(boundary+dir*.1)>0&&eclipseCorridorGap(boundary+dir*.1)<1e-6)
      const row=eclipseBranchBounds(boundary+dir*.1,0)
      assert.equal(row.max,9.5)
    }
  }
})

test('native marking quads stay on their legal asphalt, with no collision geometry or other route paint',()=>{
  const g=climbByIndex(15),counts={quads:0,vertices:0},others=climbByIndex(14)
  for(const route of [g,others]){
    for(let d=approach;d<crest;d+=2){
      let marks=0
      const rows=[ridgeSurface(route,d,0,{}),ridgeSurface(route,d+2,0,{})]
      deck({box(){},quad(a,b,c,e,ink,mode){
        if(ink!==0xffcf54)return
        assert.equal(route,g);assert.equal(mode,2)
        marks++;counts.quads++
        for(const [p,i] of [[a,0],[b,1],[c,1],[e,0]]){
          const q=rows[i],side=(p[2]-q.z)*q.fx-(p[0]-q.x)*q.fz
          assert(Math.abs(p[1]-q.y-.045)<1e-7)
          assert(g.branch.contains(d+i*2,side,.47),'paint must stay inside the legal deck')
          counts.vertices++
        }
      }},route,d,d+2)
      const expect=route===g&&eclipseForkWarning(crest-d-1)?4*(d%8<4?2:1):0
      assert.equal(marks,expect)
    }
  }
  assert.equal(counts.quads,1604)
  assert.equal(counts.vertices,6416)
})
