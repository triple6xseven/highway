import assert from 'node:assert/strict'
import test from 'node:test'
import {Color,Group,Scene,Vector3} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {passIndex,selectPass,routePoint,tougeHeading,tougeHalfWidth} from '../src/touge-track.js'

test('mountain portal shares its spokes without moving, repainting, or reversing a panel',()=>{
  const past=passIndex,s=174,radius=7.3,routePaint=new Map([[3,0x7affff],[4,0xd18aff],[7,0x94efff]])
  try{
    for(const [route,tint] of routePaint)for(const city of [false,true]){
      selectPass(route)
      const u={clock:{value:0},valleyRange:{value:335}}
      const draw=makeTouge(new Scene(),u,city?{section:()=>new Group()}:null)
      try{
        const g=draw.prepare(180,0).children[0].geometry
        const {position,color}=g.attributes,indices=g.index.array
        const o=routePoint(s,0,new Vector3()),yaw=tougeHeading(s)
        const paint=new Color(tint).toArray().map(Math.fround)
        const point=(i,r)=>{
          const a=i*Math.PI/12,x=Math.cos(a)*r*(tougeHalfWidth/5.2)
          return [o.x+x*Math.cos(yaw),o.y+(2+Math.sin(a)*r),o.z+x*Math.sin(yaw)].map(Math.fround)
        }
        const at=(attr,id)=>[attr.getX(id),attr.getY(id),attr.getZ(id)]
        const start=point(0,radius)
        const offset=indices.findIndex(id=>at(position,id).every((v,k)=>v===start[k])&&at(color,id).every((v,k)=>v===paint[k]))
        assert(offset>=0,'Find the same authored 174m portal in the production bake')
        const used=new Set()
        for(let i=0;i<24;i++){
          const a=point(i,radius),b=point(i+1,radius),c=point(i+1,radius+.18),d=point(i,radius+.18)
          for(const [k,xyz] of [a,b,c,a,c,d].entries()){
            const id=indices[offset+i*6+k]
            assert.deepEqual(at(position,id),xyz)
            assert.deepEqual(at(color,id),paint)
            used.add(id)
          }
        }
        assert.equal(used.size,50,'Only the two distinct seam endpoints may be duplicated')
      }finally{draw.release()}
    }
  }finally{selectPass(past)}
})
