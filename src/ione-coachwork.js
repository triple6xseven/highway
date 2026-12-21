// Ione's turbine plumbing is static coachwork. All faces go into the existing
// paint batch; no textures, scene nodes or per-frame work are involved.
export function ioneCooling(p,s,widthAt,deckAt,{paint,black,carbon,steel,trim}){
  const titanium=trim(0x899aa7,.39)
  // Low forward mouth, tall throat ahead of the rear axle. The inlet grows
  // out of the side skin, keeping the surrounding door in the owner's paint.
  const side=(z,y,depth)=>[s*(widthAt(z)+depth),y,z]
  const throat=[
    [-.18,.342,.385,.011],[-.04,.316,.428,.02],[.32,.293,.516,.051],
    [.63,.282,.606,.066],[.83,.298,.641,.058],[.933,.329,.606,.021]
  ]
  const duct=throat.map(([z,b,t,d])=>[
    side(z,b-.020,-.006),side(z,b,d),side(z,b+.024,d+.004),
    side(z,b+.047,.009),side(z,t-.038,.011),side(z,t-.018,d+.004),
    side(z,t,d),side(z,t+.013,-.009)
  ])
  p.sweep(duct,[paint(.65),paint(1.09,.60),steel,black,carbon,paint(1.08,.64),paint(.86)])
  for(const end of [0,duct.length-1]){
    const r=duct[end]
    // Return the vertical cheeks back to the throat; no see-through end.
    p.quad(carbon,r[2],r[3],r[4],r[5])
  }
  // Two short, swept splitters meet the aft jamb. Broad gaps keep the
  // aperture legible as a duct rather than another strip of side decals.
  for(const t of [.34,.64]){
    const vanes=throat.slice(2).map(([z,b,h,d],i)=>{
      const y=b+(h-b)*t,front=i===0
      return [side(z,y-.013,.012),side(z,y,d+.006),
        side(z,y+(front?.006:.014),d+.007),side(z,y+.023,.012)]
    })
    p.sweep(vanes,[carbon,titanium,steel])
  }
  // A pair of tapering louvre banks, fitted to the sloping engine cover
  // instead of level boxes buried under the high point of its wheel arches.
  const lid=(x,z,lift)=>[s*x,deckAt(z)+lift,z]
  const bank=[[1.27,.101,.379],[1.365,.078,.426],[1.77,.074,.467],
    [1.961,.091,.456],[2.074,.133,.398]]
  p.sweep(bank.map(([z,a,b])=>[lid(a-.019,z,.036),lid(a,z,.046),
    lid(b,z,.046),lid(b+.020,z,.036)]),[steel,carbon,steel])
  for(let i=0;i<6;i++){
    const z=1.332+i*.128,inner=i===0?.104:.094,outer=.396+.043*Math.sin(i*Math.PI/6)
    // Each blade has a raised leading edge, a broad dark top and a true
    // shadow wall at its trailing edge. The thin shoulder catches skylight.
    p.sweep([inner,outer].map(x=>[lid(x,z,.049),lid(x,z+.028,.075),
      lid(x,z+.067,.075),lid(x,z+.073,.068),lid(x,z+.073,.047)]),
      [steel,paint(.64,.53),titanium,black])
  }
}

export function ioneTail(p,s,{black,carbon,steel,trim}){
  const titanium=trim(0x899aa7,.39)
  // Three converging diffuser fences, outside the two exhaust mouths.
  // Their sloped trailing edge follows the upsweep without lowering the car.
  for(const x of [.105,.265,.417]){
    const vane=[[1.97,.118,.145],[2.12,.121,.159],[2.258,.139,.208],[2.282,.184,.242]]
      .map(([z,low,top])=>{
        const offset=x*(.85+.15*(z-1.97)/.312)
        return [[s*(offset-.009),top,z],[s*(offset-.009),low,z],
          [s*(offset+.009),low,z],[s*(offset+.009),top,z]]
      })
    p.sweep(vane,[carbon,steel,carbon])
    p.quad(steel,...vane.at(-1))
  }
  // Each chamfered bezel is a real open nozzle: outer barrel, lit rim,
  // inward-facing bore and a dark recessed cap. The stock nitro anchor
  // (.590,.214,2.299) remains just outside its centre.
  const outline=[[-1,-.38],[-.75,-1],[.70,-1],[1,-.45],[1,.38],[.75,1],[-.70,1],[-1,.45]]
  const section=(w,h,z)=>outline.map(([x,y])=>[s*(.59+x*w),.214+y*h,z])
  const base=section(.160,.071,2.191),shoulder=section(.153,.067,2.267),
    lip=section(.139,.061,2.298),hole=section(.106,.043,2.295),
    back=section(.094,.036,2.247)
  for(let j=0;j<outline.length;j++){
    const k=(j+1)%outline.length
    for(const [a,b,m] of [[base,shoulder,carbon],[shoulder,lip,steel],[lip,hole,titanium],[hole,back,carbon]])
      p.quad(m,a[j],a[k],b[k],b[j])
  }
  // Close the convex bore with six triangles; don't rely on the hidden
  // bumper to supply a back wall at oblique camera angles.
  p.sweep([[back[0],back[1]],[back[7],back[2]],[back[6],back[3]],[back[5],back[4]]],[black])
}
