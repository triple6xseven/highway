import {vinylLab} from './vinyl-lab.js'
import {installGarageNitro} from './garage-nitro.js'
import {isPrint} from './vinyl-book.js'
import {toggleBodyStock,equipBodyKit,spareBodyKit} from './garage-body-stock.js'
import {bodySlots,fitPart,partAt,kitValue} from './body-kit.js'
import {collection,ramanchikId} from './collection.js'
import { builds } from './arcade.js'
import {
  profiles, getSetup, validateTuning, selectPreset, tuneCustom, tuningRanges, tuningPresets
} from './physics/profiles.js'
const finishes=[[0,0],[2,2],[1,1],[5,1],[3,3],[6,2],[5,3],...collection.map(c=>[c.paint,c.rim])]
export const models=profiles.map(({name,description,drive},i)=>[name,description+' · '+drive,...finishes[i]])
// This is a showroom title. The registry name remains the one used by
// saves, physics, the wire format and standings.
export const carTitle=id=>id===ramanchikId?'TAXI RAMANCHIK':models[id]?.[0]

// Sport + Street, level dry road. Reproduce with measureFleet() in physics/bench.js.
// The garage reads the snapshot to avoid running the fleet simulation on a phone.
export const streetBench=[
  {name:'Veloce',secondsTo100:3.93,peakKmh:319,stopMetres:36.6},
  {name:'Kaido',secondsTo100:4.86,peakKmh:268,stopMetres:38.6},
  {name:'Riot',secondsTo100:5.53,peakKmh:269,stopMetres:40.2},
  {name:'Orbit',secondsTo100:3.69,peakKmh:301,stopMetres:37.8},
  {name:'Vesper',secondsTo100:3.74,peakKmh:284,stopMetres:33.8},
  {name:'Aurelia',secondsTo100:4.75,peakKmh:296,stopMetres:36.6},
  {name:'Ione',secondsTo100:3.46,peakKmh:322,stopMetres:34.7},
  {name:'Solstice',secondsTo100:4.03,peakKmh:277,stopMetres:35.4},
  {name:'Mistral',secondsTo100:3.92,peakKmh:268,stopMetres:37},
  {name:'Nocturne',secondsTo100:5.23,peakKmh:307,stopMetres:37.5},
  {name:'Xiphos',secondsTo100:3.73,peakKmh:305,stopMetres:34.2},
  {name:'Sable',secondsTo100:3.73,peakKmh:292,stopMetres:36.8},
  {name:'Koi',secondsTo100:5.18,peakKmh:246,stopMetres:38.2},
  {name:'Caldera',secondsTo100:5.22,peakKmh:288,stopMetres:38.9},
  {name:'Alcyon',secondsTo100:3.59,peakKmh:279,stopMetres:35.9},
  {name:'Cassette',secondsTo100:4.81,peakKmh:271,stopMetres:37.6},
  {name:'Seraph',secondsTo100:3.76,peakKmh:291,stopMetres:34.1},
  {"name":"Vela","secondsTo100":4.15,"peakKmh":271,"stopMetres":36.5},
  {"name":"Kestrel","secondsTo100":3.83,"peakKmh":265,"stopMetres":36.2},
  {"name":"Carmine","secondsTo100":5.43,"peakKmh":288,"stopMetres":38.2},
  {"name":"Parallax","secondsTo100":3.75,"peakKmh":291,"stopMetres":34.6},
  {"name":"Mist","secondsTo100":3.8,"peakKmh":298,"stopMetres":36.3},
  {"name":"Tsubaki","secondsTo100":5.41,"peakKmh":255,"stopMetres":39.2},
  {"name":"Dune","secondsTo100":5.25,"peakKmh":270,"stopMetres":39},
  {"name":"Nacre","secondsTo100":3.63,"peakKmh":276,"stopMetres":36.8},
  {"name":"Prism","secondsTo100":5.28,"peakKmh":250,"stopMetres":37.8},
  {"name":"Requiem","secondsTo100":3.93,"peakKmh":278,"stopMetres":35},
  {name:'Sundial',secondsTo100:4.53,peakKmh:275,stopMetres:36.5},
  {name:'Bingo',secondsTo100:4.12,peakKmh:298,stopMetres:36.3},
  {name:'Nightclaw',secondsTo100:5.14,peakKmh:310,stopMetres:37.4},
  {name:'Emberjack',secondsTo100:4.56,peakKmh:228,stopMetres:39},
  {name:'ZXC mobile',secondsTo100:4.28,peakKmh:312,stopMetres:35.7},
  {name:'RAMANCHIK',secondsTo100:7.37,peakKmh:237,stopMetres:40.5}
]
import {paints,validCoat,paintOf,swatch} from './paint.js'
import {paintPicker} from './paint-picker.js'
export {paints}
export const rims=[['Silver',0xffffff],['Graphite',0x414358],['Gold',0xffbe5c],['Ice',0x70fffb]]
const get=id=>document.getElementById(id)
export const stockFinish=i=>({paint:models[i][2],rim:models[i][3],stripe:false,
  ...(models[i][0]==='ZXC mobile'?{coat:0xc2cbd8}:models[i][0]==='Bingo'?{coat:0x9954cd}:{})})
