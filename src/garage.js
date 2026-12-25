import {installSetupWorkshop} from './garage-workshop.js'
import {vinylLab} from './vinyl-lab.js'
import {installGarageNitro} from './garage-nitro.js'
import {isPrint} from './vinyl-book.js'
import {toggleBodyStock,equipBodyKit,spareBodyKit} from './garage-body-stock.js'
import {installBodyLooks} from './garage-body-looks-ui.js'
import {listBodyLooks,putBodyLook,deleteBodyLook} from './garage-body-looks.js'
import {bodySlots,fitPart,partAt,kitValue,signaturePart,signatureName,signatureKit,workshopPart,workshopNames} from './body-kit.js'
import {collection,ramanchikId} from './collection.js'
import { builds } from './arcade.js'
import {
  profiles, getSetup, validateTuning, selectPreset, ZXC_RAW_PRESET
} from './physics/profiles.js'
const finishes=[[0,0],[2,2],[1,1],[5,1],[3,3],[6,2],[5,3],...collection.map(c=>[c.paint,c.rim])]
export const models=profiles.map(({name,description,drive},i)=>[name,description+' · '+drive,...finishes[i]])
// This is a showroom title. The registry name remains the one used by
// saves, physics, the wire format and standings.
export const carTitle=id=>id===ramanchikId?'TAXI RAMANCHIK':models[id]?.[0]

