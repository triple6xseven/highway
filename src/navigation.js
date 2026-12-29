import './navigation.css'
import {installCompactMenu} from './compact-menu.js'

const get=id=>document.getElementById(id)

// Keep the direct launches outside the event picker. Wi-Fi discovery only
// runs in the menu when enabled, or when entering the explicit Wi-Fi lobby.
export function navigation(saved,save,presence){
  installCompactMenu()
  const modes=get('rideType'),recordsNotice=get('globalRecordsNotice')
  const reconnectNotice=get('globalReconnectNotice')
  function refresh(){
    const mode=saved.quickMode
    const enabled=mode!=='solo',world=mode==='global'
    for(const choice of modes.children)choice.setAttribute('aria-pressed',String(mode===choice.dataset.net))
    const connected=navigator.onLine
    modes.classList.toggle('offline',enabled&&!connected)
    recordsNotice.hidden=!world
    reconnectNotice.hidden=connected
    modes.setAttribute('aria-describedby',recordsNotice.hidden?'rideHelp':'rideHelp globalRecordsNotice')
    const group=world?saved.globalGroup:saved.lanGroup
    get('rideHelp').textContent=!enabled?'Solo drive':!connected?'Offline · Solo':world?(group?'Auto · Group':'Auto join'):group?'Shared group':'Nearby drivers'
    get('onlineAction').textContent='Party'
    get('drift').querySelector('small').textContent='Switchback · '+(enabled&&connected?world?'Global online':'Open LAN':'Solo')
  }
  const invitation=/^#party\/(lan|global)\/([A-Z0-9]{3,16})$/i.exec(location.hash)
  if(invitation){
    const button=document.createElement('button')
    button.id='joinPartyLink'
    button.textContent='Join '+invitation[1].toUpperCase()+' group · '+invitation[2]
    get('menu').append(button)
    button.onclick=()=>{
      saved.quickMode=invitation[1].toLowerCase()
      saved[saved.quickMode==='lan'?'lanGroup':'globalGroup']=invitation[2].toUpperCase()
      save()
      refresh()
      presence.networkChanged()
      button.remove()
      history.replaceState(null,'',location.pathname+location.search)
      if(saved.quickMode==='global')get('online').click()
    }
    if(invitation[1].toLowerCase()==='lan')button.click()
  }
  refresh()
  for(const button of modes.children)button.addEventListener('click',()=>{
    if(saved.quickMode===button.dataset.net)return
    saved.quickMode=button.dataset.net
    save()
    refresh()
    presence.networkChanged()
  })
  window.addEventListener('online',refresh)
  window.addEventListener('offline',refresh)
  // Match the two-column layout. A manual fold survives switching tabs.
  const wideSound=matchMedia('(min-width:681px) and (min-height:700px), (min-width:681px) and (pointer:fine)')
  const fitMixer=()=>{get('mixBoard').open=wideSound.matches}
  fitMixer()
  wideSound.addEventListener('change',fitMixer)
  const tabs=[...get('optionTabs').children],body=get('optionBody')
  // Only game settings reach the save file. A pause bookmark belongs to
  // this running game, independently of Settings on the title screen.
  const pauseView={tab:0,offsets:[]}
  let view=null,pending=null
  function leaveTab(){
    // A rapid second transition may arrive before the first one was shown.
    if(view&&!pending)view.offsets[view.tab]=Math.max(0,body.scrollTop)
    pending=null
  }
  function showTab(index){
    view.tab=index
    tabs.forEach((tab,i)=>{
      const show=i===index
      tab.setAttribute('aria-selected',String(show))
      tab.tabIndex=show?0:-1
      get(tab.getAttribute('aria-controls')).hidden=!show
    })
    // screenChange reveals the dialog and synchronises its contents after
    // this call. Restore on the actual scroll container before the next paint.
    const restore=()=>{
      if(pending!==restore)return
      body.scrollTop=view.offsets[index]??0
      pending=null
    }
    pending=restore
    queueMicrotask(restore)
  }
  function select(index){
    if(!view||view.tab===index)return
    leaveTab()
    showTab(index)
  }
  tabs.forEach((tab,i)=>{
    // Capture the departing position before device-specific tab handlers
    // change the shared scroller (e.g. choosing the gamepad controls).
    tab.addEventListener('click',()=>select(i),{capture:true})
    tab.onkeydown=e=>{
      const dest={Home:0,End:tabs.length-1,ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length}
      if(!Object.hasOwn(dest,e.key))return
      e.preventDefault()
      select(dest[e.key])
      tabs[dest[e.key]].focus()
    }
  })
  return phase=>{
    if(phase==='menu')refresh()
    leaveTab()
    view=phase==='pause'?pauseView:phase==='settings'?{tab:0,offsets:[]}:null
    if(view)showTab(view.tab)
    get('worldChoice').hidden=phase!=='settings'
    get('eventPanel').hidden=phase!=='events'
    if(phase==='events')get('eventPanel').scrollTop=0
  }
}
