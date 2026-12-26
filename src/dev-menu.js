import {SKATE_CAMERAS,isSkateCamera} from './skate-camera-lab.js'

// Use the original help nodes: their IDs are also used by keyboard rebinding,
// the live objective, frame timing export and the explicit upload workflow.
function disclosure(id,label){
  const details=document.createElement('details'),summary=document.createElement('summary')
  details.id=id;summary.textContent=label;details.append(summary)
  return details
}

function arrangeHelp(build){
  const get=id=>document.getElementById(id)
  const page=get('helpPage'),goal=get('objective').closest('section'),guide=get('guide'),controls=guide.closest('section')
  const buildLine=document.createElement('p')
  buildLine.id='loadedBuild';buildLine.textContent='Loaded build · '+build
  goal.append(buildLine)

  const reference=disclosure('helpReference','Driving reference')
  while(guide.nextElementSibling)reference.append(guide.nextElementSibling)
  // The separate garage note is also part of the full driving reference.
  const garage=controls.nextElementSibling
  if(garage?.tagName==='SECTION'&&!garage.id)reference.append(garage)
  controls.append(reference)
  page.prepend(goal,controls)

  const policy=get('serverRidePolicy'),action=get('serverRecord')
  const privacy=disclosure('ridePrivacy','Privacy & GPU checks')
  policy.before(privacy);privacy.append(policy)
  // When there is something to stop or send, show the full policy without
  // requiring disclosure. Preserve idle disclosure state when the log clears.
  function syncPolicy(){
    const active=action.dataset.stage!=='idle'
    if(active===privacy.hidden)return
    if(active)privacy.after(policy)
    else privacy.append(policy)
    privacy.hidden=active
  }
  new MutationObserver(syncPolicy).observe(action,{attributes:true,attributeFilter:['data-stage']})
  syncPolicy()
  return get('rideLogPanel')
}

export function installDeveloperMenu({build,onCamera}){
  const help=document.getElementById('helpTab'),shortLog=arrangeHelp(build)
  const panel=document.createElement('section'),title=document.createElement('small')
  panel.id='developerMenu';panel.hidden=true;panel.setAttribute('aria-labelledby','developerTitle')
  title.id='developerTitle';title.textContent='Developer menu';panel.append(title)
  const group=document.createElement('div'),label=document.createElement('label')
  const select=document.createElement('select'),note=document.createElement('p'),normal=document.createElement('button')
  group.className='filmerLab';select.id='filmerCamera';label.htmlFor=select.id
  label.textContent='Skate film lab';note.id='filmerCameraNote';note.setAttribute('aria-live','polite')
  select.setAttribute('aria-describedby',note.id)
  select.add(new Option('Saved camera','off'))
  for(const cam of SKATE_CAMERAS)select.add(new Option(cam.label,cam.id))
  normal.type='button';normal.textContent='Restore saved camera'
  group.append(label,select,note,normal);panel.append(group)
  let current='off'
  function set(id){
    const was=current;current=isSkateCamera(id)?id:'off';select.value=current
    note.textContent=SKATE_CAMERAS.find(c=>c.id===current)?.description??
      'Six experimental shots for solo view. Try one during a ride. Your saved camera cycle stays unchanged.'
    normal.disabled=current==='off'
    if(was!==current)onCamera(current)
  }
  select.addEventListener('change',()=>set(select.value));normal.addEventListener('click',()=>set('off'))
  set('off')
  shortLog.after(panel)
  let taps=0
  // This session-only unlock never starts a recording and never uploads data.
  help.addEventListener('click',()=>{
    if(!panel.hidden||++taps!==10)return
    panel.hidden=false;shortLog.open=true;panel.scrollIntoView({block:'nearest'})
  })
  for(const tab of document.getElementById('optionTabs').children)
    if(tab!==help)tab.addEventListener('click',()=>{taps=0})
  return {get id(){return current},clear:()=>set('off')}
}
