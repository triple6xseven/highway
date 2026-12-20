import {districtName,zones,quarters,eventById} from './atlas.js'
import {biomes} from './biomes.js'
import {cityPockets,localPocket} from './pockets.js'
import {climbs,ridgeOf} from './climbs.js'
import {orbitGate,passesOrbitGate} from './orbit-gate.js'

const key='highway.city.explore1'
// Older still-open builds preserve only their 11 known IDs under explore1.
const orbitKey='highway.city.orbit1', clearKey='highway.city.orbitClear1'
const places=new Set([...zones.map(z=>z.name),...quarters,...biomes.map(b=>b.title),...cityPockets.map(b=>b.title)])
const ids=new Set(climbs.map(g=>g.id))

// Exploration is independent of car, assists, challenge visibility and
// record books. Only real entries unlock a pass, not joining a friend on it.
export class Exploration{
  places=new Set()
  passes=new Set()
  orbitCleared=false
  get total(){return places.size}
  get routes(){return climbs.length+1}
  mergeStored(){
    try{
      if(this.storage?.getItem(orbitKey)==='1'){
        this.passes.add(orbitGate.id)
        if(this.storage?.getItem(clearKey)==='1')this.orbitCleared=true
      }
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
  clearOrbit(){
    if(!this.passes.has(orbitGate.id)||this.orbitCleared)return false
    this.orbitCleared=true
    try{this.storage?.setItem(clearKey,'1')}catch{}
    return true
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
      if(!this.passes.has(orbitGate.id)&&passesOrbitGate(game)){
        this.passes.add(orbitGate.id)
        pass=orbitGate
        try{this.storage?.setItem(orbitKey,'1')}catch{}
      }
      if(this.places.size===places.size)return pass
      const name=districtName(p.x,p.z),pocket=localPocket(p.x,p.z)
      if(this.places.has(name)&&(!pocket||this.places.has(pocket.title)))return pass
      this.places.add(name)
      if(pocket)this.places.add(pocket.title)
    }
    // A resumed tab must not discard discoveries another drive already saved.
    this.mergeStored()
    const mountain=[...this.passes].filter(id=>id!==orbitGate.id)
    try{this.storage?.setItem(key,[...this.places,...mountain].join('|'))}catch{}
    return pass
  }
}
export const exploration=new Exploration()
