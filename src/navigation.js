import './navigation.css'

const get=id=>document.getElementById(id)

// Keep the direct launches outside the event picker. Wi-Fi discovery only
// runs in the menu when enabled, or when entering the explicit Wi-Fi lobby.
export function navigation(saved,save,presence){
  const button=get('rideType')
  function refresh(){
    const enabled=saved.quickMode==='lan'
    button.setAttribute('aria-checked',String(enabled))
    button.classList.toggle('offline',enabled&&!navigator.onLine)
    get('rideHelp').textContent=!enabled?'Solo drive':navigator.onLine?'Nearby drivers can join':'Offline · Driving solo'
    get('drift').querySelector('small').textContent='Switchback · '+(enabled&&navigator.onLine?'Open LAN':'Solo')
  }
  refresh()
  button.addEventListener('click',()=>{
    saved.quickMode=saved.quickMode==='lan'?'solo':'lan'
    save()
    refresh()
    presence.update('menu')
  })
  window.addEventListener('online',refresh)
  window.addEventListener('offline',refresh)
  const tabs=[...get('optionTabs').children]
  function select(index){
    tabs.forEach((tab,i)=>{
      const show=i===index
      tab.setAttribute('aria-selected',String(show))
      tab.tabIndex=show?0:-1
      get(tab.getAttribute('aria-controls')).hidden=!show
    })
    get('optionBody').scrollTop=0
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>select(i)
    tab.onkeydown=e=>{
      const dest={Home:0,End:tabs.length-1,ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length}
      if(!Object.hasOwn(dest,e.key))return
      e.preventDefault()
      select(dest[e.key])
      tabs[dest[e.key]].focus()
    }
  })
  return phase=>{
    if(phase==='pause'||phase==='settings')select(0)
    get('worldChoice').hidden=phase!=='settings'
    get('eventPanel').hidden=phase!=='events'
    if(phase==='events')get('eventPanel').scrollTop=0
  }
}
