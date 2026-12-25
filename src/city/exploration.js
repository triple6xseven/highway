import {districtName,zones,quarters,eventById} from './atlas.js'
import {biomes} from './biomes.js'
import {cityPockets,localPocket} from './pockets.js'
import {climbs,ridgeOf} from './climbs.js'
import {orbitGate,passesOrbitGate} from './orbit-gate.js'
import {cathedralGate,passesCathedralGate} from './cathedral-gate.js'
import {FieldNotes} from './offroad-discovery.js'
import {isSoloNitroPractice} from '../nitro-practice.js'

const key='highway.city.explore1'
// Keep the physical ring discovery across upgrades, independently of the
// standalone road. The retired platform-mode clear is deliberately untouched.
const orbitKey='highway.city.orbit1'
const cathedralKey='highway.city.cathedral1'
const places=new Set([...zones.map(z=>z.name),...quarters,...biomes.map(b=>b.title),...cityPockets.map(b=>b.title)])
const ids=new Set(climbs.map(g=>g.id))

// Exploration is independent of car, assists, challenge visibility and
// record books. Only real entries unlock a pass, not joining a friend on it.
export class Exploration{
  places=new Set()
  notes=new FieldNotes()
  passes=new Set()
  get total(){return places.size}
  get routes(){return climbs.length+2}
  mergeStored(){
    try{
      if(this.storage?.getItem(orbitKey)==='1')this.passes.add(orbitGate.id)
      if(this.storage?.getItem(cathedralKey)==='1')this.passes.add(cathedralGate.id)
      const data=this.storage?.getItem(key)
      if(data&&data.length<=1024)for(const value of data.split('|')){
        if(ids.has(value))this.passes.add(value)
        if(places.has(value))this.places.add(value)
      }
    }catch{}
  }
  load(storage,completed){
    this.storage=storage
    this.notes.load(storage)
    this.mergeStored()
    for(const id of completed){
      const a=eventById[id]
      if(a?.climb)this.passes.add(id)
      else if(a)this.places.add(a.biome?.title??districtName(a.targetX??a.x,a.targetZ??a.z))
    }
    return this
  }
  follow(game){
    // The full City ride opts in. Split seats and replays are private
    // simulations; a companion does not disqualify the primary driver.
    if(!game.city||game.cinematic||game.match?.local===true||isSoloNitroPractice(game))return null
    return new ExplorationRide(this,game)
  }
  visit(game,samplePlace=true){
    const p=game.player
    let pass
    if(p.ridge){
      const g=ridgeOf(p)
      if(!g||(!game.climbing&&!game.portalStart)||p.climb<10||this.passes.has(g.id))return
      this.mergeStored()
      if(this.passes.has(g.id))return
      this.passes.add(g.id)
      pass=g
    }else{
      if(!this.passes.has(orbitGate.id)&&passesOrbitGate(game)){
        this.mergeStored()
        if(!this.passes.has(orbitGate.id)){
          this.passes.add(orbitGate.id)
          pass=orbitGate
          try{this.storage?.setItem(orbitKey,'1')}catch{}
        }
      }
      if(!this.passes.has(cathedralGate.id)&&passesCathedralGate(game)){
        this.mergeStored()
        if(!this.passes.has(cathedralGate.id)){
          this.passes.add(cathedralGate.id)
          pass=cathedralGate
          try{this.storage?.setItem(cathedralKey,'1')}catch{}
        }
      }
      if(!samplePlace||this.places.size===places.size)return pass
      const name=districtName(p.x,p.z),pocket=localPocket(p.x,p.z)
      if(this.places.has(name)&&(!pocket||this.places.has(pocket.title)))return pass
      this.places.add(name)
      if(pocket)this.places.add(pocket.title)
    }
    // A resumed tab must not discard discoveries another drive already saved.
    this.mergeStored()
    const mountain=[...this.passes].filter(id=>id!==orbitGate.id&&id!==cathedralGate.id)
    try{this.storage?.setItem(key,[...this.places,...mountain].join('|'))}catch{}
    return pass
  }
}

class ExplorationRide{
  #receipts=[]
  #x
  #z
  #ridge
  constructor(book,game){this.book=book;this.game=game;this.field=book.notes.follow(game)}
  tick(dt){
    const game=this.game
    this.field.tick(dt)
    if(game.match?.localAway||game.match?.local===true)return
    const {x,z,ridge}=game.player
    const samplePlace=x!==this.#x||z!==this.#z||ridge!==this.#ridge
    this.#x=x;this.#z=z;this.#ridge=ridge
    // Gate eligibility also depends on altitude and velocity, so skipping
    // repeated place lookups must not skip the fixed-step gate checks.
    const gate=this.book.visit(game,samplePlace)
    if(gate)this.#receipts.push({gate,count:this.book.passes.size})
  }
  take(){return this.#receipts.shift()}
}

export const exploration=new Exploration()
