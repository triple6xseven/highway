// A title set's analog signal, not a driving lens. These three screens share
// the same title backdrop; pause and the garage deliberately do not.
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
uniform float tapeTime;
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
  // Bending smoothly vanishes at a subject's silhouette AND at the crop.
  // Keep the entire picture in-frame instead of smearing clamped edge pixels.
  vec2 inward=d*(1.-abs(d))*(.044+.155*d.yx*d.yx);
  float slip=.75*texel.x*tapeBand(uv)*sin(uv.y*272.+tapeTime*4.);
  return clamp(uv+tapeMargin(uv)*(inward+vec2(slip*(1.-d.x*d.x),0.)),.5*texel,1.-.5*texel);
}
vec3 tapeChroma(sampler2D signalMap,vec3 centre,vec2 uv,vec2 texel){
  const vec3 luma=vec3(.2126,.7152,.0722);
  float delay=clamp(.0028/texel.x,1.35,5.)*(1.+.28*tapeBand(uv));
  vec2 shift=vec2(texel.x*delay,0.),lo=texel*.5,hi=1.-lo;
  vec3 late=textureLod(signalMap,clamp(uv-shift,lo,hi),0.).rgb;
  vec3 lead=textureLod(signalMap,clamp(uv+shift*.6,lo,hi),0.).rgb;
  vec3 slow=.45*centre+.38*late+.17*lead;
  return max(vec3(0.),slow+vec3(dot(centre-slow,luma)));
}
float tapeHash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yxz+33.33);
  return fract((a.x+a.y)*a.z);
}
vec3 tapeColor(vec3 rgb,vec2 uv,vec2 texel){
  vec2 d=2.*uv-1.,a=abs(d);
  // Curved horizontal line raster and a faint RGB grille, covering the whole
  // video signal even when the subject-protection bounds fill the viewport.
  // Pitch is bounded below Nyquist at low resolutions (e.g. phone landscape).
  float pitch=clamp(1./(235.*texel.y),3.,7.);
  float raster=(gl_FragCoord.y+.003*d.y*d.x*d.x/texel.y)/pitch;
  float gap=smoothstep(.15,.48,abs(fract(raster)-.5));
  float triad=floor(mod(gl_FragCoord.x,3.));
  vec3 phosphor=vec3(1.)-.065*abs(sign(vec3(0.,1.,2.)-triad));
  float band=tapeBand(uv);
  float grain=tapeHash(floor(gl_FragCoord.xy)+vec2(31.,17.)*mod(floor(tapeTime*14.),64.))-.5;
  vec3 screen=rgb*phosphor*(1.105-.315*gap)*(1.-.14*band);
  // Slightly lifted tape blacks. Grain follows signal strength rather than
  // flashing isolated white speckles in the dark.
  screen=(screen+vec3(.0023,.0033,.0038))*(1.+grain*(.034+.045*band));
  // Outer tube face: curved corners, glass falloff, thin reflected lip and
  // a charcoal bezel. Units are isotropic in landscape and portrait. The
  // source is never sampled outside valid half texels to draw this border.
  vec2 aspect=max(vec2(1.),texel.yx/texel.xy);
  vec2 edge=(a-1.)*aspect+vec2(.124)+.023*a.yx*a.yx;
  float sd=length(max(edge,0.))+min(max(edge.x,edge.y),0.)-.109;
  float px=2.*max(texel.x,texel.y);
  float glass=1.-smoothstep(-2.*px,px,sd);
  float shoulder=smoothstep(.38,1.,max(a.x,a.y));
  screen*=1.-.22*shoulder;
  float lip=(1.-smoothstep(px,3.*px,abs(sd+.004)))*(.65+.35*uv.y);
  vec3 bezel=mix(vec3(.006,.008,.012),vec3(.020,.026,.032),uv.y);
  return mix(bezel,screen,glass)+lip*vec3(.018,.021,.027);
}
#endif
`
