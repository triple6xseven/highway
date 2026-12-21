import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {downhill,uphill,tougeCourse,mountainRibbon,selectPass} from '../src/touge-track.js'
import {mountainRoutes} from '../src/mountain-contract.js'
import {makeSkid} from '../src/skid.js'

// Same moving ribbon and effect code on both sides. One discards historic
// anchors (the old projection), one reuses them. Count course.point calls
// made by the tyre/spark effect only, not by the rolling road geometry.
function fixture(useAnchors){
  const scene=new Scene(),ribbon=mountainRibbon(new Float32Array(20),2,2,true)
  const at=(d,x,v)=>ribbon.at(d,x,v)
  if(useAnchors)at.history=ribbon.atHistory
  const render=makeSkid(scene,at),p={}
  const courses=new Map()
  let calls=0,total=0
  return {scene,get total(){return total},step(route,i,s){
    if(!courses.has(route)){
      const counted=Object.create(route,{point:{value:(...args)=>{calls++;return route.point(...args)}}})
      courses.set(route,counted)
    }
    const rear=i%89>=58
    ribbon.update(s,courses.get(route),rear)
    const phase=i%78
    Object.assign(p,{s,x:.65*Math.sin(i*.071),v:23+i%29,yaw:.7*Math.sin(i*.13),slip:phase<53?.32+.14*Math.cos(i*.28):0,
      impact:phase===61?.88:0,adrenaline:i%27<9,airY:0})
    calls=0
    render(p,i%107===73?0:1/60,i%55>30?.35:0,i%113!==85,i%61<30,i%70>64)
    total+=calls
  }}
}
function prefix(mesh,name,count){
  const a=mesh.geometry.attributes[name]
  return new Uint8Array(a.array.buffer,a.array.byteOffset,count*a.itemSize*a.array.BYTES_PER_ELEMENT)
}
test('historic skid anchors reproject losslessly across every pass, including reverse travel, rewinds and route changes',()=>{
  const base=fixture(false),next=fixture(true)
  let compared=0,bytes=0
  try{
    for(const {index} of mountainRoutes){
      selectPass(index)
      for(const dir of [1,-1]){
        // In particular exercise the same facade as its selected route changes.
        const route=index%2?tougeCourse(dir,index):dir===1?downhill:uphill
        for(let i=0;i<145;i++){
          const s=(i<91?i:i-79)*.456713+.002*Math.sin(i*.53)+index*.023
          base.step(route,i,s);next.step(route,i,s)
          for(let j=0;j<3;j++){
            const l=base.scene.children[j],r=next.scene.children[j],g=l.geometry
            assert.equal(r.visible,l.visible)
            assert.deepEqual(r.geometry.drawRange,g.drawRange)
            assert.equal(r.geometry.instanceCount,g.instanceCount)
            if(!l.visible)continue
            const n=j?g.instanceCount:(g.drawRange.count/12+1)*4
            for(const name of j?['origin','params']:['position','trace']){
              const a=prefix(l,name,n),b=prefix(r,name,n)
              assert(Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength)),[index,dir,i,j,name].join(':'))
              bytes+=a.byteLength
              g.attributes[name].clearUpdateRanges()
              r.geometry.attributes[name].clearUpdateRanges()
            }
            compared++
          }
        }
      }
    }
  }finally{selectPass(0)}
  assert(compared>4000&&bytes>8000000)
  assert(next.total<base.total*.28)
  console.log('standalone skid projection:',JSON.stringify({frames:mountainRoutes.length*2*145,compared,bytes,samples:[base.total,next.total]}))
})
