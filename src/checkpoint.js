import {setWeather,weatherVersion,skies} from './conditions.js'
import { driveConfig, restoreDrive } from './physics/session.js'
import { validJudge } from './physics/drift-score.js'
import { versions } from './physics/version.js'
import { Race } from './race.js'
import { Drift } from './drift.js'
import { Arcade,builds } from './arcade.js'

const version = 1
const limit = 65536
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max

// Each mutable object has one owner on disk. A race's public lists are views
// of those objects and must point at the same instances again after loading.
function stateOf(race) {
  const state = { ...race }
  delete state.match
  // The held rear camera belongs to the live view, not the simulation.
  delete state.lookBack
  if (race instanceof Race) {
    delete state.racers
    delete state.traffic
    delete state.ramps
  }
  return state
}

export function checkpoint(race, extra = {}) {
  if (!(race instanceof Race || race instanceof Drift || race instanceof Arcade) || race.course || race.lesson || race.duel || race.match ||
      !race.player?.alive || !object(extra)) return ''
  try {
    const json = JSON.stringify({
      version:race.handling?versions.save:version, physics:driveConfig(race)??undefined,
      mode: race instanceof Drift ? 'drift' : race instanceof Arcade ? 'arcade' : 'race',
      sky:race.weather?{v:weatherVersion,mode:race.weather.mode}:undefined,
      state: stateOf(race), matchSlot: race.match === null, extra
    })
    return json.length <= limit ? json : ''
  } catch {
    return ''
  }
}

function requireValid(value) {
  if (!value) throw new Error('Invalid run checkpoint')
}

// Only keys declared by a fresh simulation can become simulation properties.
// The mutable arrays on Traffic have variable lengths and are checked below.
function validateShape(data, model) {
  requireValid(object(data) && Object.keys(data).length === Object.keys(model).length)
  for (const [key, reference] of Object.entries(model)) {
    requireValid(Object.hasOwn(data, key))
    const value = data[key]
    if (Array.isArray(reference)) requireValid(Array.isArray(value))
    else if (object(reference)) validateShape(value, reference)
    else if (key === 'cause') requireValid([null, 'rail', 'rival', 'traffic'].includes(value))
    else if (key === 'lastMove') requireValid(['', 'Jump', 'Clean pass', 'Near miss', 'Air pass', 'Prism', 'Prism sweep'].includes(value))
    else if (typeof reference === 'number') requireValid(Number.isFinite(value) && Math.abs(value) <= 1e12)
    else if (typeof reference === 'boolean') requireValid(typeof value === 'boolean')
    else requireValid(value === reference)
  }
}

function validateDriver(car, arcade = false, modern = false) {
  if(modern){
    if(Object.hasOwn(car,'tumblePitch'))requireValid(Number.isFinite(car.tumblePitch)&&Math.abs(car.tumblePitch)<=Math.PI&&
      Number.isFinite(car.dynamics?.endRate)&&Math.abs(car.dynamics.endRate)<=7)
    if(Object.hasOwn(car,'tumbleRoll'))requireValid(Number.isFinite(car.tumbleRoll)&&Math.abs(car.tumbleRoll)<=Math.PI)
    requireValid(Math.abs(car.vx)<=150 && Math.abs(car.yaw)<=Math.PI+.01 && Math.abs(car.slip)<=Math.PI+.01 &&
      object(car.dynamics) && Math.abs(car.dynamics.yawRate)<=100 &&
      Object.values(car.dynamics).every(n=>Number.isFinite(n)&&Math.abs(n)<1e7))
  }
  requireValid(car.s >= 0 && Math.abs(car.x) <= (arcade ? 16 : 9) && car.v >= 0 && car.v <= (modern?150:85) &&
    integer(car.variant, 0, builds.length-1) && integer(car.gear, 1, 6) && car.tank >= 0 && car.tank <= 1 &&
    (arcade ? car.alive && car.cause !== 'rival' : car.alive === (car.cause === null)))
}

function validateArcade(race, state) {
  const { player, traffic, ramps, nextRamp, rampId, combo, bestCombo } = state
  requireValid(!state.bots.length && traffic.length === race.traffic.length &&
    integer(state.prisms, 0, 1e10) && integer(state.collectedInSet, 0, 3) &&
    integer(state.triples, 0, state.prisms / 3) &&
    state.hits === player.hits && integer(state.hits, 0, 1e10) &&
    integer(state.score, 0, 1e12) && integer(combo, 0, bestCombo) && integer(bestCombo, 0, 1e10) &&
    integer(state.multiplier, 1, 5) && state.comboTime >= 0 && state.comboTime <= 5)
  // Lane-local lookups use the position of each permanent slot in this array.
  for (let i = 0; i < traffic.length; i++) {
    const car = traffic[i], model = race.traffic[i]
    validateShape(car, model)
    requireValid(car.id === i && car.lane === model.lane && Math.abs(car.x - model.x) < .85 &&
      integer(car.generation, 1, 1e10) && car.v >= 0 && car.v <= car.speed &&
      car.speed >= 13 && car.speed <= 36 && car.s <= player.s + 410)
  }
  // Bound the spawn cursor before the ramp generator can run on resume.
  requireValid(integer(ramps.length, 1, 4) && integer(rampId, ramps.length, 1e10) &&
    nextRamp >= player.s + 358 && nextRamp <= player.s + 606)
  const model = race.ramps[0]
  for (let i = 0; i < ramps.length; i++) {
    const lip = ramps[i]
    validateShape(lip, model)
    requireValid(lip.id === rampId - ramps.length + i && !lip.truck && lip.v === 0 &&
      lip.length === model.length && lip.height === model.height && Math.abs(lip.x) < 14 &&
      lip.s >= player.s - 42 && lip.s < player.s + 358)
  }
}

