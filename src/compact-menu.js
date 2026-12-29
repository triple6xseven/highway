import './compact-menu.css'

// Pure UI preference, not identity, auth or network origin permission. The
// native Capacitor bridge is injected before our web bundle starts.
export const isDirectIOSMenu=(bridge=globalThis.Capacitor)=>
  bridge?.isNativePlatform?.()===true&&bridge?.getPlatform?.()==='ios'

export function installCompactMenu(doc=document,bridge=globalThis.Capacitor){
  if(!isDirectIOSMenu(bridge)||doc.documentElement.classList.contains('directIosMenu'))return
  doc.documentElement.classList.add('directIosMenu')
  function disclosure(target,id,label){
    const node=doc.getElementById(target)
    if(!node||doc.getElementById(id))return
    const details=doc.createElement('details'),summary=doc.createElement('summary')
    details.id=id
    details.className='compactMenuDetails'
    summary.textContent=label
    node.before(details)
    // Keep the original DOM node, option IDs, callbacks, labels and current
    // values. No copied settings or second disclosure/scroll owner.
    details.append(summary,node)
  }
  disclosure('opticsOptions','compactOptics','Camera optics')
  disclosure('stations','compactStations','Radio stations')
  disclosure('worldGhostHelp','compactGhostHelp','How ghosts and sharing work')
}