// Sport + Street, level dry road. Reproduce with measureFleet() in physics/bench.js.
// The garage reads the snapshot to avoid running the fleet simulation on a phone.
export const streetBench=[
  {name:'Veloce',secondsTo100:3.59,peakKmh:320,stopMetres:36.6},
  {name:'Kaido',secondsTo100:4.49,peakKmh:268,stopMetres:38.6},
  {name:'Riot',secondsTo100:5.11,peakKmh:269,stopMetres:40.2},
  {name:'Orbit',secondsTo100:3.53,peakKmh:301,stopMetres:37.8},
  {name:'Vesper',secondsTo100:3.49,peakKmh:284,stopMetres:33.8},
  {name:'Aurelia',secondsTo100:4.37,peakKmh:296,stopMetres:36.6},
  {name:'Ione',secondsTo100:3.22,peakKmh:322,stopMetres:34.8},
  {name:'Solstice',secondsTo100:3.76,peakKmh:277,stopMetres:35.4},
  {name:'Mistral',secondsTo100:3.72,peakKmh:268,stopMetres:37},
  {name:'Nocturne',secondsTo100:4.84,peakKmh:308,stopMetres:37.5},
  {name:'Xiphos',secondsTo100:3.41,peakKmh:306,stopMetres:34.1},
  {name:'Sable',secondsTo100:3.57,peakKmh:293,stopMetres:36.7},
  {name:'Koi',secondsTo100:4.8,peakKmh:246,stopMetres:38.3},
  {name:'Caldera',secondsTo100:4.83,peakKmh:288,stopMetres:38.9},
  {name:'Alcyon',secondsTo100:3.43,peakKmh:280,stopMetres:35.9},
  {name:'Cassette',secondsTo100:4.45,peakKmh:271,stopMetres:37.6},
  {name:'Seraph',secondsTo100:3.5,peakKmh:291,stopMetres:34.1},
  {name:'Vela',secondsTo100:3.87,peakKmh:271,stopMetres:36.5},
  {name:'Kestrel',secondsTo100:3.62,peakKmh:265,stopMetres:36.3},
  {name:'Carmine',secondsTo100:5.03,peakKmh:289,stopMetres:38.2},
  {name:'Parallax',secondsTo100:3.45,peakKmh:291,stopMetres:34.7},
  {name:'Mist',secondsTo100:3.63,peakKmh:301,stopMetres:36.3},
  {name:'Tsubaki',secondsTo100:5.01,peakKmh:255,stopMetres:39.2},
  {name:'Dune',secondsTo100:4.88,peakKmh:270,stopMetres:39},
  {name:'Nacre',secondsTo100:3.48,peakKmh:276,stopMetres:36.9},
  {name:'Prism',secondsTo100:4.89,peakKmh:250,stopMetres:37.8},
  {name:'Requiem',secondsTo100:3.66,peakKmh:279,stopMetres:35},
  {name:'Sundial',secondsTo100:4.2,peakKmh:275,stopMetres:36.5},
  {name:'Bingo',secondsTo100:3.83,peakKmh:298,stopMetres:36.3},
  {name:'Nightclaw',secondsTo100:4.74,peakKmh:310,stopMetres:37.4},
  {name:'Emberjack',secondsTo100:4.16,peakKmh:228,stopMetres:39},
  {name:'ZXC mobile',secondsTo100:1.99,peakKmh:318,stopMetres:36.8},
  {name:'RAMANCHIK',secondsTo100:6.91,peakKmh:239,stopMetres:40.5}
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
// One direct row per slot, as in the original fitting board. Give a newly
// edited category its inspection angle once; subsequent swaps keep the orbit.
function installBodyShop(saved,commit,preview,leaveLooks){
  const stock=get('bodyStock'),modelKit=get('bodySignature'),hint=get('bodyKitHint')
  const parts=get('bodyParts'),modelTitle=get('bodySeriesTitle')
  const presetButtons=[...get('bodyKits').children].slice(1)
  const current=()=>kitValue(saved.tunes[saved.variant].kit)
  const focusAngles=[2.26,1.105,1.38,.22,.62]
  let fittedSlot=-1
  function equip(code,slot){
    leaveLooks()
    if(code===current())return
    equipBodyKit(saved,code)
    if(slot!==undefined&&slot!==fittedSlot){
      fittedSlot=slot
      preview.orbitHeld=true
      preview.turn=focusAngles[slot]
    }
    commit()
  }
  stock.onclick=()=>{leaveLooks();if(toggleBodyStock(saved))commit()}
  // Street/Touring/Rush have always fitted four panels and left the wing alone.
  // Read them as slots, never as the low byte of a newer accessory code.
  const legacyPreset=(code,part)=>[0,1,2,3].reduce((kit,slot)=>fitPart(kit,slot,part),code)
  presetButtons.forEach((b,i)=>b.onclick=()=>equip(legacyPreset(current(),i+1)))
  const wholeSignature=signatureKit()
  modelKit.onclick=()=>equip(wholeSignature)
  const rows=bodySlots.map(([label,...options],slot)=>{
    const row=document.createElement('div')
    row.setAttribute('role','group')
    row.setAttribute('aria-label',label)
    row.style.setProperty('--choices',options.length+(workshopNames[slot]?1:0))
    const heading=document.createElement('span')
    heading.className='bodyPartLabel'
    heading.textContent=label
    row.append(heading)
    const buttons=[]
    function button(part,name){
      const b=document.createElement('button')
      b.type='button'
      b.setAttribute('aria-pressed','false')
      b.textContent=name
      b.dataset.part=String(part)
      b.setAttribute('aria-label',label+' · '+name)
      b.onclick=()=>equip(fitPart(current(),slot,part),slot)
      buttons[part]=b
      row.append(b)
      return b
    }
    options.forEach((name,part)=>button(part,name))
    // The premium coachwork is the final (and wider) display column.
    // Keep persisted part IDs and the sparse per-ID button ledger unchanged.
    if(workshopNames[slot])button(workshopPart,workshopNames[slot])
    const signature=button(signaturePart(slot),'')
    signature.className='signaturePart'
    parts.append(row)
    return {buttons,signature,selected:null}
  })
  get('bodyPanel').querySelectorAll('.turntable button').forEach((b,i)=>{
    b.onclick=()=>{preview.orbitHeld=true;preview.turn+=(i?1:-1)*Math.PI/4}
  })
  let lastModel=-1
  return function describeKit(){
    const variant=saved.variant,code=current(),spare=spareBodyKit(saved)
    if(lastModel!==variant){
      lastModel=variant
      fittedSlot=-1
      const car=carTitle(variant)
      modelTitle.textContent=car+' · Signature series'
      modelKit.setAttribute('aria-label','Fit '+car+' signature kit')
      rows.forEach(({signature},i)=>{
        const name=signatureName(variant,i)
        signature.textContent=name
        signature.setAttribute('aria-label',bodySlots[i][0]+' · '+name)
      })
    }
    stock.setAttribute('aria-pressed',String(code===0))
    stock.disabled=!code&&!spare
    const note=code?'Stock keeps your kit for later.':spare?'Tap Stock again to restore your kit.':'All five parts are stock.'
    if(hint.textContent!==note)hint.textContent=note
    rows.forEach((row,i)=>{
      const part=partAt(code,i)
      if(row.selected===part)return
      row.buttons[row.selected]?.setAttribute('aria-pressed','false')
      row.buttons[part].setAttribute('aria-pressed','true')
      row.selected=part
    })
    modelKit.setAttribute('aria-pressed',String(code===wholeSignature))
    presetButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(legacyPreset(code,i+1)===code)))
  }
}
function installPanels(saved,commit,preview,audition,saveTuning,showKit){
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
        <div id="bodySeries"><div><small>COACHWORK</small><b id="bodySeriesTitle"></b></div><button id="bodySignature" type="button">Fit all 5</button></div>
        <div id="bodyLooks"></div>
        <div class="turntable"><button aria-label="Turn car left">‹</button><span>Drag to rotate</span><button aria-label="Turn car right">›</button></div>
      </div>
      <div id="specPanel" hidden>
        <div class="tuneTitle">Stock benchmark · Sport / Street</div>
        <div class="carFacts">
          <button>0–100 km/h<b></b></button><button>Top speed<b></b></button><button>100–0 km/h<b></b></button>
        </div>
        <div class="tuneTitle active" id="setupTitle"></div>
        <div class="carFacts">
          <button>Engine<b></b></button><button>Mass<b></b></button><button>Grip<b></b></button><button>Drive<b></b></button>
        </div>
        <p id="carAdvice" aria-live="polite"></p>
      </div>
      <div id="tunePanel" hidden></div>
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
  const reset=get('resetCar')
  const setupWorkshop=installSetupWorkshop(get('tunePanel'),saved,saveTuning??commit)
  const tuning=()=>saved.tuning[saved.variant]
  let page=0, fact=-1
  const hint=document.createElement('span')
  hint.id='bodyKitHint'
  hint.setAttribute('role','status')
  reset.before(hint)
  const durable=saveTuning??commit
  let lookOwner=null
  const bodyLooks=installBodyLooks(get('bodyLooks'),saved,{
    onAction(action,row,car){
      if(page!==1||get('garage').hidden||car!==saved.variant)return false
      const tune=saved.tunes[car],oldKit=tune.kit,oldShelf=saved.garageBodyLooks,oldStash=saved.garageSpareKits
      if(action!=='save'&&!listBodyLooks(saved,car).some(item=>item.id===row.id&&item.name===row.name&&item.kit===row.kit))return false
      if(action==='save'){
        if(!putBodyLook(saved,car,row))return false
      }else if(action==='delete'){
        if(!deleteBodyLook(saved,car,row.id))return false
      }else if(action==='apply')equipBodyKit(saved,row.kit)
      else return false
      if(durable(action==='save'?undefined:{domain:'body',car,row,apply:action==='apply'})!==true){
        tune.kit=oldKit
        if(oldShelf===undefined)delete saved.garageBodyLooks
        else saved.garageBodyLooks=oldShelf
        if(oldStash===undefined)delete saved.garageSpareKits
        else saved.garageSpareKits=oldStash
        return false
      }
      if(action==='apply')describeKit()
      return true
    },
    onPreview(kit){
      if(kit===null){
        const owner=lookOwner
        lookOwner=null
        if(owner===saved.variant)showKit(owner,null)
      }else if(page===1&&!get('garage').hidden){
        lookOwner=saved.variant
        showKit(lookOwner,kit)
      }
    }
  })
  const describeKit=installBodyShop(saved,commit,preview,bodyLooks.leave)
  function leave(){
    setupWorkshop.leave()
    bodyLooks.leave()
  }
  window.addEventListener('pagehide',bodyLooks.leave)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)bodyLooks.leave()})
  function describeSetup(){
    const config=getSetup(saved.variant,tuning())
    const bench=streetBench[saved.variant]
    const figures=[bench?bench.secondsTo100.toFixed(2)+' s':'—',bench?bench.peakKmh+' km/h':'—',bench?bench.stopMetres.toFixed(1)+' m':'—',
      config.hp+' hp',Math.round(config.mass)+' kg',config.grip.toFixed(2)+' μ',config.drive]
    const details=[
      'Time from rest to 100 km/h on a dry, level road at full throttle without nitro.',
      'Peak speed in a two-minute simulated run on a dry, level road without nitro.',
      'Distance from the first tick at 100 km/h to a full stop under maximum braking.',
      Math.round(config.torque)+' N·m peak torque. Power comes from the engine curve before drivetrain losses.',
      percent(config.frontWeight)+' front weight · '+config.wheelbase.toFixed(2)+' m wheelbase · '+config.drag.toFixed(2)+' m² drag area.',
      'Base dry tyre friction before the fitted compound, axle balance and load changes. See Tuning for the fitted tyre figures. '+config.drift,
      percent(config.driveFront)+' drive to front · Final drive '+config.finalDrive.toFixed(2)+' · Gears '+config.gears.map(r=>r.toFixed(2)).join(' / ')+'.'
    ]
    get('setupTitle').textContent='Configuration · '+(tuning().preset===ZXC_RAW_PRESET?'ZXC Raw':title(tuning().preset))+' setup'
    facts.forEach((button,i)=>{
      button.querySelector('b').textContent=figures[i]
      button.setAttribute('aria-pressed',String(i===fact))
    })
    get('carAdvice').textContent=details[fact]??config.style+' '+config.drift
  }
  function redraw(){
    if(page===0)describeNitro()
    if(page===1){describeKit();bodyLooks.refresh()}
    if(page===2)describeSetup()
    if(page===3)setupWorkshop.refresh()
  }
  function open(index){
    if(index!==0)audition?.stopNitro()
    preview.cancelDrag?.()
    if(index!==3)setupWorkshop.leave()
    if(index!==1)bodyLooks.leave()
    page=index
    shop.classList.toggle('setupOpen',index===3)
    shop.classList.toggle('bodyOpen',index===1)
    // Tabs control their layout, not the turntable's chosen angle.
    preview.body=index===1||index===3
    pages.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===page))
      get(button.getAttribute('aria-controls')).hidden=i!==page
    })
    reset.hidden=index===1
    hint.hidden=index!==1
    reset.textContent=['Reset paint','','Overview','Reset tune'][index]
    if(index===3)setupWorkshop.scrollToStart()
    else get('carPanels').scrollTop=0
    redraw()
  }
  facts.forEach((button,i)=>button.onclick=()=>{fact=fact===i?-1:i;describeSetup()})
  pages.forEach((button,i)=>button.onclick=()=>open(i))
  reset.onclick=()=>{
    if(page===3)setupWorkshop.reset()
    else if(page===2){fact=-1;describeSetup()}
    else if(page===0){
      const tune=saved.tunes[saved.variant]
      delete tune.coat
      Object.assign(tune,stockFinish(saved.variant))
      commit()
    }
  }
  open(0)
  return {redraw,leave,settleBodyPreview:()=>{if(lookOwner!==null)bodyLooks.leave()}}
}

