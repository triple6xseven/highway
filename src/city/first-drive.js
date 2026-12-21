// This is a one-time explanation of an input that already exists, not a
// new event, physics preset, or control-mode migration.
export function firstDriveStep(saved,ride,view){
  if(saved.mobileCityCoach!=='pending'||!view.active||view.control!=='thumb'||
     !ride.city||ride.lastStop!=='glass'||ride.player.ridge||ride.player.prototype)return 'hide'
  return ride.player.v>=2.2?'finish':'show'
}

export function installFirstDriveCoach(panel,saved,save,selectArrows){
  const hud=panel.parentElement
  function show(visible){
    if(panel.hidden===!visible)return
    panel.hidden=!visible
    hud.classList.toggle('firstCityCoach',visible)
  }
  function finish(arrows){
    saved.mobileCityCoach='done'
    show(false)
    if(arrows)selectArrows()
    else save()
  }
  panel.querySelector('[data-arrows]').onclick=()=>{if(!panel.hidden)finish(true)}
  panel.querySelector('[data-skip]').onclick=()=>{if(!panel.hidden)finish(false)}
  return (ride,view)=>{
    if(saved.mobileCityCoach!=='pending')return
    const action=firstDriveStep(saved,ride,view)
    if(action==='finish')finish(false)
    else show(action==='show')
  }
}
