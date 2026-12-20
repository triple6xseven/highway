import {elevation} from './atlas.js'

const plum=0x392340,shadow=0x241933,cream=0xffd69f,apricot=0xeaa77a
const rose=0xce6480,teal=0x6ab5ae,metal=0xa77b79
const body=[[-5.98,4.36],[5.98,4.36],[6.3,4.82],[6.3,8.35],
  [5.82,8.86],[-5.82,8.86],[-6.3,8.35],[-6.3,4.82]]

// The Sunset Club's existing entry arch gets a cassette-shaped Art Deco
// marquee. The light material is printed enamel, not an added light node.
export function paintSunsetGate(m,spot,z,y){
  if(spot.id!=='promenade')return false
  const {x}=spot
  const p=(u,v,d)=>[x+u,y+v,z+d]
  const face=(d,l,b,r,t,c,k=0)=>m.quad(p(l,b,d),p(r,b,d),p(r,t,d),p(l,t,d),c,k)
  for(const s of [-1,1]){
    const u=x+s*5.9
    m.box(u,elevation(u,z)-.2,z,.79,4.89,.85,plum,4)
    m.box(u,y+3.69,z,1.52,.68,1.66,metal)
  }
  const edge=(i,d)=>p(...body[i%8],d)
  for(let i=0;i<8;i++)m.quad(edge(i,-.61),edge(i+1,-.61),edge(i+1,.61),edge(i,.61),i===4?cream:metal)
  for(const s of [-1,1]){
    const d=s*.61
    for(let i=0;i<8;i+=2)m.quad(edge(i,d),edge(i+1,d),edge(i+2,d),p(0,6.6,d),apricot,4)
    // Full-scale inlays use broad shapes to stay visible on a phone.
    face(s*.63,-5.62,5.50,5.62,7.99,plum)
    face(s*.636,-5.72,8.23,5.72,8.54,cream,2)
    face(s*.636,-5.37,4.82,5.37,5.20,rose,2)
    face(s*.638,-1.36,5.55,1.36,6.52,teal,2)
    for(const u of [-2.54,2.54]){
      const rim=(i,r,a)=>p(u+r*Math.cos(i*Math.PI/4),6.82+r*Math.sin(i*Math.PI/4),s*a)
      for(let i=0;i<8;i++)m.quad(rim(i,1.15,.694),rim(i+1,1.15,.694),rim(i+1,.89,.643),rim(i,.89,.643),cream)
      for(let i=0;i<8;i+=2)m.quad(rim(i,.89,.645),rim(i+1,.89,.645),rim(i+2,.89,.645),p(u,6.82,s*.645),shadow)
      for(let i=0;i<8;i+=2)m.quad(rim(i,.44,.662),rim(i+1,.38,.662),rim(i+2,.44,.662),p(u,6.82,s*.662),i%4?metal:teal,2)
    }
  }
  return true
}
