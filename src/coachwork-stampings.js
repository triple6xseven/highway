// Blender's indexed half-body panels in millimetres. Normals already have the same
// precision as Panels' GPU buffer. No scene nodes, materials or work per frame.
import stamps from './coachwork-stampings.json' with {type:'json'}
export const hasStampings=name=>Object.hasOwn(stamps,name)
export const stampCoachwork=(p,name,finishes)=>stampHalfMesh(p,stamps[name],finishes)
export function stampHalfMesh(p,packed,finishes){
  // Keep the shipped atlas as text; only decode the selected model while building its shared mesh.
  const bytes=atob(packed),words=new Int16Array(bytes.length/2)
  for(let j=0;j<words.length;j++)words[j]=bytes.charCodeAt(2*j)|(bytes.charCodeAt(2*j+1)<<8)
  let cursor=5
  const stream=j=>{const a=cursor;cursor+=words[j];return words.subarray(a,cursor)}
  const v=stream(0),n=stream(1),r=stream(2),k=stream(3),i=stream(4)
  for(const s of [-1,1]){
    const first=p.count
    let at=0
    for(let j=0;j<r.length;j+=2){
      const size=r[j+1]
      p.strip(finishes[r[j]],size)
      for(let q=0;q<size;q++){
        const vi=k[at++]*3,ni=k[at++]*3
        p.vertex(s*v[vi]/1000,v[vi+1]/1000,v[vi+2]/1000,
          s*n[ni]/32767,n[ni+1]/32767,n[ni+2]/32767)
      }
    }
    for(let t=0;t<i.length;t+=3)
      p.triangle(first+i[t],first+i[t+(s===1?1:2)],first+i[t+(s===1?2:1)])
  }
}
