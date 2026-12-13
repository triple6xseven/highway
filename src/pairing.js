import './pairing.css'

// The room owns the connection. This screen only handles the two local
// exchanges, including the case where a camera prompt outlives the room.
export function pairing(container,peer,host,cancel){
  let active=true,stopCamera,offer='',step=1,busy=false
  const get=id=>container.querySelector('#'+id)
  const qr=()=>import('./qr.js')
  const noun=host?'reply':'room'
  container.classList.add('pairing')
  container.innerHTML=`
    <div class="pair-top">
      <button id="pairBack"><svg><use href="#i-next"/></svg>Back</button>
      <span>${host?'Host':'Guest'} <b id="pairStep"></b><i></i><i></i></span>
    </div>
    <div class="pair-layout">
      <div class="pair-preview">
        <canvas id="pairQR" hidden></canvas>
        <video id="pairFeed" playsinline muted hidden></video>
        <div id="pairArt" aria-hidden="true">
          <svg viewBox="0 0 120 120">
            <g transform="rotate(-12 60 60)">
              <rect x="34" y="16" width="52" height="88" rx="9"/>
              <path d="M53 22h14M55 97h10"/>
              <path d="M43 52a24 24 0 0 1 34 0M49 59a16 16 0 0 1 22 0M55 66a7 7 0 0 1 10 0" />
              <circle cx="60" cy="73" r="1.5" fill="currentColor"/>
            </g>
          </svg>
        </div>
        <span class="pair-guide" aria-hidden="true"></span>
      </div>
      <div class="pair-content">
        <h2 id="pairTitle" aria-live="polite"></h2>
        <p id="pairInfo"></p>
        <div id="pairSend" hidden>
          <div class="pair-row">
            <input id="shareCode" aria-label="My connection code" readonly>
            <button id="copyCode">Copy</button>
          </div>
          <button class="primary" id="readAnswer" ${host?'':'hidden'}>Read reply<svg><use href="#i-next"/></svg></button>
          <div id="pairWaiting" ${host?'hidden':''}>Waiting for host</div>
        </div>
        <div id="pairReceive" hidden>
          <div class="pair-row">
            <button class="primary" id="scanCode"><svg><use href="#i-camera"/></svg><span>Scan QR</span></button>
            <button id="photoCode">Photo</button>
            <input id="pairFile" type="file" accept="image/*" hidden>
          </div>
          <div class="pair-row">
            <input id="pairCode" type="text" placeholder="Paste ${noun} code" aria-label="Paste ${noun} code" maxlength="2800" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="off" enterkeyhint="go">
            <button id="applyCode">Use code</button>
          </div>
          <button id="pairReshow" ${host?'':'hidden'}>Show my room code</button>
        </div>
        <div id="pairStatus" role="status"></div>
      </div>
    </div>`

  const field=get('pairCode'),share=get('shareCode'),file=get('pairFile')
  const video=get('pairFeed'),canvas=get('pairQR'),scan=get('scanCode')
  function status(message='',error=false){
    get('pairStatus').textContent=message
    get('pairStatus').classList.toggle('pair-error',error)
  }
  function stop(){
    stopCamera?.()
    stopCamera=null
    video.hidden=true
    scan.querySelector('span').textContent='Scan QR'
    container.classList.remove('pair-live')
  }
  function show(stage,title,info){
    stop()
    step++
    status()
    container.dataset.stage=stage
    const second=(stage==='show'?!host:host) && stage!=='loading'
    container.classList.toggle('pair-second',second)
    get('pairStep').textContent=second?'02 / 02':'01 / 02'
    get('pairTitle').textContent=title
    get('pairInfo').textContent=info
    get('pairSend').hidden=stage!=='show'
    get('pairReceive').hidden=stage!=='read'
    canvas.hidden=true
    get('pairArt').hidden=false
    container.closest('.panel')?.scrollTo(0,0)
  }
  function read(){
    // Load the reader before the scan gesture, without requesting camera access.
    qr().catch(()=>{})
    show('read',host?'Read their reply':'Read the room code',host?
      'Scan the reply on the other phone. You can also use a screenshot or paste the reply below.':
      'Scan the QR on the host phone, choose a screenshot or paste the code below.')
  }
  async function display(code){
    show('show',host?'Show this code':'Show your reply',host?
      'On the other phone, tap Join room and scan this QR. Continue when a reply appears.':
      'On the host phone, tap Read reply and scan this QR. Keep both games open.')
    const current=step
    share.value=code
    canvas.setAttribute('aria-label',host?'Room QR code':'Reply QR code')
    try{
      const {paintQR}=await qr()
      if(!active||current!==step)return
      await paintQR(canvas,code)
      if(!active||current!==step)return
      canvas.hidden=false
      get('pairArt').hidden=true
    }catch{
      if(active&&current===step)status('QR unavailable. Copy and share the text code instead.',true)
    }
  }
  function lock(value){
    busy=value
    for(const button of get('pairReceive').querySelectorAll('button'))button.disabled=value
    field.readOnly=value
  }
  async function apply(code){
    if(!active||busy)return
    stop()
    if(!code.trim()){field.focus();status('Paste the '+noun+' code first.',true);return}
    field.blur()
    lock(true)
    status(host?'Connecting…':'Preparing your reply…')
    try{
      if(host){
        await peer.accept(code.trim())
        if(active)show('link','Connecting…','Keep both games open and stay on the same network.')
      }else{
        const answer=await peer.answer(code.trim())
        if(active)display(answer)
      }
    }catch(error){
      if(active){lock(false);status(error.message||'Try scanning again.',true)}
    }
  }
  scan.onclick=async()=>{
    if(stopCamera){stop();status();return}
    const current=step
    status('Opening camera…')
    lock(true)
    try{
      const {scanQR}=await qr()
      if(!active||current!==step)return
      if(document.hidden){status();return}
      video.hidden=false
      container.classList.add('pair-live')
      scan.querySelector('span').textContent='Stop'
      status('Fit the QR inside the frame. Images stay on this phone.')
      stopCamera=scanQR(video,apply,message=>{stop();status(message,true)})
    }catch{
      if(!active||current!==step)return
      stop()
      status('Camera unavailable. Paste a code instead.',true)
    }finally{if(active&&current===step)lock(false)}
  }
  get('photoCode').onclick=()=>{stop();status();file.click()}
  file.onchange=async()=>{
    const photo=file.files[0]
    file.value=''
    if(!photo||!active)return
    lock(true)
    status('Reading photo…')
    try{
      const {readQRFile}=await qr()
      if(!active)return
      const code=await readQRFile(photo)
      if(active){lock(false);apply(code)}
    }catch(error){
      if(active){lock(false);status(error.message,true)}
    }
  }
  get('copyCode').onclick=async()=>{
    const current=step
    try{
      await navigator.clipboard.writeText(share.value)
      if(active&&current===step)status('Code copied.')
    }catch{
      if(!active||current!==step)return
      share.focus()
      share.select()
      share.setSelectionRange(0,share.value.length)
      status('Hold the selected code and choose Copy.')
    }
  }
  share.onclick=()=>share.select()
  field.onfocus=()=>{stop();status()}
  field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply(field.value)}}
  get('applyCode').onclick=()=>apply(field.value)
  get('readAnswer').onclick=read
  get('pairReshow').onclick=()=>display(offer)
  get('pairBack').onclick=()=>cancel()
  if(host){
    show('loading','Creating room…','Stay on the same Wi-Fi or hotspot on both phones.')
    peer.offer().then(code=>{if(active){offer=code;display(code)}}).catch(error=>{
      if(active)show('loading','Room unavailable',error.message||'Go back and try again.')
    })
  }else read()
  return ()=>{
    active=false
    stop()
    field.value=share.value=''
    container.classList.remove('pairing','pair-live','pair-second')
    delete container.dataset.stage
    container.replaceChildren()
  }
}
