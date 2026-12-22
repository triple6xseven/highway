import './light.css'
import {angle,wrap,distance,half} from './atlas.js'
import {lightCue,lightEntry,lightWaiting} from './light-cue.js'
import {captain,challengeRange} from './light-heat.js'

const get=id=>document.getElementById(id)
const text=(el,t)=>{if(el.textContent!==t)el.textContent=t}
const hide=(el,on)=>{if(el.hidden!==on)el.hidden=on}
const colors=['#beff70','#ff6dac','#71faf8','#ffe8a6']
export const gamesDock=`<button id="lightOpen" type="button"><b>Last Light</b><small>Knockout</small></button><button type="button" id="cityLightMode" aria-label="Last Light bots" aria-pressed="true">Bots<i>On</i></button>`
const overlay=`
  <div id="lightNames" aria-hidden="true" hidden></div>
  <div id="lightBar" hidden>
    <div id="lightField"><b></b><small></small><div hidden></div></div>
    <i>↑</i>
    <div id="lightTask"><small></small><strong></strong><span></span></div>
    <button id="lightJoin" hidden>Join</button>
    <em></em>
  </div>
  <button id="lightMinimap" type="button" aria-label="Last Light map" hidden>
    <canvas width="0" height="0"></canvas><span></span>
  </button>`

// One small, heading-up scope. On the full map use the same markers at
// world scale, with a north-up compass and the complete storm perimeter.
function chart(canvas,g,detail){
  const a=g.arena,h=a.field,p=g.player
  if(!canvas.width)canvas.width=canvas.height=detail?564:222
  const ctx=canvas.getContext('2d')
  const w=canvas.width/2,pixels=w/(detail?half:338)
  const x=detail?0:p.x,z=detail?0:p.z
  const at=x=>!detail?wrap(x):x
  const X=n=>at(n-x)*pixels,Z=n=>at(n-z)*pixels
  ctx.clearRect(0,0,2*w,2*w)
  ctx.save()
  ctx.translate(w,w)
  if(!detail){
    ctx.rotate(-p.azimuth)
    ctx.strokeStyle='#7792cd63';ctx.lineWidth=1.6
    ctx.beginPath()
    for(let i=-5;i<=5;i++){
      const tx=X(Math.round(x/120)*120+i*120),tz=Z(Math.round(z/120)*120+i*120)
      ctx.moveTo(tx,-2*w);ctx.lineTo(tx,2*w)
      ctx.moveTo(-2*w,tz);ctx.lineTo(2*w,tz)
    }
    ctx.stroke()
  }
  if(!h.finish){
    ctx.fillStyle='#fe31854a';ctx.strokeStyle='#ff84b4';ctx.lineWidth=detail?4:2.5
    ctx.beginPath()
    ctx.arc((h.ring.x-x)*pixels,(h.ring.z-z)*pixels,h.ring.radius*pixels,0,Math.PI*2)
    ctx.stroke()
    ctx.rect(-2*w,-2*w,4*w,4*w)
    ctx.fill('evenodd')
  }
  const dot=(o,index,r,diamond=false)=>{
    const dx=X(o.x),dz=Z(o.z)
    if(!detail&&Math.hypot(dx,dz)>w+12)return
    r*=detail?1.7:1
    ctx.beginPath()
    if(diamond){
      ctx.moveTo(dx,dz-r);ctx.lineTo(dx+r,dz);ctx.lineTo(dx,dz+r)
      ctx.lineTo(dx-r,dz);ctx.closePath()
    }else ctx.arc(dx,dz,r,0,Math.PI*2)
    ctx.fillStyle=colors[index];ctx.strokeStyle='#150c2c';ctx.lineWidth=detail?3:2
    ctx.stroke();ctx.fill()
  }
  for(const d of h.cells)dot(d,0,6.6,true)
  for(const c of h.cars)if(c!==a.mine&&!c.place){
    const target=c.pair&&c.pair===a.mine?.pair
    dot(c,target?3:1,target?6:5)
  }
  if(a.goal)dot(a.goal,3,10,true)
  if(!detail){
    ctx.rotate(p.azimuth)
    ctx.fillStyle='#ffffff';ctx.strokeStyle='#0b1c2b';ctx.lineWidth=4
    ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(8,9);ctx.lineTo(0,5);ctx.lineTo(-8,9);ctx.closePath()
    ctx.stroke();ctx.fill()
  }
  ctx.restore()
}

