// Six sightlines on the eastern boulevards. Select the roof by its quadrant,
// not its generated serial; only ordinary tower roofs can support a crown.
// This replaces the existing six floating bars on these tiles, not a new LOD
// or a second object pass. Nothing changes the collision or stunt-roof plan.
const plots=new Map([
  ['420,-660',[2, 1,-1]], ['420,-420',[2,-1, 1]], ['660,-420',[2,-1, 1]],
  ['420,-180',[5,-1, 1]], ['660,-60', [5, 1, 1]], ['660,180', [5,-1,-1]]
])
const sailGlass=[0x246177,0x428eaa,0x274a77,0x31516c]
const rim=[[1,0],[.7071,.7071],[0,1],[-.7071,.7071],[-1,0],[-.7071,-.7071],[0,-1],[.7071,-.7071]]

// A tilted, eight-panel radio dish. The broad asymmetric lip reads as a
// crescent from the road; the little amber feed stays a solid, not a light.
function receiver(m,b,turn){
  const {x,z,top:t,w,d,h}=b
  const y=t+Math.max(14,5+.19*h)
  m.box(x,t,z,.18*w,y-t+1.2,.19*d,0x443352,4)
  const point=([a,b],r)=>[x+w*.43*r*a,y+w*.16*r*r+turn*d*.26*r*b,z+d*.38*r*b]
  for(let i=0;i<8;i++){
    const a=rim[i],b=rim[(i+1)%8]
    m.quad(point(a,.18),point(a,1),point(b,1),point(b,.18),
      i<4?0xdd759c:0x935666,4)
  }
  m.box(x,y+.9,z,.045*w,w*.27,.045*d,0x51384b,4)
  m.box(x,y+.9+w*.27,z,.115*w,.8,.125*d,0xffc478,2)
}

// Two oblique cuts in each glass lantern tilt its crest, while the central
// notch leaves actual sky between the sails. Faces are solid, not transparent.
function sails(m,b,turn){
  const {x,z,top:t,w,d,h}=b
  for(const s of [-1,1]){
    const tall=(14+Math.min(16,.16*h))*(s===turn?1:.73)
    const p=(u,v,r)=>[x+s*u*w,t+r*tall,z+v*d*turn]
    const base=[p(.17,-.35,0),p(.41,-.27,0),p(.44,.32,0),p(.26,.39,0)]
    const tip=[p(.30,-.34,.83),p(.44,-.30,1),p(.45,.06,.65),p(.39,.17,.48)]
    for(let i=0;i<4;i++){
      const n=(i+1)%4
      m.quad(base[i],base[n],tip[n],tip[i],sailGlass[i],4)
    }
    m.quad(tip[0],tip[1],tip[2],tip[3],0x83dedc,2)
  }
}

export function paintSkylineCrown(mesh,tile,zone){
  const plot=plots.get(tile.x+','+tile.z)
  if(!plot||plot[0]!==zone)return false
  const [,east,south]=plot
  const tower=tile.solids.find(b=>b.kind==='tower'&&(b.x-tile.x)*east>0&&(b.z-tile.z)*south>0)
  if(!tower)return false
  if(zone===2)receiver(mesh,tower,south)
  else sails(mesh,tower,east)
  return true
}
