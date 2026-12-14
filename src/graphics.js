// Approximate browser hints choose a starting budget only. No model list,
// GPU fingerprint, storage or network lookup. Missing hints are common.
export function detectDevice(nav={}){
  const android=nav.userAgentData?.platform==='Android'||/\bAndroid\b/i.test(nav.userAgent||'')
  const memory=Number(nav.deviceMemory)||0,cores=Number(nav.hardwareConcurrency)||0
  const compact=android&&((memory>0&&memory<=4)||(cores>0&&cores<=4))
  const medium=android&&!compact&&(!memory||!cores||cores<=6)
  return {android,tier:compact?'compact':medium?'balanced':'standard'}
}
const defaults={
  target:'auto',aa:'auto',effects:'auto',reflections:'auto',shadows:'auto',
  saver:false,telemetry:false,resolution:100
}
export function normalizeGraphics(source){
  const g={...defaults}
  for(const key of ['target','aa','effects','reflections','shadows']){
    if(groups[key].choices.some(([v])=>v===source?.[key]))g[key]=source[key]
  }
  g.saver=source?.saver===true
  g.telemetry=source?.telemetry===true
  const scale=source?.resolution
  if(Number.isFinite(scale))g.resolution=Math.max(60,Math.min(110,Math.round(scale/5)*5))
  return g
}
export function renderPlan(device,quality,g){
  const auto=quality==='auto'
  const light=auto&&device.tier==='compact'
  const balanced=auto&&device.tier==='balanced'
  const eco=g.saver||quality==='eco'||light
  const target=g.saver?30:g.target==='auto'?(light?30:device.android?60:0):Number(g.target)
  const scale=g.saver?1:light?1.18:balanced?1.52:quality==='eco'?1.1:auto?2.1:quality==='ultra'?3:2.32
  const cap=g.saver?480000:light?610000:balanced?1210000:quality==='eco'?930000:quality==='ultra'?4200000:quality==='high'?3000000:2600000
  return {target,eco,scale,cap,light,balanced,lowFx:g.saver||g.effects==='low'||eco&&g.effects!=='full',
    resolution:g.resolution/100,aa:g.saver&&g.aa!=='none'?'fxaa':g.aa,shadows:g.saver&&g.shadows!=='off'?'near':g.shadows,
    simple:g.reflections==='simple'||g.saver||g.reflections==='auto'&&eco}
}

export class Pacer{
  next=0
  hz=0
  due(now,hz){
    if(!hz){this.next=this.hz=0;return true}
    const step=1000/hz
    if(hz!==this.hz||Math.abs(this.next-now)>step*2){this.next=now;this.hz=hz}
    if(now+1.25<this.next)return false
    this.next=Math.max(this.next+step,now+step*.5)
    return true
  }
}

const groups={
  target:{name:'Frame rate',choices:[['auto','Auto'],['30','30'],['60','60'],['120','120']]},
  aa:{name:'Anti-aliasing',choices:[['auto','Auto'],['none','Off'],['fxaa','FXAA'],['msaa','2× MSAA']]},
  effects:{name:'Effects',choices:[['auto','Auto'],['low','Light'],['full','Full']]},
  reflections:{name:'Reflections',choices:[['auto','Auto'],['simple','Simple'],['full','Full']]},
  shadows:{name:'Car shadows',choices:[['auto','Auto'],['near','Nearby'],['off','Off']]}
}
export function installGraphics(saved,device,apply){
  const panel=document.createElement('details')
  panel.id='renderOptions'
  const label=device.tier==='compact'?'Android · Light start at 30 FPS':device.android?'Android · Adaptive':'Adaptive rendering'
  const rows=Object.entries(groups).map(([id,{name,choices}])=>`<small>${name}</small>
    <div class="group" role="group" aria-label="${name}" data-option="${id}">
      ${choices.map(([value,text])=>`<button data-value="${value}">${text}</button>`).join('')}
    </div>`).join('')
  panel.innerHTML=`<summary>Performance <b></b></summary>
    <div class="switches"><button id="saver">Battery saver</button><button id="telemetry">Telemetry</button></div>
    <p id="planInfo"></p>
    <label for="renderScale">Resolution<input type="range" min="60" max="110" step="5" id="renderScale"><output for="renderScale"></output></label>
    ${rows}
    <p>Auto adapts to frame time. Battery saver limits drawing to 30 FPS and simplifies lighting. Physics stays at 120 Hz.</p>
    <button id="graphicsReset">Reset performance</button>`
  document.getElementById('rainFX').parentNode.after(panel)
  const buttons=panel.querySelectorAll('button[data-value]')
  const slider=panel.querySelector('input')
  function refresh(){
    const g=saved.graphics
    for(const button of buttons){
      const option=button.parentNode.dataset.option
      button.setAttribute('aria-pressed',String(g[option]===button.dataset.value))
    }
    for(const id of ['saver','telemetry'])document.getElementById(id).setAttribute('aria-pressed',String(g[id]))
    slider.value=g.resolution
    slider.nextElementSibling.value=g.resolution+'%'
    const plan=renderPlan(device,saved.quality,g)
    panel.querySelector('b').textContent=g.saver?'Battery · 30':plan.target?plan.target+' FPS':'Adaptive'
    panel.querySelector('p').textContent='Auto profile · '+label
  }
  for(const button of buttons)button.onclick=()=>{
    saved.graphics[button.parentNode.dataset.option]=button.dataset.value
    refresh();apply()
  }
  for(const id of ['saver','telemetry'])document.getElementById(id).onclick=()=>{
    saved.graphics[id]=!saved.graphics[id]
    refresh();apply(id!=='telemetry')
  }
  slider.oninput=()=>{slider.nextElementSibling.value=slider.value+'%'}
  slider.onchange=()=>{saved.graphics.resolution=slider.valueAsNumber;refresh();apply()}
  panel.querySelector('#graphicsReset').onclick=()=>{
    Object.assign(saved.graphics,defaults)
    refresh();apply()
  }
  refresh()
  return refresh
}
