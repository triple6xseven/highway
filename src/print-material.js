import * as T from 'three'
import {canvasSheet} from './vinyl.js'
import {fromWire,readDesign,printWire,prints,isPrint} from './vinyl-book.js'

// The editor passes a canvas, a room profile passes a revision. One lazy
// texture per decorated mesh, released on change or model eviction.
export function printMaterial(uniforms,variant){
  let current,stop,owned
  function clear(){
    stop?.()
    stop=undefined
    const map=uniforms.printMap
    if(map.value){
      map.value.dispose()
      // The editor lends its live draft; only revision decodes belong to
      // this material. Release their native 2D store without waiting for GC.
      map.value.image=null
      if(owned){owned.width=owned.height=0;owned=null}
      map.value=null
      uniforms.inked.value=0
    }
    current=undefined
  }
  function bind(canvas,own=false){
    if(!canvas)return
    if(own)owned=canvas
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.flipY=false
    uniforms.printMap.value=map
    uniforms.inked.value=1
  }
  return {
    set(ink){
      if(current===ink){
        if(ink&&typeof ink!=='string')uniforms.printMap.value.needsUpdate=true
        return
      }
      clear()
      current=ink
      if(ink&&typeof ink.getContext==='function')bind(ink)
      else if(isPrint(ink)){
        const layers=readDesign(variant,ink)
        if(layers.length){
          const sheet=canvasSheet(layers)
          if(!prints.records.has(ink))prints.put(ink,printWire(layers,sheet))
          bind(sheet,true)
        }else stop=prints.listen(ink,raw=>bind(fromWire(raw,true),true))
      }
    },
    clear
  }
}
