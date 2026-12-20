import {districtName,zones,quarters,eventById} from './atlas.js'
import {biomes} from './biomes.js'
import {cityPockets,localPocket} from './pockets.js'
import {climbs,ridgeOf} from './climbs.js'

const key='highway.city.explore1'
const places=new Set([...zones.map(z=>z.name),...quarters,...biomes.map(b=>b.title),...cityPockets.map(b=>b.title)])
const ids=new Set(climbs.map(g=>g.id))

// Exploration is independent of car, assists, challenge visibility and
// record books. Only real entries unlock a pass, not joining a friend on it.
export class Exploration{
  places=new Set()
  passes=new Set()
  get total(){return places.size}
  get routes(){return climbs.length}
  mergeStored(){
    try{
      const data=this.storage?.getItem(key)
      if(data&&data.length<=1024)for(const value of data.split('|')){
        if(ids.has(value))this.passes.add(value)
        if(places.has(value))this.places.add(value)
      }
    }catch{}
  }
  load(storage,completed){
    this.storage=storage
    this.mergeStored()
    for(const id of completed){
      const a=eventById[id]
      if(a?.climb)this.passes.add(id)
      else if(a)this.places.add(a.biome?.title??districtName(a.targetX??a.x,a.targetZ??a.z))
    }
    return this
  }
  visit(game){
    const p=game.player
    let pass
    if(p.ridge){
      const g=ridgeOf(p)
      if(!g||(!game.climbing&&!game.portalStart)||p.climb<10||this.passes.has(g.id))return
      this.passes.add(g.id)
      pass=g
    }else{
      if(this.places.size===places.size)return
      const name=districtName(p.x,p.z),pocket=localPocket(p.x,p.z)
      if(this.places.has(name)&&(!pocket||this.places.has(pocket.title)))return
      this.places.add(name)
      if(pocket)this.places.add(pocket.title)
    }
    // A resumed tab must not discard discoveries another drive already saved.
    this.mergeStored()
    try{this.storage?.setItem(key,[...this.places,...this.passes].join('|'))}catch{}
    return pass
  }
}
export const exploration=new Exploration()
