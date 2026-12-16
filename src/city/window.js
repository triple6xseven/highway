import {size,half} from './atlas.js'

// Row-major toroidal cells. Refresh the candidate list at cell crossings
// only. The caller still applies exact distance and camera plane tests.
export function nearbyCells(width){
  const n=size/width, ids=[]
  let lastX,lastZ,lastRadius
  return (p,range)=>{
    const x=Math.floor((p.x+half)/width),z=Math.floor((p.z+half)/width)
    const r=Math.ceil(range/width+.5)
    if(x===lastX&&z===lastZ&&r===lastRadius)return ids
    lastX=x;lastZ=z;lastRadius=r
    ids.length=0
    const end=Math.min(r+1,n-r)
    for(let j=-r;j<end;j++){
      const row=((z+j)%n+n)%n*n
      for(let i=-r;i<end;i++)ids.push(row+((x+i)%n+n)%n)
    }
    return ids
  }
}
