import './desktop.css'

const radians=Math.PI/180
const at=(angle,r)=>[173+Math.cos(angle*radians)*r,141+Math.sin(angle*radians)*r].map(n=>n.toFixed(2)).join(' ')
const arc=(a,b,r)=>`M${at(a,r)} A${r} ${r} 0 ${b-a>180?1:0} 1 ${at(b,r)}`
function dial(){
  const ticks=Array.from({length:51},(_,i)=>{
    const a=135+i*5.4
    return `<path stroke="${i>=43?'#ff7186':i%5?'#b9add2':'#ffe6c5'}" stroke-width="${i%5?.7:1.55}" d="M${at(a,i%5?80:74)}L${at(a,84)}"/>`
  }).join('')
  return `<svg id="relic" viewBox="0 0 346 270" aria-hidden="true">
    <defs>
      <linearGradient id="silver" x2="0" y2="1">
        <stop stop-color="#fff3cd"/><stop offset=".2" stop-color="#b07f7d"/>
        <stop offset=".41" stop-color="#fee2cd"/><stop offset=".8" stop-color="#724664"/><stop offset="1" stop-color="#fedbba"/>
      </linearGradient>
      <linearGradient id="revLight"><stop stop-color="var(--aura)"/><stop offset=".56" stop-color="#ecdbff"/><stop offset=".8" stop-color="#fe638c"/><stop offset="1" stop-color="#ff224b"/></linearGradient>
      <radialGradient id="enamel"><stop stop-color="#341832" stop-opacity=".87"/><stop offset=".78" stop-color="#0b081d" stop-opacity=".94"/><stop offset="1" stop-color="#231126"/></radialGradient>
      <linearGradient id="ruby" x2=".85" y2="1"><stop stop-color="#ffbdaf"/><stop offset=".39" stop-color="#ff2663"/><stop offset="1" stop-color="#460725"/></linearGradient>
      <g id="wing" stroke="url(#silver)" fill="#170a21" stroke-width="1.1">
        <path d="M103 91Q45 80 13 48Q24 78 46 95L38 94Q48 115 68 123Q60 139 66 155Q68 130 90 125Z"/>
        <path d="M89 103Q45 93 29 71Q44 94 82 110Q62 107 52 102Q62 115 82 120" fill="#6a2947"/>
        <path d="M88 115 Q77 173 45 191 L70 182 L57 210 L86 186 78 222 108 194Z"/>
        <path d="M98 154Q83 182 67 196L82 175L63 185Q87 163 89 147" fill="#441b36"/>
        <path d="M78 132L71 146 77 161 84 146Z" fill="url(#ruby)"/>
        <path fill="none" stroke="var(--aura)" d="M34 79Q49 93 75 101M86 180L72 195"/>
      </g>
    </defs>
    <use href="#wing"/><use href="#wing" transform="translate(346 0) scale(-1 1)"/>
    <circle cx="173" cy="141" r="95" fill="url(#enamel)" stroke="#120b20" stroke-width="5"/>
    <circle cx="173" cy="141" r="98" stroke="url(#silver)" stroke-width="1.2"/>
    <circle cx="173" cy="141" r="70" stroke="#dc95a13b"/>
    <path d="${arc(135,405,90)}" stroke="#624362" stroke-width="6"/>
    <path id="revArc" d="${arc(135,405,90)}" stroke="url(#revLight)" stroke-width="6.5" pathLength="100"/>
    ${ticks}
    <path d="M118 51Q150 48 165 27L173 5 181 27Q196 48 228 51Q199 46 173 60Q147 46 118 51Z" fill="#140f22" stroke="url(#silver)" stroke-width="1.3"/>
    <path d="M144 50L162 41 173 25 184 41 202 50 173 46Z" fill="url(#silver)"/>
    <path d="M173 21L180 39 173 51 166 39Z" fill="url(#ruby)" stroke="#ffe0bf"/>
    <path d="M153 81L173 61 193 81 173 101Z" stroke="url(#silver)" fill="#400d2b"/>
    <text id="pcGear" x="173" y="88" font-size="21"></text>
    <text id="pcSpeed" x="171" y="157" font-size="61" letter-spacing="-3" font-style="italic"></text>
    <text x="174" y="176" font-size="11.5" letter-spacing="3" fill="var(--aura)">KM/H</text>
    <text id="pcRev" x="173" y="199" font-size="12" letter-spacing="1.1" fill="#ffe5d1"></text>
    <path d="M43 213L96 220 124 211H222L250 220 303 213 282 230 225 238H121L64 230Z" fill="#160d24" stroke="url(#silver)" stroke-width="1"/>
    <path d="M71 225H275" stroke="#493050" stroke-width="6"/>
    <path id="boostArc" d="M71 225H275" stroke="var(--aura)" stroke-width="6" pathLength="100"/>
    <path d="M107 239L151 243 173 261 195 243 239 239 214 245 173 266 132 245Z" fill="#1e0e2e" stroke="url(#silver)"/>
    <text id="pcBoost" x="173" y="232" font-size="11" stroke="#110d23" stroke-width="5" paint-order="stroke"></text>
    <path d="M173 241L181 249 173 258 165 249Z" fill="url(#ruby)" stroke="#ffbf9d"/>
  </svg>`
}
const txt=(el,n)=>{const s=String(n);if(el.textContent!==s)el.textContent=s}
const bar=(el,x)=>{
  const amount=Math.max(0,Math.min(100,Math.round(100*x)))
  if(el.fraction===amount)return
  el.fraction=amount
  el.setAttribute('stroke-dasharray',amount+' 100')
}

