// Road samples are stored at the same precision used by the scenery builder.
// Group them in world space so both arms of a hairpin are still considered.
const radius=15,cell=16
export function roofClearance(samples){
  const grid=new Map()
  for(let i=0;i<samples.length;i+=3){
    const x=Math.floor(samples[i]/cell),z=Math.floor(samples[i+2]/cell)
    let row=grid.get(x)
    if(!row){row=new Map();grid.set(x,row)}
    let bucket=row.get(z)
    if(!bucket){bucket=[];row.set(z,bucket)}
    bucket.push(i)
  }
  return function clearRoof(origin){
    const {x,y,z}=origin
    const x0=Math.floor((x-radius)/cell),x1=Math.floor((x+radius)/cell)
    const z0=Math.floor((z-radius)/cell),z1=Math.floor((z+radius)/cell)
    let limit=Infinity
    for(let gx=x0;gx<=x1;gx++){
      const row=grid.get(gx)
      if(!row)continue
      for(let gz=z0;gz<=z1;gz++){
        const bucket=row.get(gz)
        if(!bucket)continue
        for(let j=0;j<bucket.length;j++){
          const i=bucket[j],dx=samples[i]-x,dz=samples[i+2]-z
          if(dx*dx+dz*dz<radius*radius)limit=Math.min(limit,samples[i+1]-y-4)
        }
      }
    }
    return limit
  }
}
