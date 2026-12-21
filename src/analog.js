// Input preferences are stored as fractions. Sliders display percentages.
const ranges = {
  steerSensitivity:['Steering', 60, 170, 5, 100],
  throttleSensitivity:['Throttle', 60, 170, 5, 100],
  brakeSensitivity:['Braking', 60, 170, 5, 100],
  steerCurve:['Steering curve', 85, 200, 5, 130],
  steady:['Steady touch', 0, 100, 5, 75],
  deadZone:['Dead zone', 0, 24, 1, 8],
  speedAssist:['Speed assist', 0, 100, 5, 100],
  counterAssist:['Countersteer', 0, 100, 5, 100],
  lockAssist:['Steering lock', 0, 100, 5, 100],
  padX:['From side', 16, 40, 2, 24],
  padY:['From bottom', 16, 42, 2, 26]
}

export function wheelGuide(options){
  const turn=options.wheelArc?'Rotate the rim or slide the hub sideways.':'Hold anywhere on the wheel. Slide left or right to steer.'
  const pedals=!options.gripGas?'Use Gas and Brake on the opposite side.':options.wheelArc?
    'Hold to accelerate, slide inward to coast and tap Brake to slow down.':
    'Hold for gas. Pull down to coast, farther to brake. Slide back up for gas.'
  return turn+' '+pedals
}

const thumbDefaultsRevision=1
const newThumb={layout:2,fixedPad:true,anywherePad:false,driftPull:true,pushNitro:true}

// Arrows are still the first-run control. A fresh driver who later selects
// Thumb has a visible pad ready; a saved layout must not be redocked.
export function firstRunTouchOptions(preferences,checkpoint,touchOnly){
  if(!touchOnly||preferences!==null||checkpoint!==null)return {}
  return {control:'touch',analog:normalizeAnalog(newThumb)}
}

// Complete only missing legacy fields. A profile that already chose
// Anywhere, At touch or Fixed, or opted out of a gesture, owns that choice.
export function resetThumbGesturesOnce(saved){
  if(Number.isSafeInteger(saved?.thumbDefaultsRevision)&&saved.thumbDefaultsRevision>=thumbDefaultsRevision)return {}
  const analog=saved?.analog
  const previous=analog&&typeof analog==='object'&&!Array.isArray(analog)?analog:{}
  const anywherePad=previous.anywherePad===true
  return {thumbDefaultsRevision,analog:{
    ...newThumb,...previous,layout:2,anywherePad,fixedPad:!anywherePad&&previous.fixedPad!==false,
    driftPull:previous.driftPull!==false,pushNitro:previous.pushNitro!==false
  }}
}

export function normalizeAnalog(value) {
  // Old saves enabled overtravel gestures implicitly. Migrate once.
  const current=value?.layout===2
  const anywherePad=current&&value.anywherePad===true
  const clean = {layout:2,leftHanded:value?.leftHanded===true,anywherePad,
    fixedPad:!anywherePad&&(current?value.fixedPad!==false:value?.fixedPad==null||typeof value.fixedPad==='boolean'),
    gripGas:value?.gripGas!==false,wheelArc:value?.wheelArc===true,
    driftPull:current&&value.driftPull===true,pushNitro:current&&value.pushNitro===true}
  for (const [key, [,min,max,,fallback]] of Object.entries(ranges)) {
    const n = value?.[key]
    clean[key] = Number.isFinite(n) ? Math.min(max/100, Math.max(min/100, n)) : fallback/100
  }
  return clean
}

// A lower release threshold prevents jitter when hovering at the dead zone.
// The gain changes fine control while keeping full travel available at every setting.
export function analogAxis(raw, previous, dead, gain, curve = 1) {
  if (!Number.isFinite(raw)) return 0
  const magnitude = Math.abs(raw)
  if (magnitude >= 1) return Math.sign(raw)
  const release = dead * .6
  if (magnitude <= (raw * previous > 0 ? release : dead)) return 0
  const t = (magnitude - release) / (1 - release)
  return Math.sign(raw) * Math.pow(t * gain / (1 + t * (gain - 1)), curve)
}

