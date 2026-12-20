import './build-status.css'

const pad=n=>String(n).padStart(2,'0')
const ageParts=seconds=>[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,
  Math.floor(seconds/60)%60,seconds%60]

export function installBuildStatus(menu,{id,releasedAt}){
  const plate=document.createElement('aside')
  plate.id='buildStatus'
  plate.setAttribute('aria-label','Loaded game build')
  plate.hidden=true
  plate.innerHTML=`
    <div class="buildStatusFacts">
      <span class="buildStatusLabel">Build</span> <code id="buildRevision"></code>
      <span id="buildAge" role="timer" aria-label="Time since build" aria-live="off"></span>
    </div>
    <div role="status"><span id="buildUpdateReady" hidden>Update ready</span></div>`
  const revision=plate.querySelector('#buildRevision')
  const age=plate.querySelector('#buildAge')
  const notice=plate.querySelector('#buildUpdateReady')
  revision.textContent=id
  menu.append(plate)

  const known=Number.isSafeInteger(releasedAt)&&releasedAt>0&&releasedAt<=8640000000000000
  const seen=new WeakSet()
  let menuOpen=false,pageAway=false,timer,registration,last=-1
  const visible=()=>menuOpen&&!document.hidden&&!pageAway

  function showUpdate(){
    if(!visible())return
    // A cold install has no controller; don't mistake it for an update.
    const ready=registration?.waiting?.state==='installed'&&!!navigator.serviceWorker?.controller
    if(notice.hidden===ready)notice.hidden=!ready
  }
  function observeWorkers(){
    for(const worker of [registration.waiting,registration.installing]){
      if(!worker||seen.has(worker))continue
      seen.add(worker)
      worker.addEventListener('statechange',showUpdate)
    }
    showUpdate()
  }
  function setRegistration(value){
    if(registration===value)return
    registration?.removeEventListener('updatefound',observeWorkers)
    registration=value
    registration?.addEventListener('updatefound',observeWorkers)
    if(registration)observeWorkers()
    else showUpdate()
  }
  function refresh(){
    clearTimeout(timer)
    if(!visible()){plate.hidden=true;return}
    if(known){
      const elapsed=Math.max(0,Date.now()-releasedAt),seconds=Math.floor(elapsed/1000)
      if(seconds!==last){
        const [days,hours,minutes,secs]=ageParts(seconds)
        age.textContent=`${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(secs)}s`
        last=seconds
      }
      timer=setTimeout(refresh,1000-elapsed%1000)
    }else if(!age.textContent)age.textContent='Age unavailable'
    plate.hidden=false
    showUpdate()
  }
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('pagehide',()=>{pageAway=true;refresh()})
  window.addEventListener('pageshow',()=>{pageAway=false;refresh()})
  return {show(open){menuOpen=open;refresh()},setRegistration}
}
