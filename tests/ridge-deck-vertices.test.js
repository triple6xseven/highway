import test from 'node:test'
import assert from 'node:assert/strict'
import {Geometry,TileWriter,facadeMaterial} from '../src/city/blocks-view.js'
import {climbs,crest,end} from '../src/city/climbs.js'
import {deck,deckSteps,paintMouth} from '../src/city/ridge-art.js'
import {selectPass,passIndex} from '../src/touge-track.js'

test('ridge asphalt consumes only the welded UV row',()=>{
  const {fragmentShader}=facadeMaterial({})
  const code=fragmentShader.split('kind<11.5){')[1]?.split('}else if(kind==32.)')[0]
  assert.ok(code)
  assert.match(code,/\btile\.y\b/)
  assert.doesNotMatch(code.replaceAll('tile.y','row'),/\btile\b/)
})

test('connected Pearl and Ember decks weld only the unused UV coordinate',()=>{
  const prior=passIndex
  try{
    for(const route of [3,6]){
      const gate=climbs[route]
      selectPass(route)
      for(const range of [[1688,1808],[1808,1928],null]){
        const original=new Geometry(),packed=new TileWriter()
        for(const target of [original,packed]){
          if(range)deck(target,gate,...range)
          else paintMouth(target,gate)
        }
        const a=original.finish(),b=packed.finish()
        const ap=a.attributes.position.array,bp=b.attributes.position.array
        const ac=a.attributes.tint.array,bc=b.attributes.tint.array
        assert.equal(a.index.count,b.index.count)
        const deckVertices=new Set()
        for(let i=0;i<a.index.count;i++){
          const x=a.index.getX(i),y=b.index.getX(i),mode=ac[x*4+3]
          for(let k=0;k<3;k++)assert.equal(ap[x*3+k],bp[y*3+k])
          for(let k=0;k<4;k++)assert.equal(ac[x*4+k],bc[y*4+k])
          if(mode===11){
            assert.equal(x&2,y&2,'roadside UV differs')
            deckVertices.add(y)
          }else if(mode>4)assert.equal(x&3,y&3,'textured panel UV differs')
        }
        const steps=range?(range[1]-range[0])/2:49
        assert.equal(deckVertices.size,2*(steps+1))
      }
    }
  }finally{selectPass(prior)}
})


test('separately sliced tunnel and summit decks produce the same packed bytes as uninterrupted builds',()=>{
  const jobs=[
    {gate:climbs[2],range:[0,98]},
    {gate:climbs[4],range:[crest-120,end]},
    {gate:climbs[9],range:[1208,1328]}
  ].map(spec=>{
    const blocking=new TileWriter(),sliced=new TileWriter()
    deck(blocking,spec.gate,...spec.range)
    return {sliced,steps:deckSteps(sliced,spec.gate,...spec.range),reference:blocking.finish(),done:false}
  })
  // The roof, checks and landing rails have more than one vertex mode;
  // interleaving must not let one writer borrow the other writer's scratch.
  while(jobs.some(j=>!j.done))for(const j of jobs)if(!j.done)j.done=j.steps.next().done
  for(const {sliced,reference} of jobs){
    const geometry=sliced.finish()
    try{
      assert.deepEqual(geometry.index.array,reference.index.array)
      assert.deepEqual(geometry.attributes.position.array,reference.attributes.position.array)
      assert.deepEqual(geometry.attributes.tint.array,reference.attributes.tint.array)
    }finally{geometry.dispose();reference.dispose()}
  }
})

test('packed uninterrupted deck bands carry exact corner IDs across every adjacent row',()=>{
  class CountWriter extends TileWriter {
    calls=0
    vertex(...v){this.calls++;return super.vertex(...v)}
  }
  for(const [index,from,to] of [[6,0,128],[3,1808,1928],[9,crest-120,end]]){
    const direct=new CountWriter(),joined=new CountWriter(),g=climbs[index]
    // The non-packed interface emits the same geometry one whole quad at
    // a time. Back it with the original packing algorithm for exact IDs.
    deck({quad:direct.quad.bind(direct),box:direct.box.bind(direct)},g,from,to)
    deck(joined,g,from,to)
    const a=direct.finish(),b=joined.finish()
    try{
      assert.deepEqual(b.index.array,a.index.array)
      assert.deepEqual(b.attributes.position.array,a.attributes.position.array)
      assert.deepEqual(b.attributes.tint.array,a.attributes.tint.array)
      assert.equal(direct.calls-joined.calls,14*((to-from)/2-1))
    }finally{a.dispose();b.dispose()}
  }
})
