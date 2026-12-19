// Both the regular HUD and each local viewport show actual tire slip.
// Scoring zones and active challenges do not control the instrument.
export function driftGauge(gauge,saved){
  const needle=gauge.querySelector('em'),angle=gauge.firstElementChild
  const chain=document.createElement('b')
  chain.className='cleanDrift'
  chain.hidden=true
  gauge.append(chain)
  let prior,last,priorMultiplier,priorWall
  return (g,slide,pass=g.localPass)=>{
    // A pass always gets its angle meter. Leaving a slip road restores
    // the driver's city preference without changing it in storage.
    const enabled=g.lesson||g.course||g.player.ridge||(!saved.hideCityDrift&&(slide||g.city))
    const hidden=!enabled||!!(g.lookBack||g.player.prototype)
    if(gauge.hidden!==hidden)gauge.hidden=hidden
    if(hidden)return
    const scored=!!(pass?.active&&(g.course||g.player.ridge))
    if(chain.hidden===scored)chain.hidden=!scored
    if(scored){
      const amount=pass.multiplier||1,wall=pass.wallUntil>g.time
      if(priorMultiplier!==amount||priorWall!==wall){
        chain.textContent='Clean ×'+amount.toFixed(2)
        chain.classList.toggle('wall',wall)
        priorMultiplier=amount
        priorWall=wall
      }
    }
    const slip=g.player.slip||0
    const degrees=Math.round(Math.abs(slip)*180/Math.PI)
    if(degrees!==last){
      angle.textContent=degrees+'°'
      last=degrees
    }
    const x=Math.round(Math.max(-48,Math.min(48,64*slip))*4)*.25
    if(x!==prior){
      needle.style.left=(50+x)+'%'
      prior=x
    }
  }
}
