import {hudLayoutLayers} from './hud-layout-registry.js'
import './hud-layout-menu.css'

const layerNames={
  highway:'Highway',city:'City streets',downhill:'Downhill','city-pass':'City pass',
  'online-highway':'Highway · Online','online-city':'City streets · Online',
  'online-downhill':'Downhill · Online','online-city-pass':'City pass · Online',
  academy:'Drift Academy','city-light':'City · Last Light'
}

// View and Controls lead to the same editing session and layer selector.
export function installHudLayoutMenu(layout){
  const get=id=>document.getElementById(id)
  const bar=get('layoutBar'),view=get('arrangeViewHud'),hud=get('hud')
  const label=document.createElement('label')
  label.id='hudLayoutLayerChoice'
  label.htmlFor='hudLayoutLayer'
  const caption=document.createElement('span')
  caption.textContent='HUD layer'
  const select=document.createElement('select')
  select.id=label.htmlFor
  for(const id of hudLayoutLayers){
    const option=document.createElement('option')
    option.value=id
    option.textContent=layerNames[id]??id
    select.add(option)
  }
  label.append(caption,select)
  bar.prepend(label)
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label','HUD layout editor')
  hud.addEventListener('hudlayoutlayer',({detail})=>{
    const layer=detail?.layer
    if(hudLayoutLayers.includes(layer))select.value=layer
  })
  select.addEventListener('change',()=>layout.selectLayer(select.value))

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
  label.after(scale)
  hud.addEventListener('hudlayoutsize',({detail})=>{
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
        if(layout.editing)select.focus({preventScroll:true})
      })
    })
  }
}
