// Test-only actual City.travel + the game-state line from recoverCity.
// The application/UI itself is deliberately not started. No JS source
// state may feed intermediate native inputs, including recovery target.
import assert from 'node:assert/strict'
import {point} from '../../vehicle-checkpoint/tests/checkpoint-witnesses.mjs'
export function performRecover(g,twin,ticks,snapshot,recovery){
 const selection=recovery.selection(g),spot=g.recoveryPoint(),observed=twin.recoveryPoint()
 assert(spot);assert.deepEqual(spot,observed)
 assert.deepEqual(point(spot),selection.point)
 const before=snapshot(g,ticks);assert.deepEqual(before,snapshot(twin,ticks))
 for(const game of [g,twin]){
   const destination=game.recoveryPoint()
   // Literal original recoverCity/goSpot local branch: explicit travel
   // target, no fallback to another spawn, then its actual protection.
   assert(game.travel(game.lastStop,0,{...destination,vista:game.lastVista}))
   game.player.invulnerable=2
 }
 const after=snapshot(g,ticks)
 assert.deepEqual(after,snapshot(twin,ticks),'observation changed actual original recover transition')
 assert.equal(after.ticks,before.ticks);assert.equal(after.pose.time,before.pose.time);assert.equal(after.pose.s,before.pose.s)
 assert.equal(after.recoveryWarp,before.recoveryWarp+1)
 assert.equal(after.pose.body.x,spot.x);assert.equal(after.pose.body.z,spot.z);assert.equal(after.pose.body.azimuth,spot.azimuth)
 assert.equal(after.pose.body.v,0);assert.equal(after.pose.body.mx,0);assert.equal(after.pose.body.mz,0);assert.equal(after.pose.body.kerbLift,0)
 assert.equal(after.controls.assists.tank,before.controls.assists.tank);assert.equal(after.controls.assists.empty,before.controls.assists.empty)
 assert.equal(after.controls.assists.nitro,0);assert.equal(after.controls.drivetrain.rpm,900);assert.equal(after.controls.drivetrain.gear,1);assert.equal(after.pose.reverse,false)
 assert.deepEqual(after.patch.words,before.patch.words);assert.equal(after.patch.ready,false);assert.equal(after.patch.quiet,0);assert.equal(after.patch.time,before.patch.time)
 assert.deepEqual(after.trafficHistory,{...before.trafficHistory,combo:0,until:0})
 assert.equal(after.closePasses,0);assert.deepEqual(after.streetHistory,before.streetHistory);assert.deepEqual(after.greenStartHistory,before.greenStartHistory)
 assert.deepEqual(after.wallHistory,{...before.wallHistory,hits:before.wallHistory.gameHits,invulnerable:2,impact:0,impactSpeed:0,scrape:0,bump:-1})
 assert.equal(after.checkpointHistory.clock,before.checkpointHistory.clock)
 assert.equal(after.checkpointHistory.point.s,before.pose.s);assert.equal(after.checkpointHistory.point.x,spot.x);assert.equal(after.checkpointHistory.point.z,spot.z)
 assert.equal(after.ground.kind,'terrain')
 if(ticks>0)for(const fx of [...Object.values(after.forces.front),...Object.values(after.forces.rear),after.forces.ax,after.forces.ay,after.forces.yawMoment])assert.equal(Math.abs(fx),0)
 return {tick:ticks,selection,before,after}
}
