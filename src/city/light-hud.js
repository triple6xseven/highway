import './light.css'
import {angle,wrap,distance,half} from './atlas.js'
import {maxCharge} from './light-heat.js'

const get=id=>document.getElementById(id)
const text=(el,t)=>{if(el.textContent!==t)el.textContent=t}
const gap=(p,o)=>distance(p.x,p.z,o.x,o.z)
const short=n=>Math.ceil(n)+' m'
const time=n=>Math.ceil(Math.max(0,n))+' s'
const out={duel:'Lost the sprint',storm:'Storm discharge',left:'Left the course',finish:'Final sprint',timeout:'Out of time'}
const colors=['#beff70','#ff6dac','#71faf8','#ffe8a6']
export const gamesDock=`<button id="lightOpen" type="button"><b>Last Light</b><small>Knockout</small></button><button type="button" id="cityLightMode" aria-label="Last Light bots" aria-pressed="true">Bots<i>On</i></button>`
const overlay=`
  <div id="lightBar" hidden>
    <div><b></b><small></small></div>
    <i>↑</i>
    <div><strong></strong><span></span></div>
    <button id="lightJoin" hidden>Join</button>
    <em></em>
  </div>
  <button id="lightMinimap" type="button" aria-label="Last Light map" hidden>
    <canvas width="222" height="222"></canvas>
  </button>`

