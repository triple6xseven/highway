// Body slip and wheel speed can remain high through flight or a roof slide.
// Effects require a grounded tyre; this never changes chassis or scored slip.
export function tyreContactFX(p){
  if(p.airborne||p.airY>.14||p.prototype>1)return false
  const d=p.dynamics
  if(Number.isFinite(d?.frontLoad)&&Number.isFinite(d.rearLoad))
    return d.frontLoad>0||d.rearLoad>0
  // Peers and pose replays don't transmit contact forces. A visibly inverted
  // chassis still must not print tyre tracks below its roof.
  return (!p.tumbleRoll&&!p.tumblePitch)||Math.cos(p.tumbleRoll||0)*Math.cos(p.tumblePitch||0)>.33
}
