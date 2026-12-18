let pad=null
let menuMode=false
export const drivingPad=()=>menuMode?null:pad

export function installGamepad({driving,connected,action,saved,save,rev,layoutEditor}){
  const names=['Cross','Circle','Square','Triangle','L1','R1','L2','R2','Share','Options','L3','R3','Up','Down','Left','Right']
  const actions=['Nitro','Previous station','Handbrake','Camera','Rear view','Gas lock','Brake','Throttle / Rev','Map','Pause','Spare','HUD focus','Map','Regroup / City lobby','Horn','Next station']
  const defaults=names.map((_,i)=>i)
  const valid=Array.isArray(saved?.padKeys)&&saved.padKeys.length===16&&defaults.every(i=>saved.padKeys.includes(i))
  const keys=valid?saved.padKeys:defaults.slice()
  const mapped={axes:null,buttons:[],index:0}
  const panel=document.createElement('details')
  panel.id='padSetup'
  panel.innerHTML='<summary>Gamepad bindings</summary><p>Choose a button to swap assignments. Menu navigation stays standard.</p>'
  const selects=names.map((_,i)=>{
    const label=document.createElement('label')
    label.textContent=actions[i]
    const select=document.createElement('select')
    for(const name of names)select.add(new Option(name,name))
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
    saved.padKeys=keys
    save()
  }
  const reset=document.createElement('button')
  reset.textContent='Reset bindings'
  panel.append(reset)
  document.getElementById('drivePage').append(panel)
  // Some USB and Bluetooth drivers expose raw axes and buttons. Normalise
  // once at the input boundary and reuse the button objects every frame.
  const raw={index:-1,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
  const rawSetup=document.createElement('details')
  rawSetup.innerHTML='<summary>Generic controller</summary><p>Choose the physical inputs on an unmapped controller. Axis triggers must rest at −1.</p>'
  panel.append(rawSetup)
  const sources=Array.from({length:32},(_,i)=>'Button '+(i+1)).concat(Array.from({length:12},(_,i)=>'Axis '+(i+1)))
  const inputs=[...defaults,32,33]
  const rawKeys=inputs.map((v,i)=>{
    const choice=saved.rawPad?.[i]
    return Number.isInteger(choice)&&choice>=(i<16?0:32)&&choice<sources.length?choice:v
  })
  const rawFields=inputs.map((_,i)=>{
    const row=document.createElement('label')
    row.textContent=i<16?names[i]:i===16?'Horizontal':'Vertical'
    const select=document.createElement('select')
    for(let n=i<16?0:32;n<sources.length;n++)select.add(new Option(sources[n],String(n)))
    select.value=String(rawKeys[i])
    select.onchange=()=>{rawKeys[i]=+select.value;saved.rawPad=rawKeys;save()}
    row.append(select)
    rawSetup.append(row)
    return select
  })
  reset.onclick=()=>{
    keys.splice(0,16,...defaults)
    inputs.forEach((v,i)=>{rawKeys[i]=v;rawFields[i].value=String(v)})
    saved.rawPad=rawKeys
    store()
  }
  function generic(device){
    raw.index=device.index
    raw.axes[0]=device.axes[rawKeys[16]-32]||0
    raw.axes[1]=device.axes[rawKeys[17]-32]||0
    for(let i=0;i<16;i++){
      const n=rawKeys[i],target=raw.buttons[i]
      const b=device.buttons[n]
      target.value=n<32?(b?.value??Number(!!b?.pressed)):((device.axes[n-32]??-1)+1)*.5
      target.pressed=n<32?!!b?.pressed:target.value>.52
    }
    return raw
  }
  function layout(device){
    const labels=!device||/dualshock|dualsense|playstation|054c|wireless controller/i.test(device.id||'')?names:
      /nintendo|joy-con|057e/i.test(device.id||'')?['B','A','Y','X','L','R','ZL','ZR','−','+','LS','RS',...names.slice(12)]:
      ['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS',...names.slice(12)]
    for(const select of selects)labels.forEach((name,i)=>select.options[i].text=name)
    rawSetup.hidden=device?.mapping==='standard'
  }
  const buttons=new Uint8Array(17)
  let index=-1, direction='', repeatAt=0
  const root=document.documentElement
  const visible=el=>!!el?.getClientRects().length&&!el.closest('[hidden],[inert]')&&getComputedStyle(el).visibility==='visible'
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
    for(const candidate of navigator.getGamepads?.()??[]){
      if(!candidate?.connected||candidate.mapping==='xr-standard')continue
      if(candidate.mapping==='standard'){pad=candidate;break}
      if(!pad&&candidate.axes.length>=2&&candidate.buttons.length>=4)pad=candidate
    }
    const next=pad?.index??-1
    if(next!==index)layout(pad)
    if(pad&&pad.mapping!=='standard')pad=generic(pad)
    if(next!==index){
      index=next
      menuMode=false
      direction=''
      root.classList.toggle('gamepad',!!pad)
      connected(!!pad)
      for(let i=0;i<buttons.length;i++)buttons[i]=Number(!!pad?.buttons[i]?.pressed)
    }
    rev(!!pad?.buttons[keys[7]]?.pressed,names[keys[7]])
    if(!pad)return
    const pressed=i=>!!pad.buttons[i]?.pressed&&!buttons[i]
    const onRoad=driving()
    if(layoutEditor?.editing){
      menuMode=false
      direction=''
      layoutEditor.pad(pad,pressed,now)
      for(let i=0;i<buttons.length;i++)buttons[i]=Number(!!pad.buttons[i]?.pressed)
      return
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
      for(const i of [1,3,4,5,8,9,12,13,14,15])if(pressed(keys[i]))action(i)
    }else{
      const current=document.activeElement
      const horizontal=Number(!!pad.buttons[15]?.pressed)-Number(!!pad.buttons[14]?.pressed)
      const vertical=Number(!!pad.buttons[13]?.pressed)-Number(!!pad.buttons[12]?.pressed)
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
        if(current.closest('dialog[open]'))current.closest('dialog').close()
        else if(menuMode){menuMode=false;current.blur()}
        else if(visible(document.getElementById('back')))document.getElementById('back').click()
        else current.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true,cancelable:true}))
      }else if(pressed(0)){
        const items=controls()
        if(items.includes(document.activeElement)){
          const el=document.activeElement
          if(el.matches('input:not([type=checkbox],[type=radio],[type=range],[type=button]),textarea,select')){try{el.showPicker?.()}catch{/* A native picker may require a screen tap. */}}
          else el.click()
        }else if(items.length)focus(items[0])
      }
    }
    for(let i=0;i<buttons.length;i++)buttons[i]=Number(!!pad.buttons[i]?.pressed)
    if(onRoad&&!menuMode){
      mapped.axes=pad.axes
      mapped.index=pad.index
      for(let i=0;i<keys.length;i++)mapped.buttons[i]=pad.buttons[keys[i]]
      pad=mapped
    }
  }
}
