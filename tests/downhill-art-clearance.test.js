import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {tougeCourse} from '../src/touge-track.js'
import {roadCorridor,auditProps} from './road-corridor.js'

// These emitters include embankments, deck margins and tunnel roofs as well
// as props. Check the travelled volume, not everything below/up to the sky.
const recentRoutes=[
  [8,'Saltglass Causeway',20],[9,'Kestrel Shelf',18],[10,'Vesper Relay',14],
  [11,'Sunline FM',15],[12,'Lantern Rest',15],[13,'Black Sun',15]
]
for(const [index,name,minSections] of recentRoutes){
  test(name+' batched roadside art stays outside the travelled road volume',()=>{
    const course=tougeCourse(1,index),length=course.length
    const u={valleyRange:{value:255}},valley=makeTouge(new Group(),u,null,index)
    const groups=[]
    let triangles=0,bytes=0
    try{
      for(let section=0;section<length/120;section++){
        const part=valley.prepare(section*120+60,0,index)
        assert.equal(part.children.length,2,'one opaque mesh and one lamp batch')
        const {geometry:g}=part.children[0]
        assert(g.attributes.position.count<65536,'16-bit scenery index budget')
        triangles+=g.index.count/3
        bytes+=g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
        if(!g.userData.lookouts)continue // e.g. a standard tunnel section
        const {start,count}=g.userData.lookouts
        assert(start%3===0&&count%3===0&&count>0&&start+count<=g.index.count)
        groups.push({name:name+'/'+section,positions:g.attributes.position.array,
          indices:g.index.array.subarray(start,start+count)})
      }
      assert.equal(u.passStream.resident,20)
      assert(groups.length>=minSections,'authored scenery spread across the descent')
      assert(triangles<90000&&bytes<2450000,'bounded complete opaque route on device')
      const envelope=roadCorridor({min:-180,max:length+180,step:.25,width:course.halfWidth,margin:0,
        point:(s,x)=>course.point(s,x,{})})
      const {hits,examples}=auditProps(envelope,groups,{bottom:-.05,top:4.4})
      assert.equal(hits,0,JSON.stringify(examples))
    }finally{
      valley.release()
      assert.equal(u.passStream.resident,0)
    }
  })
}
