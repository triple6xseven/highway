import test from 'node:test'
import assert from 'node:assert/strict'
import {Geometry,TileWriter,facadeMaterial} from '../src/city/blocks-view.js'
import {climbs} from '../src/city/climbs.js'
import {deck,paintMouth} from '../src/city/ridge-art.js'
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
