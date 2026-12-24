// Device-local chrome preference. Never feed this factor to the canvas,
// renderer, DPR, touch coordinate system, or the user's saved HUD layout.
export const interfaceSizes=Object.freeze([80,90,100,110])
export const interfaceSize=value=>interfaceSizes.includes(value)?value:100

// The pass rail and boost/brake pair reserve fixed adjacent view slots. A
// global enlargement cannot expand those slots without overlapping a control.
// Keep their natural envelopes; an explicit individual HUD size still wins.
const fixedEnvelopes=new Set(['descentChip','passRanks','passGhost','restartClimb','handbrake','nitro'])
export const controlInterfaceSize=(id,percent)=>percent>100&&fixedEnvelopes.has(id)?100:percent

export function installInterfaceSize(saved,save,group,root){
  function show(value){
    const percent=interfaceSize(value)
    if(percent===100){
      delete root.dataset.interfaceSize
      root.style.removeProperty('--interface-scale')
    }else{
      root.dataset.interfaceSize=String(percent)
      root.style.setProperty('--interface-scale',String(percent/100))
    }
    for(const choice of group.querySelectorAll('button[data-value]')){
      choice.setAttribute('aria-pressed',String(Number(choice.dataset.value)===percent))
    }
  }
  show(saved.interfaceScale)
  group.addEventListener('click',event=>{
    const button=event.target.closest('button[data-value]')
    if(!button||!group.contains(button))return
    const next=Number(button.dataset.value)
    if(!interfaceSizes.includes(next)||next===interfaceSize(saved.interfaceScale))return
    saved.interfaceScale=next
    show(next)
    save()
  })
}
