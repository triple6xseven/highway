// Keep display strings and wire values on the same small, printable alphabet.
// IDs are glyphs in a single 16 by 8 atlas shared by all bodies.
export const alphabet=' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ-+.#@!$%&*=/<>_?♥★✦'
export function plateText(value){
  if(typeof value!=='string')return ''
  let text=''
  for(const ch of value.slice(0,32).toUpperCase()){
    if(!alphabet.includes(ch)||!text&&ch===' ')continue
    text+=ch
    if(text.length===8)break
  }
  return text.trimEnd()
}
// An explicit blank is a reset. Only older saves need a per-car lookup.
export function garagePlate(saved){
  if(typeof saved.plate==='string')return plateText(saved.plate)
  const selected=plateText(saved.tunes?.[saved.variant]?.plate)
  if(selected)return selected
  if(Array.isArray(saved.tunes)){
    for(const tune of saved.tunes){
      const label=plateText(tune?.plate)
      if(label)return label
    }
  }
  return ''
}

// Keep the wire format per driver. Paint, wheel, kit and print stay per car.
const preview=new WeakMap()
export function pairFinish(saved,driver){
  if(driver&&driver.paint>=0)preview.set(saved,{variant:driver.variant,paint:driver.paint})
  else preview.delete(saved)
}
export function driverFinish(saved,variant=saved.variant){
  const t={...saved.tunes?.[variant],plate:garagePlate(saved)}
  const override=preview.get(saved)
  if(override&&override.variant===variant){delete t.coat;t.paint=override.paint}
  return t
}

export function writeGlyphs(slots,value){
  const label=plateText(value)||'HIGHWAY'
  slots.fill(0)
  for(let i=0;i<label.length;i++)slots[i]=alphabet.indexOf(label[i])
  return label.length
}
