// The three new scenic routes reuse the existing 120 m opaque terrain batch.
// Distances here are metres, not scaled art coordinates. The boardwalks are
// behind the visible rail and never extend the timed road or its collision.
export const lookoutStyles={
  8:{
    accent:0xffa888,deck:0xc2a69b,edge:0xe9ddd3,metal:0x4b6170,trim:0x46a8ac,shade:0x725877,
    shelf:[0x344354,0x596c78],cliff:[0x596c78,0x9ca8a7,0x545e70],lowBanks:true,
    pads:[[192,526,-1,8.9,14.5],[1272,1376,-1,9.1,18.5],[2268,2332,-1,9.2,15.4]],
    landmarks:[[114,-1,'salt'],[1360,-1,'salt'],[2310,-1,'salt']]
  },
  9:{
    accent:0xf8af69,deck:0x5d635f,edge:0xc9a275,metal:0x2d3f43,trim:0xe2856c,shade:0x6a584d,
    shelf:[0x30363c,0x4f5651],cliff:[0x4f5651,0x748071,0x2d3d45],
    pads:[[1300,1344,-1,9.0,15.5],[2260,2296,-1,9.0,13.8]],
    landmarks:[[156,-1,'wind'],[1286,-1,'wind'],[2218,-1,'wind']]
  },
  10:{
    accent:0xffc36e,deck:0x535f85,edge:0xbcc6e2,metal:0x323751,trim:0x83a6ff,shade:0x292d52,
    shelf:[0x283349,0x45496a],cliff:[0x45496a,0x596184,0x2c3755],
    pads:[[216,278,-1,9.1,15.8],[1292,1380,1,9.1,18.2],[2256,2320,-1,9.0,16.0]],
    landmarks:[[172,-1,'dish'],[1342,1,'dish'],[2298,-1,'dish']]
  }
}

