import {readGamepads} from './browser-gamepads.js'
import {gamepadPrompts} from './cockpit-prompts.js'
import {PadFeedback} from './pad-feedback.js'
import {padDefaults,padBindings,rawLayout,normalizePad,controllerLabels,padLabels} from './pad-controls.js'

let pad=null
let menuMode=false
export const drivingPad=()=>menuMode?null:pad

function mountBindings(host,{keys,rawKeys,saved,save,labels,standard,hints}){
  const names=padLabels
  const actions=['Nitro','Previous station','Handbrake','Camera','Rear view · hold','Gas lock','Brake','Throttle','Map','Pause','Rewind','HUD focus','Recover car','Chat / Retry pass','Horn','Next station']
  const panel=document.createElement('details')
  panel.id='padSetup'
  panel.innerHTML='<summary>Gamepad bindings</summary><p>Choose a button to swap assignments. Chat restarts your run on mountain passes. Menu navigation stays standard.</p>'
  const selects=names.map((_,i)=>{
    const label=document.createElement('label')
    label.textContent=actions[i]
    const select=document.createElement('select')
    for(let n=0;n<names.length;n++)select.add(new Option(labels[n],names[n]))
    select.selectedIndex=keys[i]
    select.onchange=()=>{
      const j=keys.indexOf(select.selectedIndex)
      ;[keys[i],keys[j]]=[keys[j],keys[i]]
      store()
    }
    label.append(select)
    panel.append(label)
    return select
  })
  function store(){
    selects.forEach((el,i)=>el.selectedIndex=keys[i])
    saved.padVersion=2
    saved.padKeys=keys
    hints()
    save()
  }
  const reset=document.createElement('button')
  reset.textContent='Reset bindings'
  panel.append(reset)
  panel.open=true
  const rawSetup=document.createElement('details')
  rawSetup.innerHTML='<summary>Generic controller</summary><p>Choose the physical inputs on an unmapped controller. Axis triggers must rest at −1.</p>'
  panel.append(rawSetup)
  const sources=Array.from({length:32},(_,i)=>'Button '+(i+1)).concat(Array.from({length:12},(_,i)=>'Axis '+(i+1)))
  const inputs=[...names.keys(),32,33,34,35]
  const rawFields=inputs.map((_,i)=>{
    const row=document.createElement('label')
    row.textContent=i<16?names[i]:['Steer X','Steer Y','Look X','Look Y'][i-16]
    const select=document.createElement('select')
    for(let n=i<16?0:32;n<sources.length;n++)select.add(new Option(sources[n],String(n)))
    select.value=String(rawKeys[i])
    select.onchange=()=>{rawKeys[i]=+select.value;saved.rawPad=rawKeys;hints();save()}
    row.append(select)
    rawSetup.append(row)
    return select
  })
  reset.onclick=()=>{
    keys.splice(0,16,...padDefaults)
    inputs.forEach((v,i)=>{rawKeys[i]=v;rawFields[i].value=String(v)})
    saved.rawPad=rawKeys
    store()
  }
  rawSetup.hidden=standard
  host.append(panel)
  return (labels,standard)=>{
    for(const select of selects)labels.forEach((name,i)=>select.options[i].text=name)
    rawSetup.hidden=standard
  }
}

