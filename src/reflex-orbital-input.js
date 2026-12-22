// Input-only Orbital coach for the stock Sport Kaido. It reads the road and
// player state, but owns no player, clock, score, storage or network writes.
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))

export function orbitalReferenceInput(direction,drift=false){
  const marks=direction===1?[1420,1760]:[640,980]
  let mark=0,slideTick=0,sign=0
  return game=>{
    const p=game.player,{curvature}=game.course
    let target=drift?25:28
    for(let d=0;d<=68;d+=4){
      const bend=Math.abs(curvature(p.s+d))
      target=Math.min(target,Math.sqrt((drift?7.25:8.1)/(bend+.00005)+Math.max(d-7,0)*12))
    }
    const next=marks[mark]
    if(drift&&next!==undefined&&p.s>next-75&&p.s<next+20)target=Math.min(target,22)
    const speed=Math.max(9,p.v)
    const rate=(curvature(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
    const angle=rate*(game.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip
    const rack=game.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
    const input={steer:clamp(angle/rack,-1,1),throttle:clamp(.13+.5*(target-p.v),0,1),
      brake:clamp(.3*(p.v-target-.25),0,.5),handbrake:0}
    // These are straights with real opposite banking, not fake “curves”
    // derived from the visual trace. Setup and release use actual controls.
    if(drift&&next!==undefined&&!slideTick&&p.s>=next){
      sign=Math.sign(game.course.bank(next))
      mark++
      slideTick=1
    }
    if(slideTick){
      // Fresh Sport needs a slightly longer, less abrupt catch and more
      // exit throttle. Keep the archived rack's original command trace.
      const modern=game.surface.driverSport
      input.handbrake=slideTick<=36?.87:0
      input.steer=slideTick<=51?.75*sign:clamp(-(modern ? .50 : .54)*sign-.77*p.slip-.09*p.vx,-1,1)
      input.throttle=slideTick<=51 ? .72 : modern ? .21 : .15
      input.brake=0
      if(++slideTick>(modern ? 109 : 105))slideTick=0
    }
    return input
  }
}
