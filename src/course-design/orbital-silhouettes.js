// Fixed in the route's world space. These separate facilities have no lane
// surface or connection to the playable deck: moving against the fixed Earth
// and passing behind the nearby gantries is what establishes a second scale.
const sites=[
  [300,-180,44,.28,'garden'],
  [900,180,51,-.40,'sail'],
  [1550,-180,36,.57,'dish'],
  [2150,180,41,-.49,'freight']
]
const ink=0x32304e,slate=0x574e72,steel=0x79779a,shell=0xb3a3b6,
  foil=0x8c719c,peach=0xeaa496,rose=0xc58ca3,teal=0x75acba
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
export function orbitalSilhouettes(sampler){
  const pos=[],profile=[],anchors=[],indices=[]
  for(const [s,x,height,yaw,kind] of sites){
    const c=sampler.point(s,x,{}),base=sampler.point(s,0,{})
    c.y=base.y+height // independent, level installations, not banked scenery
    const cs=Math.cos(yaw),sn=Math.sin(yaw)
    function face(rgb,...corners){
      const start=pos.length/3
      for(const [X,Y,Z] of corners){
        pos.push(c.x+X*cs+Z*sn,c.y+Y,c.z-X*sn+Z*cs)
        profile.push(rgb>>16,(rgb>>8)&255,(rgb&255)+6)
        anchors.push(c.x,c.y,c.z)
      }
      for(let j=1;j<corners.length-1;j++)indices.push(start,start+j,start+j+1)
    }
    // A diamond-section hull with real front, belly, broadside and tip.
    function hull(a,b,w,h,tint){
      const p=mix(a,b,.41),dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz)||1
      const ring=[[p[0],p[1]+h,p[2]],[p[0]+w*dz/d,p[1],p[2]-w*dx/d],
        [p[0],p[1]-.65*h,p[2]],[p[0]-w*dz/d,p[1],p[2]+w*dx/d]]
      const sides=[tint,slate,ink,steel]
      for(let i=0;i<4;i++){const j=(i+1)%4;face(sides[i],a,ring[j],ring[i]);face(sides[(i+3)%4],ring[i],ring[j],b)}
    }
    if(kind==='garden'){
      // An interrupted, inclined ring of habitat bays, not another gate
      // along the roadway. Sunlit crowns and cool inside faces give it mass.
      const centre=[0,-2,0],at=(t,r,d)=>[r*Math.cos(t),centre[1]+.90*r*Math.sin(t),.28*r*Math.sin(t)+d]
      for(const [lo,hi,n] of [[-.23,1.64,6],[1.76,3.98,7],[4.15,5.50,4]]){
        for(let i=0;i<n;i++){
          const a=lo+(hi-lo)*i/n,b=lo+(hi-lo)*(i+1)/n
          face(i%3===1?rose:shell,at(a,32,1.8),at(b,32,1.8),at(b,27,1.8),at(a,27,1.8))
          face(i%3===1?steel:slate,at(a,32,1.8),at(a,32,-2.8),at(b,32,-2.8),at(b,32,1.8))
          face(ink,at(a,27,1.8),at(b,27,1.8),at(b,27,-2.8),at(a,27,-2.8))
        }
      }
      for(const t of [.43,2.38,4.52])face(steel,at(t-.044,27,0),at(t+.044,27,0),[4,-1,1],[-2,-3,1])
      hull([-5,-1,-13],[9,0,18],6,5,peach)
    }else if(kind==='sail'){
      // A schooner with two folded collectors. Their triangular lit faces
      // read from the side too; neither wing resembles a flat road segment.
      hull([-32,-6,9],[26,1,-12],7,7,shell)
      for(const k of [-1,1]){
        const root=[k*3,0,0],a=[k*30,14,-3],tip=[k*46,29,2],b=[k*15,18,11]
        face(foil,root,a,tip);face(k<0?rose:teal,root,tip,b)
        face(slate,root,b,[k*8,6,14]);face(peach,a,tip,[tip[0],tip[1]-.85,tip[2]-.65],[a[0],a[1]-.85,a[2]-.65])
      }
    }else if(kind==='dish'){
      // A real concave aperture tilted onto a tripod with a feed at focus.
      const dish=(t,r,z)=>[.94*r*Math.cos(t)-.27*z,4+.76*r*Math.sin(t)+.59*z,.27*r*Math.cos(t)-.60*r*Math.sin(t)+.79*z]
      const n=10,hub=dish(0,0,-8),feed=dish(0,0,16)
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n
        face(i%3===1?shell:steel,hub,dish(a,27,0),dish(b,27,0))
        face(i<5?rose:slate,dish(a,27,0),dish(a,26,-2.7),dish(b,26,-2.7),dish(b,27,0))
        if(i%3===0)face(teal,dish(a-.031,26,0),dish(a+.031,26,0),feed)
      }
      hull([-21,-22,-9],[16,-18,12],6,5,slate)
      for(const k of [-1,1])face(steel,[k*15,-18,0],[k*10,-19,3],hub)
    }else{
      // Two displaced freight modules and an amber tug. The bright tops and
      // violet undersides slant *across* the course, not toward a false exit.
      for(const [a,b,w,h,c] of [[[-36,0,-8],[13,4,0],9,8,shell],
        [[-14,4,14],[32,5,21],6,5,rose],[[13,13,-4],[33,14,-1],5,4,peach]]){
        hull(a,b,w,h,c)
      }
    }
  }
  return {pos,profile,anchors,indices}
}