// A saved palette index is a user choice even when it happens to match the
// previous factory colour. Only fresh slots and Reset paint get a new coat.
export function garageFinish(i,item){
  const result=stockFinish(i)
  if(Number.isInteger(item?.paint)&&paints[item.paint]){result.paint=item.paint;delete result.coat}
  if(Number.isInteger(item?.rim)&&rims[item.rim])result.rim=item.rim
  result.stripe=item?.stripe===true
  if(validCoat(item?.coat))result.coat=item.coat
  result.kit=kitValue(item?.kit)
  if(isPrint(item?.ink))result.ink=item.ink
  return result
}
const title=s=>s[0].toUpperCase()+s.slice(1)
const percent=n=>Math.round(n*100)+'%'
const tuningFields={
  balance:['Grip balance',n=>n===0?'Neutral':percent(Math.abs(n))+(n>0?' front':' rear'),
    'Shift grip forward to turn in sooner or rearward to steady the car on exits.'],
  brakeBias:['Front brake bias',percent,
    'More front braking steadies the rear but leaves less front grip for turning.'],
  diff:['Differential lock',percent,
    'More lock helps both driven wheels push together. Less lock makes tight turns easier.'],
  lock:['Steering lock',n=>Math.round(n*180/Math.PI)+'°',
    'Extra steering travel helps catch a slide. A shorter rack makes large inputs gentler.'],
  finalDrive:['Final drive',n=>n.toFixed(2)+'∶1',
    'A higher ratio multiplies wheel torque but reaches the rev limit sooner.'],
  stiffness:['Spring frequency',n=>n.toFixed(1)+' rad/s',
    'Firmer springs respond faster. Softer springs let the body settle over uneven roads.'],
  damping:['Damping ratio',percent,
    'Higher damping reduces bounce. Lower damping lets the suspension move more freely.']
}

