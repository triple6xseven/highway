let pad=null
let menuMode=false
export const drivingPad=()=>menuMode?null:pad

export function installGamepad({driving,connected,action,saved,save,rev}){
  const names=['Cross','Circle','Square','Triangle','L1','R1','L2','R2','Share','Options','L3','R3','Up','Down','Left','Right']
  const actions=['Nitro','Spare','Handbrake','Camera','Rear view','Gas lock','Brake','Throttle / Rev','Map','Pause','Spare','HUD focus','Map','Regroup','Horn','Spare']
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
  reset.onclick=()=>{keys.splice(0,16,...defaults);store()}
  panel.append(reset)
  document.getElementById('drivePage').append(panel)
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
      if(candidate?.connected&&candidate.mapping==='standard'){pad=candidate;break}
    }
    const next=pad?.index??-1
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
      for(const i of [3,4,5,8,9,12,13,14])if(pressed(keys[i]))action(i)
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
        if(menuMode){menuMode=false;current.blur()}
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
