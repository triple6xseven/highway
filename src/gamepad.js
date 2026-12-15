let pad=null
let menuMode=false
export const drivingPad=()=>menuMode?null:pad

export function installGamepad({driving,connected,action}){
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
    if(onRoad&&pressed(11)){
      menuMode=!menuMode
      if(menuMode)move(0,1)
      else document.activeElement?.blur()
    }
    if(onRoad&&!menuMode){
      for(const i of [3,4,5,8,9,12,13,14])if(pressed(i))action(i)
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
  }
}
