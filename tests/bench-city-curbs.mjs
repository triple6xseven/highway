// Compare only CPU curb packing, not texture uploads, GPU draw or device FPS.
// node tests/bench-city-curbs.mjs /tmp/highway-curb-bench.json
import {writeFileSync} from 'node:fs'
import {chunks} from './../src/city/blocks.js'
import {gateTile} from './../src/city/climbs.js'
import {paved} from './../src/city/curbs.js'
import {trailAt} from './../src/city/trails.js'
import {TileWriter,sidewalk} from './../src/city/blocks-view.js'
import {faceByFace} from './city-curb-reference.js'

const arts=[faceByFace,sidewalk],cases=chunks.map(tile=>({tile,gate:gateTile(tile.x,tile.z)}))
const writers=arts.map(()=>new TileWriter())
function build(side,rounds){
 const start=performance.now(),cpu=process.cpuUsage(),paint=arts[side],writer=writers[side]
 let faces=0
 for(let r=0;r<rounds;r++)for(const {tile,gate} of cases){
  paint(writer,tile,gate)
  faces+=writer.elements/6
  writer.reset()
 }
 const use=process.cpuUsage(cpu)
 return {cpu:(use.user+use.system)/1000,wall:performance.now()-start,faces}
}
for(let i=0;i<8;i++){build(i%2,3);build(1-i%2,3)}
const pairs=[]
for(let i=0;i<31;i++){
 const a=i%2,b=1-a,row=[]
 row[a]=build(a,4);row[b]=build(b,4)
 if(row[a].faces!==row[b].faces)throw Error('Different quad count')
 pairs.push(row)
}
const sample=(d,p)=>{d.sort((a,b)=>a-b);return d[Math.ceil(p*d.length)-1]}
const compare=metric=>{
  const base=pairs.map(r=>r[0][metric]),candidate=pairs.map(r=>r[1][metric]),delta=pairs.map(r=>r[1][metric]-r[0][metric])
  return {median:[sample(base,.50),sample(candidate,.50)],p95:[sample(base,.95),sample(candidate,.95)],medDelta:sample(delta,.50),
    wins:delta.filter(x=>x<0).length}
}
let samples=0,reused=0,grates=0,pavedCount=0
for(const {tile,gate} of cases){
 if(!paved(tile.x,tile.z))continue
 pavedCount++
 for(const axis of [0,1])for(const side of [-1,1]){
  const gap=!axis&&(gate&&side===-gate.dir||trailAt(tile.x,tile.z)),segments=gap?12:16
  samples+=12*segments
  reused+=4*segments+(gap?8:4)
  grates+=gap?3:4
 }
}
const summary={runs:pairs.length,perPairBuilds:4,cityTiles:cases.length,pavedCount,
  heightSamples:[samples+grates,reused+grates],facesPerCity:pairs[0][0].faces/4,cpu:compare('cpu'),wall:compare('wall')}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({summary,pairs},null,2))
console.log(JSON.stringify(summary))