import {garagePlate,plateText} from './plate.js'

export function garage(saved,update,preview=update,audition,saveTuning){
  saved.variant=Number.isInteger(saved.variant)&&models[saved.variant]?saved.variant:0
  saved.plate=garagePlate(saved)
  saved.tunes=models.map((_,i)=>garageFinish(i,saved.tunes?.[i]))
  saved.tuning=models.map((_,i)=>validateTuning(saved.tuning?.[i],i)??selectPreset(null,'street'))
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
      plate.value=key.value?(plate.value+key.value).slice(0,8):''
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
    leave()
    choices.forEach((b,i)=>b.style.setProperty('--coat',swatch(paintOf(saved.tunes[i]))))
    catalog.showModal()
    choices[saved.variant].focus()
  }
  const showroom={body:false,turn:.69,angle:0,tilt:0,dragging:false,lift:0,orbitHeld:false}
  let shownCar=saved.variant
  const openVinyl=vinylLab(saved,showroom,(n,t,ink)=>preview(n,paintOf(t),t.stripe,rims[t.rim][1],saved.plate,t.kit,ink),refresh)
  const {redraw,leave,settleBodyPreview}=installPanels(saved,refresh,showroom,audition,saveTuning,(n,kit)=>{
    const t=saved.tunes[n]
    preview(n,paintOf(t),t.stripe,rims[t.rim][1],saved.plate,kit??t.kit,t.ink)
  })
  showroom.open=()=>{leave();openVinyl()}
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
    if(shownCar!==saved.variant){
      // A deliberately different car starts in its factory presentation.
      // Rebuilding the current mesh (parts, paint, looks, vinyl) never does.
      showroom.cancelDrag?.()
      showroom.orbitHeld=false
      showroom.turn=.69
      showroom.angle=showroom.lift=showroom.tilt=0
      shownCar=saved.variant
    }
    settleBodyPreview()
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
    if(e.target===room)showroom.orbitHeld=true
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
    if(showroom.body&&drag?.id===e.pointerId){
      const dx=e.clientX-drag.x
      if(dx)showroom.orbitHeld=true
      showroom.turn=drag.turn+dx*.012
    }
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
  return {change,refresh,showroom,leave}
}
