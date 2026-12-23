// Optional local browser gate: node tests/city-queue-connected.mjs --timing.
// Separate a delayed *pong* from a gap in one driver's *poses*. Neither
// fault changes the sender, the healthy seat, clocks, rendering or wire data.
// Real submission intervals are observations, not GPU completion, iPhone FPS
// or a latency SLA. The transport is a controlled local Worker, not WAN.
import assert from 'node:assert/strict'
import {wrap} from '../src/city/grid.js'

export const timingPlugin={name:'observe-city-network-timing',transform(code,id){
  const inject=(marker,replacement)=>{
    assert.equal(code.split(marker).length,2,'Expected one timing boundary in '+id)
    return code.replace(marker,replacement)
  }
  if(id.endsWith('/src/online.js')){
    const marker='if(link===peer)receive(message,seat)'
    code=inject('if(!sample)return',
      'if(!sample)return;globalThis.cityLinkTiming?.ack(from,m.t,sample.ms)')
    return inject(marker,`if(link===peer){
      const probe=globalThis.cityLinkTiming
      if(!probe||!probe.intercept(message,seat,()=>{if(link===peer)receive(message,seat)}))
        receive(message,seat)
    }`)
  }
  if(id.endsWith('/src/main.js')){
    const marker='stats.record(now,submitMs)'
    return inject(marker,marker+';if(race.match?.city)globalThis.cityLinkTiming?.submit(performance.now(),submitMs,race.match)')
  }
}}
export function initTiming(){
  const probe=globalThis.cityLinkTiming={
    mode:'idle',frames:[],held:0,dropped:0,pongs:[0,0,0],poses:[0,0,0],lastDrop:0,
    ack(seat,t,ms){
      if(seat===2&&this.delayed?.sent===t)this.delayed.acceptedRttMs=ms
    },
    intercept(packet,seat,deliver){
      if(this.mode==='idle')return false
      if(packet.type==='pong'){
        if(seat===2&&this.mode==='pong'&&!this.held){
          this.held++
          const at=performance.now(),poses=this.poses[2]
          setTimeout(()=>{
            const now=performance.now()
            this.delayed={sent:packet.t,released:now,waitMs:now-at,posesWhileWaiting:this.poses[2]-poses,
              seqBefore:this.frames.at(-1)?.seq??0}
            deliver()
            this.pongs[2]++
          },900)
          return true
        }
        this.pongs[seat]++
      }
      if(packet.type==='cityPose'){
        if(seat===2&&this.mode==='gap'){
          this.dropped++;this.lastDrop=packet.seq
          return true
        }
        this.poses[seat]++
      }
      return false
    },
    submit(at,cpu,match){
      if(this.mode==='idle')return
      // Only read car/receipt state on a submitted draw; never enumerate GL
      // resources, run an extra RAF or render in the test observer.
      const d=match.drivers.find(d=>d.remoteSeat===2)
      if(!d?.previous)return
      this.frames.push({at,cpu,mode:this.mode,seq:d.previous.seq,age:at-d.lastReceived,
        lead:d.lead,motionLead:d.motionLead??d.lead,x:d.remote.x,z:d.remote.z,v:d.remote.v})
    }
  }
}