function installPanels(saved,commit,preview,audition){
  const shop=get('workshop'), footer=shop.querySelector('footer')
  const finish=[get('specs'),get('specNote'),...shop.querySelectorAll('.finishRow')]
  footer.insertAdjacentHTML('beforebegin',`
    <div id="garagePages" role="group" aria-label="Garage pages">
      <button id="garageFinish" aria-controls="finishPanel">Finish</button>
      <button id="garageBody" aria-controls="bodyPanel">Body</button>
      <button id="garageSpecs" aria-controls="specPanel">Specs</button>
      <button id="garageTuning" aria-controls="tunePanel">Tuning</button>
    </div>
    <div id="carPanels">
      <div id="finishPanel"><div class="tuneTitle">Classic Free Roam · Factory setup</div></div>
      <div id="bodyPanel" hidden>
        <div id="bodyKits" role="group" aria-label="Full body kits"><button id="bodyStock" type="button" aria-label="Stock body kit" aria-describedby="bodyKitHint">Stock</button><button>Street</button><button>Touring</button><button>Rush</button></div>
        <div id="bodyParts"></div>
        <div class="turntable"><button aria-label="Turn car left">‹</button><span>Drag to rotate</span><button aria-label="Turn car right">›</button></div>
      </div>
      <div id="specPanel" hidden>
        <div class="tuneTitle">Measured in Sport · Street setup</div>
        <div class="carFacts">
          <button>0–100 km/h<b></b></button><button>Top speed<b></b></button><button>100–0 km/h<b></b></button>
        </div>
        <div class="tuneTitle active" id="setupTitle"></div>
        <div class="carFacts">
          <button>Engine<b></b></button><button>Mass<b></b></button><button>Grip<b></b></button><button>Drive<b></b></button>
        </div>
        <p id="carAdvice" aria-live="polite"></p>
      </div>
      <div id="tunePanel" hidden>
        <div class="tuneTitle active">Sport &amp; Pro · Solo driving and practice</div>
        <div id="tunePresets" role="group" aria-label="Setup preset"></div>
        <div id="tuneControls">
          <select id="tuneField" aria-label="Tuning parameter"></select>
          <output id="tuneReadout" for="tuneValue"></output>
        </div>
        <div id="tuneSlider">
          <button id="tuneLess" aria-label="Decrease setting">−</button>
          <input type="range" id="tuneValue" step="1" aria-describedby="tuneHint">
          <button id="tuneMore" aria-label="Increase setting">+</button>
        </div>
        <p id="tuneHint"></p>
      </div>
    </div>`)
  get('finishPanel').append(...finish)
  const describeNitro=installGarageNitro(saved,commit,get('specNote'),audition)
  const pages=[...get('garagePages').children]
  const vinylButton=addStudioButton()
  function addStudioButton(){
    const b=document.createElement('button')
    b.id='garageVinyl'
    b.setAttribute('aria-haspopup','dialog')
    b.textContent='Vinyl'
    get('garageBody').after(b)
    return b
  }
  vinylButton.onclick=()=>preview.open()
  const facts=[...get('specPanel').querySelectorAll('button')]
  const reset=get('resetCar'), field=get('tuneField'), range=get('tuneValue')
  const presets=get('tunePresets')
  const tuning=()=>saved.tuning[saved.variant]
  let page=0, fact=-1
  const packages=[85,170,255]
  const stock=get('bodyStock'),hint=document.createElement('span')
  hint.id='bodyKitHint'
  hint.setAttribute('role','status')
  reset.before(hint)
  stock.onclick=()=>{if(toggleBodyStock(saved))commit()}
  function equip(code,angle){
    equipBodyKit(saved,code)
    preview.turn=angle
    commit()
  }
  const packagesUI=[...get('bodyKits').children].slice(1)
  packagesUI.forEach((b,i)=>b.onclick=()=>equip((kitValue(saved.tunes[saved.variant].kit)&~255)|packages[i],.69))
  const partsUI=bodySlots.map(([label,...options],slot)=>{
    const row=document.createElement('div')
    row.setAttribute('role','group')
    row.setAttribute('aria-label',label)
    const title=document.createElement('span')
    title.textContent=label
    row.append(title)
    get('bodyParts').append(row)
    return options.map((name,i)=>{
      const b=document.createElement('button')
      b.textContent=name
      b.setAttribute('aria-label',label+' · '+name)
      b.onclick=()=>equip(fitPart(saved.tunes[saved.variant].kit,slot,i),[2.26,1.105,1.38,.22,.62][slot])
      row.append(b)
      return b
    })
  })
  get('bodyPanel').querySelectorAll('.turntable button').forEach((b,i)=>{
    b.onclick=()=>{preview.turn+=(i?1:-1)*Math.PI/4}
  })
  function describeKit(){
    const code=kitValue(saved.tunes[saved.variant].kit)
    const spare=spareBodyKit(saved)
    stock.setAttribute('aria-pressed',String(code===0))
    stock.disabled=!code&&!spare
    const note=code?'Stock keeps your kit for later.':spare?'Tap Stock again to restore your kit.':'All five parts are stock.'
    if(hint.textContent!==note)hint.textContent=note
    partsUI.forEach((row,index)=>row.forEach((b,i)=>b.setAttribute('aria-pressed',String(partAt(code,index)===i))))
    packagesUI.forEach((b,i)=>b.setAttribute('aria-pressed',String(packages[i]===(code&255))))
  }
  function describeSetup(){
    const config=getSetup(saved.variant,tuning())
    const bench=streetBench[saved.variant]
    const figures=[bench?bench.secondsTo100.toFixed(2)+' s':'—',bench?bench.peakKmh+' km/h':'—',bench?bench.stopMetres.toFixed(1)+' m':'—',
      config.hp+' hp',config.mass+' kg',config.grip.toFixed(2)+' μ',config.drive]
    const details=[
      'Time from rest to 100 km/h on a dry, level road at full throttle without nitro.',
      'Peak speed in a two-minute simulated run on a dry, level road without nitro.',
      'Distance from the first tick at 100 km/h to a full stop under maximum braking.',
      config.torque+' N·m peak torque. Power comes from the engine curve before drivetrain losses.',
      percent(config.frontWeight)+' front weight · '+config.wheelbase.toFixed(2)+' m wheelbase · '+config.drag.toFixed(2)+' m² drag area.',
      'Base dry tire friction before grip balance and load changes. '+config.drift,
      percent(config.driveFront)+' drive to front · Final drive '+config.finalDrive.toFixed(2)+' · Gears '+config.gears.join(' / ')+'.'
    ]
    get('setupTitle').textContent='Configuration · '+title(tuning().preset)+' setup'
    facts.forEach((button,i)=>{
      button.querySelector('b').textContent=figures[i]
      button.setAttribute('aria-pressed',String(i===fact))
    })
    get('carAdvice').textContent=details[fact]??config.style+' '+config.drift
  }
  function describeTuning(){
    const current=tuning()
    const offsets=tuningPresets[current.preset]??current.custom
    const key=field.value
    const [label,format,info]=tuningFields[key]
    const value=format(getSetup(saved.variant,current)[key])
    for(const button of presets.children)button.setAttribute('aria-pressed',String(button.dataset.preset===current.preset))
    range.min=-tuningRanges[key]
    range.max=tuningRanges[key]
    range.value=offsets[key]
    range.setAttribute('aria-label',label)
    range.setAttribute('aria-valuetext',value)
    get('tuneReadout').textContent=value
    get('tuneHint').textContent=info
  }
  function redraw(){
    if(page===0)describeNitro()
    if(page===1)describeKit()
    if(page===2)describeSetup()
    if(page===3)describeTuning()
  }
  function open(index){
    if(index!==0)audition?.stopNitro()
    preview.cancelDrag?.()
    page=index
    const wasRotating=preview.body
    preview.body=index===1||index===3
    if(!preview.body||!wasRotating)preview.turn=preview.body?.69:0
    pages.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===page))
      get(button.getAttribute('aria-controls')).hidden=i!==page
    })
    reset.hidden=index===1
    hint.hidden=index!==1
    reset.textContent=['Reset paint','','Overview','Reset tune'][index]
    get('carPanels').scrollTop=0
    redraw()
  }
  function apply(value,persist=true){
    if(!value)return
    saved.tuning[saved.variant]=value
    describeTuning()
    if(persist)commit()
  }
  for(const name of [...Object.keys(tuningPresets),'custom']){
    const button=document.createElement('button')
    button.textContent=title(name)
    button.dataset.preset=name
    button.onclick=()=>apply(selectPreset(tuning(),name))
    presets.append(button)
  }
  for(const [key,[label]] of Object.entries(tuningFields))field.add(new Option(label,key))
  field.onchange=describeTuning
  const adjust=(offset,persist)=>apply(tuneCustom(tuning(),{[field.value]:offset}),persist)
  range.oninput=()=>adjust(range.valueAsNumber,false)
  range.onchange=commit
  get('tuneLess').onclick=()=>adjust(range.valueAsNumber-1)
  get('tuneMore').onclick=()=>adjust(range.valueAsNumber+1)
  facts.forEach((button,i)=>button.onclick=()=>{fact=fact===i?-1:i;describeSetup()})
  pages.forEach((button,i)=>button.onclick=()=>open(i))
  reset.onclick=()=>{
    if(page===3)apply(selectPreset(null,'street'))
    else if(page===2){fact=-1;describeSetup()}
    else if(page===0){
      const tune=saved.tunes[saved.variant]
      delete tune.coat
      Object.assign(tune,stockFinish(saved.variant))
      commit()
    }
  }
  open(0)
  return redraw
}

