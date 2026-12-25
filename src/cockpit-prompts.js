// Device bindings belong to the input modules. Publish only when the editor
// saves or a device changes, never during the instrument's frame updates.
const instruments=[
  ['recoverCity','Recover','KeyX',12],['rear','Mirror','KeyV',4],
  ['switchView','Camera','KeyC',3],['pause','Pause',null,9],['driveRewind','Rewind','KeyQ',10]
]
export function keyboardPrompts(keys){
  for(const [id,caption,key] of instruments){
    const button=document.getElementById(id)
    if(!button)continue
    button.dataset.driveCaption=caption
    button.dataset.driveKey=key?keys.label(key):'Esc'
    // The rewind button already exposes this shortcut to assistive technology.
    if(id==='driveRewind'){
      const physical=keys.key(key)
      // Letter/digit bindings have an unambiguous ARIA key value. For
      // punctuation the physical key label can vary with keyboard layout.
      if(/^(Key[A-Z]|Digit[0-9])$/.test(physical))button.setAttribute('aria-keyshortcuts',physical.replace(/^(Key|Digit)/,''))
      else button.removeAttribute('aria-keyshortcuts')
    }
  }
}
export function gamepadPrompts(keys,labels,rawKeys){
  for(const [id,,,action] of instruments){
    const button=document.getElementById(id)
    if(!button)continue
    const slot=keys[action],raw=rawKeys?.[slot]
    button.dataset.drivePad=raw==null?labels[slot]:raw<32?'B'+(raw+1):'AX'+(raw-31)
  }
}
