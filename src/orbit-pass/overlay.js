import './overlay.css'

const bindings={
  ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
  ArrowUp:'throttle',KeyW:'throttle',ArrowDown:'brake',KeyS:'brake',Space:'jump'
}
const heart='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.7 13a5 5 0 0 1 7.3-6.8 5 5 0 0 1 7.3 6.8Z"/></svg>'
const clock=sec=>{
  const ticks=Math.max(0,Math.floor((Number(sec)||0)*10))
  return Math.floor(ticks/600)+':'+String(Math.floor(ticks/10)%60).padStart(2,'0')+'.'+ticks%10
}
const value=(el,content)=>{if(el.textContent!==content)el.textContent=content}

export function makeOrbitOverlay({start,retry,leave,length=0,standalone=false}){
  const before=document.activeElement,scope=new AbortController(),{signal}=scope
  const section=standalone?'Solo challenge':'City Pass',destination=standalone?'Downhill':'City'
  const root=document.createElement('section')
  root.className='orbitOverlay'
  root.setAttribute('role','dialog')
  root.setAttribute('aria-modal','true')
  root.setAttribute('aria-label','Orbital Gauntlet')
  root.innerHTML=`
    <div class="orbitHud">
      <div class="orbitHudTag"><b>Orbital Gauntlet</b><span>${section} · Flight deck</span></div>
      <div class="orbitReadout">
        <span class="orbitHearts" role="img"></span>
        <span class="orbitCheckpoint"></span>
        <span class="orbitClock" aria-label="Elapsed time" aria-live="off"></span>
      </div>
      <button type="button" class="orbitExit" data-orbit-action="leave">Exit<span> · Esc</span></button>
    </div>
    <div class="orbitProgress" aria-hidden="true" hidden><span></span></div>
    <p class="orbitLive orbitSr" role="status" aria-atomic="true"></p>
    <div class="orbitCurtain">
      <div class="orbitPanel">
        <p class="orbitKicker">${section} · Orbital Lab</p>
        <h2></h2>
        <p class="orbitSummary"></p>
        <p class="orbitKeys">Drive <kbd>W</kbd> · Brake <kbd>S</kbd> · Steer <kbd>A</kbd> <kbd>D</kbd> · Jump <kbd>Space</kbd><br>Arrow keys also work.</p>
        <p class="orbitTouchHint">Steer left or right. Use Drive to build speed. Jump keeps the throttle on.</p>
        <div class="orbitPanelActions">
          <button type="button" class="orbitPrimary"></button>
          <button type="button" data-orbit-action="leave">Return to ${destination}</button>
        </div>
      </div>
    </div>
    <div class="orbitTouch" hidden>
      <div class="orbitSteering" role="group" aria-label="Steering">
        <button type="button" data-orbit-control="left" aria-label="Steer left">‹</button>
        <button type="button" data-orbit-control="right" aria-label="Steer right">›</button>
      </div>
      <div class="orbitDrive" role="group" aria-label="Driving">
        <button type="button" data-orbit-control="brake">Brake</button>
        <button type="button" data-orbit-control="throttle" aria-label="Accelerate">Drive</button>
        <button type="button" data-orbit-control="jump">Jump <span aria-hidden="true">↑</span></button>
      </div>
    </div>`
  const $=selector=>root.querySelector(selector)
  const hudLeave=$('.orbitExit'),panel=$('.orbitCurtain'),title=$('.orbitPanel h2')
  const summary=$('.orbitSummary'),keys=$('.orbitKeys'),touchHint=$('.orbitTouchHint')
  const primary=$('.orbitPrimary'),touch=$('.orbitTouch'),checkpoint=$('.orbitCheckpoint'),time=$('.orbitClock')
  const statusLine=$('.orbitLive'),hearts=$('.orbitHearts'),progress=$('.orbitProgress'),meter=$('.orbitProgress span')
  hearts.innerHTML=heart.repeat(3)
  const lamps=[...hearts.children]
  const buttons=[...root.querySelectorAll('[data-orbit-control]')]
  const held=new Set(),contacts=new Map(),pulse=new Map()
  // Hardware codes keep controls in consistent physical positions on mixed
  // keyboard layouts. Contact IDs isolate simultaneous touch controls.
  let phase='',lastLives=-1,lastPad=-1,lastLength=0,dead=false
  function touched(button){
    for(const contact of contacts.values())if(contact.button===button)return true
    return false
  }
  function pressed(button){
    if(pulse.has(button)||touched(button))return true
    for(const code of held)if(bindings[code]===button)return true
    return false
  }
  function paintInputs(){
    for(const button of buttons)button.classList.toggle('is-held',pressed(button.dataset.orbitControl))
  }
  function resetInput(){
    held.clear()
    contacts.clear()
    for(const timer of pulse.values())clearTimeout(timer)
    pulse.clear()
    paintInputs()
  }
  function input(){
    if(dead||phase!=='drive')return {steer:0,throttle:0,brake:0,jump:false}
    const brake=pressed('brake')
    return {
      steer:Number(pressed('right'))-Number(pressed('left')),
      throttle:!brake&&(pressed('throttle')||touched('jump')||pulse.has('jump'))?1:0,
      brake:brake?1:0,
      jump:pressed('jump')
    }
  }
  const listen=(target,type,fn,options={})=>target.addEventListener(type,fn,{...options,signal})
  const active=()=>!dead&&root.isConnected
  function goBack(){
    resetInput()
    leave()
  }
  function focusable(){
    return [...root.querySelectorAll('button')].filter(button=>!button.disabled&&button.getClientRects().length&&getComputedStyle(button).visibility!=='hidden')
  }
  listen(window,'keydown',event=>{
    if(!active()||event.ctrlKey||event.metaKey||event.altKey)return
    if(event.key==='Tab'){
      const flow=focusable(),index=flow.indexOf(document.activeElement)
      const next=index<0?(event.shiftKey?flow.at(-1):flow[0]):flow[(index+(event.shiftKey?-1:1)+flow.length)%flow.length]
      event.preventDefault()
      event.stopImmediatePropagation()
      next?.focus()
      return
    }
    if(event.key==='Enter'){event.stopImmediatePropagation();return}
    const which=bindings[event.code]
    if(event.key==='Escape'){
      event.preventDefault()
      event.stopImmediatePropagation()
      if(!event.repeat)goBack()
      return
    }
    // Enter/Space keep their standard button activation while a panel is
    // displayed. The rest of the game's shortcuts must not run underneath.
    if(!which)return
    if(!(phase!=='drive'&&event.code==='Space'&&root.contains(document.activeElement)))event.preventDefault()
    event.stopImmediatePropagation()
    // A repeat may arrive after blur, suspend or a panel switch. Only a
    // fresh down event can reacquire input that a reset already revoked.
    if(phase==='drive'&&!event.repeat){held.add(event.code);paintInputs()}
  },{capture:true})
  listen(window,'keyup',event=>{
    if(!active()||!bindings[event.code])return
    held.delete(event.code)
    if(!(phase!=='drive'&&event.code==='Space'&&root.contains(document.activeElement)))event.preventDefault()
    event.stopImmediatePropagation()
    paintInputs()
  },{capture:true})
  listen(window,'blur',resetInput)
  listen(window,'pagehide',resetInput)
  listen(document,'visibilitychange',()=>{if(document.hidden)resetInput()})
  function release(event){
    if(contacts.delete(event.pointerId))paintInputs()
  }
  for(const node of buttons){
    const button=node.dataset.orbitControl
    listen(node,'pointerdown',event=>{
      if(phase!=='drive'||event.button!==0)return
      event.preventDefault()
      event.stopPropagation()
      contacts.set(event.pointerId,{button,type:event.pointerType})
      try{node.setPointerCapture(event.pointerId)}catch{}
      paintInputs()
    })
    listen(node,'lostpointercapture',release)
    // Keyboard/assistive clicks are a short nudge; real pointer holds use
    // pointerup/cancel and don't leave a synthetic tap pressed afterward.
    listen(node,'click',event=>{
      if(phase!=='drive'||event.detail!==0)return
      clearTimeout(pulse.get(button))
      pulse.set(button,setTimeout(()=>{pulse.delete(button);paintInputs()},220))
      paintInputs()
    })
  }
  listen(window,'pointerup',release,{capture:true})
  listen(window,'pointercancel',release,{capture:true})
  listen(window,'touchcancel',event=>{
    // Pointer cancellation releases each owner above. If a browser does
    // not deliver it for the last touch, discard only leftover touches;
    // a simultaneous keyboard or mouse owner is still live.
    if(event.touches?.length)return
    for(const [id,p] of contacts)if(p.type==='touch')contacts.delete(id)
    paintInputs()
  },{capture:true,passive:true})
  for(const node of root.querySelectorAll('[data-orbit-action="leave"]'))listen(node,'click',goBack)
  listen(primary,'click',()=>{
    resetInput()
    if(phase==='ready')start()
    else if(phase==='failed'||phase==='finished')retry()
  })
  document.body.append(root)

  function update(snapshot){
    if(dead)return
    const next=snapshot.status
    if(!['ready','drive','failed','finished'].includes(next))return
    const drives=next==='drive'
    const lives=Math.min(3,Math.max(0,Math.trunc(snapshot.hearts??3)))
    const pad=Math.max(0,Math.trunc(snapshot.checkpoint??0))
    const elapsed=clock(snapshot.elapsed)
    const courseLength=Number(snapshot.length)||length
    if(lives!==lastLives){
      hearts.setAttribute('aria-label',lives+' of 3 lives remaining')
      lamps.forEach((lamp,i)=>lamp.classList.toggle('is-empty',i>=lives))
    }
    if(lives!==lastLives||pad!==lastPad){
      if(drives) value(statusLine,'Safe pad '+(pad+1)+'. '+lives+' of 3 lives remaining.')
      lastLives=lives
      lastPad=pad
    }
    value(checkpoint,'Safe pad '+String(pad+1).padStart(2,'0'))
    value(time,elapsed)
    if(courseLength>0){
      const step=Math.round(1000*Math.min(1,Math.max(0,(Number(snapshot.s)||0)/courseLength)))
      if(step!==lastLength){meter.style.transform='scaleX('+step/1000+')';lastLength=step}
    }
    if(next===phase)return
    phase=next
    resetInput()
    root.dataset.orbitPhase=next
    panel.hidden=drives
    touch.hidden=!drives
    progress.hidden=!(drives&&courseLength>0)
    if(drives){
      hudLeave.focus({preventScroll:true})
      return
    }
    keys.hidden=touchHint.hidden=next!=='ready'
    value(title,next==='ready'?'Orbital Gauntlet':next==='finished'?'Run complete':'Run over')
    value(summary,next==='ready'?'Carry speed onto ramps, clear the gaps and reach Earthward Gate. You have three lives; checkpoints save your return pad.':
      next==='finished'?'Earthward Gate reached in '+elapsed+'.':'All three lives spent. Start a fresh run or return to '+(standalone?'Downhill.':'the city.'))
    value(primary,next==='ready'?'Start run':next==='finished'?'Run again':'Retry')
    primary.focus({preventScroll:true})
  }
  update({status:'ready',hearts:3,elapsed:0})
  return {update,input,resetInput,destroy(){
    if(dead)return
    dead=true
    resetInput()
    scope.abort()
    root.remove()
    if(before instanceof HTMLElement&&before.isConnected&&before.getClientRects().length)before.focus({preventScroll:true})
  }}
}
