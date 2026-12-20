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
  let registration,open=false,away=false,requested=null,feedback=null,reloading=false
  const visible=()=>open&&!away&&!document.hidden
  const waiting=()=>sw?.controller&&registration?.waiting?.state==='installed'?registration.waiting:null
  // Returning from the iPhone Home Screen can resume this very document:
  // register() won't run again. Check once in the visible menu, without a
  // polling loop, and let only an installed candidate expose the button.
  let returned=false,checking=false,nextCheck=0
  async function checkOnReturn(){
    if(!returned||!visible()||!registration||!sw?.controller||navigator.onLine===false)return
    const now=Date.now()
    if(requested||reloading||registration.installing||registration.waiting||now<nextCheck){returned=false;return}
    // A check begun before a long suspension may settle only on resume.
    // Keep that new, eligible return until it can run without overlapping.
    if(checking)return
    returned=false
    nextCheck=now+60000
    checking=true
    try{await registration.update()}catch{/* offline or unavailable; keep the loaded release */}
    finally{checking=false;checkOnReturn()}
  }
  const locked=new Set()
  function lockMenu(){
    // An opt-in may need to repair an evicted asset. In the meantime a
    // newly started ride would keep its old JS while the new worker takes
    // over and retires its cache, so don't accept new menu launches.
    for(const node of menu.children){
      if(node===button||node.inert)continue
      node.inert=true
      locked.add(node)
    }
  }
  window.addEventListener('keydown',event=>{
    if((!requested&&!reloading)||!visible()||event.code!=='Enter'||event.altKey||event.metaKey||event.ctrlKey)return
    event.preventDefault()
    event.stopImmediatePropagation()
  },true)
  function stop(){
    const attempt=requested
    requested=null
    clearTimeout(attempt?.timeout)
    attempt?.port?.close()
    if(!reloading){
      for(const node of locked)node.inert=false
      locked.clear()
    }
  }
  function sync(){
    if(reloading)return
    // A user could start a ride or hide the page during activation. Never
    // reload a live ride; finish the explicit update back at the home menu.
    if(requested&&sw.controller===requested.worker){
      if(visible()){reloading=true;stop();location.reload();return}
    }else if(requested&&(requested.worker.state==='redundant'||requested.registration!==registration))stop()
    const worker=waiting()
    if(feedback?.worker!==worker)feedback=null
    const text=requested?'Updating…':feedback?.message??'Tap to update'
    if(caption.textContent!==text)caption.textContent=text
    button.hidden=!visible()||!(worker||requested)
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
    observe();checkOnReturn()
  }
  function retry(attempt,message){
    // A worker can be replaced while its reply is already queued. Only
    // this specific click can clear its timer, port, lock and feedback.
    if(requested!==attempt)return
    stop()
    if(waiting()===attempt.worker)feedback={worker:attempt.worker,message}
    sync()
  }
  button.addEventListener('click',()=>{
    const worker=waiting()
    if(!worker||requested||!visible()){sync();return}
    const attempt=requested={worker,registration,port:null,timeout:0}
    feedback=null
    lockMenu()
    sync()
    try{
      const {port1,port2}=new MessageChannel()
      attempt.port=port1
      port1.onmessage=({data})=>{
        if(data==='other-windows')retry(attempt,'Close other game tabs, then tap to update')
        else if(data==='failed')retry(attempt,'Update paused · Tap to retry')
      }
      // Only arm a timeout after a click. Never poll for releases or run a
      // clock in the menu. Previously published workers may not speak this protocol.
      attempt.timeout=setTimeout(()=>{
        if(requested!==attempt)return
        if(sw.controller===worker){sync();return}
        retry(attempt,'Update paused · Tap to retry')
      },12000)
      worker.postMessage({type:'highway.activate-update'},[port2])
    }catch{retry(attempt,'Update paused · Tap to retry')}
  })
  sw?.addEventListener('controllerchange',sync)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)returned=true
    sync();checkOnReturn()
  })
  window.addEventListener('pagehide',()=>{returned=true;away=true;sync()})
  window.addEventListener('pageshow',()=>{away=false;sync();checkOnReturn()})
  window.addEventListener('online',checkOnReturn)
  return {show(value){open=value;sync();checkOnReturn()},setRegistration}
}
