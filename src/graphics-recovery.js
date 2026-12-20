// The current ride owns pause/save behavior. This control only explains a
// lost context and offers explicit recovery if the browser cannot restore it.
export function graphicsRecovery(panel,resume,reload,{wait=6000,schedule=setTimeout,cancel=clearTimeout}={}){
  const message=panel.querySelector('[role="status"]')
  const retry=panel.querySelector('button')
  let pending=null,active=false,reloading=false
  function ready(){
    cancel(pending)
    pending=null
    if(!active)return
    message.textContent='Graphics are still unavailable. Reload to restore the game.'
    retry.hidden=false
  }
  retry.onclick=()=>{
    if(!active||retry.hidden||reloading)return
    reloading=true
    retry.disabled=true
    reload()
  }
  return {
    lost(){
      if(active)return
      active=true
      panel.hidden=false
      resume.disabled=true
      message.textContent='Restoring graphics…'
      pending=schedule(ready,wait)
    },
    failed:ready,
    restored(){
      if(!active)return
      active=false
      cancel(pending)
      pending=null
      panel.hidden=true
      retry.hidden=true
      resume.disabled=false
      if(!reloading)retry.disabled=false
    }
  }
}
