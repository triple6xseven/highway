import assert from 'node:assert/strict'
import test from 'node:test'
import {Color,Group,Scene} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {passIndex,selectPass,routePoint,tougeHalfWidth,tougeRanges} from '../src/touge-track.js'
import {lookoutStyles} from '../src/touge-lookouts.js'

test('fixed shoulder, bridge and tunnel strips share exact painted terminal rows',()=>{
  const past=passIndex,width=tougeHalfWidth/5.2
  try{
    for(const pass of [0,5,7,8,9,10])for(const city of pass<8?[false,true]:[false]){
      selectPass(pass)
      const u={clock:{value:0},valleyRange:{value:335}}
      const draw=makeTouge(new Scene(),u,city?{section:()=>new Group()}:null)
      try{
        const style=lookoutStyles[pass]
        const seam=([from])=>{
          const s=Math.ceil(from/8)*8+16
          return s%120===0?s+8:s
        }
        const {bridges,tunnels}=tougeRanges(pass)
        const rows=style?[
          ...bridges.map(span=>[seam(span),-5.62,-1.7,style.bridge[1]]),
          ...tunnels.map(span=>[seam(span),-3.51,5.86,0x111028]),
          [304,-5.22,-.12,style.shelf[0]]
        ]:[[624,-5.52,-2.36,0x1b153a],[1000,-3.51,5.86,0x111028],
          [304,-5.22,-.12,pass===7?0xc6e8ff:0x2a1c39]]
        for(const [s,x,y,paint] of rows){
          const {geometry:g}=draw.prepare(Math.floor(s/120)*120+60,0).children[0]
          const v=routePoint(s,x*width,{}),xyz=[v.x,v.y+y,v.z].map(Math.fround)
          const rgb=new Color(paint).toArray().map(Math.fround)
          const {position:p,color:c}=g.attributes,found=[]
          for(let i=0;i<p.count;i++)if(p.getX(i)===xyz[0]&&p.getY(i)===xyz[1]&&p.getZ(i)===xyz[2]&&
            c.getX(i)===rgb[0]&&c.getY(i)===rgb[1]&&c.getZ(i)===rgb[2])found.push(i)
          assert.equal(found.length,1,'Adjacent spans must reuse this row at '+s)
          let uses=0
          for(const id of g.index.array)if(id===found[0])uses++
          assert.equal(uses,3,'Two neighboring quads still reach each verge endpoint')
        }
      }finally{draw.release()}
    }
  }finally{selectPass(past)}
})