// One small, heading-up scope. On the full map use the same markers at
// world scale, with a north-up compass and the complete storm perimeter.
function chart(canvas,g,detail){
  const a=g.arena,h=a.field,p=g.player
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
  for(const c of h.cars)if(c!==a.mine&&!c.place)dot(c,c.pair&&c.pair===a.mine?.pair?3:1,c.pair===a.mine?.pair?6:5)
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
    text(get('lightSolo').querySelector('small'),bots?'Knockout · 10 drivers':'Storm run · 3 charges')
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
  map.id='lightWorld';map.width=map.height=564
  get('districtGrid').append(map)
  const [field,arrow,goal,,meter]=bar.children
  get('mapAside').insertAdjacentHTML('afterbegin',`
    <div id="lightInfo"><h3>Last Light</h3><small></small>
      <span>◆ Charge</span><span>● Rival</span><span>◆ Finish</span>
      <p>Honk within 48 m to duel. The first through the chequered gate stays in.</p>
      <p>Grab green cells for more torque and nitro. Stay inside the moving ring until the final sprint.</p>
      <button id="lightBack" class="primary">Keep driving</button>
    </div>`)
  const route=get('lightInfo').children[1]
  get('lightBack').onclick=close
  const daily=get('dailyRide')
  const mapGuide=get('markSpot'),travel=get('travelSpot')
  let key='',lastRank=0,mode=''
  const start=()=>{
    const g=game(),a=g?.arena
    if(!a)return
    if(a.active){
      a.leave(g);close()
      notify('Back to free drive')
    }else if(a.enter(g,false,saved.lightBots!==false)){
      close()
      if(!a.entered)notify('Joining Last Light…')
    }else notify(g.player.ridge?'Return to the city first':'Finish your current event first')
  }
  join.onclick=sheet.onclick=start
  scope.onclick=open
  function clear(){
    scope.hidden=bar.hidden=map.hidden=true
    hud.classList.remove('inLight')
    panel.classList.remove('heatMap')
    key=mode=''
    lastRank=0
  }
  function update(g,refresh){
    const a=g.arena,p=g.player,c=a?.mine,h=a?.field
    if(!a)return false
    const show=a.active||a.offered
    if(panel.open&&refresh){
      const inPlay=a.active
      const bots=a.phase?a.bots:saved.lightBots!==false
      map.hidden=!h||!!a.result||get('mapAside').hidden
      panel.classList.toggle('heatMap',inPlay&&!get('mapAside').hidden)
      if(!map.hidden){
        chart(map,g,true)
        route.parentElement.children[3].hidden=h.solo
        text(route,h.solo?'Storm run · '+c.pickups+' / 3 charges':'Level '+c.rank+' / 5 · '+h.alive+' drivers · '+c.wins+' duels won')
        text(route.parentElement.querySelector('p'),h.solo?'Pick up three charges within 90 seconds to unlock the finishing gate.':'Honk within 48 m to duel. The first through the chequered gate stays in.')
      }else if(inPlay)text(route,a.result?'Finished':'Forming the grid')
      display(toggle,bots)
      toggle.disabled=!!a.phase
      daily.disabled=!g.events?.enabled||inPlay||!!p.prototype
      travel.disabled=mapGuide.disabled=inPlay
      sheet.disabled=!!p.ridge||!!p.prototype||!inPlay&&!a.offered&&!!a.phase
      text(sheet.firstElementChild,inPlay?a.result?'Return to free drive':'Retire from round':a.offered?'Join':'Last Light')
      text(sheet.lastElementChild,inPlay?'Last Light':a.phase&&!a.offered?'In progress':bots?'Knockout':g.match?'Drivers only':'Storm run')
    }
    if(!show){
      if(mode)clear()
      return false
    }
    const nav=a.navigation(p)
    if(nav){
      const dest=Math.atan2(wrap(nav.x-p.x),-wrap(nav.z-p.z))
      arrow.style.transform='rotate('+angle(dest-p.azimuth)+'rad)'
    }
    if(!refresh&&mode&&!!a.result===(mode==='victory'||mode==='out')&&
       !!a.goal===(mode==='sprint'||mode==='final')&&!!h===!scope.hidden)return true
    let label='',info='',kind='grid',charge=1
    if(h&&c&&!a.result){
      const opponent=c.pair&&(c.pair.a===c?c.pair.b:c.pair.a)
      const outside=gap(p,h.ring)-h.ring.radius
      const near=a.nearby()
      charge=c.charge/maxCharge
      if(a.goal){
        kind=h.finish?'final':'sprint'
        label=(h.finish?'Final':'Finish')+' · '+short(gap(p,a.goal))
        info=(opponent?'vs '+a.name(g,opponent.id):'First across')+' · '+time(a.remaining)
      }else if(near){
        kind='challenge'
        label='Honk to duel'
        info=a.name(g,near.id)+' · '+short(gap(p,near))
      }else{
        kind='charge'
        label=nav===h.ring?'Safe zone':'Charge · '+short(gap(p,nav))
        info=h.solo?'Storm run · '+time(90-a.time):a.time<(a.miss||0)?'Close to 48 m to duel':'Safe by '+short(-outside)
      }
      if(!h.finish&&outside>0){
        kind='danger'
        label='Return · '+short(outside)
        info='Storm · '+time(c.charge/(1+Math.min(.72,outside/320)))+' left'
      }
      if(!panel.open&&!g.lookBack)chart(scope.firstElementChild,g,false)
    }else if(a.result){
      const r=a.result
      const win=r.place===1&&!r.out
      kind=win?'victory':'out'
      label=win?h?.solo?'Storm cleared':'Last Light · Won':out[r.out]||'Eliminated'
      info=(h?.solo?c.pickups+' charges':r.wins+' duels won')+' · '+r.time.toFixed(1)+' s'
    }else{
      label=a.offered?'Last Light':'Grid locked'
      info=a.offered?(a.bots?'City knockout':'Drivers only')+' · '+time(a.grid):
        a.bots?'Honk to duel · Stay inside':'Drivers only · Waiting'
    }
    bar.hidden=!!g.lookBack
    scope.hidden=!h||!!g.lookBack||!!a.result
    join.hidden=!a.offered
    arrow.hidden=!nav||!!a.result
    mode=kind
    const stamp=kind+'-'+(c?.pair?.target.id??'')
    if(stamp!==key){
      key=stamp
      bar.dataset.kind=kind
      if(kind==='victory')radio.chord([55,62,69,74,81],.073,.1)
      if(kind==='sprint'||kind==='final')radio.chord([62,69,76,86],.059,.063)
      if(kind==='danger'||kind==='out')radio.chord([58,52,43],.052,.09)
    }
    if(a.rank>lastRank&&lastRank)radio.chord([69,74,81],.07,.062)
    lastRank=a.rank
    text(field.firstElementChild,h?.solo?c.pickups+' / 3':a.result?'#'+a.result.place:h?h.alive+' left':time(a.grid))
    text(field.lastElementChild,h?'LV '+c.rank:a.bots?'10 GRID':'NO AI')
    text(goal.firstElementChild,label)
    text(goal.lastElementChild,info)
    meter.style.transform='scaleX('+charge+')'
    hud.classList.toggle('inLight',a.active)
    return true
  }
  return {clear,update}
}
