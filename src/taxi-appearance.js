// Fixed fleet enamel belongs to the taxi, not the selected body paint.
// All the shapes are emitted into the body batch; the roof lamp needs no
// separate emissive material, texture, shadow, or light source.
const glyphs=[
  [[0,1,1,1],[.5,0,.5,1]],                   // T
  [[0,0,.5,1],[.5,1,1,0],[.22,.42,.78,.42]], // A
  [[0,0,1,1],[0,1,1,0]],                   // X
  [[.5,0,.5,1],[.08,0,.92,0],[.08,1,.92,1]]  // I
]

export function taxiDoors(p,sign,belt,roof,shoulder,trim,carbon,silver){
  const ivory=trim(0xf8e8cb),ink=trim(0x171323)
  const point=(z,y)=>[sign*(shoulder(z)[0]+.018),y,z]
  const bottom=belt-.244
  for(let i=0;i<11;i++)for(let row=0;row<2;row++){
    const a=-.88+i*.16,b=a+.16,n=bottom+row*.085,t=n+.085
    p.quad((i+row)%2?ivory:ink,point(a,n),point(b,n),point(b,t),point(a,t))
  }
  // The B-pillar and two recessed handles distinguish the four-door shell
  // from a sports coupe, without increasing the outline around its wheels.
  const pillar=(x,y,z)=>[sign*x,y,z]
  p.quad(carbon,pillar(.833,belt+.042,.142),pillar(.833,belt+.042,.219),
    pillar(.755,roof-.076,.190),pillar(.755,roof-.076,.124))
  for(const z of [-.40,.63]){
    const x=shoulder(z)[0]
    p.box(carbon,sign*(x+.010),belt-.047,z,.023,.032,.180)
    p.box(silver,sign*(x+.021),belt-.044,z,.013,.012,.124)
  }
}

export function taxiRoof(p,roof,trim,carbon){
  const amber=trim(0xffb837),enamel=trim(0xffe6a2),edge=trim(0xec8d24,.23),ink=trim(0x211425)
  const y=roof,z=.30,lo=.060,hi=.281
  p.box(carbon,0,y+.031,z,.819,.054,.343)
  const face=(s,x,t,d=0)=>[s*x,y+t,z+s*(.196-(t-lo)*.263+d)]
  for(const s of [-1,1]){
    p.quad(amber,face(s,-.467,lo),face(s,.467,lo),face(s,.399,hi),face(s,-.399,hi))
    p.quad(enamel,face(s,-.373,.088,.001),face(s,.373,.088,.001),
      face(s,.344,.248,.001),face(s,-.344,.248,.001))
    p.quad(edge,face(-s,-.467,lo),face(s,.467,lo),face(s,.399,hi),face(-s,-.399,hi))
    for(const [i,strokes] of glyphs.entries())for(const [a,b,c,d] of strokes){
      const offset=-.264+i*.145,x=offset+a*.108,h=.107+b*.122,X=offset+c*.108,H=.107+d*.122
      const scale=.0105/Math.hypot(X-x,H-h),dx=(X-x)*scale,dy=(H-h)*scale
      p.quad(ink,face(s,x-dx-dy,h-dy+dx,.003),face(s,X+dx-dy,H+dy+dx,.003),
        face(s,X+dx+dy,H+dy-dx,.003),face(s,x-dx+dy,h-dy-dx,.003))
    }
  }
  p.quad(enamel,face(1,-.399,hi),face(1,.399,hi),face(-1,-.399,hi),face(-1,.399,hi))
  p.quad(edge,face(1,-.467,lo),face(1,.467,lo),face(-1,-.467,lo),face(-1,.467,lo))
}
