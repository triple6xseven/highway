// Distances, headings (right is positive), and tangents of the Switchback course.
// Each pair is joined by a cubic easing curve. Its derivative is the curvature
// used by the tyres, the track mesh and the turn indicators.
const bends=[
  [0,0],[32,0],[120,.76],[244,-.70],[349,.56],[430,-.13],
  [510,-.86],[647,.85],[703,.77],[826,-.68],[885,.04],[984,.82],
  [1130,-.92],[1180,-.92],[1285,.33],[1345,-.4],[1460,.88],
  [1604,-.78],[1680,0]
]
export const courseLength=bends.at(-1)[0]
function section(s){
  let i=1
  while(bends[i][0]<s)i++
  return i
}
export function curvatureAt(distance){
  const s=((distance%courseLength)+courseLength)%courseLength
  const i=section(s)
  const [a,start]=bends[i-1],[b,end]=bends[i]
  const t=(s-a)/(b-a)
  return (end-start)*6*t*(1-t)/(b-a)
}
export function headingAt(distance){
  const s=((distance%courseLength)+courseLength)%courseLength
  const i=section(s)
  const [a,start]=bends[i-1],[b,end]=bends[i]
  const t=(s-a)/(b-a)
  return start+(end-start)*t*t*(3-2*t)
}

// Integrate in the frame of the car's tangent. Subtracting headings keeps
// the ribbon centred and lets even a very long session use small coordinates.
export function driftRibbon(template,n,rows){
  const vertices=template.slice()
  const lateral=new Float32Array(rows*4)
  const origin=16
  let station=0, angle=0, direction=1
  function update(s,course,rear=false){
    direction=rear?-1:1
    station=s
    angle=headingAt(s)
    for(const sign of [-1,1]){
      let x=0,z=0
      for(let row=origin;row>=0&&row<rows;row+=sign){
        const d=(row-origin)*2*direction
        if(d){
          const mid=headingAt(s+d-sign*direction)-angle
          x+=2*sign*direction*Math.sin(mid)
          z-=2*sign*direction*Math.cos(mid)
        }
        const phi=headingAt(s+d)-angle
        const c=Math.cos(phi),a=Math.sin(phi)
        lateral[4*row]=x
        lateral[4*row+1]=z
        lateral[4*row+2]=c
        lateral[4*row+3]=a
        for(let i=5*row*n;i<5*(row+1)*n;i+=5){
          vertices[i]=x+c*vertices[i+3]
          vertices[i+1]=vertices[i+4]
          vertices[i+2]=z+a*vertices[i+3]
        }
      }
    }
  }
  function at(d,x,out){
    const row=origin+d*direction*.5
    const a=Math.max(0,Math.min(rows-2,Math.floor(row)))
    const i=4*a,t=row-a
    const c=lateral[i+2]+t*(lateral[i+6]-lateral[i+2])
    const b=lateral[i+3]+t*(lateral[i+7]-lateral[i+3])
    return out.set(lateral[i]+t*(lateral[i+4]-lateral[i])+x*c,0,
      lateral[i+1]+t*(lateral[i+5]-lateral[i+1])+x*b)
  }
  return {vertices,update,at,yaw:d=>angle-headingAt(station+d)}
}