export function installGamepad({driving,connected,action,saved,save,rev,layoutEditor,garage,changeCar,ride,menuRadio=()=>false}){
  const keys=padBindings(saved),rawKeys=rawLayout(saved)
  // Keep the live mapping independent of the settings panel. Raw pads and
  // remapped buttons must already work on the first frame of a drive.
  const generic=normalizePad(rawKeys)
  const mapped={axes:null,buttons:[],index:0}
  const feel=document.createElement('details')
  feel.id='padFeel'
  feel.innerHTML=`<summary>Controller feel</summary>
    <p id="motorState">Connect a controller</p>
    <label>Vibration <input id="padRumble" type="range" min="0" max="100" step="5"><output></output></label>
    <button id="padTest" type="button" disabled>Test vibration</button>
    <label>Steering dead zone <input id="padDead" type="range" min="0" max="45" step="1"><output></output></label>
    <p>Garage · Use the left or right shoulder buttons and triggers to browse. Hold the left face button to rev.</p>`
  const test=feel.querySelector('#padTest'),status=feel.querySelector('#motorState')
  const feedback=new PadFeedback((info,available)=>{
    status.textContent=info
    test.disabled=!available||!saved.padRumble
  })
  test.onclick=()=>feedback.test(performance.now(),saved.padRumble/100)
  for(const [id,initial] of [['padRumble',100],['padDead',12]]){
    const range=feel.querySelector('#'+id)
    const value=saved[id]
    saved[id]=Number.isFinite(value)&&value>=0&&value<=+range.max?value:initial
    range.value=saved[id]
    range.nextElementSibling.textContent=range.value+'%'
    range.oninput=()=>{
      saved[id]=+range.value
      range.nextElementSibling.textContent=range.value+'%'
      if(id==='padRumble'){
        test.disabled=!feedback.mode||!saved.padRumble
        if(!saved.padRumble)feedback.stop()
      }
    }
    range.onchange=save
  }
  window.addEventListener('blur',()=>feedback.stop())
  window.addEventListener('pagehide',()=>feedback.stop())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)feedback.stop()})
  window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad?.index===feedback.index)feedback.bind(null)})
  const host=document.getElementById('padControls')
  feel.open=true
  host.append(feel)
  let labels=padLabels,standard=false,updateBindings
  const hints=()=>gamepadPrompts(keys,labels,standard?null:rawKeys)
  const mount=()=>{updateBindings=mountBindings(host,{keys,rawKeys,saved,save,labels,standard,hints})}
  if(host.hidden){
    // Both the device selector and the Controls-tab shortcut reveal this
    // panel via hidden. Build its options once, before the next paint.
    const observer=new MutationObserver(()=>{
      if(host.hidden)return
      observer.disconnect()
      mount()
    })
    observer.observe(host,{attributes:true,attributeFilter:['hidden']})
  }else mount()
  const buttons=new Uint8Array(17)
  let index=-1, direction='', repeatAt=0
  let menuConfirm=false
  const root=document.documentElement
  // Closed disclosures may report rectangles for their unfocusable contents.
  // Keep the summary itself available, even when it contains a nested label.
  const visible=el=>!!el&&!el.closest('[hidden],[inert],details:not([open]) > :not(summary)')&&
    !!el.getClientRects().length&&getComputedStyle(el).visibility==='visible'
  const controls=()=>{
    const dialogs=[...document.querySelectorAll('dialog[open],[role="dialog"][aria-modal="true"]')].filter(visible)
    const scope=dialogs.at(-1)??document
    return [...scope.querySelectorAll('button:not(:disabled),input:not(:disabled):not([type=hidden]),select:not(:disabled),summary,a[href],textarea:not(:disabled)')].filter(visible)
  }
  function focus(el){
    el.focus({preventScroll:true})
    el.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function move(x,y){
    const from=document.activeElement, items=controls()
    if(!items.includes(from)){if(items.length)focus(items[0]);return}
    if(x&&from.matches('input[type=range],select')){
      if(from.matches('select'))from.selectedIndex=Math.max(0,Math.min(from.length-1,from.selectedIndex+x))
      else if(x>0)from.stepUp()
      else from.stepDown()
      for(const type of ['input','change'])from.dispatchEvent(new Event(type,{bubbles:true}))
      return
    }
    const a=from.getBoundingClientRect()
    let nearest,score=Infinity
    for(const el of items){
      if(el===from)continue
      const b=el.getBoundingClientRect()
      const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2
      const forward=x*dx+y*dy,side=Math.abs(y*dx-x*dy)
      const cost=forward+side*2+side*side/Math.max(1,forward)
      if(forward>3&&cost<score){nearest=el;score=cost}
    }
    if(nearest)focus(nearest)
  }
  return now=>{
    pad=null
    for(const candidate of readGamepads()??[]){
      if(!candidate?.connected||candidate.mapping==='xr-standard')continue
      if(candidate.mapping==='standard'){pad=candidate;break}
      if(!pad&&candidate.axes.length>=2&&candidate.buttons.length>=4)pad=candidate
    }
    const next=pad?.index??-1
    if(next!==index||feedback.id!==pad?.id){
      labels=controllerLabels(pad)
      standard=pad?.mapping==='standard'
      updateBindings?.(labels,standard)
      if(pad)hints()
      menuConfirm=false
    }
    feedback.bind(pad)
    if(pad&&pad.mapping!=='standard')pad=generic(pad)
    if(next!==index){
      index=next
      menuMode=false
      direction=''
      root.classList.toggle('gamepad',!!pad)
      connected(!!pad)
      for(let i=0;i<buttons.length;i++)buttons[i]=Number(!!pad?.buttons[i]?.pressed)
    }
    const inGarage=!!pad&&garage()&&!document.querySelector('dialog[open]')
    rev(inGarage&&!!pad?.buttons[2]?.pressed,labels[2])
    if(!pad)return
    // A/Cross confirms in menus and may act as a pedal on the road.
    // A menu-owned press can't become live driving input after Resume.
    const confirm=pad.buttons[0]
    if(!confirm?.pressed&&!(confirm?.value>.05))menuConfirm=false
    const pressed=i=>!!pad.buttons[i]?.pressed&&!buttons[i]
    const onRoad=driving()
    const chat=document.getElementById('quickPhrases')
    const inChat=onRoad&&chat&&!chat.hidden
    const rumble=onRoad&&!menuMode&&!inChat&&!layoutEditor?.editing&&!pad.buttons[keys[10]]?.pressed
    feedback.frame(now,rumble?ride().player:null,saved.padRumble*.01)
    if(inChat){
      if(pressed(1)||pressed(9))document.getElementById('quickChat').click()
      else if(pressed(0)&&chat.contains(document.activeElement)){
        menuConfirm=true
        document.activeElement.click()
      }else{
        const items=chat.querySelectorAll('button')
        const d=Number(pressed(13)||pressed(15))-Number(pressed(12)||pressed(14))
        const i=Array.prototype.indexOf.call(items,document.activeElement)
        if(items.length&&(i<0||d))focus(items[i<0?0:(i+d+items.length)%items.length])
      }
      for(let i=0;i<buttons.length;i++)buttons[i]=Number(!!pad.buttons[i]?.pressed)
      pad=null
      return
    }
    if(layoutEditor?.editing){
      menuMode=false
      direction=''
      if(pressed(0))menuConfirm=true
      layoutEditor.pad(pad,pressed,now)
      for(let i=0;i<buttons.length;i++)buttons[i]=Number(!!pad.buttons[i]?.pressed)
      pad=null
      return
    }
    if(inGarage){
      const offset=Number(pressed(5)||pressed(7))-Number(pressed(4)||pressed(6))
      if(offset)changeCar(offset)
    }
    if(!onRoad){
      menuMode=false
      if(document.activeElement===document.body){
        const first=controls()[0]
        if(first)focus(first)
      }
    }
    if(onRoad&&pressed(keys[11])){
      menuMode=!menuMode
      if(menuMode)move(0,1)
      else document.activeElement?.blur()
    }
    if(onRoad&&!menuMode){
      for(const i of [1,3,4,5,8,9,10,12,13,14,15])if(pressed(keys[i]))action(i)
    }else{
      const current=document.activeElement
      const stationFocus=menuRadio()&&!!current.closest?.('#menuRadio')
      const stationPrevious=stationFocus&&pressed(keys[1])&&keys[1]!==0&&keys[1]!==1&&keys[1]!==9
      const stationNext=stationFocus&&pressed(keys[15])&&keys[15]!==0&&keys[15]!==1&&keys[15]!==9
      if(stationPrevious||stationNext)action(stationPrevious?1:15)
      const heldNav=i=>!!pad.buttons[i]?.pressed&&!(stationFocus&&(i===keys[1]||i===keys[15]))
      const horizontal=Number(heldNav(15))-Number(heldNav(14))
      const vertical=Number(heldNav(13))-Number(heldNav(12))
      const sx=pad.axes[0]||0,sy=pad.axes[1]||0
      const x=horizontal||(!vertical&&Math.abs(sx)>.57&&Math.abs(sx)>=Math.abs(sy)?Math.sign(sx):0)
      const y=x?0:vertical||(Math.abs(sy)>.57?Math.sign(sy):0)
      const key=x||2*y
      if(key&&(key!==direction||now>=repeatAt)){
        move(x,y)
        repeatAt=now+(key===direction?120:320)
      }
      direction=key
      if(pressed(1)||pressed(9)){
        const modal=current.closest('dialog[open]')
        if(modal){
          if(modal.requestClose)modal.requestClose()
          else if(modal.dispatchEvent(new Event('cancel',{cancelable:true})))modal.close()
        }
        else if(menuMode){menuMode=false;current.blur()}
        else if(visible(document.getElementById('back')))document.getElementById('back').click()
        else current.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true,cancelable:true}))
      }else if(pressed(0)){
        menuConfirm=true
        const items=controls()
        if(items.includes(document.activeElement)){
          const el=document.activeElement
          if(el.matches('input:not([type=checkbox],[type=radio],[type=range],[type=button]),textarea,select')){try{el.showPicker?.()}catch{/* A native picker may require a screen tap. */}}
          else el.click()
        }else if(items.length)focus(items[0])
      }
    }
    for(let i=0;i<buttons.length;i++)buttons[i]=Number(!!pad.buttons[i]?.pressed)
    // Do not publish a raw menu snapshot, including the frame when
    // activating Resume synchronously hands the screen back to driving.
    if(onRoad&&!menuMode&&driving()){
      mapped.axes=pad.axes
      mapped.index=pad.index
      for(let i=0;i<keys.length;i++)mapped.buttons[i]=menuConfirm&&keys[i]===0?null:pad.buttons[keys[i]]
      pad=mapped
    }else pad=null
  }
}
