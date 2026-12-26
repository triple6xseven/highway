// v8 local supplement and v9 bounded numeric timing aggregates.
// Numbers measure wall time between game checkpoints, not CPU ownership:
// the OS, GC or a synchronous graphics call can all delay a checkpoint.
import {timingStages as stages} from '../diagnostics/format.js'

const dataWidth=2+stages.length, header=12, width=header+3*dataWidth
const capacity=8,wireCapacity=32
const rounded=n=>Math.round(n*10)/10

export class RideStages {
  active=false
  count=0
  now=0
  drawAt=null
  exit=null
  outside=0
  skips=0
  // Allocate only when the user explicitly starts the extended recorder.
  // Fixed storage; no per-callback arrays, records or performance marks.
  current=new Float64Array(dataWidth)
  previous=new Float64Array(dataWidth)
  largestSkip=new Float64Array(dataWidth)
  externalWork=new Float64Array(6)
  slots=new Float64Array(capacity*width)
  constructor(start,wire=false){
    this.start=start;this.largestSkip[0]=-1
    if(wire){this.slots=new Float64Array(wireCapacity*width);this.windowCounts=new Uint32Array(3);this.windowTotals=new Float64Array(stages.length);this.windowMax=new Float64Array(stages.length);this.windowExternal=new Float64Array(6)}
  }
  collectWindow(kind){
    if(!this.windowCounts)return
    this.windowCounts[kind===1?0:kind===2?1:2]++
    for(let i=0;i<stages.length;i++){
      const n=Math.max(0,this.current[i+2]);this.windowTotals[i]+=n;this.windowMax[i]=Math.max(this.windowMax[i],n)
    }
  }
  drainWindow(){
    if(!this.windowCounts)return []
    const count=this.windowCounts[0]+this.windowCounts[1]+this.windowCounts[2]
    const x=this.windowExternal
    const result=[...this.windowCounts,x[0],x[1]*10,x[2]*10,x[3],x[4]*10,x[5]*10,
      ...Array.from(this.windowTotals,n=>count?n*10:null),...Array.from(this.windowMax,n=>count?n*10:null)]
    this.windowCounts.fill(0);this.windowTotals.fill(0);this.windowMax.fill(0);x.fill(0)
    return result
  }
  wireSpans(){
    const result=new Map(),s=this.slots
    for(let i=0;i<this.count;i++){
      const row=i*width,values=[]
      for(let j=0;j<3;j++){
        const at=row+header+j*dataWidth
        for(let k=0;k<stages.length;k++)values.push(s[at]<0?null:Math.max(0,s[at+2+k])*10)
      }
      result.set(Math.round(s[row]),values)
    }
    return result
  }
  breakDraw(){
    this.drawAt=this.exit=null
    this.outside=this.skips=0
    this.externalWork.fill(0)
    this.largestSkip[0]=-1
  }
  begin(now){
    const t=performance.now()
    this.now=now
    this.active=true
    this.enter=this.tail=t
    this.last=-1
    this.current.fill(0)
    this.current[0]=Math.max(0,now-this.start)
    if(this.exit!==null)this.outside=Math.max(this.outside,t-this.exit)
  }
  mark(index){
    if(!this.active||index<=this.last||index>10)return
    const t=performance.now()
    this.current[2+index]+=t-this.tail
    this.last=index
    this.tail=t
  }
  // Charge an existing WebGL call to its own bucket, not twice to the
  // enclosing diagnostics stage. Invoked only inside that parent span.
  detail(parent,leaf,ms){
    if(!this.active||this.last!==parent-1||!(ms>0))return
    this.current[2+parent]-=ms
    this.current[2+leaf]+=ms
  }
  get betweenFrames(){return !this.active&&this.drawAt!==null}
  external(index,ms){
    if(!this.betweenFrames||!Number.isFinite(ms)||ms<0)return
    const a=this.externalWork
    a[index]++
    a[index+1]+=ms
    a[index+2]=Math.max(a[index+2],ms)
    if(this.windowExternal){const b=this.windowExternal;b[index]++;b[index+1]+=ms;b[index+2]=Math.max(b[index+2],ms)}
  }
  hudReflow(ms){this.external(0,ms)}
  viewportResize(ms){this.external(3,ms)}
  queue(ms,fence=false){this.detail(fence?10:0,fence?14:13,ms)}
  sample(ms){this.detail(0,15,ms)}
  downhillBuild(ms,sliced){this.detail(7,sliced?17:16,ms)}
  // kind: 1 submitted drive, 2 pacing skip, 0 pause/menu/replay/etc.
  end(kind,hangarRide=0,airborne=false){
    if(!this.active)return
    this.active=false
    if(!kind){if(this.windowCounts){this.current[14]+=performance.now()-this.tail;this.collectWindow(kind)}this.breakDraw();return}
    const t=performance.now(),now=this.now,current=this.current
    current[this.last===10&&kind===1?13:14]+=t-this.tail
    current[1]=t-this.enter
    this.collectWindow(kind)
    this.exit=t
    if(kind===2){
      if(this.drawAt!==null){
        this.skips++
        if(this.largestSkip[0]<0||current[1]>this.largestSkip[1])this.largestSkip.set(current)
      }
      return
    }
    const gap=this.drawAt===null?0:now-this.drawAt
    if(gap>33)this.keep(gap,hangarRide,airborne)
    this.previous.set(current)
    this.drawAt=now
    this.skips=this.outside=0
    this.externalWork.fill(0)
    this.largestSkip[0]=-1
  }
  keep(gap,hangarRide,airborne){
    const s=this.slots
    let row=this.count*width
    if(this.count<this.slots.length/width)this.count++
    else{
      row=0
      for(let i=width;i<s.length;i+=width)if(s[i+1]<s[row+1])row=i
      if(gap<=s[row+1])return
    }
    s[row]=this.current[0]
    s[row+1]=gap
    s[row+2]=this.outside
    s[row+3]=this.skips
    s[row+4]=hangarRide||0
    s[row+5]=+airborne
    s.set(this.externalWork,row+6)
    s.set(this.previous,row+header)
    s.set(this.largestSkip,row+header+dataWidth)
    s.set(this.current,row+header+2*dataWidth)
  }
  report(build){
    const spans=Array.from({length:this.count},(_,i)=>{
      const s=this.slots,row=i*width,outs=s[row+2]
      let dominant={callback:'outside',stage:'outsideCallbacks',ms:rounded(outs)},top=outs
      function read(name,base){
        if(s[base]<0)return null
        const elapsed={}
        for(let i=0;i<stages.length;i++){
          const t=s[base+2+i],m=rounded(t)
          if(m>0)elapsed[stages[i]]=m
          if(t>top){
            top=t
            dominant={callback:name,stage:stages[i],ms:m}
          }
        }
        return {atMs:rounded(s[base]),workMs:rounded(s[base+1]),stages:elapsed}
      }
      const external={}
      for(const [name,base] of [['hudReflow',row+6],['viewportResize',row+9]]){
        if(s[base])external[name]={count:s[base],totalMs:rounded(s[base+1]),maxMs:rounded(s[base+2])}
      }
      const previousDraw=read('previousDraw',row+header)
      const largestSkip=read('largestSkip',row+header+dataWidth)
      const currentDraw=read('currentDraw',row+header+2*dataWidth)
      return {drawAtMs:rounded(s[row]),drawGapMs:rounded(s[row+1]),outsideMaxMs:rounded(outs),
        skippedCallbacks:s[row+3],...(s[row+4]?{hangarRide:s[row+4],airborne:!!s[row+5]}:{}),
        ...(s[row+6]||s[row+9]?{outsideGameTasks:external}:{}),
        dominant,previousDraw,largestSkip,currentDraw}
    }).sort((a,b)=>b.drawGapMs-a.drawGapMs)
    return {version:1,build,log:null,note:'Wall-clock checkpoints, not proof of what ran or blocked within a span. Times in ms relative to recording. Only draw gaps over 33 ms are kept.',spans}
  }
}
