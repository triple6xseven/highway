// Rival activity is independent of the two record/replay visibility settings.
export function reflexRivalControls(rival,saved,save,button,score,onFinish){
  let enabled=saved.raceReflex!==false,running=false,last='',finishRun=null,finishStart
  function status(text){
    if(last===text)return
    last=text
    if(text)score.dataset.rivalGap=text
    else delete score.dataset.rivalGap
  }
  function clear(){
    if(running)rival.clear()
    running=false
    finishRun=null
    status('')
  }
  button.setAttribute('aria-pressed',String(enabled))
  button.addEventListener('click',()=>{
    saved.raceReflex=enabled=!enabled
    button.setAttribute('aria-pressed',String(enabled))
    if(!enabled)clear()
    save()
  })
  return {clear,tick(game,run,allow){
    if(!enabled||!allow||!run?.active){if(running)clear();return}
    running=true
    rival.tick(game,run)
  },pose(game,run,show){
    const value=show&&running&&enabled?rival.pose(game,run):null
    if(value&&Number.isFinite(value.gap)){
      if(value.finished&&value.valid&&run&&(finishRun!==run||finishStart!==run.started)){
        finishRun=run;finishStart=run.started
        onFinish?.(game,run,value)
      }
      const meters=Math.round(Math.abs(value.gap)/5)*5
      status(value.finished?'AI ✓':meters>0?'AI '+(value.gap>0?'↑':'↓')+' '+meters+' m':'AI ↔')
    }else status('')
    return value||null
  }}
}
