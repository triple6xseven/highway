// The numeric values (not their labels) are owned by the active driving HUD.
// Screen sync invalidates them; the first draw then reconciles the actual DOM.
function field(node){
  let format,previous,label
  const set=(value,next=String)=>{
    if(next===format&&Object.is(value,previous))return
    if(!format)label=node.textContent
    previous=value;format=next
    const shown=next(value)
    if(label!==shown){node.textContent=shown;label=shown}
  }
  set.reset=()=>{format=undefined}
  return set
}
const percentage=n=>n+'%',km=n=>n/1000+' km',place=n=>n+' / 4'

export function driveReadouts(distanceNode,rankNode,speedNode,{number,distance,formatTime}){
  const readout=field(distanceNode),rank=field(rankNode),speed=field(speedNode)
  let owner
  // A screen sync may retire the ride without painting another driving HUD.
  const reset=()=>{owner=undefined;readout.reset();rank.reset();speed.reset()}
  function draw(race,slide,wide,lap,countdown){
    if(race!==owner){reset();owner=race}
    const p=race.player,match=race.match
    if(race.course){
      const timed=race.pass?.event==='attack'||match?.versus&&!match.practice
      if(match?.tandem){
        readout(Math.floor(match.team.score),number)
        rank(match.lead?'Lead':'Chase')
      }else if(timed){
        readout(match?.versus?match.local+race.hits*240:race.pass.ticks,formatTime)
        rank(race.hits)
      }else{
        // Versus practice has no active clock or team score.
        if(!match?.versus)readout(Math.floor(race.score),number)
        rank(Math.floor(p.s%race.course.length*100/race.course.length),percentage)
      }
    }else if(!race.city){
      if(slide)readout(Math.floor(race.score),number)
      else readout(Math.floor(p.s),distance)
      if(slide)rank(lap+1)
      else if(wide)rank(Math.floor(race.score),number)
      else if(match){
        if(match.rules.length)rank(match.rules.length,km)
        else rank('Last')
      }else rank(race.bots.reduce((pos,b)=>pos+Number(b.s>p.s),1),place)
    }
    speed(countdown?0:Math.round((p.reverseSpeed||p.v)*3.6))
  }
  return {draw,reset}
}
