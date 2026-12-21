import {createHandoffOwner} from './handoff-owner.js'

// Each scheduled slice uses the same ticket as the local launch that
// reserved it. Renderer caches remain reusable after the ticket is retired.
const unchanged=()=>true
const nothing=()=>{}
export function createRidePreparation(
  schedule=callback=>requestAnimationFrame(callback),
  unschedule=id=>cancelAnimationFrame(id),
  owner=createHandoffOwner()){
  function start({active=unchanged,valid,warm,waiting=nothing,settled=nothing,launch}){
    let frame=null,didSettle=false
    const ticket=owner.begin('prepare',()=>{
      if(frame!=null)unschedule(frame)
      didSettle=active()
      if(didSettle)settled()
    },true)
    if(!ticket)return
    function step(){
      if(!owner.owns(ticket))return
      frame=null
      // Validating or warming may synchronously invalidate this owner.
      if(!active()||!valid()){owner.finish(ticket);return}
      if(!owner.owns(ticket))return
      if(warm()){owner.finish(ticket,()=>{if(didSettle)launch()});return}
      if(!owner.owns(ticket))return
      waiting()
      if(owner.owns(ticket))frame=schedule(step)
    }
    // Preserve a ready launch in the input task, without waiting a frame.
    step()
  }
  return {start,cancel:()=>owner.cancel('prepare')}
}
