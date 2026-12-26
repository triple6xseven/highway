import {dialogSession} from './dialog-session.js'
import {collections,motifs,faces,inkColors,typeMark,selaDalaMark,mark,liveries,inkHex,pane,words,canvasSheet,paintSheet,paintLeftCover} from './vinyl.js'
import {saveDesign,readDesign} from './vinyl-book.js'
import {paintOf} from './paint.js'

const get=id=>document.getElementById(id)
const wideMark=id=>[2,4,5,6,9,11,15,21,22,25,selaDalaMark].includes(id)
const clamp=n=>Math.min(1000,Math.max(0,Math.round(n)))
const add=(el,name,run)=>{
  const b=document.createElement('button')
  b.type='button'
  b.textContent=name
  b.onclick=run
  el.append(b)
  return b
}
const select=(buttons,index)=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
function miniature(button){
  const c=document.createElement('canvas')
  c.width=c.height=0
  c.setAttribute('aria-hidden','true')
  button.prepend(c)
  return c
}

// A print session owns a draft, not a second renderer. Rotation and the
// projection use the same car material as the garage and the live road.
export function vinylLab(saved,showroom,preview,refresh){
  let panel,session,variant,tune,draft,cursor,side,stamp,view,prior,frame,dirty,turn,move
  let types,finishes,colors,looks,under,over,stackDirty
  let before,pack=0,showThumbnails,releaseThumbnails
  const by=key=>panel.querySelector('[data-do='+key+']')
  const active=()=>draft[cursor]
  const focus=b=>b?.focus({preventScroll:true})
  const yaw=()=>[-1.95,-1.95,1.19,1.19,Math.PI-.38,-.38][side]
  function pointCamera(){
    showroom.turn=yaw()
    showroom.tilt=side===3?.95:side>3?.12:.048
  }
  function show(next){
    showThumbnails(next)
    view=next
    for(const k of ['art','sets','edit','position'])by(k).hidden=next!==k
    const editing=next==='edit'||next==='position'
    const back=by('cancel')
    back.textContent=editing?'‹':'×'
    back.title=next==='position'?'Back to layer':editing?'Cancel edit':'Close studio without saving'
    back.setAttribute('aria-label',back.title)
    by('back').hidden=next==='edit'||!draft.length
    by('removeAll').hidden=next!=='sets'||!draft.length
    by('message').textContent=''
    by('message').hidden=true
    for(const k of ['stickers','setsButton','editButton']){
      const button=by(k)
      button.setAttribute('aria-pressed',String(({art:'stickers',sets:'setsButton',edit:'editButton',position:'editButton'})[view]===k))
    }
    by('editButton').disabled=!draft.length
    by('editButton').textContent='Layers · '+draft.length
    by('scroll').scrollTop=0
  }
  function schedule(){
    dirty=true
    if(!frame)frame=requestAnimationFrame(redraw)
  }
  function redraw(){
    frame=0
    if(!panel.open)return
    if(dirty){
      if(draft.length>32){
        // While dragging, only the active layer changes. Retain two
        // flattened sheets until selection or stack order changes.
        if(stackDirty){
          under??=canvasSheet()
          over??=canvasSheet()
          paintSheet(under,draft,0,cursor)
          paintSheet(over,draft,cursor+1)
          stackDirty=false
        }
        paintSheet(stamp,draft,cursor,cursor+1,under,over)
      }else paintSheet(stamp,draft)
      preview(variant,tune,draft.length?stamp:undefined)
      dirty=false
    }
    if(!active())return
    const a=active(),[x,y,w,h]=pane(side)
    const board=by('sheet')
    if(board.height!==h||board.width!==w){board.width=w;board.height=h}
    const c=board.getContext('2d')
    c.fillStyle=inkHex(paintOf(tune))
    c.fillRect(0,0,w,h)
    c.drawImage(stamp,x,y,w,h,0,0,w,h)
    // Keep the grab point readable even on white and black paint.
    c.fillStyle='#07092755'
    for(let i=1;i<4;i++){c.fillRect(w*i/4,0,1,h);c.fillRect(0,h*i/4,w,1)}
    c.save()
    c.translate(a[2]*w*.001,a[3]*h*.001)
    for(const color of ['#150a30','#fff']){
      c.lineWidth=(color==='#fff'?2:5)*w/512
      c.strokeStyle=color
      c.beginPath();c.arc(0,0,12*w/512,0,Math.PI*2);c.stroke()
    }
    c.restore()
    by('sizeOut').textContent=a[4]+'%'
    by('angleOut').textContent=a[5]+'°'
    by('place').textContent=Math.round(a[2]/10)+'% · '+Math.round(a[3]/10)+'%'
    for(const [key,i] of [['size',4],['angle',5],['across',2],['down',3]])by(key).value=a[i]
  }
  function updateColor(){
    by('color').value=inkHex(active()[6])
    select(colors,inkColors.indexOf(active()[6]))
  }
  function pick(i,rotate=true){
    stackDirty=true
    if(!draft.length){show('sets');schedule();return}
    cursor=(i+draft.length)%draft.length
    const a=active()
    side=a[1]
    if(rotate)pointCamera()
    show('edit')
    by('ordinal').textContent=(cursor+1)+' / '+draft.length
    by('kind').textContent=motifs[a[0]]
    by('type').hidden=a[0]!==typeMark
    by('dragHint').hidden=!by('type').hidden
    by('type').value=a[7]||''
    by('raise').disabled=cursor===draft.length-1
    by('lower').disabled=cursor===0
    by('prior').disabled=by('next').disabled=draft.length===1
    select(finishes,side)
    updateColor()
    schedule()
  }
  // One rollback point per edit. Returning to a library keeps its scroll
  // position and any layers that were already there before the edit.
  function remember(from=view,button=document.activeElement){
    before={from:from==='art'?'art':'sets',button,scroll:by('scroll').scrollTop,
      cursor,side,layers:draft.map(a=>a.slice())}
  }
  function cancel(){
    if(view==='position'){pick(cursor,false);focus(by('place'));return}
    if(view!=='edit'){session.close();return}
    if(before){
      const {from,button,scroll}=before
      draft=before.layers
      cursor=before.cursor
      side=before.side
      before=null
      stackDirty=true
      show(from)
      by('scroll').scrollTop=scroll
      focus(button?.offsetWidth?button:from==='art'?types[0]:looks[0])
      schedule()
    }else show('sets')
  }
  function append(i){
    remember()
    const type=i===typeMark
    const long=wideMark(i)
    const layer=[i,side,side===3?164:500,side<3?610:500,long?52:side>=4?19:14,side===3?90:0,inkColors[0]]
    if(type)layer.push('AFTERGLOW')
    draft.push(layer)
    pick(draft.length-1)
    focus(by('copy'))
  }
  function reorder(delta){
    const i=cursor+delta
    if(i<0||i>=draft.length)return
    const a=active()
    draft[cursor]=draft[i]
    draft[i]=a
    pick(i,false)
  }
  function apply(){
    try{
      // The final keyboard/IME update can reach the field before the last
      // input event. Commit that native value before encoding the design.
      commitText()
      if(frame){cancelAnimationFrame(frame);redraw()}
      const id=saveDesign(variant,draft,stamp)
      if(id)tune.ink=id
      else delete tune.ink
    }catch{
      by('message').hidden=false
      by('message').textContent='Could not save this design. Check device storage.'
      return
    }
    session.close()
  }
  function commitText(){
    if(!panel?.open||view!=='edit'||active()?.[0]!==typeMark)return
    const text=by('type'),value=words(text.value)
    if(text.value!==value)text.value=value
    if(active()[7]!==value){active()[7]=value;schedule()}
  }
  function clearTextViewport(){
    if(!panel?.hasAttribute('data-text-keyboard'))return
    delete panel.dataset.textKeyboard
    panel.style.removeProperty('--ink-visible-top')
    panel.style.removeProperty('--ink-visible-height')
  }
  function fitTextViewport(){
    const visual=window.visualViewport
    if(!panel?.open||!visual||Math.abs(visual.scale-1)>.01||window.innerHeight-visual.height<48){
      clearTextViewport()
      return
    }
    const editing=document.activeElement===by('type')
    // Keep an already-short layout until the keyboard actually retracts.
    // Moving Apply between pointerdown and its click could eat that action.
    if(!editing&&!panel.hasAttribute('data-text-keyboard'))return
    // Preserve user-requested pinch zoom and native text selection; never
    // change the viewport meta tag or page scale. Only the editor reflows.
    panel.dataset.textKeyboard=''
    panel.style.setProperty('--ink-visible-top',visual.offsetTop+'px')
    panel.style.setProperty('--ink-visible-height',visual.height+'px')
    if(!editing)return
    const scroll=by('scroll'),bounds=scroll.getBoundingClientRect(),entry=by('type').getBoundingClientRect()
    const scale=Number(document.documentElement.dataset.interfaceSize)/100||1
    if(entry.bottom>bounds.bottom)scroll.scrollTop+=(entry.bottom-bounds.bottom)/scale
    else if(entry.top<bounds.top)scroll.scrollTop-=(bounds.top-entry.top)/scale
  }
  function build(){
    panel=document.createElement('dialog')
    panel.id='vinylLab'
    panel.setAttribute('aria-label','Vinyl studio')
    panel.innerHTML=`
      <section>
        <header><button type="button" aria-label="Cancel edits" data-do="cancel" autofocus>×</button>
          <strong>Vinyl <i>Studio</i></strong><button class="primary" data-do="save">Apply</button></header>
        <div class="inkBar"><button data-do="setsButton">Looks</button><button data-do="stickers">+ Sticker</button><button data-do="text">+ Text</button><button data-do="editButton">Layers</button></div>
        <div data-do="scroll">
          <div data-do="sets">
            <div class="inkBar collections" data-do="packs" role="group" aria-label="Look collections"></div>
            <div class="inkHint">Preview a look · Apply to save</div>
            <div class="inkTiles" data-do="looks"></div>
            <button data-do="removeAll">Clear all layers</button>
          </div>
          <div data-do="art"></div>
          <div data-do="edit">
            <div class="inkLine">
              <button data-do="prior" aria-label="Previous layer"><svg aria-hidden="true"><use href="#i-next"/></svg></button>
              <span><b data-do="kind"></b><small data-do="ordinal"></small></span>
              <button data-do="next" aria-label="Next layer"><svg aria-hidden="true"><use href="#i-next"/></svg></button>
              <button data-do="lower" aria-label="Move layer down" title="Move down"><svg aria-hidden="true"><use href="#i-next"/></svg></button>
              <button data-do="raise" aria-label="Move layer up" title="Move up"><svg aria-hidden="true"><use href="#i-next"/></svg></button>
              <button data-do="copy">Copy</button>
              <button data-do="delete" aria-label="Delete layer">×</button>
            </div>
            <div data-do="faces"></div>
            <canvas width="512" height="128" data-do="sheet" aria-label="Drag to place the selected layer"></canvas>
            <div class="inkPosition"><span data-do="dragHint">Drag above to place</span><input data-do="type" aria-label="Decal text" type="text" maxlength="24" autocomplete="off" spellcheck="false" enterkeyhint="done"><button data-do="place" title="Adjust coordinates"></button></div>
            <div class="inkSwatches"><div data-do="colors"></div><input data-do="color" type="color" aria-label="Custom decal color"></div>
            <div class="inkAdjust">
              <label>Size <output data-do="sizeOut"></output><input data-do="size" type="range" min="2" max="160"></label>
              <label>Angle <output data-do="angleOut"></output><input data-do="angle" type="range" min="-180" max="180"></label>
            </div>
          </div>
          <div data-do="position">
            <div class="inkHint">Fine placement · % of print area</div>
            <label>Horizontal<input data-do="across" type="range" min="0" max="1000" step="5"></label>
            <label>Vertical<input data-do="down" type="range" min="0" max="1000" step="5"></label>
            <button data-do="center">Centre layer</button>
          </div>
          <button data-do="back">Back to layer</button>
        </div>
        <span data-do="message" role="status" hidden></span>
      </section>
      <div class="orbit"><button data-do="left" aria-label="Turn left"><svg aria-hidden="true"><use href="#i-next"/></svg></button><span>Drag car to rotate</span><button data-do="right" aria-label="Turn right"><svg aria-hidden="true"><use href="#i-next"/></svg></button></div>`
    document.body.append(panel)
    by('cancel').onclick=cancel
    by('save').onclick=apply
    by('back').onclick=by('editButton').onclick=()=>{
      if(view!=='position'&&view!=='edit')remember()
      pick(cursor,false)
    }
    by('setsButton').onclick=()=>{show('sets');focus(looks[0])}
    by('stickers').onclick=()=>{show('art');focus(types[0])}
    by('text').onclick=()=>append(typeMark)
    by('removeAll').onclick=()=>{draft=[];cursor=side=0;show('sets');schedule()}
    by('prior').onclick=()=>pick(cursor-1)
    by('next').onclick=()=>pick(cursor+1)
    by('lower').onclick=()=>reorder(-1)
    by('raise').onclick=()=>reorder(1)
    by('place').onclick=()=>{show('position');focus(by('across'))}
    by('center').onclick=()=>{active()[2]=active()[3]=500;pick(cursor)}
    by('delete').onclick=()=>{draft.splice(cursor,1);pick(Math.min(cursor,draft.length-1))}
    by('copy').onclick=()=>{
      const b=active().slice()
      b[2]+=b[2]<870?64:-64
      draft.splice(cursor+1,0,b)
      pick(cursor+1,false)
    }
    const text=by('type'),viewport=window.visualViewport
    text.oninput=text.oncompositionend=text.onchange=e=>{
      if(!e.isComposing)commitText()
    }
    text.onfocus=fitTextViewport
    text.onblur=()=>{commitText();fitTextViewport()}
    viewport?.addEventListener('resize',fitTextViewport)
    viewport?.addEventListener('scroll',fitTextViewport)
    by('color').oninput=e=>{
      active()[6]=parseInt(e.target.value.slice(1),16)
      updateColor();schedule()
    }
    colors=inkColors.map((color,i)=>{
      const b=add(by('colors'),'',()=>{active()[6]=color;updateColor();schedule()})
      b.setAttribute('aria-label',['Pearl','Ink','Rose','Tangerine','Solar','Mint','Cobalt','Iris'][i])
      b.style.setProperty('--swatch',inkHex(color))
      return b
    })
    for(const [key,i] of [['size',4],['angle',5],['across',2],['down',3]]){
      by(key).oninput=e=>{active()[i]=e.target.valueAsNumber;schedule()}
    }
    finishes=faces.map((word,i)=>add(by('faces'),word,()=>{
      const a=active()
      if(a[1]!==i){
        if(i===3){a[2]=166;a[3]=500;a[5]=90}
        else if(a[1]===3){a[2]=500;a[3]=i<3?610:500;a[5]=0}
        a[1]=i
      }
      pick(cursor)
    }))
    const paintStickers=[]
    types=motifs.map((name,i)=>{
      if(i===typeMark)return null
      const b=add(by('art'),name,()=>append(i))
      const canvas=miniature(b)
      paintStickers.push(()=>{
        canvas.width=108;canvas.height=62
        const c=canvas.getContext('2d')
        c.translate(54,31)
        const scale=wideMark(i)?.95:.57
        c.scale(scale,scale);mark(c,i,inkColors[[0,5,2,4][i%4]])
      })
      return b
    }).filter(Boolean)
    // Render only the selected six covers. All collections share the same
    // scratch atlas and card canvases, including on low-memory phones.
    const perPage=liveries.length/collections.length
    const sheet=document.createElement('canvas')
    const packs=collections.map((name,i)=>add(by('packs'),name,()=>browse(i)))
    looks=Array.from({length:perPage},(_,i)=>{
      const b=add(by('looks'),' ',()=>{
        remember('sets',b)
        const look=liveries[pack*perPage+i]
        draft=look.layers.map(a=>a.slice())
        pick(draft.findIndex(layer=>layer[1]===0))
        focus(by('next'))
      })
      miniature(b)
      return b
    })
    function browse(i){
      pack=i
      select(packs,i)
      // Cards sample only the first side pane. Keep their pixels, not a
      // full 512-square atlas for the lifetime of the hidden editor.
      sheet.width=512;sheet.height=128
      looks.forEach((b,j)=>{
        const look=liveries[i*perPage+j]
        b.lastChild.textContent=look.name
        b.style.setProperty('--tag',inkHex(look.colors[0]))
        paintLeftCover(sheet,look.layers)
        const tile=b.firstChild
        if(!tile.width){tile.width=288;tile.height=72}
        const c=tile.getContext('2d')
        c.clearRect(0,0,288,72)
        c.drawImage(sheet,0,0,512,128,0,0,288,72)
      })
      sheet.width=sheet.height=0
    }
    // Gallery pixels belong to the open studio, not to the subsequent ride.
    // Materialize a shelf only when it is actually shown. Keep it warm for
    // switching tabs in one visit; restore the selected pack on the next visit.
    showThumbnails=next=>{
      if(next==='sets'&&!looks[0].firstChild.width)browse(pack)
      if(next==='art'&&!types[0].firstChild.width)for(const draw of paintStickers)draw()
    }
    releaseThumbnails=()=>{
      for(const buttons of [looks,types])for(const button of buttons){
        const c=button.firstChild
        if(c.width)c.width=c.height=0
      }
    }
    gestures()
    panel.onkeydown=e=>{
      e.stopPropagation()
      if(e.key==='Enter'&&e.target===by('type')&&!e.isComposing&&e.keyCode!==229){e.preventDefault();e.target.blur()}
    }
    panel.oncancel=e=>{e.preventDefault();cancel()}
    session=dialogSession(panel,reopening=>{
      clearTextViewport()
      if(frame)cancelAnimationFrame(frame)
      frame=move=turn=null
      // Preview borrowers are detached by refresh below; closing the draft
      // permanently ends ownership of these otherwise native backing stores.
      for(const canvas of [stamp,under,over,by('sheet')])if(canvas)canvas.width=canvas.height=0
      releaseThumbnails()
      before=draft=tune=stamp=under=over=null
      Object.assign(showroom,prior)
      get('garage').classList.remove('printing')
      refresh()
      if(!reopening)focus(get('garageVinyl'))
    })
  }
  function gestures(){
    const board=by('sheet')
    function place(e){
      if(move!==e.pointerId||!active())return
      const box=board.getBoundingClientRect()
      active()[2]=clamp((e.clientX-box.left)*1000/box.width)
      active()[3]=clamp((e.clientY-box.top)*1000/box.height)
      schedule()
    }
    board.onpointerdown=e=>{
      if(move!=null)return
      e.preventDefault()
      board.setPointerCapture(e.pointerId)
      move=e.pointerId
      place(e)
    }
    board.onpointermove=place
    board.onlostpointercapture=()=>{move=null}
    by('left').onclick=()=>{showroom.turn-=.55}
    by('right').onclick=()=>{showroom.turn+=.55}
    panel.onpointerdown=e=>{
      if(turn||e.target!==panel)return
      panel.setPointerCapture(e.pointerId)
      showroom.dragging=true
      showroom.turn=showroom.angle
      turn={id:e.pointerId,x:e.clientX,angle:showroom.angle}
    }
    panel.onpointermove=e=>{if(turn?.id===e.pointerId)showroom.turn=turn.angle+(e.clientX-turn.x)*.011}
    const stopTurn=e=>{
      if(!e||turn?.id===e.pointerId){turn=null;showroom.dragging=false}
    }
    panel.onlostpointercapture=panel.onpointerup=panel.onpointercancel=stopTurn
    window.addEventListener('blur',()=>stopTurn())
  }
  return ()=>{
    if(!panel)build()
    if(!session.begin())return
    variant=saved.variant
    tune=saved.tunes[variant]
    prior={...showroom,dragging:false}
    draft=readDesign(variant,tune.ink)
    cursor=side=0
    stamp=canvasSheet()
    get('garage').classList.add('printing')
    panel.showModal()
    showroom.body=true
    pointCamera()
    if(draft.length){remember('sets',looks[0]);pick(draft.length-1)}
    else show('sets')
  }
}
