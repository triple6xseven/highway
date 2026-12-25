import {ramanchikId} from './collection.js'
import {nominalTyreGrip} from './garage-tyres.js'
import {ZXC_RAW_PRESET,getSetup,selectPreset,tuneCustom,tuneParts,tuneAdvanced,tuningPresets,tuningRanges} from './physics/profiles.js'
import {upgradeSlots,advancedControls} from './physics/upgrade-parts.js'
import {installSetupLibrary,savedSetupSection} from './garage-setup-library.js'

const percent=n=>Math.round(n*100)+'%'
const title=s=>s[0].toUpperCase()+s.slice(1)
const presetLabel=key=>key===ZXC_RAW_PRESET?'ZXC Raw':title(key)
const fields={
  balance:['Grip balance',n=>n===0?'Neutral':percent(Math.abs(n))+(n>0?' front':' rear'),'Shifts available grip between the front and rear tyres, both for cornering and straight-line force. It does not move the car’s weight.','More rear grip steadies corner exits.','More front grip sharpens turn-in.'],
  brakeBias:['Front brake bias',percent,'Splits braking force between the front and rear wheels.','More rear braking helps the car rotate.','More front braking keeps the rear steadier.'],
  diff:['Differential lock',percent,'Changes how strongly the driven wheels turn together.','Less locking allows tighter turns.','More locking links the wheels under power.'],
  lock:['Steering lock',n=>Math.round(n*180/Math.PI)+'°','Sets the maximum angle of the steered wheels.','Less travel makes full input gentler.','More travel helps catch a bigger slide.'],
  finalDrive:['Final drive',n=>n.toFixed(2)+':1','Changes the gearing for every forward gear.','Taller gears cover more speed per gear.','Shorter gears pull harder but reach the limiter sooner.'],
  stiffness:['Spring frequency',n=>n.toFixed(1)+' rad/s','Changes how quickly the springs react to load.','Softer springs allow more body movement.','Firmer springs react more quickly.'],
  damping:['Damping ratio',percent,'Controls how strongly the suspension resists movement.','Less damping allows more bounce.','More damping settles the body with less bounce.']
}
const groups=[
  ['tires','Tires',['compound'],['balance']],
  ['powertrain','Powertrain',['engine','gearbox'],['finalDrive','diff']],
  ['brakes','Brakes',['brakes'],['brakeBias']],
  ['chassis','Suspension & steering',['suspension'],['stiffness','damping','lock']],
  ['weight','Weight',['weight'],[]]
]
const advancedGroups={tires:['frontResponse','rearResponse'],powertrain:['gear1','gear2','gear3','gear4','gear5','gear6'],brakes:['brakePressure'],chassis:['rackSpeed']}
const advancedEnds={frontResponse:['Front lateral force builds more gradually.','Front lateral force builds faster.'],rearResponse:['Rear lateral force builds more gradually.','Rear lateral force builds faster.'],rackSpeed:['Steering follows your input more slowly.','Steering follows your input more quickly.'],brakePressure:['Full braking requests less force.','Full braking requests more force; grip remains the limit.']}
const gearEnds=['A taller gear travels farther per engine revolution.','A shorter gear accelerates harder at the same engine speed.']
const presets={street:'Factory balance for everyday driving.',drift:'More steering travel and differential lock for longer slides.',grip:'Firmer suspension and a freer differential for precise cornering.',highway:'Taller gearing and gentler steering for fast, open roads.',[ZXC_RAW_PRESET]:'Original ZXC handling: the tail breaks loose under power and needs an early catch. Uses its original stock equipment; your workshop parts and adjustments are kept for other presets.',custom:'Your own fine adjustments. Installed parts stay on the car when you change a quick setup.'}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n}
function button(text){const b=el('button','',text);b.type='button';return b}
function pressed(b,yes){b.setAttribute('aria-pressed',String(yes))}

