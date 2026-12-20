// HTMLDialogElement closes synchronously but dispatches 'close' later.
// Settle the old owner's resources before capturing replacement state.
export function dialogSession(panel,finish){
  let active=false
  function settle(reopening=false){
    if(!active)return
    active=false
    finish(reopening)
  }
  panel.addEventListener('close',()=>{if(!panel.open)settle()})
  return {
    begin(){
      if(panel.open)return false
      settle(true)
      active=true
      return true
    },
    close(){
      if(!panel.open)return
      panel.close()
      if(!panel.open)settle()
    }
  }
}