// At road speed keep the centre precise and take the edge off a sudden
// swipe. Countersteering a real slide and releasing the grip stay fast.
// This is an input curve only. It never writes to the car or the tyres.
export function touchRack(raw,previous,car,steady,dt){
  if(!raw||!Number.isFinite(raw))return 0
  const speed=Math.max(0,Math.min(1,((car.v||0)-6)/29))
  const catchSlide=raw*(car.slip||0)<0?Math.min(1,Math.abs(car.slip)*5):0
  const amount=speed*steady*(1-.9*catchSlide)
  if(!amount)return raw
  const magnitude=Math.abs(raw)
  const target=raw*(1-amount*(.68-.45*magnitude*magnitude))
  // Cross centre immediately on a reversal. Never continue steering the
  // wrong way while a driver is trying to catch the back of the car.
  const start=raw*previous>0?previous:0
  if(Math.abs(target)<Math.abs(start))return target
  return target+(start-target)*Math.exp(-Math.max(.001,dt)/(.105*amount))
}

export function startPad(drag, saved, guide) {
  // Above 200% increase the contact target without requiring a two-hand swipe.
  const scale = Number.isFinite(saved.controlSize) ? Math.max(.9, Math.min(2, saved.controlSize / 100)) : 1.2
  drag.rangeX = 52 * scale
  drag.rangeY = 46 * scale
  if (!saved.analog.fixedPad || drag.burn) return
  const box = guide.getBoundingClientRect()
  if (!box.width || !box.height) return
  const x = box.left + box.width/2, y = box.top + box.height/2
  // Only a touch within the pinned pad starts offset from neutral.
  if (Math.abs(drag.x-x) <= box.width/2 && Math.abs(drag.y-y) <= box.height/2) {
    drag.rangeX = Math.min(drag.rangeX, box.width/2)
    drag.rangeY = Math.min(drag.rangeY, box.height/2)
    drag.x = x
    drag.y = y
  }
}

export function movePad(drag, x, y, options, stick, drift=false) {
  const dx = Math.max(-1, Math.min(1, (x-drag.x) / drag.rangeX))
  const pull = drift && options.driftPull && !drag.burn
  const up = Math.max(pull?-1.28:-1, Math.min(1, (drag.y-y) / drag.rangeY))
  // Keep the grab origin for the entire contact, even past full travel.
  drag.steer = analogAxis(dx, drag.steer, options.deadZone, options.steerSensitivity, options.steerCurve)
  // The extra travel beyond full service braking blends into the handbrake.
  // Leave straight stops alone and keep the slide active while countersteering.
  if(pull && up<=-1.04 && Math.abs(drag.steer)>.12)drag.pulled=true
  if(!pull || up>-.94)drag.pulled=false
  drag.handbrake=drag.pulled?Math.min(1,Math.max(0,(-up-.94)/.32)):0
  drag.pedal = analogAxis(Math.max(-1,up), drag.pedal, Math.max(options.deadZone,.14), up > 0 ? options.throttleSensitivity : options.brakeSensitivity)*(1-drag.handbrake)
  // A full diagonal stroke by itself means full gas. A second push
  // beyond that point is deliberate boost. Ease back to return to gas.
  if(!options.pushNitro||drag.burn||up<.91||drag.nitro&&y>drag.boostY-15){
    drag.boostY=undefined
    drag.nitro=false
  }else if(up>=.99){
    drag.boostY??=y
    if(drag.boostY-y>=22)drag.nitro=true
  }
  stick.classList.toggle('canBoost',drag.boostY!==undefined&&!drag.nitro)
  stick.classList.toggle('boosting',!!(drag.nitro||drag.burn))
  stick.classList.toggle('pulled',drag.handbrake>.12)
  stick.style.setProperty('--dx', dx * drag.rangeX * .55 + 'px')
  stick.style.setProperty('--dy', -up * drag.rangeY * .6 + 'px')
  stick.classList.toggle('hot', !!(drag.burn || drag.nitro || drag.pedal < 0))
}