export async function runTiming({host,delayed,pages,stats,errors,wait}){
  const mark=mode=>host.evaluate(mode=>{
    const p=cityLinkTiming
    p.mode=mode
    return {poses:[...p.poses],pongs:[...p.pongs],at:performance.now()}
  },mode)
  const closes=stats.closed
  await delayed.keyboard.down('w')
  try{
    await mark('normal')
    await wait(host,()=>cityLinkTiming.frames.length>=12&&cityLinkTiming.frames.some(f=>f.v>1)&&cityLinkTiming.pongs[2]>0)
    const pong=await mark('pong')
    await wait(host,b=>{const p=cityLinkTiming,d=p.delayed;return d?.acceptedRttMs>0&&p.poses[1]>b.poses[1]&&
      p.frames.some(f=>f.at>=d.released&&f.mode==='pong'&&f.seq>d.seqBefore&&f.lead===.085)},pong)
    const gap=await mark('gap')
    await wait(host,b=>{const p=cityLinkTiming;return p.dropped>=4&&p.pongs[2]>b.pongs[2]&&
      p.poses[1]>b.poses[1]&&p.frames.some(f=>f.mode==='gap'&&f.age>500)},gap)
    const recovery=await mark('recover')
    await wait(host,b=>{const p=cityLinkTiming;return p.poses[2]>b.poses[2]&&
      p.frames.filter(f=>f.mode==='recover'&&f.seq>p.lastDrop).length>=8},recovery)
    const r=await host.evaluate(()=>{
      const p=cityLinkTiming
      p.mode='idle'
      return {delayed:p.delayed,frames:p.frames,poses:p.poses,pongs:p.pongs,dropped:p.dropped,lastDrop:p.lastDrop}
    })
    for(const p of pages){
      const state=await p.evaluate(()=>{const r=highwayReport();return [r.phase,!!r.city,r.drivers,r.ghostPause,r.lost]})
      assert.deepEqual(state,['drive',true,3,false,false])
    }
    assert.equal(stats.closed,closes,'No seat closed')
    assert.deepEqual(errors,[])
    assert(r.delayed.waitMs>=895&&r.delayed.posesWhileWaiting>0,'Movement packets kept arriving during the separate pong delay')
    const gapFrames=r.frames.filter(f=>f.mode==='gap'),recovered=r.frames.filter(f=>f.mode==='recover'&&f.seq>r.lastDrop)
    assert.equal(new Set(gapFrames.map(f=>f.seq)).size,1,'Old pose must remain the last accepted one during the gap')
    assert(gapFrames.length>=2&&recovered.length>=8)
    const round=n=>Math.round(n*10)/10
    const dist=(a,b)=>Math.hypot(wrap(a.x-b.x),wrap(a.z-b.z))
    const pct=(nums,q)=>nums.length?round([...nums].sort((a,b)=>a-b)[Math.ceil(nums.length*q)-1]):null
    const postPong=r.frames.find(f=>f.at>=r.delayed.released&&f.mode==='pong'&&f.seq>r.delayed.seqBefore&&f.lead===.085)
    assert(postPong,'The delayed RTT must reach a displayed moving-seat pose before testing an unrelated pose gap')
    const phases={}
    for(const mode of ['normal','pong','gap','recover']){
      const rows=r.frames.filter(f=>f.mode===mode),dt=rows.slice(1).map((f,i)=>f.at-rows[i].at)
      const delta=rows.slice(1).map((f,i)=>dist(f,rows[i]))
      phases[mode]={frames:rows.length,distinctPoseSeq:new Set(rows.map(f=>f.seq)).size,
        submitIntervalP95Ms:pct(dt,.95),submitIntervalMaxMs:pct(dt,1),cpuSubmitP95Ms:pct(rows.map(f=>f.cpu),.95),
        maxPoseAgeMs:pct(rows.map(f=>f.age),1),maxStepBetweenDrawsM:pct(delta,1),
        visibleLeadMs:rows.length?[round(Math.min(...rows.map(f=>f.motionLead*1000))),round(Math.max(...rows.map(f=>f.motionLead*1000)))]:[],
        rawLeadMs:rows.length?[round(Math.min(...rows.map(f=>f.lead*1000))),round(Math.max(...rows.map(f=>f.lead*1000)))]:[]}
    }
    assert(Object.values(phases).every(p=>p.frames>=2),'Report only exercised phases')
    console.log(JSON.stringify({localThreeSeatCity:true,delayedPong:{waitMs:round(r.delayed.waitMs),acceptedRttMs:round(r.delayed.acceptedRttMs),
      posesWhileWaiting:r.delayed.posesWhileWaiting,nextDisplayedRawLeadMs:round(postPong.lead*1000),
      nextDisplayedMotionLeadMs:round(postPong.motionLead*1000)},poseGap:{dropped:r.dropped,
      lastDropped:r.lastDrop,firstRecovered:recovered[0].seq,
      concurrentHealthyPoses:recovery.poses[1]-gap.poses[1],concurrentDelayedSeatPongs:recovery.pongs[2]-gap.pongs[2]},phases,channelsClosed:stats.closed-closes,errors}))
  }finally{await delayed.keyboard.up('w')}
}
