import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,Group,Scene} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {passes,routePoint,selectPass,tougeHalfWidth,tougeLength} from '../src/touge-track.js'

test('Foxfire waymarkers and the paired shrine stay off the road and in the scenery batch',()=>{
  const amber=new Color(0xffcf78)
  const tint=[amber.r,amber.g,amber.b].map(Math.fround)
  function matching(attr){
    const matches=[]
    for(let i=0;i<attr.count;i++){
      if(attr.getX(i)===tint[0]&&attr.getY(i)===tint[1]&&attr.getZ(i)===tint[2])matches.push(i)
    }
    return matches
  }
  try{
    for(const extension of [null,{section:()=>new Group()}]){
      const uniforms={rough:{value:null},clock:{value:0},valleyRange:{value:300}}
      const stream=makeTouge(new Scene(),uniforms,extension)
      for(const [pass,[name]] of passes.entries()){
        selectPass(pass)
        const foxfire=name==='Foxfire Steps'
        const road=foxfire?Array.from({length:tougeLength+1},(_,s)=>routePoint(s,0,{})):[]
        for(const s of [60,180,1380,2220,2340]){
          const part=stream.prepare(s,0)
          assert.equal(part.children.length,extension?3:2)
          const [body,lamps]=part.children.map(child=>child.geometry)
          const eyes=matching(body.attributes.color)
          assert.equal(eyes.length,foxfire&&s!==180?s===2340?24:12:0)
          assert.equal(matching(lamps.attributes.tint).length,foxfire&&s===2340?8:0)
          for(const i of eyes){
            const pos=body.attributes.position,x=pos.getX(i),z=pos.getZ(i)
            assert.ok(road.every(p=>Math.hypot(x-p.x,z-p.z)>tougeHalfWidth+1.5))
          }
        }
      }
      stream.release()
      assert.equal(uniforms.passStream.resident,0)
    }
  }finally{selectPass(0)}
})