export function lightHud({panel,game,radio,notify,close,open,saved,save}){
  const toggle=get('cityLightMode'),menu=get('lightMode')
  function display(button,on){
    const checked=String(on)
    if(button.getAttribute('aria-pressed')!==checked)button.setAttribute('aria-pressed',checked)
    text(button.firstElementChild,on?'On':'Off')
  }
  function options(){
    const bots=saved.lightBots!==false
    display(menu,bots);display(toggle,bots)
    text(get('lightSolo').querySelector('small'),bots?'Honk to duel · Last driver wins':'Storm Run · 3 cells, then the gold gate')
  }
  menu.onclick=toggle.onclick=()=>{
    saved.lightBots=saved.lightBots===false
    options()
    save()
  }
  options()
  const hud=get('hud')
  hud.insertAdjacentHTML('beforeend',overlay)
  const scope=get('lightMinimap'),bar=get('lightBar'),join=get('lightJoin'),sheet=get('lightOpen')
  const map=document.createElement('canvas')
  map.id='lightWorld';map.width=map.height=0
  get('districtGrid').append(map)
  join.setAttribute('aria-label','Join Last Light')
  const [field,arrow,goal,,meter]=bar.children
  get('mapAside').insertAdjacentHTML('afterbegin',`
    <div id="lightInfo">
      <div id="lightHeader"><h3>Last Light</h3><small></small>
        <div id="lightKey"><span>◆ Charge</span><span>● Rival</span><span>◆ Finish</span></div>
      </div>
      <p id="lightRules"></p>
      <ol id="lightList" aria-label="Round standings"></ol>
      <button id="lightBack" class="primary">Keep driving</button>
    </div>`)
  const route=get('lightHeader').children[1]
  const legend=get('lightKey'),aside=get('mapAside'),body=get('mapBody')
  const list=get('lightList'),rules=get('lightRules')
  let roster='',listed,listedRevision
  function standings(g,h,c){
    const a=g.arena
    text(route,h.solo?'Storm Run · '+c.pickups+' / 3 cells':h.alive+' / '+h.cars.length+' left · '+c.wins+(c.wins===1?' duel won':' duels won'))
    text(rules,h.finish?h.solo?'Drive through the gold gate before time runs out.':'First through the gold gate wins. If time runs out, the closest driver wins.':
      h.solo?'Grab three green cells in 90 seconds, then reach the gate. Stay inside the ring.':
      c.pair?'Beat '+a.name(g,c.pair.a===c?c.pair.b.id:c.pair.a.id)+' to the gold gate. If time runs out, closest wins.':
      'Last driver standing wins. Honk within '+challengeRange+' m to race. Grab green cells for power and stay in the ring.')
    list.hidden=h.solo
    if(h.solo)return
    if(h===listed&&listedRevision===h.revision)return
    listed=h
    listedRevision=h.revision
    const rows=h.cars.slice().sort((x,y)=>(x.place||0)-(y.place||0)||Number(y===c)-Number(x===c)||
      Number(!!y.pair&&y.pair===c.pair)-Number(!!x.pair&&x.pair===c.pair)||y.wins-x.wins||x.id-y.id)
    const key=rows.map(d=>[d.id,d.place,d.rank,d.wins,d.pair?.target?.id,a.name(g,d.id)].join('/')).join('|')
    if(key===roster)return
    roster=key
    list.replaceChildren(...rows.map(d=>{
      const li=document.createElement('li')
      li.dataset.state=d.place?'out':d===c?'self':d.pair&&d.pair===c.pair?'vs':captain(d.id)?'human':'bot'
      const name=document.createElement('b'),status=document.createElement('span')
      name.textContent=(captain(d.id)?'':'AI · ')+a.name(g,d.id)
      status.textContent=d.place?'#'+d.place:d.pair?'Duel':'Lv '+d.rank
      li.append(name,status)
      return li
    }))
  }
  const back=get('lightBack')
  back.onclick=close
  const daily=get('dailyRide')
  const mapGuide=get('markSpot'),travel=get('travelSpot')
  let key='',lastRank=0,mode='',lost=0,until=0,eliminated=''
  // Only remember which receipt was displayed, to announce a failed join once.
  // The actual pending state and its deadline belong exclusively to the arena.
  let shownRequest=null
  const start=()=>{
    const g=game(),a=g?.arena
    if(!a)return
    const action=lightEntry(g,saved.lightBots!==false)
    if(action.disabled){notify(action.detail);return}
    if(a.active){
      a.leave(g);close()
      notify('Back to free drive')
    }else if(a.enter(g,false,saved.lightBots!==false)){
      close()
      if(!a.entered)shownRequest=a.joinRequest
    }else notify('Join not sent · Try again from the city map')
  }
  join.onclick=sheet.onclick=start
  scope.onclick=open
  function clear(){
    shownRequest=null
    roster=''
    listed=null
    lost=0
    scope.hidden=bar.hidden=map.hidden=true
    hud.classList.remove('inLight')
    panel.classList.remove('heatMap')
    key=mode=''
    lastRank=0
  }
  // The rasters belong to a live local heat, not to the whole City ride.
  // Keep them warm across map toggles / look-back. No canvas reads or size
  // writes in ordinary free drive, even if a remote round is still running.
  let hasChart=false
  function drawChart(canvas,g,detail){
    chart(canvas,g,detail)
    hasChart=true
  }
  function update(g,refresh){
    const a=g.arena,p=g.player,c=a?.mine,h=a?.field
    if(hasChart&&!h)parkArt()
    if(!a)return false
    const waiting=lightWaiting(g)
    if(shownRequest&&!waiting&&!a.entered){
      const ended=g.match!==shownRequest.owner||g.match?.finished?'Room closed or changed':
        g.warps!==shownRequest.warp?'You changed location':null
      notify(ended?'Join cancelled · '+ended:'Join not confirmed · Try again from the city map')
    }
    shownRequest=waiting?a.joinRequest:null
    const show=a.active||a.offered||waiting
    if(panel.open&&refresh){
      const inPlay=a.active
      const bots=a.phase?a.bots:saved.lightBots!==false
      const showStandings=inPlay&&!aside.hidden&&!body.hidden&&!panel.classList.contains('pinMode')
      map.hidden=!h||!!a.result||!showStandings
      panel.classList.toggle('heatMap',showStandings)
      legend.hidden=map.hidden
      if(showStandings)text(back,!h||a.result?'Back to HUD':'Keep driving')
      if(!map.hidden){
        drawChart(map,g,true)
        legend.children[1].hidden=h.solo
        standings(g,h,c)
      }else if(showStandings){
        list.hidden=true
        const cue=lightCue(g)
        text(route,a.result?cue.title:cue.title+' · '+cue.field+' to start')
        text(rules,a.result?cue.stage+'. You can also return now.':
          'Your car is held on the grid until the countdown ends.'+(!a.bots?' A one-driver grid becomes a solo Storm Run.':''))
      }
      display(toggle,bots)
      toggle.disabled=!!a.phase
      daily.disabled=!g.events?.enabled||inPlay||!!p.prototype
      travel.disabled=mapGuide.disabled=inPlay
      const action=lightEntry(g,bots)
      sheet.disabled=!!action.disabled
      text(sheet.firstElementChild,action.label)
      text(sheet.lastElementChild,action.detail)
    }
    if(!show){
      if(mode)clear()
      return false
    }
    const nav=a.navigation(p)
    const showDirection=nav&&!a.result
    if(showDirection){
      const dest=Math.atan2(wrap(nav.x-p.x),-wrap(nav.z-p.z))
      arrow.style.transform='rotate('+angle(dest-p.azimuth)+'rad)'
    }
    const hideScope=!h||!!g.lookBack||!!a.result
    if(!refresh&&mode&&!!a.result===(mode==='victory'||mode==='out')&&bar.hidden===!!g.lookBack&&scope.hidden===hideScope)return true
    const cue=lightCue(g,nav)
    const {kind,charge=1}=cue
    if(h&&c&&!a.result&&!panel.open&&!g.lookBack)drawChart(scope.firstElementChild,g,false)
    // These controls are also watched by the touch layout. Reconcile the
    // actual attribute (the editor may own it); don't emit same-value mutations.
    hide(bar,!!g.lookBack)
    hide(scope,hideScope)
    hide(join,!a.offered||waiting)
    if(!join.hidden)join.disabled=!!lightEntry(g,a.bots).disabled
    arrow.hidden=!nav||!!a.result||kind==='challenge'
    mode=kind
    const stamp=kind+'-'+(c?.pair?.target.id??'')+'-'+(cue.opponent??'')
    if(stamp!==key){
      key=stamp
      bar.dataset.kind=kind
      if(kind==='victory')radio.chord([55,62,69,74,81],.073,.1)
      if(kind==='sprint'||kind==='final')radio.chord(cue.incoming?[81,69,81,86]:[62,69,76,86],.059,.063)
      if(kind==='danger'||kind==='out')radio.chord([58,52,43],.052,.09)
    }
    if(a.rank>lastRank&&lastRank)radio.chord([69,74,81],.07,.062)
    lastRank=a.rank
    text(field.firstElementChild,cue.field)
    text(field.children[1],cue.unit)
    const segments=field.lastElementChild
    segments.hidden=!cue.total
    if(cue.total&&(segments.total!==cue.total||segments.count!==cue.remaining)){
      segments.total=cue.total
      segments.count=cue.remaining
      segments.style.setProperty('--step',100/cue.total+'%')
      segments.style.setProperty('--alive',cue.remaining*100/cue.total+'%')
    }
    text(goal.firstElementChild,cue.stage)
    text(goal.children[1],cue.title)
    text(goal.lastElementChild,cue.info)
    if(c&&!hideScope){
      // A brief status in the map footer replaces an extra notification.
      const count=h.cars.length-h.alive
      if(!count||count<lost)until=0
      else if(count>lost){
        const gone=h.cars.find(d=>d.place===h.alive+1)
        if(gone){
          eliminated=a.name(g,gone.id)+' out'
          until=a.time+2.6
        }
      }
      lost=count
      const footer=scope.lastElementChild
      const showing=a.time<until
      if(footer.classList.contains('out')!==showing)footer.classList.toggle('out',showing)
      text(footer,showing?eliminated:'POWER '+c.rank+'/5')
    }
    meter.style.transform='scaleX('+charge+')'
    hud.classList.toggle('inLight',a.active)
    return true
  }
  function parkArt(){
    hasChart=false
    for(const canvas of [map,scope.firstElementChild]){
      if(canvas.width)canvas.width=canvas.height=0
    }
  }
  return {clear,update,parkArt}
}
