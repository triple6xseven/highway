import {dialogSession} from './dialog-session.js'
import {paintOf,swatch,validCoat,nearestPaint} from './paint.js'

export function paintPicker(saved,preview,refresh){
  const open=document.getElementById('mixPaint')
  const panel=document.createElement('dialog')
  panel.id='paintStudio'
  panel.setAttribute('aria-labelledby','paintTitle')
  panel.innerHTML=`
    <div class="paintHead"><i></i><b id="paintTitle">Custom paint</b>
      <button id="leavePaint" type="button" aria-label="Close custom paint" autofocus>×</button>
      <input id="paintCode" aria-label="Paint hex code" autocomplete="off" autocapitalize="characters" maxlength="7" spellcheck="false">
    </div>
    ${['Red','Green','Blue'].map(ch=>'<label>'+ch+'<input type="range" min="0" max="255" step="1"><output></output></label>').join('')}
    <div class="paintActions"><button type="button">Cancel</button><button type="button" class="primary">Apply</button></div>`
  document.body.append(panel)
  const buttons=panel.querySelectorAll('.paintActions button'),code=panel.querySelector('#paintCode')
  const channels=[...panel.querySelectorAll('[type=range]')]
  let color=0,tune=null
  function display(editing=false){
    panel.style.setProperty('--ink',swatch(color))
    if(!editing)code.value=swatch(color)
    buttons[1].disabled=false
    code.removeAttribute('aria-invalid')
    for(let i=0;i<3;i++){
      const input=channels[i],shift=16-8*i,mask=255<<shift
      input.value=color>>shift&255
      input.nextElementSibling.textContent=input.value
      input.style.setProperty('--low',swatch(color&~mask))
      input.style.setProperty('--high',swatch(color|mask))
    }
    preview(color)
  }
  for(const slider of channels)slider.oninput=()=>{
    color=(+channels[0].value<<16)|(+channels[1].value<<8)|+channels[2].value
    display()
  }
  code.oninput=()=>{
    if(!/^#?[\da-f]{6}$/i.test(code.value)){
      code.setAttribute('aria-invalid','true')
      buttons[1].disabled=true
      return
    }
    color=parseInt(code.value.replace('#',''),16)
    display(true)
  }
  open.onclick=()=>{
    if(!session.begin())return
    tune=saved.tunes[saved.variant]
    color=paintOf(tune)
    display()
    document.getElementById('garage').classList.add('mixing')
    panel.showModal()
    panel.scrollTop=0
  }
  panel.onkeydown=event=>{
    event.stopPropagation()
    if(event.key==='Enter'&&event.target===code)buttons[1].click()
  }
  const session=dialogSession(panel,reopening=>{
    document.getElementById('garage').classList.remove('mixing')
    tune=null
    refresh()
    if(!reopening)open.focus({preventScroll:true})
  })
  panel.querySelector('#leavePaint').onclick=buttons[0].onclick=()=>session.close()
  panel.onclick=e=>{
    if(e.target!==panel)return
    const box=panel.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)session.close()
  }
  buttons[1].onclick=()=>{
    if(tune&&validCoat(color)){
      tune.coat=color
      tune.paint=nearestPaint(color)
    }
    session.close()
  }
  return tune=>{
    open.setAttribute('aria-pressed',String(validCoat(tune.coat)))
    open.style.setProperty('--ink',swatch(paintOf(tune)))
    open.title='Custom paint · '+swatch(paintOf(tune))
  }
}
