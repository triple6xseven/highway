// Standalone bench for the garage reference numbers. Never run on a UI frame.
// node --input-type=module -e "import {measureFleet} from './src/physics/bench.js';console.table(measureFleet())"
import { profiles, getSetup } from './profiles.js'
import { initVehicle, stepVehicle } from './vehicle.js'
import { stepSeconds as dt } from './version.js'

const road = Object.freeze({preset:'sport', grip:1})
const gas = Object.freeze({throttle:1})
const brake = Object.freeze({brake:1})

export function measureCar(index, tuning) {
  return measureSetup(getSetup(index,tuning))
}

// Used by replay/regression benches to measure an immutable period setup.
export function measureSetup(setup) {
  const car = initVehicle({})
  let launch = 0, peak = 0, stop = 0
  for (let tick = 1; tick <= Math.round(120/dt); tick++) {
    stepVehicle(car,dt,gas,setup,road)
    peak = Math.max(peak,car.v)
    if (!launch && car.v >= 100/3.6) {
      // Split the run at 100 km/h so braking retains all transient state,
      // including wheel spin, weight transfer and the current gear.
      launch = tick*dt
      const copy = {...car, dynamics:{...car.dynamics}}
      for (let j = 0; j < Math.round(20/dt) && copy.v > 0; j++) {
        stepVehicle(copy,dt,brake,setup,road)
      }
      if (copy.v === 0) stop = copy.s-car.s
    }
  }
  if (!(launch>0 && stop>0 && Number.isFinite(stop) && Number.isFinite(peak))) {
    throw new Error('Incomplete bench run for '+setup.name)
  }
  return {name:setup.name, secondsTo100:Math.round(launch*100)/100, peakKmh:Math.round(peak*3.6), stopMetres:Math.round(stop*10)/10}
}

export function measureFleet() {
  return profiles.map((_,i)=>measureCar(i))
}
