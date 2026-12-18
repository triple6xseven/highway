// Logical indices are stable across bindings. The mapping is a permutation
// of standard gamepad slots, including the two analog triggers.
export const padDefaults=[4,14,2,7,10,8,6,0,5,9,3,11,1,13,12,15]
export function padBindings(saved){
  const keys=saved?.padKeys
  const valid=Array.isArray(keys)&&keys.length===16&&padDefaults.every(id=>keys.includes(id))
  // Older builds saved the identity layout even when restoring defaults.
  return valid&&(saved.padVersion===2||keys.some((v,i)=>i!==v))?keys.slice():padDefaults.slice()
}
export function axis(value,dead){
  if(!Number.isFinite(value))return 0
  return Math.sign(value)*Math.min(1,Math.max(0,(Math.abs(value)-dead)/(1-dead)))
}
