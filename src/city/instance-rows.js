// Instanced meshes keep compact, visible prefixes. Compare in the same
// precision as WebGL and publish at most one span per field per frame.
// Pending ranges can survive a hidden draw or a context restoration.
export class ChangedRows {
  constructor(field){
    this.field=field
    this.first=field.count
    this.last=-1
  }
  mark(row){
    if(row<this.first)this.first=row
    if(row>this.last)this.last=row
  }
  scalar(row,value){
    const a=this.field.array,v=Math.fround(value)
    if(a[row]===v)return
    a[row]=v
    this.mark(row)
  }
  flush(){
    if(this.last<0)return
    const a=this.field,start=this.first*a.itemSize,end=(this.last+1)*a.itemSize
    const pending=a.updateRanges[0]
    if(pending){
      const offset=Math.min(pending.start,start)
      pending.count=Math.max(pending.start+pending.count,end)-offset
      pending.start=offset
    }else a.addUpdateRange(start,end-start)
    a.needsUpdate=true
    this.first=a.count
    this.last=-1
  }
}
