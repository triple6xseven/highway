import {sourceScenes} from './original-scenery.mjs'
import {writeFileSync} from 'node:fs'
import * as T from 'three'
import assert from 'node:assert/strict'
const scenery=sourceScenes()
const f=[]
let instances=0,activeGroups=new Set()
for(const [station,seed] of [[0,0],[250,31],[469.5,963],[690,721],[1260,0xffffffff],[1640,2],[2100,31],[2520,963],[8888,0xdeadbeef]])for(const reverse of [false,true])for(const detail of [0,2.4,3]){
  const frame={station,seed,wide:detail!==0,reverse,menu:station===0&&detail===0&&!reverse,eco:detail===0,reduced:detail===0,
    clock:station/38+detail,flow:detail===3?.6:0,detail,factor:detail===0?.08:detail===3?1:.69,start:Math.round(station)%3}
  const ramps=scenery.update(frame)
  const batches=[]
  for(const {id,object:o} of scenery.objects){
    if(!o.isInstancedMesh||!o.visible)continue
    const rows=[]
    for(let i=0;i<o.count;i++){
      const board=o.geometry.attributes.board,opacity=o.geometry.attributes.hwOpacity
      const matrix=Array.from(o.instanceMatrix.array.subarray(i*16,i*16+16))
      assert.equal(matrix.length,16)
      const row={matrix,opacity:opacity?.getX(i)??1,board:board?Array.from(board.array.subarray(i*4,i*4+4)):[0,0,0,0]}
      rows.push(row);instances++
    }
    if(rows.length)activeGroups.add(id)
    batches.push({id,rows})
  }
  const motes=scenery.objects.find(x=>x.id==="coast.motes").object,dust=scenery.objects.find(x=>x.id==="wraith.dust").object
  f.push({frame,batches,ramps,motesPointCount:motes.visible?330:0,wraithDustPointCount:dust.visible?dust.geometry.drawRange.count:0})
}
console.log('SOLO_HIGHWAY_SCENERY_INSTANCES_SOURCE_PASS frames='+f.length+' instances='+instances+' activePools='+activeGroups.size)
writeFileSync(process.argv[2],JSON.stringify(f))
