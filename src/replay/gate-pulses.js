// Pulses are held timestamps, not interpolated values. The City's judge
// changes them only on a gate crossing or reset. Adjacent film samples
// can share one immutable snapshot; the live judge never shares its array.
export class GatePulses{
  constructor(capacity,width){
    this.rows=new Array(capacity)
    this.width=width
    this.bytes=0
  }
  write(slot,events){
    const live=events?.pulses
    const old=this.rows[slot]
    const version=events?.pulseRevision
    const unchanged=live&&version!==undefined&&live===this.source&&version===this.version
    let row=unchanged?this.latest:null
    if(!unchanged&&live){
      // A detached/plain event source can lack a revision (e.g. scene
      // tools). Compare its values and apply the same nullish default.
      const prev=this.latest
      let same=!!prev,empty=true
      for(let k=0;k<this.width;k++){
        const v=Math.fround(live[k]??-100)
        if(v!==-100)empty=false
        if(same&&!Object.is(v,prev.values[k]))same=false
      }
      if(!empty){
        if(same)row=prev
        else{
          // The overwritten slot's last reference can be recycled immediately.
          row=old?.refs===1?old:this.spare
          if(!row){row={refs:0,values:new Float32Array(this.width)};this.bytes+=row.values.byteLength}
          if(row===this.spare)this.spare=null
          if(live instanceof Float32Array&&live.length===this.width)row.values.set(live)
          else for(let k=0;k<this.width;k++)row.values[k]=live[k]??-100
        }
      }
    }
    if(old!==row){
      if(old&&!--old.refs){
        // Keep only one spare even after a burst. Released rows cannot
        // accumulate for the rest of the ride.
        if(this.spare)this.bytes-=this.spare.values.byteLength
        this.spare=old
      }
      if(row)row.refs++
      this.rows[slot]=row
    }
    this.latest=row;this.source=live;this.version=version
  }
  read(slot,out){
    const row=this.rows[slot]
    if(row)out.set(row.values)
    else out.fill(-100)
  }
}
