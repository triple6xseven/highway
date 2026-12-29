// Copies have independent layout identities and a single canonical action.
export const hudControlAction=node=>node?.dataset?.hudAction||node?.id||''
export const hudActionSelector=id=>`:is(#${id},[data-hud-action="${id}"])`
export function hudInstances(hud,id){
  const original=(hud.ownerDocument??document).getElementById(id)
  return [original,...(hud.querySelectorAll?.(`[data-hud-action="${id}"]`)??[])].filter(Boolean)
}

// This registry contains independent HUD buttons, never composite panels,
// readouts, map markers, thumbs, or nested dialog controls.
export const duplicableHudItems=Object.freeze([
  'left','right','gas','brake','nitro','handbrake','burnout','autoDrive','driveHorn','driveRewind',
  'radioGesture','recoverCity','rear','switchView','pause','cityStop','rideSocial','quickChat','warp','meet',
  'descentChip','passRanks','passGhost','restartClimb','academyRetry','lightJoin','lightMinimap','rosterToggle'
])
export const maxHudCopiesPerAction=3
export const maxHudCopies=24
export function hudCopyAction(id){
  const match=typeof id==='string'&&/^([a-zA-Z]+)--copy-([1-3])$/.exec(id)
  return match&&duplicableHudItems.includes(match[1])?match[1]:null
}
export function hudCopyIDs(row){
  return Object.keys(row??{}).filter(id=>hudCopyAction(id))
}
export function nextHudCopyID(row,action){
  if(!duplicableHudItems.includes(action)||hudCopyIDs(row).length>=maxHudCopies)return null
  for(let n=1;n<=maxHudCopiesPerAction;n++){
    const id=action+'--copy-'+n
    if(!Object.hasOwn(row??{},id))return id
  }
  return null
}
const gestureActions=new Set(['left','right','gas','brake','nitro','handbrake','burnout','rear','autoDrive','driveHorn','driveRewind','radioGesture'])
const layoutClasses=new Set(['placed','hudControlScaled','selectedControl','moving','overlap','arming'])
const localStyle=name=>name.startsWith('--control-')||name==='--hud-control-scale'||name==='--progress'

function withoutIds(node){
  if(node.nodeType!==1)return node
  if(node.id){node.dataset.hudOriginalId=node.id;node.removeAttribute('id')}
  for(const child of node.querySelectorAll('[id]')){
    child.dataset.hudOriginalId=child.id
    child.removeAttribute('id')
  }
  return node
}
function syncChildren(source,copy){
  // Text and attribute updates to the existing icon/meter are mirrored
  // without repeatedly destroying its subtree or an active button.
  const a=[...source.childNodes],b=[...copy.childNodes]
  const compatible=(x,y)=>x?.nodeType===y?.nodeType&&x?.nodeName===y?.nodeName
  if(a.length!==b.length||a.some((x,i)=>!compatible(x,b[i]))){
    copy.replaceChildren(...a.map(node=>withoutIds(node.cloneNode(true))))
    return
  }
  for(const [i,x] of a.entries()){
    const y=b[i]
    if(x.nodeType===3){if(y.data!==x.data)y.data=x.data;continue}
    if(x.nodeType!==1)continue
    for(const attr of [...y.attributes])if(attr.name!=='data-hud-original-id'&&!x.hasAttribute(attr.name))y.removeAttribute(attr.name)
    for(const attr of [...x.attributes]){
      if(attr.name==='id'){if(y.dataset.hudOriginalId!==attr.value)y.dataset.hudOriginalId=attr.value}
      else if(y.getAttribute(attr.name)!==attr.value)y.setAttributeNS(attr.namespaceURI,attr.name,attr.value)
    }
    syncChildren(x,y)
  }
}
function mirror(source,copy){
  if(copy.hidden!==source.hidden)copy.hidden=source.hidden
  if(copy.disabled!==source.disabled)copy.disabled=source.disabled
  for(const name of ['aria-label','aria-pressed','aria-expanded','aria-controls','title','role','dir']){
    const value=source.getAttribute(name)
    if(value===null){if(copy.hasAttribute(name))copy.removeAttribute(name)}
    else if(copy.getAttribute(name)!==value)copy.setAttribute(name,value)
  }
  const classes=[...source.classList].filter(name=>!layoutClasses.has(name))
  for(const name of [...copy.classList])if(!layoutClasses.has(name)&&!classes.includes(name))copy.classList.remove(name)
  for(const name of classes)if(!copy.classList.contains(name))copy.classList.add(name)
  for(const name of [...copy.style])if(!localStyle(name)&&!source.style.getPropertyValue(name))copy.style.removeProperty(name)
  for(const name of source.style)if(!localStyle(name)&&copy.style.getPropertyValue(name)!==source.style.getPropertyValue(name))
    copy.style.setProperty(name,source.style.getPropertyValue(name),source.style.getPropertyPriority(name))
  syncChildren(source,copy)
}
function tapAlias(hud,source,copy){
  // Ordinary discrete commands use the original command's activation.
  // Secondary touches (which may not emit WebKit clicks) are supported.
  // Stateful pedals / gestures never use this path.
  let touch=null,until=0
  const doc=copy.ownerDocument,win=doc.defaultView,abort=new AbortController(),signal=abort.signal
  const forget=()=>{if(touch){touch=null;until=performance.now()+650}}
  // A lost implicit capture or interrupted Safari touch sequence must not
  // poison the next alias press, nor auto-fire a discrete command.
  win.addEventListener('pointerdown',e=>{if(touch&&e.pointerType==='touch'&&e.isPrimary===true)forget()},{capture:true,signal})
  win.addEventListener('pointerup',e=>{if(touch?.id===e.pointerId&&!copy.contains(e.target))forget()},{capture:true,signal})
  win.addEventListener('pointercancel',e=>{if(touch?.id===e.pointerId)forget()},{capture:true,signal})
  for(const name of ['blur','pagehide','orientationchange'])win.addEventListener(name,forget,{signal})
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)forget()},{signal})
  const allowed=()=>!source.disabled&&!source.hidden&&!hud.classList.contains('editing')
  const inside=e=>{
    const r=copy.getBoundingClientRect()
    return e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<r.bottom
  }
  copy.onpointerdown=e=>{
    if(e.pointerType==='mouse'){until=0;return}
    if(!allowed()||touch||e.button!==0||!inside(e))return
    e.preventDefault();e.stopPropagation()
    touch={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
    try{copy.setPointerCapture(e.pointerId)}catch{}
  }
  copy.onpointermove=e=>{if(touch?.id===e.pointerId&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>16)touch.moved=true}
  copy.onpointerup=e=>{
    if(touch?.id!==e.pointerId)return
    const t=touch;touch=null;until=performance.now()+650
    e.preventDefault()
    if(allowed()&&!t.moved&&inside(e)&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<=16)source.click()
  }
  copy.onlostpointercapture=copy.onpointercancel=e=>{
    if(touch?.id===e.pointerId){touch=null;until=performance.now()+650}
  }
  copy.onclick=e=>{
    if(!allowed())return
    if((e.detail||e.pointerType)&&performance.now()<until){e.preventDefault();return}
    source.click()
  }
  return ()=>{forget();abort.abort()}
}

