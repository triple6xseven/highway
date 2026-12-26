// These three screens share the title backdrop. The independent View VHS
// preference is consumed by the ordinary ride resolve, not by the title.
export function titleTapeEnabled(phase, preference){
  return preference===true&&(phase==='menu'||phase==='settings'||phase==='events')
}

// Executed inside the existing resolve. Two horizontal samples approximate a
// bandwidth-limited, delayed chroma signal; the original sample owns luma. No
// history, LUT, texture allocation, or extra render pass. Reduced motion is
// implemented by holding tapeTime at zero on the caller's existing path.
export const titleTapeGLSL=`
#ifdef TITLE_TAPE
uniform vec4 tapeSubject;
uniform float tapeTime,tapeWarp;
float tapeMargin(vec2 uv){
  vec2 outside=max(max(tapeSubject.xy-uv,uv-tapeSubject.zw),vec2(0.));
  return smoothstep(.012,.115,length(outside));
}
float tapeBand(vec2 uv){
  // Wrap the band continuously at the top and bottom of the raster.
  float phase=abs(fract(uv.y-tapeTime*.066+.24)-.5);
  return 1.-smoothstep(.006,.054,phase);
}
vec2 tapeUV(vec2 uv,vec2 texel){
  vec2 d=2.*uv-1.;
  // Title-only mild optical bend; no zoom, crop, masked edge, or subject
  // deformation. The ride bypasses this function completely.
  vec2 inward=d*(1.-abs(d))*(.026+.077*d.yx*d.yx);
  float slip=texel.x*tapeBand(uv)*sin(uv.y*272.+tapeTime*4.);
  return clamp(uv+tapeMargin(uv)*(inward+vec2(slip*(1.-d.x*d.x),0.)),.5*texel,1.-.5*texel);
}
vec3 tapeChroma(sampler2D signalMap,vec3 centre,vec2 uv,vec2 texel){
  const vec3 luma=vec3(.2126,.7152,.0722);
  float delay=clamp(.0037/texel.x,1.5,6.)*(1.+.28*tapeBand(uv));
  vec2 shift=vec2(texel.x*delay,0.),lo=texel*.5,hi=1.-lo;
  vec3 late=textureLod(signalMap,clamp(uv-shift,lo,hi),0.).rgb;
  vec3 lead=textureLod(signalMap,clamp(uv+shift*.6,lo,hi),0.).rgb;
  #ifdef HDR_RESOLVE
  // Bound each HDR input before mixing to avoid spreading a malformed lamp
  // or half-float texel into its neighbours' analog chroma.
  centre=finiteHDR(centre);late=finiteHDR(late);lead=finiteHDR(lead);
  #endif
  vec3 slow=.45*centre+.38*late+.17*lead;
  return max(vec3(0.),slow+vec3(dot(centre-slow,luma)));
}
float tapeHash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yxz+33.33);
  return fract((a.x+a.y)*a.z);
}
vec3 tapeColor(vec3 rgb,vec2 uv,vec2 texel){
  vec2 d=2.*uv-1.;
  // Curved horizontal line raster and a faint RGB grille, covering the whole
  // video signal even when the subject-protection bounds fill the viewport.
  // Pitch is bounded below Nyquist at low resolutions (e.g. phone landscape).
  float pitch=clamp(1./(235.*texel.y),3.,7.);
  float raster=(gl_FragCoord.y+.003*d.y*d.x*d.x/texel.y)/pitch;
  float gap=smoothstep(.15,.48,abs(fract(raster)-.5));
  float triad=floor(mod(gl_FragCoord.x,3.));
  vec3 phosphor=vec3(1.)-.065*abs(sign(vec3(0.,1.,2.)-triad));
  float band=tapeBand(uv);
  vec2 pixel=floor(gl_FragCoord.xy),epoch=vec2(31.,17.)*mod(floor(tapeTime*14.),64.);
  float grain=tapeHash(pixel+epoch)-.5;
  // Horizontal tape RF interference: a weak, short-lived line sequence,
  // never a blanked rectangle. Smoothly fades as the head passes a row.
  float interference=tapeHash(vec2(floor(pixel.x*.12),pixel.y)+epoch)-.5;
  vec3 screen=rgb*phosphor*(1.105-.315*gap)*(1.-.085*band);
  screen=(screen+vec3(.0023,.0033,.0038))*(1.+grain*.045+interference*band*.11);
  // Full bleed CRT glass. Screen glow gently falls off, but there is NO
  // bezel, alpha mask, black bar, rectangular crop or rounded clipping.
  // Even the four corners receive their real source picture.
  float glass=1.-.12*smoothstep(.15,2.,dot(d,d));
  return screen*glass;
}
#endif
`
