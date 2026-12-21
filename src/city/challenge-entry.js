// Display projections of the street judges. None of these helpers arms,
// resets or advances an attempt; choosing a map pin is navigation only.
import {scoreLimits} from './record-format.js'
export const timedStreetLimits=Object.freeze({pulse:scoreLimits.pulse[1]/1000,slalom:scoreLimits.slalom[1]/1000})
export const timedStreet=id=>Object.hasOwn(timedStreetLimits,id)
export const gateReady='Ready · Cross gate 1 northbound'
export function gateProgress(event,count,elapsed){
  return 'Gate '+(count+1)+'/'+event.gates.length+' · '+elapsed.toFixed(2)+' s'
}
export function dailyBlock(g,enabled,practice){
  if(practice)return 'Not scored in Nitro practice'
  if(g?.arena?.active)return 'Finish Last Light first'
  if(g?.player?.prototype)return 'Hangar → Return to car'
  return enabled?'':'Turn Challenges on below'
}
export function dailyEntry(route,run,best){
  const current=run?.route.day===route.day?run.status:''
  const action=current==='running'||current==='ready'?'Restart':current==='failed'?'Retry':current==='done'?'Race again':'Go to start'
  return action+' · '+(best==null?route.gates.length+' gates':'Best '+(best/1000).toFixed(2)+' s')
}
export function dailyStatus(run){
  if(run.status==='failed')return run.reason+' · Retry from Map'
  if(run.status==='ready')return gateReady
  const seconds=run.elapsed.toFixed(2)+' s'
  if(run.status==='done')return (run.record?'Finished · New best ':'Finished · ')+seconds
  return 'Gate '+(run.next+1)+'/'+run.route.gates.length+' · '+seconds
}
