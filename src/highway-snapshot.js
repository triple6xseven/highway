import {ridgeOf} from './city/climbs.js'
import {depthAt,worldAt,worldName} from './districts.js'
import {isSoloNitroPractice} from './nitro-practice.js'
import {driverFinish} from './plate.js'
import {driftFeedback} from './physics/drift-score.js'
import {readArcadeBest} from './physics/session.js'
import {telemetry} from './physics/telemetry.js'
import {rulesetFor} from './physics/version.js'

// The diagnostic view must not initialise/migrate records or leak objects
// that writers later reuse. Counters are copied only when someone asks.
const copy=value=>value==null?value:structuredClone(value)
function citySnapshot(race,map){
  if(!race.city)return null
  const p=race.player,{arena,daily,trafficFlow,streets,events,line}=race
  return {
    hangarRide:p.prototype||0,airborne:!!p.airborne,nitroPractice:isSoloNitroPractice(race),
    x:p.x,z:p.z,spot:race.lastStop,pass:ridgeOf(p)?.name,climb:p.climb,y:p.altitude,
    region:race.district,jumps:p.landings,reverse:p.reverse,
    light:arena?.phase||null,lightPlace:arena?.result?.place||null,
    daily:daily?{title:daily.route.title,stage:daily.next,status:daily.status}:null,
    trafficDestroyed:trafficFlow.destroyed,trafficCombo:trafficFlow.combo,closePasses:p.closePasses,
    breaks:streets.total,damaged:streets.active.size,map:map.visible,
    enabled:events?.enabled,target:events?.goal,slalom:events?.slalom,drift:events?.score,
    line:Math.round(line.points),links:line.links,exit:line.ready,afterglow:p.afterglow,
    discovered:[...map.book.found],flight:map.book.flight,result:copy(events?.result)
  }
}
function descentSnapshot({run,folded}){
  if(!run)return null
  return {direction:run.direction,folded,index:run.index,points:run.score,
    elapsed:run.elapsed,valid:run.valid,result:copy(run.result)}
}
function courseSnapshot(race,name){
  const {course,match,pass,player:p}=race
  if(!course)return null
  return {name,reverse:p.reverseSpeed||0,id:course.id,direction:course.direction,
    event:match?.versus?(match.practice?'cruise':'duel'):pass?.event,
    version:course.version,section:course.section(p.s).name,grade:course.grade(p.s),finished:pass?.finished}
}
function coDrivers(race){
  return race.localRiders?.map(({friend,remoteSeat,remote,away})=>({
    nick:friend?.nick,variant:friend?.variant,kit:friend?.kit,seat:remoteSeat,
    x:remote.x,z:remote.z,s:remote.s,away
  }))
}
export function highwaySnapshot({build,renderer,stats,phase,split,pair,race,view,motion,lost,
  replay,saved,room,clock,flow,control,underwater,courseName,meeting,standings,cityMap,
  arcade,assisted,look,drift,rewind,transportStats,streams}){
  const {player:p,match,course,setup,tune,weather,lesson,judge}=race
  return {
    build,...renderer.report(),...stats.report(),phase:split?'split':phase,
    split:split?.report()??pair?.report(),coDrivers:coDrivers(race),view,motion,lost,
    activeTraffic:race.traffic?.length||0,replay:replay.report(),quickMode:saved.quickMode,
    networkPath:room.path,ping:room.ping,pingTarget:room.pingTarget,
    customGroup:!!(saved.quickMode==='global'?saved.globalGroup:saved.lanGroup),lanFallback:!!race.lanFallback,
    weather:weather?{...weather,fx:saved.rainFX}:{mode:'clear',grip:1,fx:saved.rainFX},
    handling:race.handling||'classic',selection:saved.handling,roomPhysics:(race.openLAN?.rules??match?.rules)?.physics,
    ruleset:race.handling?rulesetFor(race):'classic',
    physics:telemetry(p),ticks:clock.ticks,interruptions:clock.interruptions,
    setup:setup?{name:setup.name,preset:tune?.preset??'street',grip:setup.grip,finalDrive:setup.finalDrive}:null,
    metres:p.s,x:p.x,speed:p.v,steer:p.steer,flow,air:p.airY,jumps:p.landings,nitro:p.nitro,
    tank:p.tank,control,variant:saved.variant,tune:copy(driverFinish(saved)),
    wet:course?0:depthAt(p.s,underwater),world:course?courseName:worldName(worldAt(p.s,underwater)),
    meet:meeting,drafting:!!match?.draft&&match.linkTime>=.55,
    convoyAt:Number.isFinite(match?.convoy?.roll)?match.convoy.roll:null,openLAN:!!race.openLAN,
    trial:!!race.trial,ghost:!!race.ghost,drivers:race.localRiders?1+race.localRiders.length:match?2+(match.extras?.length??0):1,
    descent:descentSnapshot(standings),city:citySnapshot(race,cityMap),
    arcade,assisted,track:saved.track,dashboard:saved.dashboard,lookBack:!!race.lookBack,
    lookYaw:look.yaw,lookPitch:look.pitch,lookLimit:look.limit,warps:race.warps??0,skipped:race.skipped??0,
    controlSize:saved.controlSize,arcadeBest:readArcadeBest(saved,race),prisms:race.prisms,triples:race.triples,
    course:courseSnapshot(race,courseName),
    tandem:match?.tandem?{...match.team,lead:match.lead,waiting:match.waiting,local:match.local,confirmed:match.consumed,practice:match.practice}:null,
    lesson:lesson?{index:lesson.index,complete:lesson.complete,failed:lesson.failed,progress:lesson.progress,started:lesson.started}:null,
    judge:judge?{...judge,feedback:driftFeedback(race),chain:race.chain,multiplier:race.multiplier}:null,
    drift,score:race.score,slip:p.slip,hits:drift?race.hits:p.hits,duel:!!match,
    rewinding:rewind.active,rewindSeconds:rewind.active?rewind.seconds:0,ghostPause:!!match?.localAway,
    pausedDrivers:match?.drivers?.filter(d=>d.away).length??Number(!!match?.away),
    rideTime:race.time,lives:p.lives,shield:p.invulnerable,peer:match?.friend.nick,remote:match?.remoteDistance,
    gaps:race.city?match?.drivers.map(peer=>peer.gap):undefined,
    gap:match?.gap,remoteSpeed:match?.remote.v??0,remoteX:match?.remote.x,
    transport:{...transportStats},radio:streams.diagnostics(),contacts:match?.contact?.count??0,
    collisions:!!match?.contact,trafficEnabled:match?.rules.traffic
  }
}
