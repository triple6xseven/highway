// Bounded static dry subset of the pinned ZXC shaders. Keep these values
// portable and explicit; they are not a translation of WebGL pipeline state.
export const dryConstants={
  opaque:{
    side:'double',cullMode:'none',
    normalZeroLengthSquared:1e-12,normalFallback:[0,1,0],
    paint:{heightRange:[-.075,.75],facingOffset:.56,facingScale:.5,paintAdd:.089,
      periodSideTint:[.020,.022,.025],periodTopTint:[.042,.044,.047]},
    factory:{offset:.78,facingScale:.22,gloss:.38},
    brake:{gain:[.6,.21,.095]},rim:{tagOffset:2},
    reflection:{skyRange:[.015,.39],bandY:.12,bandScale:8,glareAxis:[-.32,.21,-1],glarePower:24,
      horizonY:.37,horizonXOffset:.28,horizonXScale:.19,streakCenter:.31,streakWidth:.06,
      railRange:[-.1,.3],railWarm:[1,.04,.42],railCool:[.13,.74,1],
      beamY:.08,beamWidth:.105,envLow:[.061,.007,.076],envHigh:[.24,.062,.27],
      bandRGB:[.81,.29,.07],streakGain:.51,beamGain:.87,glareRGB:[.99,.33,.13],baseGlossGain:.31,
      paintRollCenter:.54,paintRollX:.17,paintRollWidth:.085,paintSkyRGB:[.48,.62,.91],
      paintRailMix:.34,paintRollGain:.68,paintSkyGain:.16,paintFresnelGain:.42,
      period:{low:[.022,.028,.039],high:[.47,.52,.59],boxRange:[.06,.19],boxY:.19,boxX:.13,
        windowRange:[.08,.24],windowY:.61,windowZ:.09,boxRGB:[.90,.95,1],windowRGB:[.63,.67,.73],
        bandRGB:[.76,.80,.85],streakRGB:[.36,.40,.45],glareRGB:[.86,.89,.92],mix:.61}}
  },
  optical:{
    depthWrite:false,side:'front',cullMode:'back',blendSrc:'one',blendDst:'oneMinusSourceAlpha',
    rgbGainStage:'after browser tone mapping/color-space and fog',
    skyRange:[-.32,.68],horizonX:.19,horizonZ:-.10,
    ribbonCenter:.23,ribbonWidth:.082,edgeCenter:.40,edgeWidth:.038,
    fritRange:[.002,.021],fritTint:[.014,.023,.032],fritTintMix:.71,
    window:{low:[.026,.050,.073],high:[.18,.29,.39],ribbon:[.14,.20,.25],edge:[.08,.13,.16],
      reflectanceBase:.32,fresnelGain:.34,fritGain:.13,skyGain:.04,opacityFloorMix:.14},
    headlightCover:{low:[.045,.054,.06],high:[.46,.51,.55],skyGain:.7,ribbon:[.36,.40,.42],
      reflectanceBase:.058,fresnelGain:.24,ribbonGain:.08,opacityFloorMix:.012},
    gainMin:.94
  }
}
const clamp=v=>Math.max(0,Math.min(1,v))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const vMix=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0)
const normalize=(v,fallback)=>{
  const length=Math.hypot(...v)
  return length>0?v.map(x=>x/length):fallback
}
const reflect=(i,n)=>i.map((v,j)=>v-2*dot(i,n)*n[j])
const add=(a,b,scale=1)=>a.map((v,i)=>v+b[i]*scale)

// Browser vertex-material semantics before environment and tone mapping.
// facing uses the unnormalized transformed source normal, as authored.
export function dryOpaqueCoat({positionY,normalY,finish,paint,rim,braking=0},c=dryConstants.opaque){
  const [r,g,b,w]=finish,raw=[r,g,b],facing=Math.abs(normalY)
  if(w<0){
    const p=c.paint,t=(p.facingOffset+p.facingScale*facing)*smooth(...p.heightRange,positionY)
    return {base:raw.map((v,i)=>v*paint[i]*t+paint[i]*p.paintAdd+
      p.periodSideTint[i]*(1-facing)+p.periodTopTint[i]*facing),gloss:Math.abs(w),painted:positionY>0}
  }
  if(w===6)return {base:raw.map(v=>v*(c.factory.offset+c.factory.facingScale*facing)),
    gloss:c.factory.gloss,painted:positionY>0}
  if(w>2&&w<=3)return {base:raw.map((v,i)=>v*rim[i]),gloss:w-c.rim.tagOffset,painted:false}
  if(w>1&&w<=2)return {base:add(raw,c.brake.gain,braking),gloss:0,painted:false}
  if(w>=0&&w<=1)return {base:raw,gloss:w,painted:false}
  throw Error('Unsupported finish tag in static opaque pass')
}

