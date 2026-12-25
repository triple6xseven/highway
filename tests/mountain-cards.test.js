import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mountainCard} from '../src/mountain-cards.js'
import {passes,mountainSampler,tougeRanges,tougeLength} from '../src/touge-track.js'

test('rebuilt pass cards plot real stations, have different profiles and fit the card',()=>{
  const examples=[]
  for(const index of [8,9,10]){
    const card=mountainCard(index,passes[index][1],'unused')
    const points=card.line.split(' ').map(row=>row.split(',').map(Number))
    assert.equal(points.length,passes[index][1].length)
    assert.equal(points[0][0],4)
    assert.equal(points.at(-1)[0],116)
    assert(points.every(([x,y],i)=>x>=4&&x<=116&&y>0&&y<32&&(!i||x>points[i-1][0])))
    const track=mountainSampler(index)
    const drop=Math.round(track.height(0)-track.height(tougeLength))
    assert(card.subtitle.endsWith(' · '+drop+' m'))
    examples.push({card,drop,ranges:JSON.stringify(tougeRanges(index))})
  }
  assert.equal(new Set(examples.map(({card})=>card.family)).size,3)
  assert.equal(new Set(examples.map(({drop})=>drop)).size,3)
  assert.equal(new Set(examples.map(({ranges})=>ranges)).size,3)
})

test('legacy pass cards still use their original bearing captions',()=>{
  assert.deepEqual(mountainCard(2,[0,-.8,0],'Firefly night'),
    {line:'0,16 5,24 10,16',subtitle:'Firefly night'})
})

test('Bassline card uses its own stations and exact elevation drop',()=>{
  const index=16,track=mountainSampler(index),card=mountainCard(index,passes[index][1],'unused')
  assert.equal(card.family,'bassline-highway')
  assert.match(card.subtitle,/Neon spectrum/)
  assert(card.subtitle.endsWith(' · '+Math.round(track.height(0)-track.height(tougeLength))+' m'))
  const points=card.line.split(' ').map(row=>row.split(',').map(Number))
  assert.equal(points[0][0],4)
  assert.equal(points.at(-1)[0],116)
  assert(points.every(([x,y],i)=>x>=4&&x<=116&&Number.isFinite(y)&&(!i||x>points[i-1][0])))
})
