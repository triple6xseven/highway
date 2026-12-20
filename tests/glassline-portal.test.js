import assert from 'node:assert/strict'
import test from 'node:test'
import {elevation} from '../src/city/atlas.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {paintSouthGantry,southGantryZ} from '../src/city/glassline-portal.js'

test('The south gantry adds thickness without crowding the existing road opening',()=>{
  const x=480,z=southGantryZ,y=elevation(x,z),m=new TileWriter()
  paintSouthGantry(m,x,y,z)
  const geometry=m.finish(),p=geometry.attributes.position.array,c=geometry.attributes.tint.array
  assert(geometry.index.count/3<=200,'The closed metal structure stays in the existing tile budget')
  let left=false,right=false,depth=false
  for(let i=0;i<p.length;i+=3){
    const side=p[i]-x,h=p[i+1]-y,d=p[i+2]-z
    if(h<8)assert(Math.abs(side)>=12.39,'Uprights stay outside the legacy clear opening')
    if(Math.abs(side)<10)assert(h>=11.56,'Span stays above the old crossbeam line')
    assert(Math.abs(d)<1.7,'No structure projects ahead of its original footing')
    if(side<-13&&h<2)left=true
    if(side>13&&h<2)right=true
    if(h>12&&Math.abs(d)>.5)depth=true
    assert([0,2,4].includes(c[i/3*4+3]),'Only existing materials; no new light sprites')
  }
  assert(left&&right&&depth)
})
