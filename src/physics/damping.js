import {stepSeconds} from './version.js'

// The solver and replay verifier normally advance by exactly 1/120 s.
// Cache only the multiplier for that exact step, never a rounded dt or
// a car's state. Other step lengths keep their original response curve.
export function response(rate){
  const fixed=1-Math.exp(-rate*stepSeconds)
  return dt=>dt===stepSeconds?fixed:1-Math.exp(-rate*dt)
}
