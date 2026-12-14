// Three bounded CPU timelines. Store values in place and sort only when
// the optional overlay or an on-demand report requests a distribution.
const capacity=180
const round=n=>Math.round(n*100)/100
const percentile=(sorted,q)=>round(sorted[Math.max(0,Math.ceil(sorted.length*q)-1)]||0)
function distribution(values,n){
  const copy=values.slice(0,n).sort()
  return {p50:percentile(copy,.5),p95:percentile(copy,.95),p99:percentile(copy,.99),max:round(copy[n-1]||0)}
}
export class FrameStats{
  frame=new Float32Array(capacity)
  sim=new Float32Array(capacity)
  render=new Float32Array(capacity)
  ticks=new Uint16Array(capacity)
  constructor(){this.reset()}
  reset(){
    this.n=this.index=this.since=this.steps=this.cost=this.last=0
  }
  simulation(ms,ticks){
    this.steps+=Math.max(0,ticks)
    this.cost+=ms
  }
  record(now,submit){
    if(this.last){
      const i=this.index
      this.frame[i]=now-this.last
      this.sim[i]=this.cost
      this.ticks[i]=this.steps
      this.render[i]=submit
      this.n=Math.min(capacity,this.n+1)
      this.index=(i+1)%capacity
    }
    this.last=now
    this.steps=this.cost=0
  }
  report(){
    let elapsed=0,steps=0
    for(let i=0;i<this.n;i++){elapsed+=this.frame[i];steps+=this.ticks[i]}
    return {fps:elapsed?round(1000*this.n/elapsed):null,timingSamples:this.n,
      frameMs:distribution(this.frame,this.n),simulationAndGameMs:distribution(this.sim,this.n),
      renderSubmissionMs:distribution(this.render,this.n),physicsTicksPerFrame:this.n?round(steps/this.n):0}
  }
  overlay(now,element,world,car,ping){
    if(element.hidden||now-this.since<520)return
    this.since=now
    const a=this.report(),b=world.report(),d=car.dynamics
    const degree=180/Math.PI
    element.textContent=[
      Math.round(a.fps||0)+' FPS · '+b.resolution.join('×')+' · L'+b.loadLevel,
      'Frame p95 '+a.frameMs.p95+' ms',
      'Sim '+a.simulationAndGameMs.p50+' · CPU draw '+a.renderSubmissionMs.p50,
      b.draws+' calls · '+Math.round(b.triangles/1000)+'k tris',
      'Slip '+Math.round((car.slip||0)*degree)+'° · yaw '+Math.round((d?.yawRate||0)*degree)+'°/s'+(ping?' · '+ping+'ms':'')
    ].join('\n')
  }
}
