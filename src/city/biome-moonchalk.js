import {elevation} from './atlas.js'

// Dry travertine pans between the x720 avenue and Orrery Court. The
// eroded chalk is layered low rather than built as another raised arch;
// the existing picnic square and its pedestrian paths stay uncovered.
const rim=[
  [-.96,-.44],[-.66,-.83],[-.22,-.98],[.21,-.91],[.67,-.78],[.95,-.43],
  [1,.08],[.78,.42],[.4,.77],[-.14,1],[-.58,.81],[-.90,.43]
]
const chalk=0xe5dfcf,bleached=0xd7d4ce,lavender=0xa79bb7,sediment=0x8c849b
const mineral=0x75b3ab,shallow=0x4b9b9f,aquifer=0x275f77
// Radius, height at the near lip, rise toward the raised far bank, colour,
// and existing facade mode. A broad top ledge exposes the rock strata.
const terraces=[
  [1,.035,0,0,0],[.94,.085,.20,sediment,0],[.82,.13,.61,bleached,4],
  [.75,.16,.63,lavender,0],[.65,.255,1.10,chalk,4],[.57,.268,1.15,bleached,0],
  [.49,.215,0,mineral,0],[.42,.208,0,shallow,7]
]
const pans=[
  [1,.032,0,0,0],[.84,.113,.39,lavender,0],[.68,.190,.41,chalk,4],
  [.56,.156,0,mineral,0],[.47,.150,0,shallow,7]
]

function pool(mesh,x,z,rx,rz,main=false,mirror=1){
  const rings=main?terraces:pans
  const n=main?rim.length:8
  const point=(i,[radius,low,raised])=>{
    const [u,v]=rim[Math.floor(i*rim.length/n)%rim.length]
    const X=x+mirror*rx*u*radius,Z=z+rz*v*radius
    const bank=Math.max(0,Math.min(1,.43+.62*u-.14*v))
    return [X,elevation(X,Z)+low+raised*bank,Z]
  }
  const face=(a,b,c,d,ink,mode)=>{
    if(mirror>0)mesh.quad(a,b,c,d,ink,mode)
    else mesh.quad(d,c,b,a,ink,mode)
  }
  for(let r=1;r<rings.length;r++){
    const inner=rings[r],outer=rings[r-1],ink=inner[3],mode=inner[4]
    for(let i=0;i<n;i++)face(point(i,outer),point(i,inner),point(i+1,inner),point(i+1,outer),ink,mode)
  }
  const surface=rings.at(-1),center=[x,elevation(x,z)+surface[1],z]
  for(let i=0;i<n;i+=2)
    face(point(i+2,surface),point(i+1,surface),point(i,surface),center,i%4?aquifer:0x326c7f,7)
}

// West of the avenue the basin is dry: exposed strata and wind-deposited
// reeds. The first cut follows the gap between the old spires. The two
// short beds on the next block respect its existing crosswise promenade.
const cut=[
  [688.4,646.2,6.2,.06],[689.1,650.2,12.5,.82],[688,655.8,12.9,1.28],
  [686.8,662.7,12.0,1.40],[689.2,668.4,11.3,1.05],[692.2,675.2,6.4,.08]
]
const garden=[
  [[687.2,762.1,4.5,.06],[688,764.1,10.2,.61],[692,771.1,8.0,.76],[693,774.25,6,.06]],
  [[685,785.5,5,.06],[686,787.7,8,.66],[688,792.2,12.7,.83],[691,797,7,.07]]
]
const chalkCut=[
  [-1,0,0,0],[-.89,.38,lavender,0],[-.76,.94,chalk,4],[-.49,.96,bleached,4],
  [-.36,.74,sediment,0],[-.14,.72,chalk,4],[-.02,.52,lavender,0],
  [.24,.49,bleached,4],[.38,.29,sediment,0],[.71,.19,bleached,0],[1,0,lavender,0]
]
const chalkBed=[
  [-1,0,0,0],[-.64,.42,lavender,0],[-.24,.90,chalk,4],
  [.08,.95,bleached,4],[.47,.38,mineral,0],[1,0,sediment,0]
]
function layer(mesh,sections,profile){
  const at=([x,z,w,high],[off,h])=>{
    const X=x+w*off
    return [X,elevation(X,z)+.032+high*h,z]
  }
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i]
    for(let j=1;j<profile.length;j++){
      const left=profile[j-1],right=profile[j]
      mesh.quad(at(a,left),at(b,left),at(b,right),at(a,right),right[2],right[3])
    }
  }
}
function reed(mesh,x,z,side,h){
  const y=elevation(x,z)+.026,tip=[x+side*.37,y+h,z-.21]
  // Two folded faces, not a billboard. Dry green against the chalk.
  mesh.quad([x-.12,y,z],[x+.11,y,z],tip,[tip[0]-.028,tip[1]-.06,tip[2]],0x557c70)
  mesh.quad([x+.11,y,z],[x+.05,y,z+.20],[tip[0]+.021,tip[1]-.042,tip[2]+.057],tip,0x829e77)
}

export function paintMoonchalk(mesh,tile){
  const {x,z}=tile
  if(x===780&&z===780){
    pool(mesh,753,776,13,22,true)
    pool(mesh,751,811,9,10)
    // A flat overflow seam joins the two outline silhouettes, but follows
    // the ground without pretending to be a new tyre surface.
    const a=(x,z)=>[x,elevation(x,z)+.041,z]
    mesh.quad(a(749.0,796.7),a(747.4,803.7),a(749.0,804.1),a(750.7,797.3),bleached)
    mesh.quad(a(750.7,797.3),a(749.0,804.1),a(750.0,804.4),a(751.7,797.9),mineral)
  }else if(x===780&&z===660)pool(mesh,752,685,15,14)
  else if(x===660){
    if(z===660)layer(mesh,cut,chalkCut)
    else if(z===780){
      for(const bed of garden)layer(mesh,bed,chalkBed)
      for(const [x,z,side,h] of [[692,766,-1,.88],[694,769,1,.75],[687,768,-1,1.02],
        [693,791,1,.85],[696,792,-1,.67],[687,793,1,.94]])reed(mesh,x,z,side,h)
    }else if(z===900)pool(mesh,691,872,15,13,false,-1)
  }
}
