import {carAt} from './city/record-identity.js'
import {passTable,validFinish} from './pass-standings.js'

// Only official packaged, matching-layout inputs identify this opponent; a
// community rider called "ReflexCore" is an ordinary rider, not this character.
export function rivalFilm(board,metric,scope){
  if(!board||board.archive||board.previous||scope==='saved'||scope==='archive'||scope==='layout')return null
  const tape=board.lines?.[metric]
  if(!tape?.reference||tape.index!==board.index||tape.direction!==board.direction||
      tape.kind!==passTable(board.direction,board.city)||tape.leader?.name!=='ReflexCore')return null
  if(scope==='class'&&(tape.leader.handling==='adrenaline')!==(board.division==='adrenaline'))return null
  return tape.leader[metric]>0?tape:null
}

// This is one observed finish for this ride, never an upload or a replacement
// for the published opponent replay (which belongs to another actual run).
export function liveRivalResult(run,pose,city){
  if(!run||!pose?.finished||!pose.valid||pose.metric!=='rival'||pose.name!=='ReflexCore')return null
  const row=validFinish({name:pose.name,car:carAt(pose.variant),handling:'sport',time:pose.elapsed,drift:pose.drift},'standard')
  return row?{...row,index:run.index,direction:run.direction,city}:null
}
