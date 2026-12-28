// Test-only controlled inputs directly to the real original GreenStart
// instance, never substituted for City.step trajectories. Source state
// is generated sequentially; no expected state seeds native history.
import assert from 'node:assert/strict'
export const greenSnapshot=(g,clock)=>({clock,count:g.count,stop:g.stop?g.stop.x*4096+g.stop.z:null,armed:g.armed,until:g.until,warp:g.warp??null,across:g.across??null,at:g.at??null})
export function greenInput(p){const {x,z,azimuth,v,reverse,airborne,boost,brake,tank,empty}=p;return {x,z,azimuth,v,reverse,airborne,boost,brake,tank,empty}}
export function witnesses(signals){
 const {intersections,signalAt,period,GreenStart}=signals
 const bits=new DataView(new ArrayBuffer(8)),next=(x,dir)=>{
   if(x===0)return dir*Number.MIN_VALUE
   bits.setFloat64(0,x);bits.setBigUint64(0,bits.getBigUint64(0)+((x>0)===(dir>0)?1n:-1n));return bits.getFloat64(0)
 }
 const phases=[]
 for(const site of intersections)for(const across of [false,true])for(const offset of [-period,0,period,period*17]){
   for(const phase of across?[0,12.15,16.42,17.86,period]:[0,9.78,11.38,period]){
     const t=site.delay+offset+phase
     for(const time of [next(t,-1),t,next(t,1)]){if(time===0||Math.abs(time)<1e-300)continue;phases.push({time,delay:site.delay,across,state:signalAt(time,site.delay,across)})}
   }
 }
 // The actual admitted (0,120) site uses source delay and exact thresholds.
 // Controlled inputs exercise branch edges, not purported driven poses.
 const traces=[],dt=1/120
 const idle={x:0,z:138,azimuth:0,v:0,reverse:false,airborne:false,boost:0,brake:0,tank:.5,empty:true}
 function direct(name,n,recipe){
   const stage=new GreenStart(),g={player:{},trafficFlow:{clock:0},warps:1},rows=[]
   for(let i=0;i<n;i++){
     g.trafficFlow.clock+=dt;g.player={...idle,...recipe(i,g.trafficFlow.clock)}
     const input=greenInput(g.player)
     stage.tryAt(g)
     const history=greenSnapshot(stage,g.trafficFlow.clock)
     rows.push({input,history,tank:g.player.tank,empty:g.player.empty})
   }
   traces.push({name,rows})
   return rows
 }
 // First award at tick950. During the cooldown the source ignores
 // otherwise disqualifying fields, leaving all stale non-stop fields.
 // After expiry the same direct source stage may acquire a new red and
 // earn again at the actual next green, with its previous count intact.
 const cooldown=direct('cooldown-and-repeat',3220,(i,t)=>i===949||i===3181?{boost:.6}:i>=950&&i<=1370?{x:119.5,z:18}:i===1371?{reverse:true,tank:1,v:6}:{})
 assert.equal(cooldown[949].history.count,1);assert.equal(cooldown[949].tank,.66)
 assert.equal(cooldown[950].history.armed,true);assert.equal(cooldown[950].history.until,11.416666666666849);assert.equal(cooldown[950].history.stop,null)
 assert.equal(cooldown[1370].history.stop,120*4096);assert.equal(cooldown[1371].history.stop,null)
 assert.equal(cooldown[3181].history.count,2)
 const saturation=direct('tank-clamp-and-empty',951,i=>i===949?{tank:.996,boost:.6}:{})
 assert.equal(saturation[949].history.count,1);assert.equal(saturation[949].tank,1);assert.equal(saturation[949].empty,false)
 const full=direct('full-tank-refusal',951,i=>i===949?{tank:.9960000000000001,boost:.6}:{})
 assert.equal(full[949].history.count,0);assert.equal(full[949].history.stop,null)
 const pedal=direct('strict-pedals',956,i=>i===949?{boost:.31}:i===950?{boost:.6,brake:.28}:i===951?{boost:.31000000000000005,brake:.27999999999999997}:{})
 assert.equal(pedal[949].history.stop,120);assert.equal(pedal[950].history.count,0);assert.equal(pedal[951].history.count,1)
 // First red starts at tick83; arm only after strictly more than .34 s.
 const threshold=direct('acquire-and-arm-thresholds',973,i=>i===82?{v:.48000000000000004}:i===83?{v:.48}:i===84?{v:.81}:i===85?{v:.8100000000000002}:{})
 assert.equal(threshold[82].history.stop,null);assert.equal(threshold[83].history.stop,120);assert.equal(threshold[84].history.stop,120);assert.equal(threshold[85].history.stop,null)
 assert.equal(threshold[126].history.armed,false);assert.equal(threshold[127].history.armed,true)
 const bounds=direct('actual-geometry-and-axis',144,i=>{
   if(i<82)return {}
   // Reset on wrong approach, reverse and airborne; arming not restored
   // just by a geometrically valid point. No other world geometry is used.
   const rows=[{z:132,x:-1},{z:131.99999999999997},{z:145,x:10},{z:145.00000000000003},{z:138,x:-1.0000000000000002},
     {z:138,x:10.000000000000002},{z:138,x:1},{reverse:true},{z:138},{airborne:true},{z:138},{v:5.000000000000001},
     {z:138,azimuth:Math.acos(.951)},{z:138,azimuth:Math.acos(.953)},{x:30,z:30},{z:138,azimuth:Math.PI}]
   return rows[i-82]??{}
 })
 assert.equal(bounds[82].history.stop,120);assert.equal(bounds[83].history.stop,null);assert.equal(bounds[84].history.stop,120);assert.equal(bounds[85].history.stop,null)
 assert.equal(bounds[86].history.stop,null);assert.equal(bounds[87].history.stop,null);assert.equal(bounds[88].history.stop,120);assert.equal(bounds[89].history.stop,null)
 // Green is followed by amber and red; a missed first beat cannot be
 // revived by continued throttle, even while the old armed flag persists.
 const late=direct('missed-launch-window',1060,i=>i>=1044?{boost:.6}:{})
 assert.equal(late[1041].history.stop,null);assert.equal(late.at(-1).history.count,0)
 return {junctions:intersections,phases,traces}
}
