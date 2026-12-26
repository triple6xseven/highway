import {DEV_CAMERAS} from './dev-cameras.js'

// The lab is a session-only, local presentation tool. It never writes a
// gameplay profile, a replay format, a control or an online action.
export function installDeveloperMenu({build,onSelect}){
  const help=document.getElementById('helpTab'),page=document.getElementById('helpPage')
  const buildLine=document.createElement('p')
  buildLine.id='loadedBuild';buildLine.textContent='Loaded build · '+build
  page.prepend(buildLine)
  const panel=document.createElement('section')
  panel.id='developerMenu';panel.hidden=true;panel.setAttribute('aria-labelledby','developerTitle')
  panel.innerHTML='<small id="developerTitle">Developer menu</small><p>Camera Lab · experiments for this session. Select a camera, then return to your ride. The normal Camera button exits the lab. Mirror, cockpit, replays and split-screen use their standard cameras.</p><div id="devCameraOptions" role="group" aria-label="Experimental cameras"></div><p id="devCameraDescription" role="status"></p>'
  const options=panel.querySelector('#devCameraOptions'),description=panel.querySelector('#devCameraDescription')
  const list=[{id:'off',label:'Original camera',description:'Use the original driving camera.'},...DEV_CAMERAS]
  let current='off',unlocked=false,taps=0
  for(const item of list){
    const button=document.createElement('button')
    button.type='button';button.dataset.devCamera=item.id;button.textContent=item.label
    button.addEventListener('click',()=>select(item.id))
    options.append(button)
  }
  function refresh(){
    for(const button of options.children)button.setAttribute('aria-pressed',String(button.dataset.devCamera===current))
    description.textContent=list.find(item=>item.id===current)?.description??''
  }
  function select(id){
    if(!list.some(item=>item.id===id)||current===id)return
    current=id;refresh();onSelect(id)
  }
  refresh()
  const shortLog=document.getElementById('rideLogPanel')
  shortLog.after(panel)
  // Unlocking does not arm a recording or send data. The existing full
  // recorder remains accessible; unfold the extra short log alongside Lab.
  help.addEventListener('click',()=>{
    if(unlocked)return
    if(++taps===10){unlocked=true;panel.hidden=false;shortLog.open=true;panel.scrollIntoView({block:'nearest'})}
  })
  for(const tab of document.getElementById('optionTabs').children)
    if(tab!==help)tab.addEventListener('click',()=>{if(!unlocked)taps=0})
  return {selection:()=>current,disable:()=>select('off')}
}
