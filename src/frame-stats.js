// Three bounded CPU timelines. Store values in place and sort only when
// the optional overlay or an on-demand report requests a distribution.
const capacity=180
const round=n=>Math.round(n*100)/100
const percentile=(sorted,q)=>round(sorted[Math.max(0,Math.ceil(sorted.length*q)-1)]||0)
function distribution(values,n){
  const copy=values.slice(0,n).sort()
  return {p50:percentile(copy,.5),p95:percentile(copy,.95),p99:percentile(copy,.99),max:round(copy[n-1]||0)}
}
// Timer samples are opt-in. Never wait for the GPU or mistake CPU
// submission time for completion. At most one query can be outstanding.
class GpuSamples{
  samples=new Float32Array(60)
  count=0
  next=0
  frames=0
  gl=null
  query=null
  pending=false
  latest=null
  reset(){
    if(this.query&&!this.gl.isContextLost())this.gl.deleteQuery(this.query)
    this.query=this.gl=this.timer=null
    this.pending=false
    this.frames=this.count=this.next=0
    this.latest=null
  }
  begin(renderer){
    if(this.frames++%6)return false
    if(!this.gl){
      this.gl=renderer.getContext()
      this.timer=this.gl.getExtension('EXT_disjoint_timer_query_webgl2')
    }
    const gl=this.gl,ext=this.timer
    if(!ext||gl.isContextLost())return false
    if(this.pending){
      if(!gl.getQueryParameter(this.query,gl.QUERY_RESULT_AVAILABLE))return false
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
        this.latest=null
        this.count=this.next=0
      }else{
        const ms=gl.getQueryParameter(this.query,gl.QUERY_RESULT)*1e-6
        if(ms>0&&Number.isFinite(ms)){
          this.latest=round(ms)
          this.samples[this.next]=ms
          this.next=(this.next+1)%this.samples.length
          this.count=Math.min(this.count+1,this.samples.length)
        }
      }
      this.pending=false
    }
    if(gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY))return false
    // A completed object can be measured again, but an unavailable result
    // must not be overwritten. Keep one driver allocation for this context.
    this.query??=gl.createQuery()
    if(!this.query)return false
    gl.beginQuery(ext.TIME_ELAPSED_EXT,this.query)
    this.pending=true
    return true
  }
  end(){
    this.gl.endQuery(this.timer.TIME_ELAPSED_EXT)
  }
  report(){
    return this.count?{...distribution(this.samples,this.count),samples:this.count}:null
  }
}
export class FrameStats{
  gpu=new GpuSamples()
  frame=new Float32Array(capacity)
  sim=new Float32Array(capacity)
  render=new Float32Array(capacity)
  ticks=new Uint16Array(capacity)
  callbacks=new Uint32Array(capacity)
  constructor(){this.reset()}
  reset(){
    this.gpu.reset()
    this.n=this.index=this.since=this.steps=this.cost=this.last=this.arrivals=0
  }
  simulation(ms,ticks){
    // Called on every driving animation callback, even when pacing skips a draw.
    this.arrivals++
    this.steps+=Math.max(0,ticks)
    this.cost+=ms
  }
  record(now,submit){
    if(this.last){
      const i=this.index
      this.frame[i]=now-this.last
      this.sim[i]=this.cost
      this.ticks[i]=this.steps
      this.callbacks[i]=this.arrivals
      this.render[i]=submit
      this.n=Math.min(capacity,this.n+1)
      this.index=(i+1)%capacity
    }
    this.last=now
    this.steps=this.cost=this.arrivals=0
  }
  report(){
    let elapsed=0,steps=0,arrivals=0
    for(let i=0;i<this.n;i++){elapsed+=this.frame[i];steps+=this.ticks[i];arrivals+=this.callbacks[i]}
    return {gpuMs:this.gpu.report(),fps:elapsed?round(1000*this.n/elapsed):null,callbackFps:elapsed?round(1000*arrivals/elapsed):null,timingSamples:this.n,
      frameMs:distribution(this.frame,this.n),simulationAndGameMs:distribution(this.sim,this.n),
      renderSubmissionMs:distribution(this.render,this.n),physicsTicksPerFrame:this.n?round(steps/this.n):0}
  }
  overlay(now,element,world,car,ping){
    if(element.hidden||now-this.since<520)return
    this.since=now
    const a=this.report(),b=world.report(),d=car.dynamics
    const degree=180/Math.PI
    element.textContent=[
      Math.round(a.fps||0)+' FPS · '+b.resolution.join('×')+' · L'+b.loadLevel+(b.graphicsPreset==='pc'?(b.pcEffects?(b.pcHeavyEffects===false?' · PC light':b.pcFullEffects?' · PC full':' · PC compact'):' · PC off'):''),
      'Frame p95 '+a.frameMs.p95+' ms · callbacks '+Math.round(a.callbackFps||0)+'/s',
      'Sim '+a.simulationAndGameMs.p50+' · CPU draw '+a.renderSubmissionMs.p50,
      ...(a.gpuMs?['GPU '+a.gpuMs.p50+' · p95 '+a.gpuMs.p95+' ms']:[]),
      b.draws+' calls · '+Math.round(b.triangles/1000)+'k tris',
      'Slip '+Math.round((car.slip||0)*degree)+'° · yaw '+Math.round((d?.yawRate||0)*degree)+'°/s'+(ping?' · '+ping+'ms':'')
    ].join('\n')
  }
}
