import {isPrint,prints} from '../vinyl-book.js'

// Render-only token, never deserialized or transmitted. The material decodes
// this exact accepted revision into its own disposable canvas on selection.
// Tokens held by old frames must not keep evicted strings or whole tapes alive.
const wires=new WeakMap()
export const isRecordedPrint=value=>wires.has(value)
export const recordedPrintWire=token=>wires.get(token)
export const replayInk=finish=>finish&&Object.hasOwn(finish,'replayInk')?finish.replayInk:finish?.ink

const maxRevisions=8,maxBytes=4*65537*2
export class FilmPrints{
  rows=new Map()
  bytes=0
  drop(){
    const id=this.rows.keys().next().value,token=this.rows.get(id)
    this.bytes-=wires.get(token).length*2
    wires.set(token,null) // retained frames still identify this as a film token
    this.rows.delete(id)
  }
  trim(space){
    while(this.rows.size&&this.bytes>space)this.drop()
  }
  clear(){this.trim(0)}
  capture(id,space){
    if(!isPrint(id))return null
    const saved=this.rows.get(id)
    if(saved)return saved
    // Only borrow validated payloads already accepted by the game's print
    // cache. No network request, storage scan, rasterization or cache write.
    const wire=prints.records.get(id)
    if(!wire)return null
    const size=wire.length*2,limit=Math.min(space,maxBytes)
    if(size>limit)return null
    this.trim(limit-size)
    if(this.rows.size===maxRevisions)this.drop()
    const token=Object.freeze({id})
    this.rows.set(id,token)
    wires.set(token,wire)
    this.bytes+=size
    return token
  }
}