export function paintLookouts(style,first,end,width,api){
  const {anchor,band,box,v,tri}=api
  const {deck,edge,metal,trim,shade,accent}=style
  const at=(s,x=0)=>anchor(s,x/width)
  const strip=(a,b,x,y,X,Y,paint,tint=paint)=>band(a,b,x/width,y,X/width,Y,paint,tint)
  const block=(x,y,z,w,h,d,c,slant=0)=>box(x/width,y,z,w/width,h,d,c,slant)
  const p=(x,y,z,c,light=1)=>v(x/width,y,z,c,light)

  function bench(s,side,outer,depth){
    at(s)
    const x=side*(outer-1.42),y=.48
    block(x,y+.43,0,.81,.12,depth,edge)
    block(x+side*.37,y+.74,0,.115,.45,depth*.96,deck)
    for(const z of [-depth*.35,depth*.35])block(x,y+.14,z,.58,.31,.16,metal)
  }

  function post(s,side,inner,outer){
    at(s)
    for(const x of [side*inner,side*outer])block(x,.94,0,.14,.95,.15,metal)
  }

  function pad(from,to,side,inner,outer){
    const a=Math.max(first,from),b=Math.min(end,to)
    if(a>=b)return
    const l=side*inner,r=side*outer
    // Opaque strips follow the actual road's 2 m station grid, including
    // bends and grade changes. Posts/bollards mark this as non-drivable.
    strip(a,b,l,.46,r,.46,deck,edge)
    strip(a,b,l,.19,l,.46,shade,deck)
    for(const x of [l,r])strip(a,b,x,1.34,x,1.43,metal,edge)
    for(let s=from+4;s<to;s+=16)if(s>=a&&s<b)post(s,side,inner,outer)
    for(let s=from+16;s<to-5;s+=56)if(s>=a&&s<b)bench(s,side,outer,2.4)
    for(const s of [from+1,to-1])if(s>=a&&s<b){
      at(s)
      block((l+r)*.5,.9,0,Math.abs(r-l),.105,.13,metal)
      for(let j=1;j<=3;j++)block(l+(r-l)*j/4,.96,0,.23,1,.26,j===2?trim:edge)
    }
  }

  function salt(s,side){
    // Windbreak blades on a salt pan: stepped ivory shoulders with a
    // burnt-salmon sightline, ending in a turquoise bench pavilion.
    for(let i=0;i<3;i++){
      at(s+i*3)
      const x=side*(16.9+1.5*i),h=7.6-1.38*i
      block(x,h*.5-.4,0,.49,h,3.8,edge,side*.26)
      block(x-side*.29,h*.52-.28,0,.09,h*.77,3.34,trim)
      block(x,h-.41,0,.63,.18,4,accent)
    }
    at(s+7)
    const x=side*16.5
    for(const dx of [-1.25,1.25])block(x+dx,1.4,0,.13,3.5,4.6,metal)
    // Porcelain roof and a contrasting edge; no glass passes or lights.
    block(x,3.32,0,3.1,.16,4.9,edge,side*.17)
    block(x-side*1.49,3.18,0,.13,.13,4.98,trim)
  }

  function wind(s,side){
    // Three taut scarlet pennants against a cool quarry face. Tapered
    // silhouettes and staggered stone feet rather than a repeat of lamps.
    for(let i=0;i<3;i++){
      at(s+i*3)
      const x=side*(12.4+1.08*i),h=7.25-1.2*i
      block(x,-.45,0,1.12,2.05,1.37,shade)
      block(x,h*.5-.3,0,.15,h,.19,edge)
      block(x,h-.39,0,.28,.16,.29,accent)
      const a=p(x,h-.69,0,trim),b=p(x+side*2.7,h-1.25,-.5,accent,.91)
      const c=p(x,h-2.36,.1,trim,.84)
      tri(a,b,c)
      const k=p(x+side*1.9,h-1.60,-.33,accent)
      const m=p(x+side*1.52,h-1.85,-.22,trim)
      tri(b,k,m)
    }
  }

  function dish(s,side){
    // An amber instrument stage and matte cobalt reflector, readable as
    // an observatory even when seen from the reverse lane camera.
    at(s)
    const x=side*16.6
    block(x,.27,0,5.15,.88,4.65,shade)
    block(x,.81,0,4.8,.22,4.32,edge)
    block(x,2.56,0,.58,3.42,.61,metal)
    block(x,4.1,0,1.42,.17,1.5,accent)
    const rows=12,center=p(x+side*.8,4.65,-.26,shade),rim=[]
    for(let i=0;i<rows;i++){
      const a=i*Math.PI*2/rows
      rim.push(p(x+Math.cos(a)*3.3,5.7+Math.sin(a)*2.12,
        Math.sin(a)*1.6+.26*Math.cos(a),i%4?trim:edge,.85+.15*Math.cos(a)))
    }
    for(let i=0;i<rows;i++)tri(center,rim[(i+1)%rows],rim[i])
    block(x-side*.8,5.81,.39,.2,.25,1.66,accent,side*.27)
    for(const dx of [-2.7,2.7])block(x+dx,.78,2.21,.06,.10,.39,accent)
  }

  for(const plan of style.pads)pad(...plan)
  for(const [s,k,shape] of style.landmarks)if(s>=first&&s<end){
    if(shape==='salt')salt(s,k)
    else if(shape==='wind')wind(s,k)
    else dish(s,k)
  }

  // Compact repeated route language between hero vistas. Omit tunnels and
  // bridges; all markers stay well behind the road's six-metre shoulder.
  for(let s=first+(44-first%44)%44;s<end;s+=44){
    if(s<48||s>2354||s>=584&&s<788||s>=952&&s<1112||s>=1472&&s<1640||s>=2100&&s<2240)continue
    at(s)
    if(style.lowBanks){
      for(const [x,h,d,col] of [[20.5,1.4,7.2,edge],[23.6,.57,9.1,deck],[27.2,.24,7.8,trim]]){
        block(-x,h*.44-2.7,0,1.15,h,d,col,.11)
      }
    }else if(style===lookoutStyles[9]){
      const x=-12.3
      block(x,.52,0,.95,1.4,1.05,shade,.17)
      block(x,1.24,0,.71,.12,.87,accent,.17)
    }else{
      const x=-11.8
      block(x,1.55,0,.27,3.8,.31,metal)
      block(x,3.47,0,1.01,.16,.34,trim)
      block(x,3.7,0,.16,.44,.17,accent)
    }
  }
}