export function desktop(hud){
  const media=matchMedia('(pointer:fine) and (hover:hover) and (min-width:760px)')
  const body=document.documentElement
  const get=id=>document.getElementById(id)
  let active=false,ready=false,controller=false
  const pad=()=>body.classList.toggle('desktop',active)
  function setup(){
    if(ready)return
    ready=true
    hud.insertAdjacentHTML('beforeend',dial()+`
      <div id="keyStrip" aria-hidden="true">
        <div><kbd>WASD</kbd> Drive</div>
        <div id="spaceKey"><kbd>Space</kbd><span>Brake</span></div>
        <div id="shiftKey"><kbd>Shift</kbd> Nitro</div>
        <div id="lockKey"><kbd>F</kbd><span>Gas lock</span></div>
      </div>`)
    for(const [id,key] of [['pause','Esc'],['switchView','C'],['rear','R']]){
      get(id).dataset.key=key
    }
  }
  function toggle(on){
    if(on===active)return
    active=on
    if(on)setup()
    pad()
  }
  toggle(media.matches)
  media.addEventListener('change',()=>toggle(controller||media.matches))
  // On a hybrid device the last active input determines which controls
  // are presented. Never remove the only visible pedals on a phone.
  window.addEventListener('pointerdown',e=>{
    if(controller)return
    if(e.pointerType==='touch')toggle(false)
    else if(e.pointerType==='mouse'&&media.matches)toggle(true)
  },{capture:true,passive:true})
  window.addEventListener('keydown',e=>{if(media.matches&&!e.repeat)toggle(true)})
  let shade=''
  function draw(race,slide,wide,assisted,accent,quiet){
    if(!active)return
    if(accent!==shade){shade=accent;hud.style.setProperty('--aura',accent)}
    const p=race.player
    const classicSlide=slide&&!race.handling
    const load=classicSlide?p.handbrake:p.tank
    const rpm=p.rpm||0
    const red=race.setup?.redline??(slide?8200:8000)
    const cap=Math.max(0,Math.min(1,load??0))
    txt(get('pcSpeed'),Math.round(p.v*3.6))
    txt(get('pcGear'),p.reverse?'R':p.gear??1)
    txt(get('pcRev'),Math.round(rpm)+' RPM')
    txt(get('pcBoost'),classicSlide?'E-BRAKE':'NITRO '+Math.round(cap*100))
    bar(get('revArc'),rpm/red)
    bar(get('boostArc'),cap)
    hud.classList.toggle('atLimit',rpm>red*.94)
    hud.classList.toggle('calm',quiet)
    get('shiftKey').hidden=!controller&&classicSlide
    if(get('lockKey').hidden!==!!race.trial)get('lockKey').hidden=!!race.trial
    txt(get('lockKey').lastElementChild,wide&&!race.handling?'Auto':'Gas lock')
    txt(get('spaceKey').lastElementChild,slide||race.handling?'E-brake':'Brake')
    get('spaceKey').classList.toggle('pressed',(slide||race.handling?p.handbrake:p.brake)>.1)
    get('lockKey').classList.toggle('pressed',assisted)
  }
  draw.gamepad=on=>{
    controller=on
    toggle(on||media.matches)
    if(!ready)return
    const keys=get('keyStrip').querySelectorAll('kbd')
    const labels=on?['LS / R2','□ / L2','✕','R1']:['WASD','Space','Shift','F']
    keys.forEach((key,i)=>txt(key,labels[i]))
    get('pause').dataset.key=on?'Options':'Esc'
    get('switchView').dataset.key=on?'△':'C'
    get('rear').dataset.key=on?'L1':'R'
  }
  return draw
}
