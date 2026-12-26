// Device-local chrome preference. Never feed this factor to the canvas,
// renderer, DPR, touch coordinate system, or the user's saved HUD layout.
export const interfaceSizes=Object.freeze([80,85,90,95,100,105,110])
export const interfaceSize=value=>interfaceSizes.includes(value)?value:100

// The pass rail and boost/brake pair reserve fixed adjacent view slots. A
// global enlargement cannot expand those slots without overlapping a control.
// Keep their natural envelopes; an explicit individual HUD size still wins.
const fixedEnvelopes=new Set(['descentChip','passRanks','passGhost','restartClimb','handbrake','nitro'])
export const controlInterfaceSize=(id,percent)=>percent>100&&fixedEnvelopes.has(id)?100:percent

export function installInterfaceSize(saved,save,input,root){
  const output=input.ownerDocument.getElementById('interfaceSizeValue')
  function preview(percent){
    input.value=String(percent)
    input.style.setProperty('--interface-progress',`${(percent-interfaceSizes[0])*100/(interfaceSizes.at(-1)-interfaceSizes[0])}%`)
    input.setAttribute('aria-valuetext',percent+'%')
    output.value=percent+'%'
  }
  function apply(percent){
    if(percent===100){
      delete root.dataset.interfaceSize
      root.style.removeProperty('--interface-scale')
    }else{
      root.dataset.interfaceSize=String(percent)
      root.style.setProperty('--interface-scale',String(percent/100))
    }
  }
  const initial=interfaceSize(saved.interfaceScale)
  preview(initial);apply(initial)
  function selected(){
    const value=input.valueAsNumber
    return interfaceSizes.includes(value)?value:interfaceSize(saved.interfaceScale)
  }
  // The number/track respond during the drag. Reflow only on release: a
  // live CSS zoom moves the native thumb away from the touching finger.
  input.addEventListener('input',()=>preview(selected()))
  input.addEventListener('change',()=>{
    const next=selected()
    preview(next)
    if(next===interfaceSize(saved.interfaceScale))return
    saved.interfaceScale=next
    apply(next)
    save()
  })
}
