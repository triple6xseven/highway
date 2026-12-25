// Three consumes updateRanges synchronously and clears the array. Keep one
// descriptor with its owning attribute rather than allocating another object
// for every drive frame. Never share descriptors between attributes.
const span=Symbol('highway upload range')
function queueSpan(attribute,start,count){
  const range=attribute[span]??={start:0,count:0}
  range.start=start;range.count=count
  attribute.updateRanges.push(range)
}

// The caller overwrote the entire visible prefix. Older pending ranges may
// include now-hidden rows; if those rows return they will be written again.
// First allocation/restoration still uploads the whole array in Three.
export function uploadPrefix(attribute,rows){
  const count=rows*attribute.itemSize
  attribute.clearUpdateRanges()
  if(count<attribute.array.length)queueSpan(attribute,0,count)
  attribute.needsUpdate=true
}

// Publish at most one changed vertex/instance span per attribute per frame.
// Compare scalar writes in the same precision as WebGL.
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
    }else queueSpan(a,start,end-start)
    a.needsUpdate=true
    this.first=a.count
    this.last=-1
  }
}