export function installAnalog(saved, save) {
  saved.analog = normalizeAnalog(saved.analog)
  const hud = document.getElementById('hud')
  const panel = document.createElement('details')
  panel.id = 'analogSettings'
  function slider(key) {
    const [label,min,max,step] = ranges[key]
    return `<label for="analog-${key}">${label}
      <input id="analog-${key}" type="range" min="${min}" max="${max}" step="${step}" data-key="${key}">
      <output for="analog-${key}"></output></label>`
  }
  const response = document.getElementById('responseSettings')
  response.innerHTML = `
    <small>Steering assists</small>
    ${slider('speedAssist')}${slider('counterAssist')}${slider('lockAssist')}
    <p id="assistScope"></p>
    <small>Input response</small>
    ${slider('steerSensitivity')}${slider('throttleSensitivity')}${slider('brakeSensitivity')}
    ${slider('steerCurve')}${slider('deadZone')}${slider('steady')}
    <p>A higher curve softens small inputs. Steady touch smooths quick thumb and wheel movements at speed.</p>
    <button id="responseReset">Reset response &amp; assists</button>`
  panel.innerHTML = `
    <summary>Thumb &amp; wheel options</summary>
    <small>Thumb layout</small>
    <div class="switches"><button id="leftHanded">Left hand</button></div><div class="switches"><button id="fixedPad">Fixed pad</button><button id="anyPad">At touch</button><button id="anywherePad">Anywhere</button></div>
    <p id="thumbLayoutHelp"></p>
    <div class="switches"><button id="driftPull">Pull for E-brake</button><button id="pushNitro">Push for nitro</button></div>
    <p>Extra gestures are optional. Push beyond full gas for nitro or pull past full brake while turning for E-brake in Drift and City.</p>
    <small>Wheel control</small>
    <div class="switches"><button id="wheelDrag">Slide</button><button id="wheelArc">Rotate</button></div>
    <div class="switches"><button id="gripGas">Hold wheel for gas</button></div>
    <p id="wheelHelp"></p>
    <div id="padPosition">
      ${slider('padX')}${slider('padY')}
      <p>Touch inside the pad to start off-center. Touch elsewhere to start at neutral.</p>
    </div>
    <button id="analogReset">Reset thumb &amp; wheel</button>`
  document.getElementById('sensor').after(panel)
  const responseSliders = response.querySelectorAll('input')
  const sliders = [...responseSliders, ...panel.querySelectorAll('input')]
  const switches = panel.querySelectorAll('.switches button')
  function refresh() {
    const options = saved.analog
    for (const input of sliders) {
      input.value = Math.round(options[input.dataset.key]*100)
      input.nextElementSibling.value = input.value + '%'
    }
    for (const button of switches) button.setAttribute('aria-pressed', button.id==='anyPad'?!options.fixedPad&&!options.anywherePad:button.id==='wheelDrag'?!options.wheelArc:options[button.id])
    panel.querySelector('#thumbLayoutHelp').textContent=options.anywherePad?
      'In Thumb mode, touch any open part of the driving view. The hidden pad appears and stays anchored until you lift. A second finger can look around.':
      options.fixedPad?'The pad stays in its saved position.':
        'The pad appears under your finger and stays there until you lift. The upper view is reserved for looking around.'
    panel.querySelector('#padPosition').hidden = !options.fixedPad
    hud.classList.toggle('leftHanded', options.leftHanded)
    hud.classList.toggle('fixedPad', options.fixedPad)
    hud.classList.toggle('gripGas', options.gripGas)
    panel.querySelector('#wheelHelp').textContent=wheelGuide(options)
    hud.style.setProperty('--padX', options.padX*100 + 'vw')
    hud.style.setProperty('--padY', options.padY*100 + 'vh')
  }
  for (const input of sliders) {
    input.oninput = () => {
      saved.analog[input.dataset.key] = input.valueAsNumber/100
      refresh()
    }
    input.onchange = () => save()
  }
  for (const button of switches) button.onclick = () => {
    if(button.id==='anyPad'||button.id==='fixedPad'||button.id==='anywherePad'){
      saved.analog.fixedPad=button.id==='fixedPad'
      saved.analog.anywherePad=button.id==='anywherePad'
    }else if(button.id==='wheelArc'||button.id==='wheelDrag')saved.analog.wheelArc=button.id==='wheelArc'
    else saved.analog[button.id] = !saved.analog[button.id]
    refresh()
    save()
  }
  const responseKeys = new Set([...responseSliders].map(input=>input.dataset.key))
  const reset = driving => {
    const defaults = normalizeAnalog()
    for(const key of Object.keys(defaults)){
      if(responseKeys.has(key)===driving)saved.analog[key]=defaults[key]
    }
    refresh()
    save()
  }
  panel.querySelector('#analogReset').onclick = () => reset(false)
  response.querySelector('#responseReset').onclick = () => reset(true)
  refresh()
}
