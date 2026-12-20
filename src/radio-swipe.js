// One gesture makes one choice. Small thumb wobble still counts as a tap;
// a vertical move cannot turn into a late station change.
const dominance=1.35
const tapRadius=9

export class RadioSwipe {
  contact=null
  constructor(width=140){
    this.range=Math.max(18,Math.min(26,Math.round(width*.17)))
  }
  begin(id,x,y){
    if(this.contact)return false
    this.contact={id,x,y,farthest:0,axis:null}
    return true
  }
  move(id,x,y){
    const c=this.contact
    if(!c||id!==c.id)return null
    const dx=x-c.x,dy=y-c.y,h=Math.abs(dx),v=Math.abs(dy)
    c.farthest=Math.max(c.farthest,Math.hypot(dx,dy))
    if(!c.axis&&c.farthest>tapRadius){
      if(h>=dominance*v)c.axis='x'
      else if(v>=dominance*h)c.axis='y'
    }
    return c.axis==='x'&&h>=tapRadius?(dx<0?'left':'right'):null
  }
  end(id,x,y){
    const c=this.contact
    if(!c||id!==c.id)return null
    this.move(id,x,y)
    this.contact=null
    const dx=x-c.x,dy=y-c.y
    if(c.axis==='x'&&Math.abs(dx)>=this.range&&Math.abs(dx)>=dominance*Math.abs(dy))
      return {type:'step',direction:dx<0?1:-1}
    return {type:c.farthest<=tapRadius?'tap':'cancel'}
  }
  cancel(id){
    if(this.contact&&id===this.contact.id){this.contact=null;return true}
    return false
  }
}
