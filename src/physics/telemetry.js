// Copy only on demand. A caller may keep this sample or change it without
// touching the live car or its checkpoint.
export function telemetry(p) {
  if (!p?.dynamics) return null
  return {
    ...p.dynamics, speed:p.mx==null?Math.hypot(p.v,p.vx):Math.hypot(p.mx,p.mz), yaw:p.yaw, heading:p.heading, slip:p.slip,
    rpm:p.rpm, gear:p.gear, throttle:p.boost, brake:p.brake, handbrake:p.handbrake,
    nitro:p.nitro, roll:p.roll, pitch:p.pitch, airborne:!!p.airborne, verticalSpeed:p.airV||0
  }
}
