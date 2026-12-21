import {shareCityBake} from './immutable-bake.js'
import * as T from 'three'
import {hash} from './atlas.js'

// One small, periodic field. Distances to two wave fronts give a thin
// caustic ridge and a broad glow. Project it in the same world coordinates
// on the buildings, car paint, vegetation and road.
const n=192
const tidePixels=shareCityBake(function* (){
  const m=8
  const pixels=new Uint8Array(n*n*4)
  const mask=m-1,stride=m*3
  const xs=new Float64Array(n*stride),zs=new Float64Array(n*stride)
  const first=new Uint8Array(n)
  const centers=[]
  for(let i=0;i<m*m;i++)centers.push([.06+.88*hash(i*79+1),.06+.88*hash(i*29+95)])
  // Keep the first yield before sampling, then the original 12-row slices.
  yield
  // Opposite rows use the same x separations; opposite columns use the
  // same z separations. Reuse each squared term without rounding it early.
  for(let sample=0;sample<n;sample++){
    const p=sample*m/n,start=Math.floor(p)-1
    first[sample]=start&mask
    for(let j=0;j<m;j++)for(let k=0;k<3;k++){
      const cell=start+k,ring=cell&mask,idx=sample*stride+j*3+k
      xs[idx]=(cell+centers[j*m+ring][0]-p)**2
      zs[idx]=(cell+centers[ring*m+j][1]-p)**2
    }
  }
  for(let z=0;z<n;z++){
    if(z&&z%12===0)yield
    const zStart=first[z],zi=z*stride
    for(let x=0;x<n;x++){
      const xStart=first[x],xi=x*stride
      let nearest=9,next=10
      for(let j=0;j<3;j++){
        const row=xi+((zStart+j)&mask)*3
        for(let i=0;i<3;i++){
          const d=xs[row+i]+zs[zi+((xStart+i)&mask)*3+j]
          if(d<nearest){next=nearest;nearest=d}
          else if(d<next)next=d
        }
      }
      const d=Math.sqrt(next)-Math.sqrt(nearest),k=(x+z*n)*4
      pixels[k]=255*Math.exp(-d*18)
      pixels[k+1]=255*Math.exp(-d*4)
      pixels[k+2]=240*Math.min(1,nearest*1.67)
      pixels[k+3]=255
    }
  }
  return pixels
})

export function* tideField(){
  const pixels=yield* tidePixels()
  const map=new T.DataTexture(pixels,n,n,T.RGBAFormat)
  map.wrapT=map.wrapS=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

export const ocean=`
  uniform float abyss,tideTime;
  uniform sampler2D tideMap;
  // 45 m and 30 m both divide the circumference. Crossing the map seam
  // therefore keeps wave illumination continuous.
  vec3 waterPattern(vec2 point){
    vec2 current=vec2(.007,-.009)*tideTime;
    vec2 st=point/45.;
    vec2 move=.019*vec2(sin(st.y*12.56637+1.23*tideTime),cos(st.x*12.56637+tideTime));
    vec3 wide=texture2D(tideMap,point.yx/30.+move-current).rgb;
    vec3 fine=texture2D(tideMap,st+current+.041*wide.gb-move.yx).rgb;
    return fine*(.73+.43*wide.g)+wide*.36;
  }
  float filteredSun(vec3 world){
    vec3 wave=waterPattern(world.xz-world.y*vec2(.52,-.22));
    return (.85*wave.r+.34*wave.g)*(.41+.44*wave.b);
  }
`
