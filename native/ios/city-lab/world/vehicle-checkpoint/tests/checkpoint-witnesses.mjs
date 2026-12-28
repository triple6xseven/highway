// Test-only observation of the original City.recoveryPoint source order.
// Original actual method chooses the answer independently. This traced
// twin uses original floor/occupancy functions to explain which safety
// samples are truly competitive; neither run feeds native raw motion.
import assert from 'node:assert/strict'
export const point=p=>p?{x:p.x,z:p.z,azimuth:p.azimuth,s:p.s??null,
 negativeZeroX:Object.is(p.x,-0),negativeZeroZ:Object.is(p.z,-0),negativeZeroAzimuth:Object.is(p.azimuth,-0),negativeZeroS:Object.is(p.s,-0)}:null
export const checkpointSnapshot=g=>({clock:g.time,point:point(g.recovery)})
export function createRecoveryWitness({drive,blocks,atlas,rampWalls}){
 const {wrap,block,district,street,elevation,angle,hairpin,ramps}=atlas
 const {insideSolid,chunkIndex}=blocks,{rampBlocksStop}=rampWalls
 const sourceRamps=ramps.filter(r=>r.name!=='Lift').map(({name,x,z,w,d,dir})=>({name,x,z,w,d,dir:dir??1}))
 assert.equal(sourceRamps.length,5)
 // Expanded full source rampBlocksStop prefilter rectangle must be
 // disjoint from the entire closed extent of the six physical chunks.
 // This proves the source ramp condition false at any possible altitude.
 for(const r of sourceRamps){
   const x0=r.x-r.w*.5-2.7,x1=r.x+r.w*.5+2.7,a=r.z+r.dir*(-.07-2.7),b=r.z+r.dir*(r.d+2.7)
   assert(x1< -240||x0>120||Math.max(a,b)<0||Math.min(a,b)>240,r.name+' intersects qualified recovery domain')
 }
 function selection(g){
   const p=g.player,last=g.recovery,queries=[],ground={}
   const before=checkpointSnapshot(g),pose=[p.x,p.z,p.azimuth,p.v,p.altitude],actual=g.recoveryPoint()
   assert.deepEqual(checkpointSnapshot(g),before);assert.deepEqual([p.x,p.z,p.azimuth,p.v,p.altitude],pose)
   function safe(x,z){
     const h=drive.floorAt(x,z,elevation(x,z),ground,g.streets.shelters)
     const missingScopeRefs=[{x,z,id:chunkIndex(x,z),kind:'center'}]
     // In this fixture, certified terrain and pools use the original
     // elevationGradient branch. Static slabs do not. Include source
     // actual ±1m coordinates, never a fake edge clamp. Outside scope
     // center alone suffices to prove refusal even if its floor differs.
     if(!h.ramp&&(!h.structure||!Number.isInteger(h.structure.serial))){
       for(const [a,b] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]])missingScopeRefs.push({x:a,z:b,id:chunkIndex(a,b),kind:'gradient'})
     }
     let reason=null
     if(h.ramp||h.structure)reason='floor'
     else if(street(x,z)>8)reason='street'
     else if(insideSolid(x,h.y+.7,z,2.5,false,g.streets.shelters))reason='solid'
     else if(rampBlocksStop(x,z,h.y))reason='ramp'
     const q={x,z,reason,refs:missingScopeRefs,sourceY:h.y,sourceGX:h.gx,sourceGZ:h.gz}
     queries.push(q);return reason===null
   }
   let best,cost=Infinity,cached=false,skipped=0,ties=0
   if(last&&!last.ridge&&Math.hypot(wrap(p.x-last.x),wrap(p.z-last.z))<88&&safe(last.x,last.z)){
     best=last;cached=true
   }else{
     const horizontal=Math.round(p.z/block)*block,vertical=Math.round(p.x/block)*block
     function consider(x,z,dir){
       const d=Math.hypot(wrap(x-p.x),wrap(z-p.z))+3*(1-Math.cos(p.azimuth-dir))
       if(d<cost){if(safe(x,z)){cost=d;best={x,z,azimuth:dir}}}
       else{skipped++;if(d===cost)ties++}
     }
     const north=Math.cos(p.azimuth)>=0?0:Math.PI,east=Math.sin(p.azimuth)<0?-Math.PI/2:Math.PI/2
     for(const delta of [0,-9,9,-21,21,-36,36,-55,55]){
       const z=wrap(p.z+delta)
       if(vertical!==-district)consider(wrap(vertical),z,north)
       if(Math.abs(vertical+district)<=block){
         const x=-district+hairpin(z),tangent=Math.atan2(hairpin(z-1.5)-hairpin(z+1.5),3)
         consider(x,z,Math.cos(p.azimuth-tangent)<0?angle(tangent+Math.PI):tangent)
       }
       consider(wrap(p.x+delta),wrap(horizontal),east)
     }
   }
   assert.deepEqual(best,actual,'independent traced source order differs from actual City.recoveryPoint')
   return {point:point(actual),queries,cached,skipped,ties}
 }
 return {sourceRamps,selection}
}
