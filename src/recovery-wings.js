// A successful manual recover owns this short HUD cue. No update loop, world
// objects, delayed animation frames or hidden SVG are installed at startup.
let retire
export function clearRecoveryWings(){retire?.()}

// Painted on an integer grid; the negative spaces between the three pinions
// stay readable at phone size. Mirror the art, not the unfolding movement.
const feather=`<path fill="#392657" d="M1 1h2v2h3v2h4v1h6v1h6V6h5v1h3v2h2v3h1v4h2v7h-5v-2h-4v-2h-2v2h-5v-1h-3v-2h-3v-2h4v-1h-3v1H9v-1H6v-2H4v-2h5v-1H6V9H4V7H2V5H1z"/>
<path fill="#93a6e3" d="M2 3h2v2h4v2h6v1h8V7h5v1h2v2h2v3h1v5h2v3h-3v-2h-4v-2h-3v-2h-4v-1h-4v-2h-6v-1H7V9H5V7H3zM6 12h6v1h5v1h3v2h-4v-1h-5v-1H8v-1H6zM15 17h6v-1h2v1h3v2h-3v1h-4v-1h-2v-1h-2z"/>
<path fill="#7ef5e1" d="M3 4h3v2h5v1h6v1h5V7h4v2h-4v1h-8V9H9V8H6V7H4zM10 12h6v1h5v2h-4v-1h-5v-1h-2zM19 17h4v1h3v1h-5v-1h-2zM25 10h3v1h2v3h1v3h-2v-3h-2v-2h-2z"/>
<path fill="#f3f6e5" d="M2 2h2v2h3v1h3v1h6v1h5v1h-7V7H9V6H6V5H4V4H2zM22 7h5v1h2v2h-3V9h-4z"/>`

export function showRecoveryWings(hud,radio,reduced=false,worldCue=false){
  const doc=hud?.ownerDocument
  if(!doc||hud.hidden||doc.hidden||retire)return false
  const win=doc.defaultView,node=doc.createElement('span')
  node.className='recovery-wings'
  node.setAttribute('aria-hidden','true')
  if(reduced)node.dataset.still=''
  // In exterior views the car owns the world-space visual. Keep the existing one-shot
  // sound/lifecycle gate but don't paint the angel a second time in the middle of the HUD.
  if(worldCue)node.hidden=true
  else node.innerHTML=`<svg viewBox="0 0 84 26" shape-rendering="crispEdges" focusable="false"><g class="recovery-feathers">${feather}</g><g transform="translate(84 0) scale(-1 1)"><g class="recovery-feathers">${feather}</g></g><path fill="#57405f" d="M38 5h8v1h3v4h-3v1h-8v-1h-3V6h3z"/><path fill="#ffda91" d="M38 5h8v1h2v2h-2v1h-8V8h-2V6h2zm1 1v2h6V6z" fill-rule="evenodd"/><path fill="#fff5c3" d="M39 5h5v1h-5z"/></svg>`
  hud.append(node)
  const stop=radio?.recoveryChime()
  const clear=()=>{
    if(retire!==clear)return
    retire=null
    win.clearTimeout(timer)
    doc.removeEventListener('visibilitychange',visibility)
    win.removeEventListener('pagehide',clear)
    node.remove()
    stop?.()
  }
  const visibility=()=>{if(doc.hidden)clear()}
  const timer=win.setTimeout(clear,640)
  retire=clear
  doc.addEventListener('visibilitychange',visibility)
  win.addEventListener('pagehide',clear)
  return true
}
