import {keyboardPrompts} from './cockpit-prompts.js'

// The first code in each slot is its stable id. All keys use physical
// positions, so changing the OS input language never changes a turn.
export const driveKeys=[
  ['Driving',[
    ['Throttle','KeyW','ArrowUp'],['Brake / reverse','KeyS','ArrowDown'],
    ['Steer left','KeyA','ArrowLeft'],['Steer right','KeyD','ArrowRight'],
    ['Handbrake','Space'],['Nitro','ShiftLeft','ShiftRight','KeyN'],
    ['Burnout / donut · hold','KeyE'],['Gas lock','KeyF'],['Rewind','KeyQ'],['Recover','KeyX'],['Restart pass','KeyR']
  ]],
  ['Camera',[
    ['Change view','KeyC'],['Rear view · hold','KeyV'],['Recenter','KeyB'],
    ['Look left','KeyJ'],['Look right','KeyL'],['Look up','KeyI'],['Look down','KeyK']
  ]],
  ['World & radio',[
    ['Map / standings','KeyM'],['Horn','KeyH'],['Lobby / catch up','KeyT'],
    ['Quick chat','KeyY'],['Previous station','BracketLeft'],['Next station','BracketRight']
  ]]
]

const labels={ArrowUp:'↑',ArrowLeft:'←',ArrowDown:'↓',ArrowRight:'→',ShiftLeft:'L Shift',ShiftRight:'R Shift',
  Backquote:'`',BracketLeft:'[',BracketRight:']',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",Backslash:'\\',
  Minus:'−',Equal:'=',NumpadAdd:'Num +',NumpadSubtract:'Num −',NumpadMultiply:'Num ×',NumpadDivide:'Num /',NumpadDecimal:'Num .'}
export const keyName=code=>labels[code]??code.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'Num ')
export const assignable=code=>typeof code==='string'&&(Object.hasOwn(labels,code)||/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|Home|End|Insert|Delete|PageUp|PageDown)$/.test(code))

export function createKeymap(saved,groups=driveKeys){
  const slots=groups.flatMap(([,rows])=>rows.flatMap(row=>row.slice(1)))
  const map=new Map(slots.map(id=>[id,id]))
  function swap(id,code){
    if(!assignable(code)||!map.has(id))return
    const old=map.get(id)
    for(const [other,key] of map){
      if(code===key){
        map.set(other,old)
        map.set(id,code)
        return other
      }
    }
    map.set(id,code)
  }
  // Before V was added, R identified rear view. Preserve a reassigned
  // mirror even if the driver used R for a different action in that save.
  if(saved?.KeyR&&saved.KeyR!=='KeyR'&&!saved.KeyV&&map.has('KeyV')){
    saved={...saved,KeyV:saved.KeyR}
    delete saved.KeyR
  }
  // Recover valid inputs from partial saves. Never bind two actions to
  // a single physical key, even if an old profile missed a new default.
  if(saved&&typeof saved==='object')for(const id of slots)swap(id,saved[id])
  const bindings=new Map()
  function update(){
    bindings.clear()
    for(const [id,key] of map)bindings.set(key,id)
  }
  update()
  return {
    code:key=>bindings.get(key),
    key:id=>map.get(id),
    label:id=>keyName(map.get(id)),
    serialize:()=>Object.fromEntries(map),
    reset(){for(const id of slots)map.set(id,id);update()},
    swap(id,code){const other=swap(id,code);update();return other}
  }
}

export function keyEditor(root,groups,keys,save){
  const tools=document.createElement('div')
  tools.className='keyTools'
  tools.innerHTML='<p role="status"></p><button type="button">Reset keys</button>'
  const help=tools.firstElementChild
  const grid=document.createElement('div')
  grid.className='keyGrid'
  root.append(tools,grid)
  let capture=null
  const buttons=new Map(),titles=new Map()
  function refresh(message){
    capture=null
    help.textContent=message||'Select a key, then press its replacement. Shared keys swap places.'
    for(const [id,b] of buttons){
      b.textContent=keys.label(id)
      b.setAttribute('aria-label',titles.get(id)+' · '+b.textContent)
      b.removeAttribute('aria-pressed')
    }
  }
  for(const [title,items] of groups){
    const section=document.createElement('section')
    const heading=document.createElement('small')
    heading.textContent=title
    section.append(heading)
    grid.append(section)
    for(const [label,...slots] of items){
      const row=document.createElement('div')
      const name=document.createElement('span')
      name.textContent=label
      row.append(name)
      for(const id of slots){
        const button=document.createElement('button')
        button.type='button'
        buttons.set(id,button)
        titles.set(id,label)
        button.onclick=()=>{
          if(capture===id){refresh();return}
          refresh('Press a key for '+label+'. Esc cancels.')
          capture=id
          button.focus({preventScroll:true})
          button.textContent='…'
          button.setAttribute('aria-pressed','true')
        }
        button.onblur=()=>{if(capture===id)refresh()}
        row.append(button)
      }
      section.append(row)
    }
  }
  tools.lastElementChild.onclick=()=>{
    keys.reset()
    save(keys.serialize())
    refresh('Default keys restored.')
  }
  grid.addEventListener('keydown',e=>{
    if(!capture||e.target!==buttons.get(capture))return
    if(e.code==='Tab')return
    e.preventDefault()
    e.stopPropagation()
    if(e.repeat)return
    if(e.code==='Escape'){refresh();return}
    if(e.metaKey||e.ctrlKey||e.altKey||!assignable(e.code)){
      help.textContent='Try a letter, direction, number, Shift or Space. Esc cancels.'
      return
    }
    const original=capture
    const other=keys.swap(original,e.code)
    save(keys.serialize())
    refresh(titles.get(original)+' · '+keys.label(original)+(other&&other!==original?'   /   '+titles.get(other)+' · '+keys.label(other):''))
  })
  window.addEventListener('blur',()=>{if(capture)refresh()})
  refresh()
  return {cancel(){if(capture)refresh()},refresh,buttons}
}

export function installKeyboard(saved,save){
  const get=id=>document.getElementById(id)
  const keys=createKeymap(saved.keyboard)
  function hints(){
    keyboardPrompts(keys)
    for(const el of get('helpPage').querySelectorAll('[data-key]'))el.textContent=keys.label(el.dataset.key)
    for(const [id,name,key] of [['cityStop','City map','KeyM'],['rear','Look back','KeyV'],['warp','Catch up','KeyT']]){
      get(id).title=name+' ('+keys.label(key)+')'
    }
  }
  const editor=keyEditor(get('keyControls'),driveKeys,keys,bindings=>{
    saved.keyboard=bindings
    hints()
    save()
  })
  hints()
  const note=document.createElement('p')
  note.className='keyNote'
  note.textContent='Restart pass also looks back on regular roads. Esc pauses. In Classic, the handbrake key brakes on the highway and slides in drift events. Garage and replay shortcuts stay fixed.'
  get('keyControls').append(note)
  const devices=get('controlDevices')
  let selected=false
  function select(id){
    editor.cancel()
    for(const button of devices.children){
      const target=button.getAttribute('aria-controls')
      button.setAttribute('aria-pressed',String(target===id))
      get(target).hidden=target!==id
    }
    get('optionBody').scrollTop=0
  }
  for(const b of devices.children)b.onclick=()=>{
    selected=true
    select(b.getAttribute('aria-controls'))
  }
  get('controlsTab').addEventListener('click',()=>{
    if(!selected&&document.documentElement.classList.contains('gamepad'))select('padControls')
  })
  select(matchMedia('(pointer:coarse)').matches?'touchControls':'keyControls')
  return keys
}