import {garagePlate,plateText} from './plate.js'

export function garage(saved,update,preview=update,audition){
  saved.variant=Number.isInteger(saved.variant)&&models[saved.variant]?saved.variant:0
  saved.plate=garagePlate(saved)
  saved.tunes=models.map((_,i)=>garageFinish(i,saved.tunes?.[i]))
  saved.tuning=models.map((_,i)=>validateTuning(saved.tuning?.[i])??selectPreset(null,'street'))
  const showCoat=paintPicker(saved,hex=>{
    const t=saved.tunes[saved.variant]
    preview(saved.variant,hex,t.stripe,rims[t.rim][1],saved.plate,t.kit,t.ink)
  },refresh)
  const plate=get('licencePlate')
  function letter(){
    const t=saved.tunes[saved.variant]
    const before=plate.value
    const label=plateText(before)
    const value=label+(before.endsWith(' ')&&label&&label.length<8&&document.activeElement===plate?' ':'')
    if(before!==value){
      const pos=plate.selectionStart
      plate.value=value
      plate.setSelectionRange(pos,pos)
    }
    if(saved.plate===label)return
    saved.plate=label
    update(saved.variant,paintOf(t),t.stripe,rims[t.rim][1],saved.plate,t.kit,t.ink)
  }
  plate.oninput=e=>{if(!e.isComposing)letter()}
  plate.oncompositionend=plate.onchange=plate.onblur=letter
  plate.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key==='Escape')plate.blur()
    e.stopPropagation()
  })
  for(const key of get('plateRow').querySelectorAll('button')){
    key.onclick=()=>{
      if(key.textContent==='Reset')plate.value=''
      else plate.value=(plate.value+key.textContent).slice(0,8)
      letter()
    }
  }
  const catalog=document.createElement('dialog')
  catalog.id='catalog'
  catalog.setAttribute('aria-labelledby','catalogTitle')
  catalog.innerHTML=`<header>
    <div><small>Garage · ${models.length} cars</small><h2 id="catalogTitle">Collection</h2></div>
    <button class="round" type="button" aria-label="Close collection"><svg><use href="#i-close"/></svg></button>
  </header><section></section>`
  // Let the dialog consume Esc before the garage handles its own Back.
  catalog.onkeydown=e=>{
    e.stopPropagation()
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='Escape'){e.preventDefault();catalog.close();return}
    const at=choices.indexOf(document.activeElement)
    if(at<0)return
    const columns=getComputedStyle(catalog.querySelector('section')).gridTemplateColumns.split(' ').length
    const d={ArrowLeft:-1,ArrowRight:1,ArrowDown:columns,ArrowUp:-columns,Home:-at,End:choices.length-1-at}[e.code]
    if(d===undefined)return
    e.preventDefault()
    choices[Math.max(0,Math.min(choices.length-1,at+d))].focus()
  }
  document.body.append(catalog)
  catalog.querySelector('button').onclick=()=>catalog.close()
  const choices=models.map((_,i)=>{
    const name=carTitle(i)
    const button=document.createElement('button')
    button.setAttribute('aria-label',name)
    const drive=profiles[i].drive
    const taxi=i===ramanchikId
    if(taxi){
      button.setAttribute('data-taxi','')
      button.setAttribute('aria-description','Taxi · '+drive)
    }
    button.innerHTML=`<small>${String(i+1).padStart(2,'0')} · ${taxi?'Taxi · ':''}${drive}</small><b>${name}</b>`
    button.onclick=()=>{saved.variant=i;refresh();catalog.close()}
    catalog.querySelector('section').append(button)
    return button
  })
  const browse=document.createElement('button')
  browse.id='browseCars'
  browse.setAttribute('aria-label','Browse all cars')
  const title=get('model').parentElement
  title.replaceWith(browse)
  browse.append(...title.childNodes)
  browse.onclick=()=>{
    choices.forEach((b,i)=>b.style.setProperty('--coat',swatch(paintOf(saved.tunes[i]))))
    catalog.showModal()
    choices[saved.variant].focus()
  }
  const showroom={body:false,turn:0,angle:0,tilt:0,dragging:false,lift:0}
  showroom.open=vinylLab(saved,showroom,(n,t,ink)=>preview(n,paintOf(t),t.stripe,rims[t.rim][1],saved.plate,t.kit,ink),refresh)
  const redraw=installPanels(saved,refresh,showroom,audition)
  const tabs=[...get('specs').children]
  let selected=0
  function describe(){
    const n=saved.variant
    const {power,grip,loose,top}=builds[n]
    const values=[Math.round(top*3.6)+' km/h',Math.round(power*100)+'%',grip+' m/s²',Math.round(loose*180/Math.PI)+'°']
    const details=[
      'Free Roam speed limit before nitro. Hills and steering affect your pace.',
      'Acceleration compared with Veloce. Higher power gets you up to speed sooner.',
      'Lateral grip in Free Roam. More grip helps you change direction faster.',
      'Maximum rear slip under braking. A wider slide takes more countersteering.'
    ]
    tabs.forEach((b,i)=>{
      b.querySelector('b').textContent=values[i]
      b.setAttribute('aria-pressed',String(i===selected))
    })
    get('specNote').textContent=details[selected]
  }
  tabs.forEach((b,i)=>b.onclick=()=>{selected=i;describe()})
  function refresh(){
    describe()
    redraw()
    const n=saved.variant
    const tune=saved.tunes[n]
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',i===n))
    get('edition').textContent='Browse · '+String(n+1).padStart(2,'0')+' / '+models.length
    const name=carTitle(n),taxi=n===ramanchikId
    const model=get('model'),garage=get('openGarage')
    model.textContent=name
    model.toggleAttribute('data-taxi',taxi)
    get('handling').textContent=models[n][1]
    garage.querySelector('b').textContent=name
    garage.toggleAttribute('data-taxi',taxi)
    get('stripes').setAttribute('aria-pressed',String(tune.stripe))
    for(const [id,key] of [['paints','paint'],['wheels','rim']]){
      Array.from(get(id).children).forEach((el,i)=>el.setAttribute('aria-pressed',String(tune[key]===i&&(key!=='paint'||!validCoat(tune.coat)))))
    }
    showCoat(tune)
    plate.value=saved.plate
    update(n,paintOf(tune),tune.stripe,rims[tune.rim][1],saved.plate,tune.kit,tune.ink)
  }
  function swatches(id,key,colors){
    colors.forEach(([label,color],i)=>{
      const button=document.createElement('button')
      button.style.setProperty('--swatch','#'+color.toString(16).padStart(6,'0'))
      button.setAttribute('aria-label',label+' '+key)
      button.onclick=()=>{
        const tune=saved.tunes[saved.variant]
        if(key==='paint')delete tune.coat
        tune[key]=i
        refresh()
      }
      get(id).append(button)
    })
  }
  swatches('paints','paint',paints)
  swatches('wheels','rim',rims)
  function change(delta){
    saved.variant=(saved.variant+models.length+delta)%models.length
    refresh()
  }
  get('next').onclick=()=>change(1)
  get('prev').onclick=()=>change(-1)
  get('stripes').onclick=()=>{
    const tune=saved.tunes[saved.variant]
    tune.stripe=!tune.stripe
    refresh()
  }
  let drag
  const room=get('garage')
  window.addEventListener('wheel',e=>{
    if(!showroom.body||room.hidden||e.ctrlKey||e.metaKey||showroom.dragging)return
    if(e.target!==room&&e.target.id!=='vinylLab')return
    const wheel=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
    if(!wheel)return
    e.preventDefault()
    const delta=wheel*(e.deltaMode===0?.004:e.deltaMode===1?.12:.65)
    showroom.turn+=Math.max(-.7,Math.min(.7,delta))
  },{passive:false})
  room.addEventListener('pointerdown',e=>{
    if(e.target.closest('button,#workshop')||drag||e.button!==0)return
    if(showroom.body){
      showroom.dragging=true
      showroom.turn=showroom.angle
    }
    drag={id:e.pointerId,x:e.clientX,turn:showroom.turn}
    room.setPointerCapture?.(e.pointerId)
  })
  room.addEventListener('pointermove',e=>{
    if(showroom.body&&drag?.id===e.pointerId)showroom.turn=drag.turn+(e.clientX-drag.x)*.012
  })
  room.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return
    if(!showroom.body&&Math.abs(e.clientX-drag.x)>48)change(Math.sign(drag.x-e.clientX))
    showroom.dragging=false
    drag=null
  })
  const cancel=e=>{if(!e||drag?.id===e.pointerId){drag=null;showroom.dragging=false}}
  showroom.cancelDrag=()=>cancel()
  room.addEventListener('click',showroom.cancelDrag,true)
  window.addEventListener('blur',showroom.cancelDrag)
  room.addEventListener('pointercancel',cancel)
  room.addEventListener('lostpointercapture',cancel)
  return {change,refresh,showroom}
}