// Only the selected system has controls. A drag updates its readouts in place;
// neither the DOM nor the car mesh is rebuilt on an animation frame or slider input.
export function installSetupWorkshop(panel,saved,commit){
  panel.innerHTML=`
    <div class="setupHeader"><span>Active preset <strong id="setupActive"></strong></span><span id="setupInstalled"></span></div>
    <div class="setupNav" role="group" aria-label="Tuning pages">
      <button type="button" data-page="quick" aria-controls="setupQuick">Presets</button>
      <button type="button" data-page="parts" aria-controls="setupSystemPage">Parts</button>
      <button type="button" data-page="adjust" aria-controls="setupSystemPage">Adjustments</button>
      <button type="button" data-page="saved" aria-controls="setupSaved">My setups</button>
    </div>
    <p class="setupNotice" role="status" hidden></p>
    <div class="setupScroll">
    <section id="setupQuick" data-view="quick" aria-label="Quick presets">
      <div id="tunePresets" role="group" aria-label="Handling preset"></div>
      <p id="tunePresetHint"></p><p id="quickSetupTip" class="setupTip">Quick setups change fine adjustments, not installed parts.</p>
    </section>
    <section id="setupSystemPage" data-view="system" aria-label="Parts and fine adjustments" hidden>
      <p id="rawPartsNote" class="setupTip" hidden>ZXC Raw runs the original stock build. Select another quick setup to use or edit your stored parts.</p>
      <div id="editableParts"><label class="setupSys" for="tuneSystem"><span>System</span><select id="tuneSystem"></select></label>
      <div id="tuneFittings"></div></div>
    </section>
    ${savedSetupSection}
    <details class="setupSummary"><summary>Compare with stock</summary><h4>Power &amp; weight</h4><dl id="setupMetrics"></dl><h4>Tyre grip <small>dry · by axle</small></h4><dl id="setupGrip"></dl><p class="setupTip">At each axle’s normal load, before weather, weight transfer and mode-specific assists. Higher μ means more force for the same load.</p></details>
    <p class="setupRules">Tuning applies in eligible solo drives and practice. Competitive sessions use their event rules.</p>
    </div>`
  const q=s=>panel.querySelector(s),nav=[...panel.querySelectorAll('.setupNav button')],views=[...panel.querySelectorAll('[data-view]')],notice=q('.setupNotice'),sys=q('#tuneSystem'),fit=q('#tuneFittings'),name=q('#setupName'),resetBtn=document.getElementById('resetCar')
  const figures=[['Power','hp','hp',0],['Torque','torque','N·m',0],['Mass','mass','kg',0]].map(f=>makeFigure('#setupMetrics',f))
  const gripFigures=[['Front traction / braking','frontLong'],['Rear traction / braking','rearLong'],['Front cornering','frontCorner'],['Rear cornering','rearCorner']].map(([label,key])=>makeFigure('#setupGrip',[label,key,'μ',2]))
  function makeFigure(target,[label,key,unit,digits]){
    const box=el('div'),term=el('dt','',label),n=el('dd'),change=el('small');box.append(term,n,change)
    q(target).append(box);return {key,unit,digits,n,change}
  }
  const stockButtons=[],setters=[],scroll=q('.setupScroll'),presetReadout=q('#setupActive'),installedReadout=q('#setupInstalled')
  const garage=document.getElementById('garage'),editable=q('#editableParts'),blockedRanges=new WeakSet()
  let page='quick',preferredSystem='tires',variant=null,undo=null,draft=null,contact=null
  const editingSystem=()=>page==='parts'||page==='adjust'
  const committed=()=>saved.tuning[saved.variant]
  const active=()=>draft?.tuning??committed()
  function tell(text=''){notice.textContent=text;notice.hidden=!text}
  const notSaved='Not saved. Reload the page or check device storage.'
  // A native range delivers change after pointerup/lostpointercapture. Cancel
  // invalidates that control until a fresh gesture or keyboard adjustment;
  // simply clearing its draft would let a late input create a new one.
  function cancelDraft(repaint=true){
    if(contact)blockedRanges.add(contact.range)
    if(draft){blockedRanges.add(draft.range);draft=null;if(repaint)paint()}
  }
  function leave(){cancelDraft();clearConfirm()}
  function endContact(e){
    if(contact?.id!==e.pointerId)return
    if(e.type!=='pointerup')cancelDraft()
    contact=null
  }
  window.addEventListener('pointerup',endContact,true)
  window.addEventListener('pointercancel',endContact,true)
  panel.addEventListener('lostpointercapture',endContact)
  garage.addEventListener('click',e=>{if(!panel.contains(e.target))cancelDraft()},true)
  // The OS may swallow the terminal pointer event on focus loss. Keep the
  // cancelled DOM range blocked, but don't leave a ghost contact owning it.
  window.addEventListener('blur',()=>{cancelDraft();contact=null})
  function suspend(){leave();contact=null}
  window.addEventListener('pagehide',suspend)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
  function change(tuning,setupAction){
    if(!tuning)return false
    // Reset and Undo remain available outside the library. Don't let an old
    // confirmation replace a named build with a different set of parts.
    clearConfirm()
    const before=saved.tuning[saved.variant];draft=null;saved.tuning[saved.variant]=tuning
    if(commit(setupAction)===false){saved.tuning[saved.variant]=before;paint();tell(notSaved);return false}
    undo=null;paint();return true
  }
  for(const key of Object.keys(presets)){
    const b=button(presetLabel(key));b.dataset.preset=key;b.onclick=()=>{tell('');change(selectPreset(committed(),key))};q('#tunePresets').append(b);stockButtons.push(b)
  }
  function help(row,label,text){
    const id='tuneHelp-'+label.replace(/[^\w]+/g,'-'),h=button('?'),hint=el('div','setupHelpText');h.className='setupHelp';h.setAttribute('aria-label','Help: '+label);h.setAttribute('aria-controls',id);h.setAttribute('aria-expanded','false');hint.id=id;hint.hidden=true
    for(const sentence of text)hint.append(el('p','',sentence))
    h.onclick=()=>{hint.hidden=!hint.hidden;h.setAttribute('aria-expanded',String(!hint.hidden))};row.append(h);return hint
  }
  function system(){
    const group=groups.find(g=>g[0]===sys.value)??groups[0];fit.replaceChildren();setters.length=0
    if(page==='parts'){
      // A single board for all six systems. Swaps update these persistent
      // buttons in place; no modal, category change or loss of scroll/focus.
      for(const spec of upgradeSlots){
        const {key,label,options}=spec,card=el('div','setupPartCard'),head=el('div','partHeading')
        const id='tunePart-'+key,heading=el('span','',label),choices=el('div','partChoices'),note=el('span','partCurrent')
        heading.id=id+'-label';note.id=id+'-effect';choices.id=id
        choices.setAttribute('role','group');choices.setAttribute('aria-labelledby',heading.id)
        choices.setAttribute('aria-describedby',note.id);head.append(heading,note)
        const hint=help(head,label,[spec.description,...options.map(o=>o.label+': '+o.description)])
        const buttons=new Map()
        const describe=opt=>key==='engine'&&opt.value===3&&saved.variant===ramanchikId?
          'RAMANCHIK race powertrain swap: high-rev turbo, close ratios, limited-slip differential and wider drift rear tyres. Factory engines stay unchanged.':opt.description
        let selected=null,shownVariant=null
        for(const opt of options){
          const b=button(opt.label);b.dataset.value=String(opt.value);b.title=opt.description
          b.setAttribute('aria-label',label+' · '+opt.label);pressed(b,false)
          b.onclick=()=>{
            if(page!=='parts'||variant!==saved.variant||garage.hidden||panel.hidden||editable.hidden||!choices.isConnected)return
            preferredSystem=groups.find(g=>g[2].includes(key))[0]
            if((committed().parts?.[key]??options[0].value)===opt.value)return
            tell('');change(tuneParts(committed(),{[key]:opt.value}))
          }
          buttons.set(opt.value,b);choices.append(b)
        }
        setters.push((config,tune)=>{
          const value=tune.parts?.[key]??options[0].value
          if(shownVariant!==saved.variant){
            shownVariant=saved.variant
            for(const [i,opt] of options.entries()){
              buttons.get(opt.value).title=describe(opt)
              hint.children[i+1].textContent=opt.label+': '+describe(opt)
            }
          }else if(value===selected)return
          if(selected!==null)pressed(buttons.get(selected),false)
          pressed(buttons.get(value),true);selected=value
          note.textContent=describe(options.find(opt=>opt.value===value)??{description:''})
        })
        card.append(head,choices,hint);fit.append(card)
      }
      return
    }
    if(page!=='adjust')return
    for(const key of group[3])slider(fit,key,false)
    const extra=advancedGroups[group[0]]
    if(extra){
      const detail=el('details','setupAdvanced'),gears=group[0]==='powertrain'
      const summary=el('summary','',gears?'Individual gear ratios':'Advanced adjustments')
      summary.onclick=()=>{if(detail.open&&detail.contains(draft?.range??contact?.range??null))cancelDraft()}
      detail.append(summary);fit.append(detail)
      for(const key of extra)slider(detail,key,true)
    }
  }
  function slider(parent,key,advanced){
    const spec=advanced&&advancedControls.find(c=>c.key===key)
    const [label,format,info,left,right]=advanced
      ?[spec.label,null,spec.description,...(advancedEnds[key]??gearEnds)]:fields[key]
    const min=advanced?spec.min:-tuningRanges[key],max=advanced?spec.max:tuningRanges[key],step=advanced?spec.step:1
    const card=el('div','setupCard'),head=el('div','setupRowHead'),lab=el('label','',label),out=el('output')
    const controls=el('div','setupRange'),range=el('input'),less=button('−'),more=button('+')
    range.type='range';range.id='tuneFine-'+key;lab.htmlFor=range.id;range.min=min;range.max=max;range.step=step
    out.setAttribute('for',range.id);head.append(lab,out)
    const hint=help(head,label,[info,'← '+left,'→ '+right]);range.setAttribute('aria-describedby',hint.id)
    less.setAttribute('aria-label','Decrease '+label);more.setAttribute('aria-label','Increase '+label)
    controls.append(less,range,more);card.append(head,controls,hint);parent.append(card)
    const eligible=()=>page==='adjust'&&variant===saved.variant&&range.isConnected&&
      !document.hidden&&!garage.hidden&&!panel.hidden&&!editable.hidden&&!range.closest('[hidden],details:not([open])')
    const owns=()=>eligible()&&!blockedRanges.has(range)&&(!contact||contact.range===range)
    const tune=(base,delta)=> (advanced?tuneAdvanced:tuneCustom)(base,{[key]:Math.max(min,Math.min(max,range.valueAsNumber+delta))})
    range.onpointerdown=e=>{
      // Some platforms miss the old release on a focus transition. A fresh
      // primary pointer of the same kind cannot be its still-held secondary.
      const supersedes=contact&&contact.type===e.pointerType&&blockedRanges.has(contact.range)
      if(!eligible()||contact&&!supersedes||!e.isPrimary||e.button!==0){
        if(contact?.range!==range)blockedRanges.add(range)
        e.preventDefault();return
      }
      blockedRanges.delete(range)
      contact={range,id:e.pointerId,type:e.pointerType}
    }
    range.onkeydown=e=>{
      if(eligible()&&!contact&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageUp','PageDown','Home','End'].includes(e.key))blockedRanges.delete(range)
    }
    range.oninput=()=>{
      if(!owns()){if(eligible())paint();return}
      tell('')
      const tuning=tune(draft?.range===range?draft.tuning:committed(),0)
      if(tuning){draft={range,tuning};paint()}
    }
    range.onchange=()=>{
      if(owns()&&draft?.range===range)change(draft.tuning)
      else if(eligible())paint()
    }
    range.onblur=()=>{if(draft?.range===range||contact?.range===range)cancelDraft()}
    function nudge(delta){
      if(!eligible())return
      cancelDraft();tell('')
      change(tune(committed(),delta))
    }
    less.onclick=()=>nudge(-step);more.onclick=()=>nudge(step)
    setters.push((config,tune)=>{
      const offset=advanced?tune.advanced?.[key]??0:(tuningPresets[tune.preset]??tune.custom)[key]
      const gear=key.startsWith('gear')?config.gears[Number(key.slice(4))-1]:null
      const extra=gear!=null?gear.toFixed(2)+':1':key==='rackSpeed'?config.steeringRate.toFixed(2)+' rad/s':key==='brakePressure'?(config.brakeGain??1).toFixed(2)+'×':null
      const delta=(offset>0?'+':'')+offset+'%',val=!advanced?format(config[key]):extra?extra+' ('+delta+')':delta
      range.value=offset;out.textContent=val
      range.setAttribute('aria-valuetext',val+(advanced&&!extra?' from factory':''));less.disabled=offset<=min;more.disabled=offset>=max
      card.hidden=key.startsWith('gear')&&Number(key.slice(4))>config.gears.length
    })
  }
  function enterSystem(){
    // Weight has equipment but no dials. Don't show an empty adjustments
    // screen, or lose the selected parts system by writing back this fallback.
    sys.parentElement.hidden=page!=='adjust'
    if(page==='adjust'){
      const options=groups.filter(g=>g[3].length||advancedGroups[g[0]])
      sys.replaceChildren(...options.map(([key,label])=>new Option(label,key)))
      sys.value=options.some(g=>g[0]===preferredSystem)?preferredSystem:options[0][0]
    }
    system()
  }
  sys.onchange=()=>{cancelDraft();tell('');preferredSystem=sys.value;system();paint();scroll.scrollTop=0}
  const {syncLibrary,clearConfirm}=installSetupLibrary(q,saved,committed,change,commit,tell,notSaved)
  function paint(){
    const tune=active(),setup=getSetup(saved.variant,tune),stock=getSetup(saved.variant)
    resetBtn.textContent=undo?'Undo reset':'Reset tune'
    function figure(f,v,base){const d=Number((v-base).toFixed(f.digits));f.n.textContent=v.toFixed(f.digits)+' '+f.unit;f.change.textContent=d===0?'Stock':(d>0?'+':'−')+Math.abs(d).toFixed(f.digits)+' '+f.unit}
    for(const f of figures)figure(f,setup[f.key],stock[f.key])
    const fittedGrip=nominalTyreGrip(setup),stockGrip=nominalTyreGrip(stock)
    for(const f of gripFigures)figure(f,fittedGrip[f.key],stockGrip[f.key])
    const raw=tune.preset===ZXC_RAW_PRESET
    const upgraded=raw?0:Object.keys(tune.parts??{}).length
    presetReadout.textContent=presetLabel(tune.preset)
    installedReadout.textContent=upgraded?upgraded+(upgraded===1?' upgrade':' upgrades'):'Stock parts'
    if(page==='quick'){
      for(const b of stockButtons){b.hidden=b.dataset.preset===ZXC_RAW_PRESET&&saved.variant!==31;pressed(b,b.dataset.preset===tune.preset)}
      q('#quickSetupTip').hidden=raw;q('#tunePresetHint').textContent=presets[tune.preset]
    }
    if(editingSystem()){
      q('#rawPartsNote').hidden=!raw;editable.hidden=raw
      if(!raw)for(const setter of setters)setter(setup,tune)
    }
  }
  function refresh(){if(variant!==saved.variant){cancelDraft(false);variant=saved.variant;undo=null;name.value='';tell('');syncLibrary('');scroll.scrollTop=0}paint()}
  function show(next){
    cancelDraft();page=next
    for(const b of nav)pressed(b,b.dataset.page===next)
    for(const v of views)v.hidden=v.dataset.view!==(editingSystem()?'system':next)
    tell('');clearConfirm()
    if(editingSystem())enterSystem()
    if(next==='saved')syncLibrary()
    scroll.scrollTop=0;refresh()
  }
  nav.forEach(b=>b.onclick=()=>show(b.dataset.page));for(const b of nav)pressed(b,b.dataset.page===page)
  return {refresh,leave,scrollToStart(){scroll.scrollTop=0},reset(){
    const previous=saved.tuning[saved.variant],restore=undo
    if(!change(restore??selectPreset(null,'street')))return
    undo=restore?null:previous;paint();tell(restore?'Restored the build from before reset.':'Stock parts and fine adjustments restored. Saved setups are unchanged.')
  }}
}
