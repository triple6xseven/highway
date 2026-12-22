// Named snapshots are separate from the fitted build. Choosing or renaming
// a slot must never fit it; "Apply to car" is the only library fit action.
import {MAX_SAVED_SETUPS,MAX_SETUP_NAME,listSetups,saveSetup,loadSetup,renameSetup,deleteSetup,setupError} from './garage-setups.js'

export const savedSetupSection=`
  <section id="setupSaved" data-view="saved" aria-label="Saved setups" hidden>
    <h3>My setups <small id="setupCount"></small></h3>
    <div id="setupLibrary" hidden>
      <label for="setupSlot">Choose a saved setup</label>
      <div class="setupActions"><select id="setupSlot" aria-describedby="setupChoice"></select><button type="button" id="setupLoad">Apply to car</button></div>
      <p class="setupTip" id="setupChoice"></p>
      <details id="setupManage"><summary>Manage selected setup</summary>
        <div class="setupActions setupShelf"><button type="button" id="setupRename">Rename</button><button type="button" id="setupReplace">Replace</button><button type="button" id="setupDelete">Delete</button></div>
        <div class="setupConfirm" role="group" aria-labelledby="setupQuestion" hidden>
          <p id="setupQuestion"></p><div id="setupRenameField" hidden><label for="setupRenameName">New name</label><input id="setupRenameName" type="text" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-describedby="setupRenameError"><small class="setupFieldError" id="setupRenameError" hidden></small></div>
          <div class="setupActions"><button type="button" id="setupConfirm"></button><button type="button" id="setupCancel">Cancel</button></div>
        </div>
      </details>
    </div>
    <label for="setupName">Save current build as a new setup</label>
    <div class="setupActions"><input type="text" id="setupName" placeholder="e.g. Mountain drift" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-describedby="setupNameError setupLocal"><button type="button" id="setupSave">Save new</button></div>
    <small class="setupFieldError" id="setupNameError" hidden></small>
    <p class="setupTip" id="setupLocal">Keeps this car’s preset, fitted parts and adjustments on this device.</p>
  </section>`

const errors={name:`Enter a name between 1 and ${MAX_SETUP_NAME} characters.`,duplicate:'That name is already in use for this car.',limit:`All ${MAX_SAVED_SETUPS} slots are full. Replace or delete a setup.`,missing:'That saved setup is no longer available.'}
const verb={rename:'Rename',replace:'Replace',delete:'Delete'}

