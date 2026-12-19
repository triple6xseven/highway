// Logical indices are stable across bindings. The mapping is a permutation
// of standard gamepad slots, including the two analog triggers.
export const padDefaults=[4,14,2,7,10,8,6,0,5,9,3,11,1,13,12,15]
export const padLabels=['Cross','Circle','Square','Triangle','L1','R1','L2','R2','Share','Options','L3','R3','Up','Down','Left','Right']
export function controllerLabels(device){
  return !device||/dualshock|dualsense|playstation|054c|wireless controller/i.test(device.id||'')?padLabels:
    /nintendo|joy-con|057e/i.test(device.id||'')?['B','A','Y','X','L','R','ZL','ZR','−','+','LS','RS',...padLabels.slice(12)]:
    ['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS',...padLabels.slice(12)]
}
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

// Each active controller needs its own scratch state, including in local play.
export function rawLayout(saved){
  return Array.from({length:20},(_,i)=>{
    const choice=saved.rawPad?.[i]
    return Number.isInteger(choice)&&choice>=(i<16?0:32)&&choice<44?choice:i<16?i:i+16
  })
}
export function normalizePad(rawKeys){
  const raw={index:-1,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
  return function generic(device){
    raw.index=device.index
    for(let i=0;i<4;i++)raw.axes[i]=device.axes[rawKeys[16+i]-32]||0
    for(let i=0;i<16;i++){
      const n=rawKeys[i],target=raw.buttons[i]
      const b=device.buttons[n]
      target.value=n<32?(b?.value??Number(!!b?.pressed)):((device.axes[n-32]??-1)+1)*.5
      target.pressed=n<32?!!b?.pressed:target.value>.52
    }
    return raw
  }
}
