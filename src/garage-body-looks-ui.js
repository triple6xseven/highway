import {bodySlots,partAt,signaturePart,signatureName,kitValue,workshopPart,workshopNames} from './body-kit.js'
import {listBodyLooks,makeBodyLook,bodyLookError,MAX_BODY_LOOKS,MAX_BODY_LOOK_NAME} from './garage-body-looks.js'

const same=(a,b)=>a&&b&&a.id===b.id&&a.name===b.name&&a.kit===b.kit

// The shelf is a viewer until an explicit Save / Apply / confirmed Delete.
// The owner writes (and rolls back) the transaction before returning true.
// Preview receives null to return to the equipped model; zero is a stock look.
export function installBodyLooks(host,saved,{onAction,onPreview}){
  host.innerHTML=`
    <button id="bodyLooksToggle" type="button" aria-expanded="false" aria-controls="bodyLooksShelf">
      <span>Saved looks</span><span id="bodyLookCount"></span>
    </button>
    <section id="bodyLooksShelf" aria-label="Saved body looks" hidden>
      <form class="lookSave">
        <label for="bodyLookName">Save the equipped body kit</label>
        <input id="bodyLookName" type="text" maxlength="100" placeholder="Look name" autocomplete="off" enterkeyhint="done">
        <button id="bodyLookSave" type="submit">Save equipped</button>
      </form>
      <div id="bodyLookBrowse" hidden>
        <label for="bodyLookSelect">Try a saved look</label>
        <select id="bodyLookSelect" aria-describedby="bodyLookDetails"><option value="">Choose a look…</option></select>
        <div id="bodyLookTools" hidden>
          <div id="bodyLookDetails"></div>
          <div class="lookActions">
            <button id="bodyLookApply" type="button">Apply look</button>
            <button id="bodyLooksClear" type="button">End preview</button>
            <button id="bodyLookDelete" type="button">Delete…</button>
          </div>
          <div id="bodyLookConfirm" role="group" aria-labelledby="bodyLookWarning" hidden>
            <span id="bodyLookWarning"></span>
            <button id="bodyLookDeleteCancel" type="button">Keep look</button>
            <button id="bodyLookDeleteConfirm" type="button">Delete look</button>
          </div>
        </div>
      </div>
      <div id="bodyLooksStatus" role="status" aria-live="polite" aria-atomic="true"></div>
    </section>`
  const el=id=>host.querySelector('#'+id)
  const toggle=el('bodyLooksToggle'),shelf=el('bodyLooksShelf'),count=el('bodyLookCount')
  const name=el('bodyLookName'),save=el('bodyLookSave'),select=el('bodyLookSelect'),browse=el('bodyLookBrowse')
  const tools=el('bodyLookTools'),details=el('bodyLookDetails'),status=el('bodyLooksStatus')
  const confirm=el('bodyLookConfirm'),warning=el('bodyLookWarning'),remove=el('bodyLookDelete')
  const cancel=el('bodyLookDeleteCancel'),apply=el('bodyLookApply')
  let owner=saved.variant,selected=null,previousKit=equipped(),optionKey=null
  function equipped(){return kitValue(saved.tunes?.[saved.variant]?.kit)}
  function showStatus(text){status.textContent=text}
  function clear(){
    const hadPreview=selected!==null
    selected=null
    select.value=''
    tools.hidden=confirm.hidden=true
    remove.disabled=false
    details.textContent=warning.textContent=''
    if(hadPreview)onPreview(null)
  }
  function leave(){
    shelf.hidden=true
    toggle.setAttribute('aria-expanded','false')
    clear()
    name.value=''
    name.removeAttribute('aria-invalid')
    showStatus('')
  }
  function refresh(){
    if(owner!==saved.variant){
      owner=saved.variant
      leave()
      optionKey=null
    }
    const kit=equipped(),rows=listBodyLooks(saved,owner)
    count.textContent=rows.length+' / '+MAX_BODY_LOOKS
    if(selected&&(kit!==previousKit||!rows.some(r=>same(r,selected)))){
      clear()
      showStatus('Preview ended. Showing the equipped kit.')
    }
    previousKit=kit
    if(shelf.hidden)return
    const key=JSON.stringify(rows)
    if(optionKey!==key){
      optionKey=key
      select.length=1
      for(const row of rows)select.add(new Option(row.name,row.id))
      select.value=selected?.id??''
    }
    browse.hidden=!rows.length
    save.disabled=name.disabled=rows.length>=MAX_BODY_LOOKS
    name.placeholder=save.disabled?'Shelf full':'Look name'
  }
  // Old queued interactions may arrive after changing cars or leaving Garage.
  function active(){
    if(owner!==saved.variant){refresh();return false}
    return !shelf.hidden
  }
  toggle.onclick=()=>{
    if(!shelf.hidden){leave();return}
    refresh()
    shelf.hidden=false
    toggle.setAttribute('aria-expanded','true')
    refresh()
  }
  name.oninput=()=>{name.removeAttribute('aria-invalid');showStatus('')}
  const errors={
    name:'Choose a name of 1–'+MAX_BODY_LOOK_NAME+' characters.',
    duplicate:'This car already has a look with that name.',
    limit:'Shelf full. Delete a look to free a slot.',
    kit:'This kit cannot be saved.',missing:'This car is no longer available.'
  }
  function act(action,row){
    if(onAction(action,row,owner)===true)return true
    clear()
    refresh()
    showStatus('Not saved. The shelf may have changed or storage is unavailable.')
    return false
  }
  host.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    if(!active())return
    const kit=equipped(),error=bodyLookError(saved,owner,name.value,kit)
    if(error){
      if(error==='name'||error==='duplicate')name.setAttribute('aria-invalid','true')
      showStatus(errors[error]);return
    }
    const row=makeBodyLook(saved,owner,name.value,kit)
    if(!row){showStatus('Could not create this look. Try again.');return}
    if(!act('save',row))return
    name.value=''
    name.removeAttribute('aria-invalid')
    refresh()
    showStatus('Saved “'+row.name+'” from the equipped kit.')
  }
  select.onchange=()=>{
    if(!active())return
    const id=select.value,row=listBodyLooks(saved,owner).find(r=>r.id===id)
    confirm.hidden=true;remove.disabled=false
    if(!row){clear();showStatus('');return}
    selected=row
    previousKit=equipped()
    tools.hidden=false
    details.textContent=bodySlots.map(([label,...options],slot)=>{
      const part=partAt(row.kit,slot)
      return label+': '+(part===signaturePart(slot)?signatureName(owner,slot):part===workshopPart?workshopNames[slot]:options[part])
    }).join(' · ')
    onPreview(row.kit)
    showStatus('Preview only. Apply changes the five body parts, not paint or tuning.')
  }
  function endPreview(){
    clear();showStatus('Showing the equipped kit.')
    if(!browse.hidden)select.focus()
  }
  el('bodyLooksClear').onclick=()=>{if(active())endPreview()}
  apply.onclick=()=>{
    if(!active()||!selected)return
    const row=selected
    if(!act('apply',row))return
    clear();refresh()
    showStatus('Applied “'+row.name+'”.')
    select.focus()
  }
  remove.onclick=()=>{
    if(!active()||!selected)return
    warning.textContent='Delete “'+selected.name+'” from this car? The equipped kit stays on.'
    confirm.hidden=false;remove.disabled=true
    cancel.focus()
  }
  const cancelDelete=()=>{confirm.hidden=true;remove.disabled=false;remove.focus()}
  cancel.onclick=()=>{if(active())cancelDelete()}
  el('bodyLookDeleteConfirm').onclick=()=>{
    if(!active()||confirm.hidden||!selected)return
    const row=selected
    if(!act('delete',row))return
    clear();refresh();showStatus('Deleted “'+row.name+'”.')
    ;(browse.hidden?toggle:select).focus()
  }
  host.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.isComposing||!active())return
    e.preventDefault();e.stopPropagation()
    if(!confirm.hidden)cancelDelete()
    else if(selected)endPreview()
    else{leave();toggle.focus()}
  })
  refresh()
  return {refresh,leave}
}
