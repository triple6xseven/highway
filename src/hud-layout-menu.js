import {hudLayoutLayers} from './hud-layout-registry.js'
import './hud-layout-menu.css'

const layerNames={
  highway:'Highway',city:'City streets',downhill:'Downhill','city-pass':'City pass',
  academy:'Drift Academy','city-light':'City · Last Light'
}

// View and Controls lead to the same editing session and layer selector.
export function installHudLayoutMenu(layout){
  const get=id=>document.getElementById(id)
  const bar=get('layoutBar'),view=get('arrangeViewHud'),hud=get('hud')
  const row=document.createElement('div')
  row.id='hudLayoutLayerChoice'
  const trigger=document.createElement('button')
  trigger.type='button'
  trigger.id='hudLayoutLayer'
  trigger.setAttribute('aria-controls','hudLayerOptions')
  const visibility=document.createElement('button')
  visibility.type='button'
  visibility.id='hudLayoutVisibility'
  visibility.addEventListener('click',()=>layout.toggleVisibility())
  const copy=document.createElement('button')
  copy.type='button'
  copy.id='hudLayoutCopy'
  copy.disabled=true
  copy.textContent='Copy'
  copy.addEventListener('click',()=>copy.dataset.remove==='true'?layout.removeSelected():layout.copySelected())
  const choices=document.createElement('div')
  choices.id='hudLayerOptions'
  choices.setAttribute('role','group')
  choices.setAttribute('aria-label','Preview another ride')
  function expand(on){
    choices.hidden=!on
    trigger.setAttribute('aria-expanded',String(on))
  }
  expand(false)
  trigger.addEventListener('click',()=>expand(choices.hidden))
  row.append(trigger,visibility,copy,choices)
  bar.prepend(row)
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label','HUD layout editor')
  hud.addEventListener('hudlayoutlayer',({detail})=>{
    if(!hudLayoutLayers.includes(detail.layer))return
    const name=layerNames[detail.layer]
    trigger.textContent=name+' ▾'
    trigger.dataset.layer=detail.layer
    trigger.setAttribute('aria-label','Editing '+name+'. Preview another ride')
    choices.replaceChildren(...detail.choices.map(id=>{
      const option=document.createElement('button')
      option.type='button'
      option.dataset.layer=id
      option.textContent=layerNames[id]
      option.setAttribute('aria-pressed',String(id===detail.layer))
      option.onclick=()=>{
        layout.selectLayer(id)
        expand(false)
        trigger.focus({preventScroll:true})
      }
      return option
    }))
    expand(false)
  })
  const scale=document.createElement('div')
  scale.id='hudLayoutSize'
  scale.setAttribute('role','group')
  scale.setAttribute('aria-label','Selected HUD item size')
  const selection=get('layoutSelection')
  selection.title='Select next HUD item'
  const value=document.createElement('output')
  value.id='hudLayoutSizeValue'
  value.value='—'
  value.setAttribute('aria-label','Current size')
  const step=(id,change,name)=>{
    const button=document.createElement('button')
    button.id=id
    button.type='button'
    button.textContent=change<0?'−10%':'+10%'
    button.setAttribute('aria-label',name+' selected HUD item size by 10 percentage points')
    button.setAttribute('aria-describedby',value.id)
    button.disabled=true
    button.addEventListener('click',()=>layout.resizeSelected(change))
    return button
  }
  const smaller=step('hudLayoutSizeDown',-10,'Decrease'),larger=step('hudLayoutSizeUp',10,'Increase')
  scale.append(selection,smaller,value,larger)
  row.after(scale)
  hud.addEventListener('hudlayoutsize',({detail})=>{
    visibility.disabled=!detail.optional
    visibility.textContent=detail.optional?(detail.visible?'Hide':'Show'):'Required'
    visibility.setAttribute('aria-label',detail.optional?visibility.textContent+' '+detail.name+' while driving':detail.name+' is required')
    copy.disabled=!detail.copyable&&!detail.removable
    copy.dataset.remove=String(detail.removable)
    copy.textContent=detail.removable?'Remove':'Copy'
    copy.setAttribute('aria-label',(detail.removable?'Remove ':'Duplicate ')+detail.name)
    const current=detail?.value,enabled=detail?.enabled===true&&Number.isFinite(current)
    const display=enabled?current+'%':'—'
    if(value.value!==display)value.value=display
    smaller.disabled=!enabled||current-10<detail.min
    larger.disabled=!enabled||current+10>detail.max
  })

  view.addEventListener('click',()=>layout.open({source:view}))
  // The Controls shortcuts retain their existing device choice. Move focus
  // into the same selector when any shortcut is activated by keyboard.
  for(const id of ['arrangeViewHud','arrangeTouch','editMobileLayout']){
    const button=get(id)
    button.setAttribute('aria-controls',bar.id)
    button.addEventListener('click',event=>{
      if(event.detail===0)queueMicrotask(()=>{
        if(layout.editing)trigger.focus({preventScroll:true})
      })
    })
  }
}
