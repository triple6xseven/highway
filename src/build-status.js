import './build-status.css'

// An installed, waiting worker is evidence that the whole new offline bundle
// is ready. A first install, a timestamp or a network failure is not.
export function installBuildStatus(menu){
  const button=document.createElement('button')
  button.type='button'
  button.id='buildStatus'
  button.hidden=true
  button.innerHTML='<strong>New version available</strong><span>Tap to update</span>'
  const caption=button.lastElementChild
  caption.setAttribute('aria-live','polite')
  menu.append(button)
  const sw=navigator.serviceWorker,seen=new WeakSet()
  let registration,open=false,away=false,requested=null,channel=null,timeout=0,reloading=false
  const visible=()=>open&&!away&&!document.hidden
  const waiting=()=>sw?.controller&&registration?.waiting?.state==='installed'?registration.waiting:null
  function stop(){
    clearTimeout(timeout)
    channel?.port1.close()
    channel=null
    requested=null
  }
  function sync(){
    if(reloading)return
    // A user could start a ride or hide the page during activation. Never
    // reload a live ride; finish the explicit update back at the home menu.
    if(requested&&sw.controller===requested){
      if(visible()){reloading=true;stop();location.reload();return}
    }else if(requested?.state==='redundant')stop()
    button.hidden=!visible()||!(waiting()||requested)
    button.disabled=!!requested
  }
  function observe(){
    for(const worker of [registration?.waiting,registration?.installing]){
      if(!worker||seen.has(worker))continue
      seen.add(worker)
      worker.addEventListener('statechange',sync)
    }
    sync()
  }
  function setRegistration(value){
    if(value!==registration){
      registration?.removeEventListener('updatefound',observe)
      registration=value
      registration?.addEventListener('updatefound',observe)
    }
    observe()
  }
  function retry(message){
    stop()
    caption.textContent=message
    sync()
  }
  button.addEventListener('click',()=>{
    const worker=waiting()
    if(!worker||requested||!visible()){sync();return}
    requested=worker
    caption.textContent='Updating…'
    sync()
    try{
      channel=new MessageChannel()
      channel.port1.onmessage=({data})=>{
        if(data==='other-windows')retry('Close other game tabs, then tap to update')
        else if(data==='failed')retry('Update paused · Tap to retry')
      }
      // Only arm a timeout after a click. Never poll for releases or run a
      // clock in the menu. Previously published workers may not speak this protocol.
      timeout=setTimeout(()=>{
        if(sw.controller===worker){sync();return}
        retry('Update paused · Tap to retry')
      },12000)
      worker.postMessage({type:'highway.activate-update'},[channel.port2])
    }catch{retry('Update paused · Tap to retry')}
  })
  sw?.addEventListener('controllerchange',sync)
  document.addEventListener('visibilitychange',sync)
  window.addEventListener('pagehide',()=>{away=true;sync()})
  window.addEventListener('pageshow',()=>{away=false;sync()})
  return {show(value){open=value;sync()},setRegistration}
}
