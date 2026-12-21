import {elevation,mapDistrict,wrap} from './atlas.js'
import {half,size} from './grid.js'

// Append only: each index is a permanent collectible ID. Heights are axle elevations, not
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
  [480,601],[529,562],[840,647],[960,888],[600,998],
  // Second trail (IDs 50–69). Follow the architecture and trail markers:
  // Firefly Fen and the second crest on the Orchid Wash dirt line.
  [-836,-706],[-545,-533],
  // Pearl Cathedral and the northern Sunken Observatory approach.
  [5,-843],[-115,-1005],
  // Windglass survey fins, the winter market backstreet and Relay Yard.
  [835,-989],[957,-698],[513,-652],
  // Opal Garden and the inner edge of the marble arcade.
  [-836,102],[-473,-103],
  // Solar Court and the approach to the orbital radar.
  [-43,49],[7,-161],
  // Copper Canopy avenue and the mushroom wood's eastern lantern road.
  [844,294],[958,157],
  // Ember Vale and a level crossing between Cinder Spine's crests.
  [-836,858],[-1016,842],
  // Siren Dunes and the quiet side of the promenade.
  [177,535],[38,575],
  // Moonchalk Basin, the Orrery walk and the basilica's eastern bypass.
  [715,805],[838,752],[594,420]
].map(([x,z,y=elevation(x,z),jump=false],id)=>({id,x,z,y,jump,zone:mapDistrict(x,z)}))

// The pickup radius is 2.4 m, not a whole 120 m scenery block.
// Use 30 m cells and a small bounded lookup, independent of geometry.
// The 3 m skirt crosses every cell a valid pickup can enter, including
// the world seam. Insert in collectible ID order as in the original loop.
const cellSize=30, columns=size/cellSize
const cellAt=(x,z)=>Math.floor((wrap(x)+half)/cellSize)+columns*Math.floor((wrap(z)+half)/cellSize)
const cells=new Uint16Array(columns*columns),buckets=[null]
for(const item of relics){
  for(const dx of [-3,3])for(const dz of [-3,3]){
    const index=cellAt(item.x+dx,item.z+dz)
    if(!cells[index]){cells[index]=buckets.length;buckets.push([])}
    const cell=buckets[cells[index]]
    if(cell.at(-1)!==item)cell.push(item)
  }
}
// The shipped client's reader accepts exactly 50 bits. Never lengthen its
// key: a cached/offline build must still see the player's original finds.
// The append-only ledger includes that prefix as a backup against stale
// tabs. Never migrate on read; a fresh profile or Lobby visit writes nothing.
const originalKey='highway.reflex.r1',originalCount=50,ledgerKey='highway.reflex.r2'
const bitmap=value=>typeof value==='string'&&value.length<=4096&&/^[01]+$/.test(value)?value:''
function mergeFound(found,bits){
  for(let id=0;id<Math.min(relics.length,bits.length);id++)if(bits[id]==='1')found.add(id)
}
function readProgress(storage,found){
  const original=bitmap(storage.getItem(originalKey)),ledger=bitmap(storage.getItem(ledgerKey))
  if(original.length===originalCount)mergeFound(found,original)
  mergeFound(found,ledger)
  return {original,ledger}
}
export class RelicHunt{
  found=new Set()
  dirty=false
  constructor(storage){
    try{
      this.storage=storage??globalThis.localStorage
      if(this.storage)readProgress(this.storage,this.found)
    }catch{}
  }
  get left(){return relics.length-this.found.size}
  remaining(zone){
    return relics.filter(r=>r.zone===zone&&!this.found.has(r.id)).length
  }
  tick(p){
    if(!this.left)return
    const bucket=buckets[cells[cellAt(p.x,p.z)]]
    if(!bucket)return
    for(const r of bucket){
      if(this.found.has(r.id)||r.jump&&!p.airborne)continue
      if(Math.abs(p.altitude-r.y)>(r.jump?2.45:1.55))continue
      if(wrap(p.x-r.x)**2+wrap(p.z-r.z)**2>5.76)continue
      this.found.add(r.id)
      this.dirty=true
    }
  }
  save(){
    this.dirty=false
    if(!this.storage)return
    try{
      // Re-read on pickup so a later save from a second open run cannot
      // simply replace the first run's finds. Keep unknown future IDs.
      const {original,ledger}=readProgress(this.storage,this.found)
      const bits=relics.map(r=>this.found.has(r.id)?1:0).join('')+ledger.slice(relics.length)
      if(bits!==ledger)this.storage.setItem(ledgerKey,bits)
      const prefix=bits.slice(0,originalCount)
      if(prefix!==original)this.storage.setItem(originalKey,prefix)
    }catch{}
  }
}
