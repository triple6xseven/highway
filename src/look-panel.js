// Bind the stored camera preferences after FreeLook has normalised them.
export function installLookPanel(saved,save){
  const get=id=>document.getElementById(id)
  const sync=()=>{
    for(const id of ['padLook','lookReturn'])get(id).setAttribute('aria-pressed',String(saved[id]))
    for(const [id,enabled] of [['lookDelay',saved.lookReturn],['padLookDead',saved.padLook]]){
      const input=get(id)
      input.disabled=!enabled
      input.parentElement.classList.toggle('inactive',!enabled)
    }
  }
  for(const id of ['padLook','lookReturn'])get(id).onclick=()=>{
    saved[id]=!saved[id]
    sync()
    save()
  }
  for(const id of ['lookRate','lookDelay','padLookDead','dragRate']){
    const range=get(id)
    range.value=saved[id]
    range.oninput=()=>{
      const value=+range.value
      saved[id]=value
      const label=id==='lookDelay'?value.toFixed(1)+' s':value+'%'
      range.nextElementSibling.textContent=label
      range.setAttribute('aria-valuetext',label)
    }
    range.oninput()
    range.onchange=save
  }
  sync()
}
