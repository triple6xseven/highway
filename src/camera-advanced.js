import {CAMERA_OPTIONS,DEFAULT_CAMERA_ORDER,normalizeCameraOrder,cameraLabel,isAdvancedCamera} from './camera-presets.js'
import './camera-advanced.css'

const node=(tag,text,cls)=>{
  const el=document.createElement(tag)
  if(text!==undefined)el.textContent=text
  if(cls)el.className=cls
  return el
}
const button=(text,label)=>{
  const el=node('button',text);el.type='button'
  if(label){el.setAttribute('aria-label',label);el.title=label}
  return el
}

// Pointer capture works on touch and mouse; only the grip suppresses scrolling.
// Show a drop edge rather than moving the captured row on every pointer event.
// There is one save on drop and none on a cancelled gesture.
function bindReorder(list,scroll,move){
  let drag=null,frame=0,marked=null
  function mark(row,edge){
    if(marked!==row&&marked)delete marked.dataset.dropEdge
    marked=row
    if(row)row.dataset.dropEdge=edge
  }
  function locate(){
    if(!drag?.moved)return null
    const box=list.getBoundingClientRect(),scrollBox=scroll.getBoundingClientRect()
    if(drag.x<box.left-16||drag.x>box.right+16||drag.y<scrollBox.top-32||drag.y>scrollBox.bottom+32){mark(null);return null}
    const rows=list.children
    let index=0
    while(index+1<rows.length&&drag.y>=rows[index].getBoundingClientRect().bottom)index++
    const row=rows[index]
    if(row===drag.row){mark(null);return null}
    mark(row,drag.from<index?'after':'before')
    return index
  }
  function scrollStep(){
    frame=0
    if(!drag?.moved)return
    if(!list.getClientRects().length){end();return}
    const r=scroll.getBoundingClientRect(),box=list.getBoundingClientRect(),edge=32
    if(drag.x<box.left-16||drag.x>box.right+16)return
    const delta=drag.y<r.top+edge?-Math.min(14,(r.top+edge-drag.y)*.45):
      drag.y>r.bottom-edge?Math.min(14,(drag.y-r.bottom+edge)*.45):0
    const before=scroll.scrollTop
    if(delta)scroll.scrollTop+=delta
    if(scroll.scrollTop!==before){locate();frame=requestAnimationFrame(scrollStep)}
  }
  function end(){
    if(!drag)return
    const {id,row}=drag;drag=null
    if(frame)cancelAnimationFrame(frame);frame=0
    row.classList.remove('moving');mark(null)
    if(list.hasPointerCapture?.(id))list.releasePointerCapture(id)
  }
  list.addEventListener('pointerdown',e=>{
    if(drag||!e.isPrimary||e.button!==0||!e.target.closest('[data-camera-grip]'))return
    const row=e.target.closest('[data-camera-cycle]')
    if(!row)return
    drag={id:e.pointerId,row,from:Array.prototype.indexOf.call(list.children,row),x:e.clientX,y:e.clientY,startY:e.clientY,moved:false}
    list.setPointerCapture(e.pointerId)
    e.preventDefault()
  })
  list.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    drag.x=e.clientX;drag.y=e.clientY
    if(!drag.moved&&Math.abs(drag.y-drag.startY)<4)return
    if(!drag.moved){drag.moved=true;drag.row.classList.add('moving')}
    locate()
    if(!frame)frame=requestAnimationFrame(scrollStep)
  })
  list.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return
    drag.x=e.clientX;drag.y=e.clientY
    const to=locate(),id=drag.row.dataset.cameraCycle
    end()
    if(to!==null)move(id,to)
  })
  for(const type of ['pointercancel','lostpointercapture'])list.addEventListener(type,e=>{if(drag?.id===e.pointerId)end()})
  window.addEventListener('blur',end)
  return end
}

