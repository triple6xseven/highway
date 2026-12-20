import {passSlide,passSlideLabels} from './pass-slide.js'

// Both the regular HUD and each local viewport show actual tire slip.
// Scoring zones and active challenges do not control the instrument.
export function driftGauge(gauge,saved){
  const needle=gauge.querySelector('.slipMotion'),angle=gauge.firstElementChild
  const chain=document.createElement('b')
  chain.className='cleanDrift'
  chain.hidden=true
  gauge.append(chain)
  let prior,last,priorMultiplier,priorWall,priorState
  let owner,candidate,showing,since=0
  return (g,slide,pass=g.localPass)=>{
    // A pass always gets its angle meter. Leaving a slip road restores
    // the driver's city preference without changing it in storage.
    const enabled=g.lesson||g.course||g.player.ridge||(!saved.hideCityDrift&&(slide||g.city))
    const hidden=!enabled||!!(g.lookBack||g.player.prototype)
    if(gauge.hidden!==hidden)gauge.hidden=hidden
    if(hidden){owner=null;return}
    const scored=!!(pass?.active&&(g.course||g.player.ridge))
    if(chain.hidden===scored)chain.hidden=!scored
    if(scored){
      const state=pass.waiting?passSlide.ready:pass.slideState??passSlide.ready
      const now=g.time
      // Credit shows immediately. A one-tick rail/tyre fluctuation shouldn't
      // flicker between reasons; hold non-credit labels for a short window.
      if(owner!==pass||now<since){
        owner=pass
        showing=candidate=state
        since=now
      }else if(candidate!==state){
        candidate=state
        since=now
      }
      if(state===passSlide.clean||showing===passSlide.ready||now-since>=.12)showing=candidate
      const clean=showing===passSlide.clean
      const amount=clean?pass.multiplier||1:0,wall=clean&&pass.wallUntil>now
      if(priorState!==showing||priorMultiplier!==amount||priorWall!==wall){
        chain.textContent=clean?'Clean ×'+amount.toFixed(2):passSlideLabels[showing]
        if(priorWall!==wall)chain.classList.toggle('wall',wall)
        priorState=showing
        priorMultiplier=amount
        priorWall=wall
      }
    }else owner=null
    const slip=g.player.slip||0
    const degrees=Math.round(Math.abs(slip)*180/Math.PI)
    if(degrees!==last){
      angle.textContent=degrees+'°'
      last=degrees
    }
    const x=Math.round(Math.max(-48,Math.min(48,64*slip))*4)*.25
    if(x!==prior){
      needle.style.transform='translateX('+x+'%)'
      prior=x
    }
  }
}