// Dry default analytic period-coat chrome/clearcoat, without pass-road, PC
// reflections, submerged, vinyl, stripe, fog, precipitation or tone map.
export function dryOpaqueLight({normal,eye,base,gloss,painted},c=dryConstants.opaque){
  const N=dot(normal,normal)>c.normalZeroLengthSquared?normalize(normal,c.normalFallback):c.normalFallback
  const V=dot(eye,eye)>c.normalZeroLengthSquared?normalize(eye,[0,0,1]):[0,0,1],R=reflect(V,N)
  const p=c.reflection,sky=smooth(...p.skyRange,R[1]),band=Math.max(0,1-Math.abs(R[1]-p.bandY)*p.bandScale)
  const rim=1-Math.abs(dot(N,V)),glare=Math.pow(Math.max(0,dot(R,normalize(p.glareAxis,[0,0,-1]))),p.glarePower)
  const horizon=Math.abs(R[1]-p.horizonY)+p.horizonXScale*Math.abs(R[0]+p.horizonXOffset)
  const streak=1-smooth(0,p.streakWidth,Math.abs(horizon-p.streakCenter))
  const rail=vMix(p.railWarm,p.railCool,smooth(...p.railRange,R[0]))
  const beam=Math.abs(R[1]+p.beamY)
  let env=vMix(p.envLow,p.envHigh,sky)
  env=add(env,p.bandRGB,band*band)
  env=add(env,rail,p.streakGain*streak+p.beamGain*(1-smooth(0,p.beamWidth,beam)))
  env=add(env,p.glareRGB,glare)
  // PERIOD_COAT is always enabled for the authored ZXC, in every dry
  // location. This neutral analytic overhead layer is not garage-only.
  const k=p.period,box=1-smooth(...k.boxRange,Math.abs(R[1]-k.boxY+k.boxX*R[0]))
  const window=1-smooth(...k.windowRange,Math.abs(R[1]-k.windowY-k.windowZ*R[2]))
  let studio=vMix(k.low,k.high,sky)
  studio=add(add(studio,k.boxRGB,box*box),k.windowRGB,window)
  studio=add(add(add(studio,k.bandRGB,band*band),k.streakRGB,streak),k.glareRGB,glare)
  env=vMix(env,studio,k.mix)
  if(painted){
    const roll=1-smooth(0,p.paintRollWidth,Math.abs(R[1]-p.paintRollCenter+p.paintRollX*R[0]))
    env=add(env,vMix(p.paintSkyRGB,rail,p.paintRailMix),roll*p.paintRollGain+sky*(p.paintSkyGain+p.paintFresnelGain*rim*rim))
  }
  return add(base,env,gloss*(p.baseGlossGain+rim*rim))
}

// Authored dry glass color, alpha and gain *before* platform-specific tone
// mapping/color-space. A first native linear output may use rgb*gain with
// One/OneMinusSourceAlpha; that is not proof of browser compositing parity.
export function dryOpticalSample({normal,towardEye,uv,kind},c=dryConstants.optical){
  if(kind!==1&&kind!==2)throw Error('Unsupported optical kind')
  const N=normalize(normal,[0,1,0]),V=normalize(towardEye,[0,0,1]),R=reflect(V.map(v=>-v),N)
  const angle=1-clamp(dot(N,V)),f=angle*angle,sky=smooth(...c.skyRange,R[1])
  const line=R[1]+c.horizonX*R[0]+c.horizonZ*R[2]
  const ribbon=1-smooth(0,c.ribbonWidth,Math.abs(line-c.ribbonCenter))
  const edge=1-smooth(0,c.edgeWidth,Math.abs(line-c.edgeCenter))
  const frit=1-smooth(...c.fritRange,Math.min(uv[0],1-uv[0],uv[1],1-uv[1]))
  let rgb,reflectance,p
  if(kind===1){
    p=c.window
    rgb=add(add(vMix(p.low,p.high,sky),p.ribbon,ribbon),p.edge,edge)
    rgb=vMix(rgb,c.fritTint,frit*c.fritTintMix)
    reflectance=p.reflectanceBase+p.fresnelGain*f+p.fritGain*frit+p.skyGain*sky
  }else{
    p=c.headlightCover
    rgb=add(vMix(p.low,p.high,sky*p.skyGain),p.ribbon,ribbon)
    reflectance=p.reflectanceBase+p.fresnelGain*f+p.ribbonGain*ribbon
  }
  return {rgb,alpha:mix(reflectance,1,p.opacityFloorMix),gain:reflectance*mix(c.gainMin,1,f)}
}
