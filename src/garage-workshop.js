import {nominalTyreGrip} from './garage-tyres.js'
import {ZXC_RAW_PRESET,getSetup,selectPreset,tuneCustom,tuneParts,tuneAdvanced,tuningPresets,tuningRanges} from './physics/profiles.js'
import {upgradeSlots,advancedControls} from './physics/upgrade-parts.js'
import {MAX_SAVED_SETUPS,MAX_SETUP_NAME,listSetups,saveSetup,loadSetup,renameSetup,deleteSetup,setupError} from './garage-setups.js'

const percent=n=>Math.round(n*100)+'%'
const title=s=>s[0].toUpperCase()+s.slice(1)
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
const errors={name:`Enter a name between 1 and ${MAX_SETUP_NAME} characters.`,duplicate:'That name is already in use for this car.',limit:`All ${MAX_SAVED_SETUPS} slots are full. Replace or delete a setup.`,missing:'That saved setup is no longer available.'}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n}
function button(text){const b=el('button','',text);b.type='button';return b}
function pressed(b,yes){b.setAttribute('aria-pressed',String(yes))}

// Only the selected system has controls. A drag updates its readouts in place;
// neither the DOM nor the car mesh is rebuilt on an animation frame or slider input.
export function installSetupWorkshop(panel,saved,commit){
  panel.innerHTML=`
    <div class="setupNav" role="group" aria-label="Tuning pages"><button type="button" data-page="quick">Quick setup</button><button type="button" data-page="parts">Parts &amp; tuning</button><button type="button" data-page="saved">My setups</button></div>
    <p class="setupNotice" role="status" hidden></p>
    <section data-view="quick" aria-label="Quick setup">
      <h3>Quick setup</h3><div id="tunePresets" role="group" aria-label="Handling preset"></div>
      <p id="tunePresetHint"></p><p id="quickSetupTip" class="setupTip">Quick setups change fine adjustments, not installed parts.</p>
    </section>
    <section data-view="parts" aria-label="Parts and fine adjustments" hidden>
      <p id="rawPartsNote" class="setupTip" hidden>ZXC Raw runs the original stock build. Select another quick setup to use or edit your stored parts.</p>
      <div id="editableParts"><label class="setupSys" for="tuneSystem"><span>System</span><select id="tuneSystem"></select></label>
      <div id="tuneFittings"></div></div>
    </section>
    <section data-view="saved" aria-label="Saved setups" hidden>
      <h3>My setups <small id="setupCount"></small></h3>
      <label for="setupName">Setup name</label><div class="setupActions"><input type="text" id="setupName" placeholder="e.g. Mountain drift" autocomplete="off" spellcheck="false"><button type="button" id="setupSave">Save new</button></div>
      <p class="setupTip">Saves the fitted parts and fine adjustments for this car on this device.</p>
      <div id="setupLibrary" hidden><label for="setupSlot">Saved setup</label><select id="setupSlot"></select>
        <div class="setupActions setupShelf"><button type="button" id="setupLoad">Apply</button><button type="button" id="setupRename">Rename</button><button type="button" id="setupReplace">Replace</button><button type="button" id="setupDelete">Delete</button></div>
        <div class="setupConfirm" hidden><p id="setupQuestion"></p><button type="button" id="setupConfirm">Confirm</button><button type="button" id="setupCancel">Cancel</button></div></div>
    </section>
    <section class="setupSummary" aria-label="Current setup figures"><h3>Current build <small>vs. stock</small></h3><dl id="setupMetrics"></dl><h4>Tyre grip <small>dry · by axle</small></h4><dl id="setupGrip"></dl><p class="setupTip">At each axle’s normal load, before weather, weight transfer and mode-specific assists. Higher μ means more force for the same load.</p></section>
    <p class="setupRules">Tuning applies in eligible solo drives and practice. Competitive sessions use their event rules.</p>`
  const q=s=>panel.querySelector(s),nav=[...panel.querySelectorAll('.setupNav button')],views=[...panel.querySelectorAll('[data-view]')],notice=q('.setupNotice'),sys=q('#tuneSystem'),fit=q('#tuneFittings'),name=q('#setupName'),slot=q('#setupSlot'),confirm=q('.setupConfirm'),shelf=q('#setupLibrary'),resetBtn=document.getElementById('resetCar')
  const figures=[['Power','hp','hp',0],['Torque','torque','N·m',0],['Mass','mass','kg',0]].map(f=>makeFigure('#setupMetrics',f))
  const gripFigures=[['Front traction / braking','frontLong'],['Rear traction / braking','rearLong'],['Front cornering','frontCorner'],['Rear cornering','rearCorner']].map(([label,key])=>makeFigure('#setupGrip',[label,key,'μ',2]))
  function makeFigure(target,[label,key,unit,digits]){
    const box=el('div'),term=el('dt','',label),n=el('dd'),change=el('small');box.append(term,n,change)
    q(target).append(box);return {key,unit,digits,n,change}
  }
  const stockButtons=[],setters=[]
  let page='quick',group,variant=null,undo=null,pending=null,draft=null
  const active=()=>draft??saved.tuning[saved.variant]
  function tell(text=''){notice.textContent=text;notice.hidden=!text}
  const notSaved='Not saved. Reload the page or check device storage.'
  function cancelDraft(){if(draft){draft=null;paint()}}
  // Preview is never a durable tune. An interrupted drag or navigation must
  // not leak an uncommitted value into the next named setup or another car.
  panel.addEventListener('pointercancel',cancelDraft)
  document.getElementById('garage').addEventListener('click',e=>{if(!panel.contains(e.target))cancelDraft()},true)
  window.addEventListener('blur',cancelDraft)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelDraft()})
  function change(tuning,persist=true){
    if(!tuning)return false
    if(!persist){draft=tuning;paint();return true}
    // Reset and Undo remain available outside the library. Don't let an old
    // confirmation replace a named build with a different set of parts.
    clearConfirm()
    const before=saved.tuning[saved.variant];draft=null;saved.tuning[saved.variant]=tuning
    if(commit()===false){saved.tuning[saved.variant]=before;paint();tell(notSaved);return false}
    undo=null;paint();return true
  }
  for(const key of Object.keys(presets)){
    const b=button(key===ZXC_RAW_PRESET?'ZXC Raw':title(key));b.dataset.preset=key;b.onclick=()=>{tell('');change(selectPreset(active(),key))};q('#tunePresets').append(b);stockButtons.push(b)
  }
  function help(row,label,text){
    const id='tuneHelp-'+label.replace(/[^\w]+/g,'-'),h=button('?'),hint=el('div','setupHelpText');h.className='setupHelp';h.setAttribute('aria-label','Help: '+label);h.setAttribute('aria-controls',id);h.setAttribute('aria-expanded','false');hint.id=id;hint.hidden=true
    for(const sentence of text)hint.append(el('p','',sentence))
    h.onclick=()=>{hint.hidden=!hint.hidden;h.setAttribute('aria-expanded',String(!hint.hidden))};row.append(h);return hint
  }
  function system(){
    group=groups.find(g=>g[0]===sys.value)??groups[0];fit.replaceChildren();setters.length=0
    for(const key of group[2]){
      const spec=upgradeSlots.find(s=>s.key===key),card=el('div','setupCard'),head=el('div','setupRowHead'),label=el('label','',spec.label),select=el('select'),note=el('p','setupPartEffect');select.id='tunePart-'+key;label.htmlFor=select.id;note.id=select.id+'-effect';select.setAttribute('aria-describedby',note.id);head.append(label);const hint=help(head,spec.label,[spec.description,...spec.options.map(o=>o.label+': '+o.description)]);card.append(head,select,note,hint)
      for(const opt of spec.options)select.add(new Option(opt.label,String(opt.value)))
      select.onchange=()=>{const opt=spec.options[select.selectedIndex];tell('');change(tuneParts(active(),{[key]:opt.value}))}
      setters.push((config,tune)=>{const value=tune.parts?.[key]??spec.options[0].value;select.value=String(value);note.textContent=spec.options[select.selectedIndex]?.description??''});fit.append(card)
    }
    for(const key of group[3])slider(fit,key,false)
    const extra=advancedGroups[group[0]]
    if(extra){
      const detail=el('details','setupAdvanced'),gears=group[0]==='powertrain'
      detail.append(el('summary','',gears?'Individual gear ratios':'Advanced adjustments'));fit.append(detail)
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
    function adjust(delta,persist=true){
      tell('');const offset=Math.max(min,Math.min(max,range.valueAsNumber+delta))
      change((advanced?tuneAdvanced:tuneCustom)(active(),{[key]:offset}),persist)
    }
    range.oninput=()=>adjust(0,false);range.onchange=()=>{if(draft)adjust(0)};range.onblur=cancelDraft;less.onclick=()=>adjust(-step);more.onclick=()=>adjust(step)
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
  for(const [key,label] of groups)sys.add(new Option(label,key))
  sys.onchange=()=>{cancelDraft();tell('');system();paint()}
  function clearConfirm(){pending=null;confirm.hidden=true}
  function syncLibrary(id=slot.value){const rows=listSetups(saved,saved.variant);slot.replaceChildren(...rows.map(s=>new Option(s.name,s.id)));if(rows.some(s=>s.id===id))slot.value=id;q('#setupCount').textContent=rows.length+' / '+MAX_SAVED_SETUPS;shelf.hidden=!rows.length;clearConfirm()}
  function selected(){return listSetups(saved,saved.variant).find(s=>s.id===slot.value)}
  function editBook(edit,success){
    const before=saved.garageSetups,chosen=slot.value,result=edit()
    if(!result){tell('Could not update this setup.');return}
    if(commit()===false){if(before)saved.garageSetups=before;else delete saved.garageSetups;syncLibrary(chosen);tell(notSaved);return}
    syncLibrary(result.id??chosen);success(result)
  }
  function valid(id){const reason=setupError(saved,saved.variant,name.value,id);if(!reason)return true;tell(errors[reason]??'Could not save this setup.');name.focus();return false}
  q('#setupSave').onclick=()=>{if(!valid())return;editBook(()=>saveSetup(saved,saved.variant,name.value,active()),row=>{name.value='';tell('Saved “'+row.name+'”.')})}
  q('#setupLoad').onclick=()=>{const s=selected(),t=s&&loadSetup(saved,saved.variant,s.id);if(t){clearConfirm();if(change(t))tell('Applied “'+s.name+'”.')}}
  function request(action){const s=selected();if(!s)return;pending={id:s.id,action,tuning:action==='replace'?active():null};q('#setupQuestion').textContent=(action==='delete'?'Delete “'+s.name+'”? The current build stays on the car.':'Replace “'+s.name+'” with the current parts and adjustments?');confirm.hidden=false;q('#setupCancel').focus()}
  q('#setupDelete').onclick=()=>request('delete');q('#setupReplace').onclick=()=>request('replace');q('#setupCancel').onclick=()=>{clearConfirm();slot.focus()}
  q('#setupConfirm').onclick=()=>{const s=selected();if(!s||s.id!==pending?.id)return clearConfirm();if(pending.action==='delete'){editBook(()=>deleteSetup(saved,saved.variant,s.id),()=>tell('Deleted “'+s.name+'”.'))}else editBook(()=>saveSetup(saved,saved.variant,s.name,pending.tuning,s.id),()=>tell('Updated “'+s.name+'”.'))}
  q('#setupRename').onclick=()=>{const s=selected();if(!s||!valid(s.id))return;editBook(()=>renameSetup(saved,saved.variant,s.id,name.value),row=>{name.value='';tell('Renamed to “'+row.name+'”.')})}
  slot.onchange=()=>{clearConfirm();tell('')};name.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();q('#setupSave').click()}})
  function paint(){
    const tune=active(),setup=getSetup(saved.variant,tune),stock=getSetup(saved.variant)
    resetBtn.textContent=undo?'Undo reset':'Reset tune'
    function figure(f,v,base){const d=Number((v-base).toFixed(f.digits));f.n.textContent=v.toFixed(f.digits)+' '+f.unit;f.change.textContent=d===0?'Stock':(d>0?'+':'−')+Math.abs(d).toFixed(f.digits)+' '+f.unit}
    for(const f of figures)figure(f,setup[f.key],stock[f.key])
    const fittedGrip=nominalTyreGrip(setup),stockGrip=nominalTyreGrip(stock)
    for(const f of gripFigures)figure(f,fittedGrip[f.key],stockGrip[f.key])
    const raw=tune.preset===ZXC_RAW_PRESET
    if(page==='quick'){
      for(const b of stockButtons){b.hidden=b.dataset.preset===ZXC_RAW_PRESET&&saved.variant!==31;pressed(b,b.dataset.preset===tune.preset)}
      q('#quickSetupTip').hidden=raw;q('#tunePresetHint').textContent=presets[tune.preset]
    }
    if(page==='parts'){
      q('#rawPartsNote').hidden=!raw;q('#editableParts').hidden=raw
      if(!raw)for(const setter of setters)setter(setup,tune)
    }
  }
  function refresh(){if(variant!==saved.variant){variant=saved.variant;draft=null;undo=null;name.value='';tell('');syncLibrary('')}paint()}
  function show(next){cancelDraft();page=next;for(const b of nav)pressed(b,b.dataset.page===next);for(const v of views)v.hidden=v.dataset.view!==next;tell('');clearConfirm();if(next==='parts'&&!group)system();if(next==='saved')syncLibrary();panel.parentElement.scrollTop=0;refresh()}
  nav.forEach(b=>b.onclick=()=>show(b.dataset.page));for(const b of nav)pressed(b,b.dataset.page===page)
  return {refresh,cancelDraft,reset(){
    const previous=saved.tuning[saved.variant],restore=undo
    if(!change(restore??selectPreset(null,'street')))return
    undo=restore?null:previous;paint();tell(restore?'Restored the build from before reset.':'Stock parts and fine adjustments restored. Saved setups are unchanged.')
  }}
}
