import {nitroLook,nitroPalette,nitroEffects,setNitroLook} from './nitro-looks.js'

const factory=Object.freeze({effect:'stock',color:null})
const hexadecimal=n=>'#'+n.toString(16).padStart(6,'0')
const defaultChip='#72ffec'

export function installGarageNitro(saved,commit,anchor,audition){
  const panel=document.createElement('details')
  panel.id='garageNitroLook'
  panel.innerHTML=
    '<summary id="nitroLookSummary"><span>Nitro look</span><strong id="nitroLookStatus">Stock</strong></summary>'+
    '<fieldset><legend>Nitro effect</legend><div id="nitroLookEffects"></div></fieldset>'+
    '<fieldset><legend>Nitro color</legend><div id="nitroLookColors"></div></fieldset>'+
    '<div class="nitroLookTools"><label>Custom color<input id="nitroLookCustom" type="color" aria-label="Custom nitro color"></label>'+
    '<button id="nitroLookReset" type="button">Reset nitro</button><button id="nitroLookPreview" type="button">Preview nitro</button></div>'+
    '<p class="nitroLookHint">Saved per car. Preview plays one short burst using your sound settings.</p>'
  anchor.after(panel)
  const find=id=>panel.querySelector('#'+id)
  const summary=find('nitroLookStatus'),picker=find('nitroLookCustom'),reset=find('nitroLookReset')
  const effects=find('nitroLookEffects'),colors=find('nitroLookColors')
  const current=()=>nitroLook(saved,saved.variant)??factory
  function select(changes){
    audition?.stop()
    const previous=current(),options={...previous,...changes}
    if(options.effect===previous.effect&&options.color===previous.color)return
    setNitroLook(saved,saved.variant,options)
    commit()
  }
  function button(id,label,action){
    const b=document.createElement('button')
    b.type='button'
    b.setAttribute('aria-pressed','false')
    b.onclick=action
    if(label)b.textContent=label
    if(id)b.setAttribute('aria-label',id)
    return b
  }
  const styles=nitroEffects.map(([id,label])=>{
    const b=button(null,label,()=>select({effect:id}))
    b.dataset.effect=id
    effects.append(b)
    return [id,label,b]
  })
  const palette=nitroPalette.map(([label,color])=>{
    const b=button(label+' nitro color',null,()=>select({color}))
    b.title=label
    b.dataset.color=color===null?'stock':hexadecimal(color)
    const dot=document.createElement('span')
    dot.setAttribute('aria-hidden','true')
    if(color!==null)dot.style.setProperty('--nitro-chip',hexadecimal(color))
    b.append(dot)
    colors.append(b)
    return [label,color,b]
  })
  find('nitroLookPreview').onclick=()=>audition?.playNitro()
  // Stop a previous rev when opening the editor or going into the native
  // color picker, before a stale exhaust tail can appear during the edit.
  panel.querySelector('summary').addEventListener('click',()=>audition?.stop())
  picker.addEventListener('pointerdown',()=>audition?.stop())
  picker.onchange=()=>{
    if(/^#[\da-f]{6}$/i.test(picker.value))
      select({color:Number.parseInt(picker.value.slice(1),16)})
  }
  reset.onclick=()=>select(factory)
  return ()=>{
    const {effect,color}=current()
    const style=styles.find(([id])=>id===effect)?.[1]??'Stock'
    const tint=color===null?'':palette.find(([,value])=>value===color)?.[0]??hexadecimal(color).toUpperCase()
    const label=tint?style+' · '+tint:style
    if(summary.textContent!==label)summary.textContent=label
    for(const [id,,b] of styles)b.setAttribute('aria-pressed',String(id===effect))
    for(const [,value,b] of palette)b.setAttribute('aria-pressed',String(value===color))
    const colorInput=color===null?defaultChip:hexadecimal(color)
    if(picker.value!==colorInput)picker.value=colorInput
    reset.disabled=effect==='stock'&&color===null
  }
}