// Reconcile by stable layout ID: a no-op reflow cannot remove a pressed
// button or lose its genuine pointer capture. Sources have one observer
// per duplicate-bearing action, no per-frame scans of unrelated HUD.
export function createHudCopies(hud,get){
  const copies=new Map(),observed=new Map()
  function dispatch(type,entry){
    hud.dispatchEvent(new CustomEvent(type,{detail:{button:entry.button,action:entry.action}}))
  }
  function stop(action){
    if([...copies.values()].some(entry=>entry.action===action))return
    observed.get(action)?.disconnect()
    observed.delete(action)
  }
  function remove(id,retire){
    const entry=copies.get(id)
    if(!entry)return
    dispatch('hudcontrolremoved',entry) // release actual pointer owners first
    retire(entry.button)
    entry.dispose?.()
    entry.button.remove()
    copies.delete(id)
    stop(entry.action)
  }
  function update(entry){
    mirror(entry.source,entry.button)
    const inactive=entry.source.hidden||entry.source.disabled
    if(inactive!==entry.inactive)dispatch(inactive?'hudcontrolremoved':'hudcontroladded',entry)
    entry.inactive=inactive
  }
  function sync(row,retire){
    const wanted=new Set(hudCopyIDs(row).slice(0,maxHudCopies))
    // Some live HUD owners replace their own physical button nodes. The
    // old source and its aliases cannot keep live pointer authority.
    for(const [id,entry] of copies)if(!wanted.has(id)||get(entry.action)!==entry.source||!hud.contains(entry.button))
      remove(id,retire)
    for(const id of wanted){
      if(copies.has(id))continue
      const action=hudCopyAction(id),source=get(action)
      if(!source||source.tagName!=='BUTTON'||!hud.contains(source))continue
      const button=withoutIds(source.cloneNode(true))
      delete button.dataset.hudOriginalId
      button.id=id;button.dataset.hudAction=action
      for(const name of layoutClasses)button.classList.remove(name)
      for(const name of [...button.style])if(localStyle(name))button.style.removeProperty(name)
      button.classList.add('placed')
      button.style.setProperty('--control-x','-10000px')
      button.style.setProperty('--control-y','-10000px')
      button.removeAttribute('data-layout-item');button.removeAttribute('data-layout-preview')
      source.after(button)
      const entry={button,action,source};copies.set(id,entry)
      if(!gestureActions.has(action))entry.dispose=tapAlias(hud,source,button)
      mirror(source,button)
      entry.inactive=source.hidden||source.disabled
      dispatch('hudcontroladded',entry)
      if(!observed.has(action)&&typeof MutationObserver==='function'){
        const observer=new MutationObserver(()=>{
          for(const entry of copies.values())if(entry.action===action)update(entry)
        })
        observer.observe(source,{subtree:true,childList:true,characterData:true,attributes:true})
        observed.set(action,observer)
      }
    }
    for(const entry of copies.values())update(entry)
    return [...copies.values()].map(entry=>entry.button)
  }
  return {sync}
}
