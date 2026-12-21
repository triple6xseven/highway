import {elevation} from './atlas.js'

const storagePrefix='highway.city.field-note1.'
const radius=4.5,maxSpeed=5.5,dwell=.75
export const fieldSites=Object.freeze([
  Object.freeze({id:'dawn-dial',title:'Dawn Dial',zone:3,x:-500,z:79.6,fieldNote:true,
    approach:'From Temple Drift avenue, turn west between the columns toward the brass dial.',
    note:'The dial’s brass blade once told the lamplighters when to light the avenue.'}),
  Object.freeze({id:'tape-bandstand',title:'Tape Beach Bandstand',zone:7,x:67.5,z:734,fieldNote:true,
    approach:'Turn south from the beach cross street onto the apron beside the bandstand.',
    note:'Local DJs used the bandstand apron as a dance floor between sets.'}),
  Object.freeze({id:'relay-commons',title:'Relay Commons',zone:2,x:547,z:-634,fieldNote:true,
    approach:'Turn in from the cross street south of Relay Yard and follow the cyan inlays.',
    note:'Before the relay towers, the mural marked a handoff for night couriers.'})
])

// One flag per site: independent tabs discovering different sites cannot
// overwrite one another. Only known IDs are read, and a blocked store
// still remembers notes for the current page lifetime.
export class FieldNotes{
  found=new Set()
  load(storage){
    this.storage=storage
    this.mergeStored()
    return this
  }
  mergeStored(){
    for(const site of fieldSites)if(this.stored(site))this.found.add(site.id)
  }
  stored(site){
    try{return this.storage?.getItem(storagePrefix+site.id)==='1'}catch{return false}
  }
  discover(site){
    if(this.found.has(site.id))return false
    this.found.add(site.id)
    if(this.stored(site))return false
    try{this.storage?.setItem(storagePrefix+site.id,'1')}catch{}
    return true
  }
  follow(game){return new FieldVisit(this,game)}
}

class FieldVisit{
  #time=-Infinity
  #warps=-1
  #ready=false
  #site
  #wait=0
  #receipt
  constructor(book,game){this.book=book;this.game=game}
  tick(dt){
    const game=this.game,p=game.player,book=this.book
    if(book.found.size===fieldSites.length)return
    if(this.#warps!==game.warps||game.time<this.#time){
      this.#ready=false
      this.#site=undefined
      this.#wait=0
    }
    this.#time=game.time
    this.#warps=game.warps
    if(!(dt>0&&dt<=.05)||!p.alive||p.ridge||p.prototype||p.airborne||game.inspecting||
      game.cinematic||game.match?.localAway||game.match?.local===true||game.arena?.active||
      game.match?.battle?.current||game.daily?.status==='ready'||game.daily?.status==='running'){
      this.#wait=0
      return
    }
    let here
    // Fixed points are far from the world seam; do not loop through tiles,
    // carve collision shapes, allocate receipts or touch storage here.
    for(const site of fieldSites){
      if(book.found.has(site.id))continue
      const x=p.x-site.x,z=p.z-site.z
      if(x*x+z*z<radius*radius){here=site;break}
    }
    if(!here){
      this.#ready=true
      this.#site=undefined
      this.#wait=0
      return
    }
    if(!this.#ready||!(Math.abs(p.v)<maxSpeed)||p.impact>.15||
      !(Math.abs(p.altitude-elevation(p.x,p.z))<1.2)){
      this.#site=undefined
      this.#wait=0
      return
    }
    if(here!==this.#site){this.#site=here;this.#wait=0}
    this.#wait+=dt
    if(this.#wait+1e-8<dwell)return
    if(book.discover(here))this.#receipt=here
    this.#wait=0
  }
  take(){
    const site=this.#receipt
    this.#receipt=undefined
    return site
  }
}
