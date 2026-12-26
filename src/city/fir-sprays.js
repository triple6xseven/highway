import {DataTexture,RGFormat,LinearFilter,LinearMipmapLinearFilter} from 'three'
import {plate} from './art/fir-spray-plate.js'

// A baked plate of hand-shaped, overlapping needle sprays. Expand only on
// PC foliage use: no render-thread rasterizer or asynchronous image pop-in.
// The mipped RG8 texture uses 43,690 GPU bytes, independent of tree count.
export function firSprayAtlas(){
  const raw=atob(plate),ink=new Uint8Array(128*128*2)
  let dst=0
  for(let i=0;i<raw.length;){
    const packet=raw.charCodeAt(i++),repeat=packet>=128
    const end=dst+2*(packet&127),value=repeat?raw.charCodeAt(i++):0
    while(dst<end){
      const v=repeat?value:raw.charCodeAt(i++)
      ink[dst++]=(v>>4)*17;ink[dst++]=(v&15)*17
    }
  }
  const map=new DataTexture(ink,128,128,RGFormat)
  map.name='Fir sprays / coverage and skylight'
  map.generateMipmaps=true;map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}
