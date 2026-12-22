// Two working parts of the station seen in passing. No new materials, lights
// or moving actors: the artist's geometry joins its owning static 120 m tile.
const hull=0xc593af,under=0x343150,glass=0x40567c,mint=0x83dbc7
const metal=0x555770,shadow=0x292a46,copper=0xc27e76,coral=0xe99597

export function paintOrbitalTransit(station,edge,{foot,beam,linear,p,q,fan,face}){
  if(station===812){
    // A parked observation tram in a cradle below the approach sightline.
    // The full-length dark glazed belt is the skin itself, not a row of
    // coplanar decals. The pink nose narrows into the exposed rail.
    const x=-edge-11,y=2.15
    for(const z of [-8,8]){
      const root=foot(-edge-1.6,-1.05,z)
      beam(root,[x,-2.35,z],.62,under,metal,false)
      beam(foot(-edge-1.6,-2.73,z+1.6),[x,-2.35,z],.36,shadow,copper,false)
      beam([x,-2.35,z],[x,y-1.15,z],.80,metal,under,false)
    }
    beam([x,-2.36,-18.7],[x,-2.36,17.4],.50,metal,copper)
    const shape=[[-.69,-1.22],[-1,-.77],[-1,.13],[-.83,1.04],[-.55,1.45],
      [.55,1.45],[.83,1.04],[1,.13],[1,-.77],[.69,-1.22]]
    const paint=[under,hull,glass,mint,hull,mint,glass,hull,under,under]
    const rows=[[-13.8,.47,-.28],[-10.4,.95,0],[-7.6,1,0],[6.8,1,0],[10.5,.9,0],[12.2,.36,-.18]]
    for(let i=0;i<shape.length;i++){
      const side=[shape[i],shape[(i+1)%shape.length]]
      const row=([z,k,dy],c)=>side.map(([u,v])=>p([x+2.55*u*k,y+v*k+dy,z],c,.95+.09*v))
      let a=row(rows[0],paint[i])
      for(let j=1;j<rows.length;j++){
        const b=row(rows[j],paint[i])
        q(a[0],a[1],b[1],b[0]);a=b
      }
    }
    for(const j of [0,rows.length-1]){
      const [z,k,dy]=rows[j]
      fan(shape.map(([u,v])=>p([x+2.55*u*k,y+v*k+dy,z],v>0?glass:copper)))
    }
    // Mullions only on the two straight middle windows. Stand them flush
    // with the inclined skin, not on the surface of an invisible box.
    for(const k of [-1,1])for(const z of [-4.7,.1,4.7])
      face([x+k*2.58,y+.13,z-.13],[x+k*2.58,y+.13,z+.13],
        [x+k*2.15,y+1.04,z+.13],[x+k*2.15,y+1.04,z-.13],metal)
  }else if(station===1808){
    // The return-side cargo derrick faces away from the lane. A long tapered
    // jib, backstay, counterweight and closed lifting yoke read as one tool,
    // with the world and Earth still visible through its open triangular frame.
    const x=edge+6.6,pivot=[x+.75,6.65,-.35],tip=[x+16.9,10.8,2.0]
    for(const z of [-3.1,3.8]){
      beam(foot(edge+1.4,-1.1,z),[x,-1.75,z],.69,under,metal,false)
      linear([x,-1.75,z],pivot,1.02,.52,metal,copper,false)
    }
    beam([x,-1.75,-3.22],[x,-1.75,4.1],.81,shadow,metal,false)
    const peak=[x+2.28,10.72,-.38],tail=[x-2.18,7.90,-1.15]
    linear(tail,tip,.88,.40,copper,coral)
    beam(pivot,peak,.49,metal,hull,false)
    beam(peak,tip,.29,shadow,mint,false)
    beam(peak,tail,.32,under,metal,false)
    linear([tail[0],7.35,tail[2]],[tail[0],8.51,tail[2]],1.72,1.57,under,metal)
    // Paired tethers terminate at the yoke. No billboard, dangling point
    // light, or extra update work for the cable.
    for(const d of [-1,1])
      beam([tip[0]-.2,tip[1],tip[2]],[tip[0]-.3,3.25,tip[2]+d*1.15],.16,metal,mint,false)
    beam([tip[0]-.30,3.25,tip[2]-1.27],[tip[0]-.30,3.25,tip[2]+1.27],.32,copper,coral)
  }
}
