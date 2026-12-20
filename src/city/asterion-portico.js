// Asterion's first Temple Drift approach gets a pair of solid-looking
// porticoes instead of the repeated Olympic shafts. The existing column
// solids remain the only contact surfaces, and the roofs cantilever away
// from the lane. Each portico goes into its column's existing city tile.
const stone=0xe6b786,lit=0xffdbac,shade=0x9a6f68,plinth=0x664257
const bronze=0x876044,copper=0x567169,patina=0x3e555a,soffit=0x39263a
const sides=[-1,1]
const stations=[[-1.85,10.48,11.58,2.52],[.5,10.38,11.70,3.55],
  [5.1,10.22,11.31,3.78],[10.45,11.07,12.12,3.02]]

export function asterionPortico(m,b){
  const {x,y,z,area,kind,w,d}=b
  if(area!==3||kind!=='column'||z!==161||Math.abs(x+480)!==22)return false
  const out=Math.sign(x+480)
  const p=(u,v,t)=>[x+out*u,y+v,z+t]
  const box=(u,v,t,w,h,d,c,mode=0)=>m.box(x+out*u,y+v,z+t,w,h,d,c,mode)
  // The bevelled travertine mast has the same foot and height as the old
  // solid. Recessed chevrons on the faces are closed stone, not new paths.
  box(0,0,0,w,.49,d,plinth,4)
  box(0,.49,0,w-.07,.42,d-.07,lit,4)
  const ring=[[-1,-.72],[-.72,-1],[.72,-1],[1,-.72],[1,.72],[.72,1],[-.72,1],[-1,.72]]
  const shape=(i,r,v)=>p(r*ring[i][0],v,r*ring[i][1])
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    m.quad(shape(i,1.51,.91),shape(j,1.51,.91),shape(j,1.34,12.6),shape(i,1.34,12.6),i%2?stone:shade,4)
    m.quad(shape(i,1.34,12.6),shape(j,1.34,12.6),shape(j,1.54,13.3),shape(i,1.54,13.3),lit,4)
  }
  box(0,13.29,0,w,.41,d,stone,4)
  box(0,13.70,0,w-.16,.30,d-.16,bronze)
  for(const s of sides){
    const face=p(0,2,s*1.52)
    // Two broad facets, inset visually instead of a fine emissive line.
    m.quad(face,p(-.82,5.25,s*1.456),p(0,8.48,s*1.41),p(-.34,5.25,s*1.456),shade,4)
    m.quad(face,p(.82,5.25,s*1.456),p(0,8.48,s*1.41),p(.34,5.25,s*1.456),lit,4)
  }
  // The copper roof shell deliberately thins at the rising outer edge.
  // Side fascia, roof planes and soffit close the profile around the ribs.
  const edge=(a,s,upper)=>p(a[0],a[upper?2:1],s*a[3])
  const ridge=a=>p(a[0],a[2]+.57,0)
  for(let i=0;i<stations.length-1;i++){
    const a=stations[i],b=stations[i+1]
    for(const s of sides){
      m.quad(edge(a,s,false),edge(b,s,false),edge(b,s,true),edge(a,s,true),i===1?bronze:plinth)
      m.quad(edge(a,s,true),edge(b,s,true),ridge(b),ridge(a),i===1?patina:copper)
    }
    m.quad(edge(a,-1,false),edge(b,-1,false),edge(b,1,false),edge(a,1,false),soffit)
  }
  for(const a of [stations[0],stations.at(-1)]){
    m.quad(edge(a,-1,false),edge(a,1,false),edge(a,1,true),edge(a,-1,true),bronze)
    m.quad(edge(a,-1,true),edge(a,1,true),ridge(a),ridge(a),copper)
  }
  // Two ochre braces catch the light; there is no support in the verge or
  // the carriageway. Their lower attachments terminate on the stone mast.
  for(const s of sides){
    const a=p(1.13,8.14,s*.86),b=p(1.18,9.21,s*.86)
    const c=p(6.88,10.87,s*1.93),d=p(4.21,10.63,s*1.55)
    const shift=v=>[v[0],v[1],v[2]+s*.38]
    m.quad(a,b,d,c,bronze)
    m.quad(shift(a),shift(b),shift(d),shift(c),plinth)
    m.quad(a,c,shift(c),shift(a),soffit)
    m.quad(b,d,shift(d),shift(b),stone)
    m.quad(d,c,shift(c),shift(d),shade)
  }
  // The oversize bronze sun facets sit on the south/north fascias, broad
  // enough to read as one mark at driving distance without shimmer.
  for(const s of sides){
    const a=p(2.82,11.43,s*3.688),b=p(3.92,10.9,s*3.743)
    const c=p(2.82,10.44,s*3.688),d=p(1.72,10.91,s*3.633)
    const heart=p(2.82,10.92,s*3.78)
    m.quad(a,b,heart,heart,lit)
    m.quad(b,c,heart,heart,bronze)
    m.quad(c,d,heart,heart,shade)
    m.quad(d,a,heart,heart,stone)
  }
  return true
}
