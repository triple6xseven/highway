// Ceramic, not signage or new geometry for the car to hit. These plates
// sit millimetres off the six existing load-bearing pier faces.
const stone=0x30405e,pearl=0xb7d8d1,glaze=0x353654
const brass=0xe0b57c,apricot=0xf5c4a4,rose=0xda8aa3
const tau=Math.PI*2

function frame(rect,west){
  rect(-5.84,-4.32,5.84,4.32,west?stone:glaze)
  const trim=west?brass:rose
  rect(-5.81,-4.28,-5.43,4.22,trim,2,1)
  rect(5.43,-4.28,5.81,4.22,trim,2,1)
  rect(-5.41,-4.28,5.41,-3.91,trim,2,1)
  rect(-5.41,3.91,5.41,4.22,trim,2,1)
}

function armillary(m,p){
  const at=(i,r)=>{const a=i*tau/10;return p(4.01*r*Math.cos(a),3.41*r*Math.sin(a),1)}
  for(let i=0;i<10;i++)m.quad(at(i,.88),at(i+1,.88),at(i+1,1),at(i,1),i<5?apricot:brass,2)
  m.quad(p(-3.55,-.77,2),p(3.55,.62,2),p(3.55,.92,2),p(-3.55,-.47,2),0x6da9a5,2)
  m.quad(p(-2.01,2.1,2),p(2.19,-2.14,2),p(2.51,-2.14,2),p(-1.69,2.1,2),0x6da9a5,2)
  m.quad(p(-.85,0,3),p(0,-1.34,3),p(.85,0,3),p(0,1.34,3),0xffe6bc,2)
  for(const s of [-1,1])m.quad(p(s*4.8,-.52,1),p(s*5.22,0,1),p(s*4.8,.52,1),p(s*4.38,0,1),pearl,4)
}

function tidalFan(m,p){
  const at=(i,r)=>{const a=i*Math.PI/8;return p(4.6*r*Math.cos(a),-2.67+5.88*r*Math.sin(a),1)}
  for(let i=0;i<8;i++){
    const shade=i===3||i===4?0xb9cdd2:i%2?0xa77b9d:0x7d89a8
    m.quad(at(i,.15),at(i+1,.15),at(i+1,.9),at(i,.9),shade,4)
    m.quad(at(i,.92),at(i+1,.92),at(i+1,1),at(i,1),i%2?apricot:rose,2)
  }
  m.quad(p(-.75,-2.71,2),p(0,-3.51,2),p(.75,-2.71,2),p(0,-1.57,2),0xffdfca,2)
}

export function paintDrownedPierInlays(mesh,b){
  const {x,y,z,top:t,w,d}=b,west=x<0,span=t-y-8
  const v=y+8+span*.49,sy=Math.min(1,span/12)
  for(const facing of [-1,1]){
    const p=(u,h,layer=0)=>[x+u,v+h*sy,z+facing*(d*.5+.018+.009*layer)]
    const rect=(l,b,r,t,c,k=4,n=0)=>mesh.quad(p(l,b,n),p(r,b,n),p(r,t,n),p(l,t,n),c,k)
    frame(rect,west)
    if(west)armillary(mesh,p)
    else tidalFan(mesh,p)
  }
  // The driver passes a repeated, recessed-scale enamel ribbon on the
  // inward face. No bulky ribs protrude into the original clear roadway.
  const f=Math.sign(Math.sign(x)*120-x)
  const p=(u,h,layer=0)=>[x+f*(w*.5+.018+.009*layer),v+h*sy,z+u]
  const rect=(l,b,r,t,c,k=4,n=0)=>mesh.quad(p(l,b,n),p(r,b,n),p(r,t,n),p(l,t,n),c,k)
  rect(-25.8,-2.59,25.8,2.59,west?stone:glaze)
  rect(-25.8,-2.59,25.8,-2.37,west?brass:rose,2,1)
  rect(-25.8,2.37,25.8,2.59,west?brass:rose,2,1)
  for(const at of [-20,-10,0,10,20]){
    mesh.quad(p(at-3.54,-1.59,1),p(at-2.91,-1.59,1),p(at+2.94,1.59,1),p(at+2.31,1.59,1),west?0x779799:0x9a83a4,4)
    mesh.quad(p(at-.74,0,3),p(at,-1.08,3),p(at+.74,0,3),p(at,1.08,3),west?brass:pearl,2)
    mesh.quad(p(at-2.04,-.29,2),p(at+2.04,-.29,2),p(at+2.04,.29,2),p(at-2.04,.29,2),west?pearl:rose,2)
  }
}