function restoreRoads(race, state) {
  const ramp = race.fixed[0]
  requireValid(state.roads.length === 4 && state.bots.length === 3 && state.fixed.length <= 4)
  for (const lip of state.fixed) {
    validateShape(lip, ramp)
    requireValid(!lip.truck && lip.length === ramp.length)
  }
  for (let i = 0; i < race.roads.length; i++) {
    const road = race.roads[i], data = state.roads[i]
    const driver = i ? state.bots[i - 1] : state.player
    if (i) {
      validateShape(driver, race.bots[i - 1])
      validateDriver(driver)
    }
    validateShape(data, road)
    requireValid(integer(driver.lane, 0, 3) && data.seed === race.seed && data.ahead === road.ahead &&
      data.firstDodge === road.firstDodge && data.cars.length <= 24 && data.trucks.length <= 4 &&
      data.remaining.length <= 4 && data.remaining.every(n => integer(n, 0, 3)) &&
      integer(data.wave, 0, 1e10) && data.next > 0)
    // A corrupted cursor far behind the player would otherwise cause a huge
    // synchronous spawn loop on the first frame back. Dead bots stop updating.
    if (driver.alive) {
      const expected = driver.s - state.time * road.cars[0].v + road.ahead
      // The player can stop while earlier traffic keeps moving. The cursor
      // cannot be behind the active window or beyond the furthest odometer.
      requireValid(data.next > expected-150 && data.next <= driver.s+road.ahead+150)
      if(i)requireValid(data.next < expected+150)
    }
    for (const car of data.cars) validateShape(car, road.cars[0])
    for (const truck of data.trucks) {
      validateShape(truck, ramp)
      requireValid(truck.truck && truck.length > 0)
    }
    Object.assign(road, data)
  }
  state.roads = race.roads
  race.racers = [state.player, ...state.bots]
  race.traffic = state.roads[0].cars
  race.ramps = [...state.fixed, ...state.roads[0].trucks]
}

export function restoreCheckpoint(json) {
  if (typeof json !== 'string' || !json || json.length > limit) return null
  try {
    const snapshot = JSON.parse(json, (key, value) => {
      requireValid(key !== '__proto__' && key !== 'prototype' && key !== 'constructor')
      if (typeof value === 'number') requireValid(Number.isFinite(value))
      return value
    })
    const { mode, state, extra, matchSlot } = snapshot
    const modern=snapshot.version===versions.save
    requireValid((modern || snapshot.version === version) && (mode === 'race' || mode === 'drift' || mode === 'arcade') &&
      object(extra) && typeof matchSlot === 'boolean' && Number.isSafeInteger(state.seed) &&
      state.time >= 0 && state.player.alive === true)
    validateDriver(state.player, mode === 'arcade',modern)
    const Simulation = mode === 'drift' ? Drift : mode === 'arcade' ? Arcade : Race
    const race = new Simulation(state.seed, state.player.variant)
    if(modern)requireValid(restoreDrive(race,snapshot.physics))
    if(modern&&state.player.dynamics.deflection!=null){
      // Suspend a pre-flight-model save without losing the car or its
      // existing vertical momentum. New saves already carry these fields.
      state.player.dynamics.flightAngle??=state.player.airPitch||0
      state.player.dynamics.flightRate??=0
      state.player.dynamics.bankRate??=0
    }
    // Older menu-driven rides persisted this boolean on the otherwise valid state.
    if (Object.hasOwn(state, 'lookBack')) {
      requireValid(typeof state.lookBack === 'boolean')
      delete state.lookBack
    }
    validateShape(state, stateOf(race))
    if (mode === 'race') restoreRoads(race, state)
    else if (mode === 'arcade') validateArcade(race, state)
    else requireValid(!state.bots.length && !state.traffic.length && !state.ramps.length &&
      integer(state.multiplier, 1, 5) && state.score === Math.floor(state.points))
    if(race.judge)requireValid(validJudge(state))
    Object.assign(race, state)
    if(snapshot.sky!==undefined){
      requireValid(mode!=='race'&&snapshot.sky?.v===weatherVersion&&skies.includes(snapshot.sky.mode))
      setWeather(race,snapshot.sky.mode)
    }
    if (matchSlot) race.match = null
    return { race, extra }
  } catch {
    return null
  }
}
