import {elevation,mapDistrict,wrap} from './atlas.js'
import {chunkIndex,chunks} from './blocks.js'

// Stable save order. Heights are axle elevations at interception, not
// offsets from the terrain under a flying car. The last flag requires air.
export const relics=[
  // Orchid Maze
  [-447,-369],[-720,-612],[-960,-887],[-600,-820],[-828,-480],
  // Abyss Choir and the drowned halls
  [0,-508],[-120,-900],[120,-780],[240,-614],[-240,-1040],[0,-994],
  // Signal East and the winter market
  [480,-562],[600,-622],[840,-793],[960,-456],[720,-965],
  // Asterion
  [-447,40],[-480,-170],[-720,281],[-960,-74],[-600,96],
  // Helios Plaza
  [0,79],[6,-21,14,true],[-240,-231],[120,183],[240,309],
  // Glassline, Prism Parking and the giant forest
  [480,12,13.65,true],[600,15,11.1,true],[600,-58,15,true],[600,-170,15.3,true],
  [419,154,7],[420,180,14],[960,-69],[840,71],[720,290],
  // Mount Lyra
  [-480,666],[-449,590],[-720,917],[-960,480],[-600,780],
  // Tape Beach and the returning reef
  [0,382,19,true],[33,535],[120,1020],[-240,864],[240,701],
  // Night Basilica
  [480,601],[529,562],[840,647],[960,888],[600,998]
].map(([x,z,y=elevation(x,z),jump=false],id)=>({id,x,z,y,jump,zone:mapDistrict(x,z)}))

const buckets=chunks.map(()=>[])
for(const item of relics){
  for(const dx of [-3,3])for(const dz of [-3,3]){
    const cell=buckets[chunkIndex(item.x+dx,item.z+dz)]
    if(!cell.includes(item))cell.push(item)
  }
}
const key='highway.reflex.r1'
export class RelicHunt{
  found=new Set()
  dirty=false
  constructor(){
    try{
      const data=localStorage.getItem(key)
      if(data?.length===relics.length)
        for(const r of relics)if(data[r.id]==='1')this.found.add(r.id)
    }catch{}
  }
  get left(){return relics.length-this.found.size}
  remaining(zone){
    return relics.filter(r=>r.zone===zone&&!this.found.has(r.id)).length
  }
  tick(p){
    if(!this.left)return
    for(const r of buckets[chunkIndex(p.x,p.z)]){
      if(this.found.has(r.id)||r.jump&&!p.airborne)continue
      if(Math.abs(p.altitude-r.y)>(r.jump?2.45:1.55))continue
      if(wrap(p.x-r.x)**2+wrap(p.z-r.z)**2>5.76)continue
      this.found.add(r.id)
      this.dirty=true
    }
  }
  save(){
    this.dirty=false
    try{localStorage.setItem(key,relics.map(r=>this.found.has(r.id)?1:0).join(''))}catch{}
  }
}
