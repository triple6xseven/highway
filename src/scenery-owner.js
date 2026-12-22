// One retained pass/City renderer, including its partially prepared sections.
// Brief menu visits keep it warm. Static panels must finish the same drain
// without asking for another frame to be rendered.
export function sceneryOwner(){
  let current=null,due=0
  function select(next){
    if(current!==next){
      current?.release()
      current=next
    }
    due=0
  }
  function idle(now,painted){
    if(!current)return
    now??=performance.now()
    if(!due){
      // Only a real menu draw can certify that the pass is off screen.
      // Selecting a pass for a pending City launch revokes that ownership.
      if(painted)due=now+6000
    }else if(now>=due){
      if(current.trim()){
        // No catch-up batch after a delayed callback. Static panels drain at
        // most one step per 100 ms; animated menus still drain one per draw.
        due=painted?now:now+100
      }else{
        current=null
        due=0
      }
    }
  }
  return {select,menuPaint:now=>idle(now,true),staticFrame:now=>idle(now,false),get current(){return current}}
}