export function installAdvancedCamera({saved,save,onCamera,onOrder}){
  const scroll=document.getElementById('optionBody')
  const stock=document.querySelector('#cameraPage #camera')
  const panel=node('details');panel.id='advancedCameras'
  const summary=node('summary','Advanced cameras')
  const total=node('span',undefined,'camera-count');summary.append(total)
  const body=node('div',undefined,'camera-editor')
  const library=node('div',undefined,'camera-library'),editor=node('div',undefined,'camera-editor-order')
  const catalogLabel=node('h3','Camera library')
  const about=node('p','Pick a view to use now. Use + to add it to your Camera button.')
  const current=node('p',undefined,'camera-current');current.setAttribute('role','status')
  library.append(catalogLabel,about,current)
  const buttons=new Map(),rows=new Map()
  for(const advanced of [true,false]){
    const caption=node('h4',advanced?'Advanced mounts':'Standard views')
    const group=node('div',undefined,'camera-bank')
    group.setAttribute('role','group');group.setAttribute('aria-label',caption.textContent)
    for(const entry of CAMERA_OPTIONS.filter(o=>isAdvancedCamera(o.id)===advanced)){
      const cell=node('div',undefined,'camera-cell')
      const pick=button(entry.label),toggle=button('+')
      pick.dataset.cameraSelect=entry.id;pick.title=entry.description||entry.label
      toggle.dataset.cameraToggle=entry.id;buttons.set(entry.id,{pick,toggle})
      cell.append(pick,toggle);group.append(cell)
    }
    library.append(caption,group)
  }
  const heading=node('div',undefined,'camera-order-heading'),title=node('h3','Camera button order')
  const reset=button('Reset','Restore the standard camera order');reset.dataset.cameraReset=''
  heading.append(title,reset)
  const instructions=node('p','Drag a grip or use the arrows. The last view loops back to the first.')
  const list=node('ol');list.id='cameraCycle';list.setAttribute('aria-label','Camera button order')
  const announce=node('span',undefined,'camera-sr');announce.setAttribute('role','status')
  editor.append(heading,instructions,list,announce)
  body.append(library,editor);panel.append(summary,body)
  stock.closest('section').after(panel)
  let active=null,order=normalizeCameraOrder(saved.cameraOrder)
  function change(ids,message){
    const normalized=normalizeCameraOrder(ids)
    if(order.length===normalized.length&&order.every((id,i)=>id===normalized[i]))return false
    order=normalized;saved.cameraOrder=[...order];save()
    paintOrder();onOrder?.([...order]);announce.textContent=message
    return true
  }
  function move(id,to){
    const from=order.indexOf(id)
    if(from<0||to<0||to>=order.length||from===to)return
    const next=[...order];next.splice(from,1);next.splice(to,0,id)
    change(next,cameraLabel(id)+' is now '+(to+1)+' of '+next.length+'.')
  }
  function makeRow(id){
    const label=cameraLabel(id),el=node('li')
    el.dataset.cameraCycle=id
    const grip=node('span','⠿','camera-grip')
    grip.dataset.cameraGrip=id;grip.title='Drag to reorder';grip.setAttribute('aria-hidden','true')
    const number=node('span',undefined,'camera-number');number.setAttribute('aria-hidden','true')
    const name=node('span',label,'camera-name')
    const up=button('↑','Move '+label+' up'),down=button('↓','Move '+label+' down')
    up.dataset.cameraMove='up';down.dataset.cameraMove='down'
    el.append(grip,number,name,up,down)
    return {el,number,up,down}
  }
  function paintOrder(){
    const focused=document.activeElement,top=scroll.scrollTop
    for(const el of [...list.children])if(!order.includes(el.dataset.cameraCycle))el.remove()
    order.forEach((id,i)=>{
      if(!rows.has(id))rows.set(id,makeRow(id))
      const {el,number,up,down}=rows.get(id)
      if(list.children[i]!==el)list.insertBefore(el,list.children[i]??null)
      number.textContent=String(i+1).padStart(2,'0')
      up.disabled=i===0;down.disabled=i===order.length-1
    })
    for(const [id,{toggle}] of buttons){
      const inCycle=order.includes(id),last=inCycle&&order.length===1
      toggle.textContent=inCycle?'✓':'+'
      toggle.disabled=last
      toggle.setAttribute('aria-pressed',String(inCycle))
      const action=last?'At least one camera is required':inCycle?'Remove from button order':'Add to button order'
      toggle.setAttribute('aria-label',cameraLabel(id)+': '+action);toggle.title=action
    }
    total.textContent=order.length+' in cycle'
    if(panel.contains(focused)&&focused.disabled&&focused.dataset.cameraMove){
      const alternate=focused.parentElement.querySelector('[data-camera-move]:not(:disabled)')
      alternate?.focus({preventScroll:true})
    }else if(panel.contains(focused)&&!focused.disabled&&document.activeElement!==focused)focused.focus({preventScroll:true})
    scroll.scrollTop=top
  }
  function refresh(id){
    // A settings refresh can be caused by an unrelated toggle; don't rebuild
    // this list, close its disclosure or steal focus/scroll during a drag.
    if(id===active)return
    active=id
    for(const [key,{pick}] of buttons)pick.setAttribute('aria-pressed',String(key===id))
    const entry=CAMERA_OPTIONS.find(o=>o.id===id)
    current.textContent=entry?entry.label+(entry.description?' · '+entry.description:''):'Choose a camera to see its view.'
  }
  body.addEventListener('click',event=>{
    const target=event.target.closest('button')
    if(!target||target.disabled)return
    const {cameraSelect:pick,cameraToggle:toggle,cameraMove:step}=target.dataset
    if(pick){onCamera(pick);refresh(pick);return}
    if(toggle){
      const included=order.includes(toggle)
      if(included&&order.length===1)return
      change(included?order.filter(id=>id!==toggle):[...order,toggle],cameraLabel(toggle)+(included?' removed.':' added.'))
    }else if(step){
      const id=target.closest('[data-camera-cycle]').dataset.cameraCycle
      move(id,order.indexOf(id)+(step==='up'?-1:1))
    }else if(target===reset)change(DEFAULT_CAMERA_ORDER,'Standard camera order restored.')
  })
  const cancelDrag=bindReorder(list,scroll,move)
  panel.addEventListener('toggle',()=>{if(!panel.open)cancelDrag()})
  paintOrder();refresh(saved.view)
  return {refresh}
}