export function installSetupLibrary(q,saved,active,change,commit,tell,notSaved){
  const name=q('#setupName'),slot=q('#setupSlot'),shelf=q('#setupLibrary'),manage=q('#setupManage'),confirm=q('.setupConfirm'),rename=q('#setupRenameName')
  let pending=null
  function fieldError(input,text=''){
    const error=q(input===name?'#setupNameError':'#setupRenameError')
    error.textContent=text;error.hidden=!text
    if(text)input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid')
  }
  function clearConfirm(){pending=null;confirm.hidden=true;rename.value='';fieldError(rename)}
  function selected(){return listSetups(saved,saved.variant).find(s=>s.id===slot.value)}
  function showChoice(s){
    if(!s){q('#setupChoice').textContent='';return}
    const p=s.tuning.preset,label=p==='zxc-raw'?'ZXC Raw':p[0].toUpperCase()+p.slice(1)
    const parts=Object.keys(s.tuning.parts??{}).length
    q('#setupChoice').textContent=label+' preset · '+(p==='zxc-raw'?'stock equipment; workshop settings kept':parts?parts+' upgraded part'+(parts===1?'':'s'):'stock parts')
  }
  function syncLibrary(id=slot.value){
    const rows=listSetups(saved,saved.variant)
    slot.replaceChildren(...rows.map(s=>new Option(s.name,s.id)))
    if(rows.some(s=>s.id===id))slot.value=id
    q('#setupCount').textContent=rows.length+' / '+MAX_SAVED_SETUPS
    shelf.hidden=!rows.length;fieldError(name);clearConfirm();manage.open=false;showChoice(rows.find(s=>s.id===slot.value))
  }
  const guard=(row,apply=false)=>({car:saved.variant,row,apply})
  function editBook(edit,success,setupAction){
    const before=saved.garageSetups,chosen=slot.value,result=edit()
    if(!result){tell('Could not update this setup.');return}
    if(commit(setupAction)===false){if(before)saved.garageSetups=before;else delete saved.garageSetups;syncLibrary(chosen);tell(notSaved);return}
    syncLibrary(result.id??chosen);success(result)
    const next=shelf.hidden?q('#setupSave'):slot;next.focus()
  }
  function valid(input,id){
    const reason=setupError(saved,saved.variant,input.value,id)
    if(!reason)return true
    const message=errors[reason]??'Could not save this setup.';fieldError(input,message);tell(message);input.focus();return false
  }
  q('#setupSave').onclick=()=>{
    clearConfirm();if(!valid(name))return
    editBook(()=>saveSetup(saved,saved.variant,name.value,active()),row=>{name.value='';tell('Saved “'+row.name+'”.')})
  }
  q('#setupLoad').onclick=()=>{
    const s=selected(),t=s&&loadSetup(saved,saved.variant,s.id)
    if(t&&change(t,guard(s,true)))tell('Applied “'+s.name+'”.')
  }
  function request(action){
    const s=selected();if(!s)return
    pending={row:s,car:saved.variant,action,tuning:action==='replace'?active():null}
    const named='“'+s.name+'”'
    q('#setupQuestion').textContent=action==='delete'?'Delete '+named+'? The current build stays on the car.':action==='replace'?'Replace '+named+' with the build currently on the car?':'Rename '+named+'? Its saved tuning will not change.'
    q('#setupConfirm').textContent=action==='rename'?'Save name':verb[action]+' setup'
    q('#setupRenameField').hidden=action!=='rename';confirm.hidden=false;tell('')
    if(action==='rename'){rename.value=s.name;rename.focus();rename.select()}else q('#setupCancel').focus()
  }
  function cancel(){
    const action=pending?.action;clearConfirm();tell('')
    if(action)q('#setup'+verb[action]).focus()
  }
  for(const action of Object.keys(verb))q('#setup'+verb[action]).onclick=()=>request(action)
  q('#setupCancel').onclick=cancel
  q('#setupConfirm').onclick=()=>{
    const s=selected(),choice=pending
    if(!manage.open||confirm.hidden||!choice||choice.car!==saved.variant||s?.id!==choice.row.id)return clearConfirm()
    const setupAction=guard(choice.row)
    if(choice.action==='delete')editBook(()=>deleteSetup(saved,saved.variant,s.id),()=>tell('Deleted “'+s.name+'”.'),setupAction)
    else if(choice.action==='replace')editBook(()=>saveSetup(saved,saved.variant,s.name,choice.tuning,s.id),()=>tell('Updated “'+s.name+'”.'),setupAction)
    else if(valid(rename,s.id))editBook(()=>renameSetup(saved,saved.variant,s.id,rename.value),row=>tell('Renamed to “'+row.name+'”.'),setupAction)
  }
  slot.onchange=()=>{clearConfirm();manage.open=false;tell('');showChoice(selected())}
  manage.querySelector('summary').onclick=()=>{if(manage.open)clearConfirm()}
  manage.ontoggle=()=>{if(!manage.open)clearConfirm()}
  manage.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&pending){e.preventDefault();e.stopPropagation();cancel()}})
  for(const [input,action] of [[name,'#setupSave'],[rename,'#setupConfirm']]){
    input.addEventListener('input',()=>{if(input.hasAttribute('aria-invalid')){fieldError(input);tell('')}})
    input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();q(action).click()}})
  }
  return {syncLibrary,clearConfirm}
}
