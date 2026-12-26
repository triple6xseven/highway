// Functions for the existing final resolve, in scene-linear space. None of
// the optional lens effects requires a framebuffer, scene copy or DOM filter.
export const DEFAULT_FISHEYE=.5
export const MAX_FISHEYE=16
export function normalizeFisheye(value){
  return Number.isFinite(value)?Math.max(-MAX_FISHEYE,Math.min(MAX_FISHEYE,value)):DEFAULT_FISHEYE
}
// Match the original 0.5 curvature exactly; extreme values intentionally
// reach the rectilinear capture limit instead of producing invalid matrices.
export function fisheyeFov(fov,strength=DEFAULT_FISHEYE){
  const k=normalizeFisheye(strength)
  if(!k)return fov
  const factor=k>0?1+k:1/(1-k)
  return Math.max(8,Math.min(125,360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*factor)))
}

// Invert the shader lookup for labels. Negative values use a monotone,
// edge-normalized pincushion map with a closed-form inverse, so no smeared
// border samples or ambiguous folds even at the ends of the slider.
export function projectBarrelLabel(ndc,widthFraction,heightFraction,strength=DEFAULT_FISHEYE){
  const x=ndc.x,y=ndc.y,k=normalizeFisheye(strength)
  if(!Number.isFinite(x)||!Number.isFinite(y)||!k)return ndc
  if(k<0){
    const r=Math.max(Math.abs(x),Math.abs(y))
    if(r>1)return ndc
    const t=1/(1-k+k*r)
    ndc.x=x*t;ndc.y=y*t;return ndc
  }
  const dx=x*widthFraction,dy=y*heightFraction,a=k*(dx*dx+dy*dy)
  if(!Number.isFinite(a))return ndc
  const top=1+k
  let t=a>1?Math.cbrt(top/a):top
  // Bounded monotone solve, including the extreme slider endpoints.
  for(let i=0,steps=k<=1?6:10;i<steps;i++){
    const term=a*t*t
    t-=(t*(1+term)-top)/(1+3*term)
  }
  ndc.x=x*t;ndc.y=y*t
  return ndc
}

export const lensOpticsGLSL=`
#ifdef LENS_OPTICS
uniform vec3 sensor; // physical width/diagonal, height/diagonal, fringe in pixels
uniform vec2 lensFlags;
float lensRadius2(vec2 uv){
  vec2 p=(2.*uv-1.)*sensor.xy;
  return dot(p,p);
}
vec2 lensUV(vec2 uv,float r2){
  float k=lensFlags.x;
  vec2 d=2.*uv-1.;
  float edge=max(abs(d.x),abs(d.y));
  float scale=k>=0.?(1.+k*r2)/(1.+k):(1.-k)/(1.-k*edge);
  return .5+(uv-.5)*scale;
}
vec2 lensFringe(vec2 uv,float r2,vec2 texel){
  // True lateral colour: opposite offsets for red and blue, green is the
  // anchor. Clear centre for the driving line, resolution-bounded edges.
  return (2.*uv-1.)*sensor.xy * (sensor.z*smoothstep(.13,.96,r2))*texel;
}
#endif
`

export const neutralHighlightGLSL=`
vec3 preservePalette(vec3 color){
  // Exactly identity through 80% scene-linear (sRGB 231). Match value and
  // slope at the knee, then approach display white without per-channel
  // clipping or changing RGB ratios. No exposure, lift, LUT or white tint.
  float peak=max(color.r,max(color.g,color.b));
  if(peak<=.8)return color;
  return color*((1.-.04/(peak-.6))/peak);
}
`

// A title-only analog camera. Never remap pixels belonging to the projected
// car/driver rectangle. Tape wear stays in the already existing resolve.
export const titleTapeGLSL=`
#ifdef TITLE_TAPE
uniform vec4 tapeSubject;
uniform float tapeTime;
float tapeMargin(vec2 uv){
  vec2 outside=max(max(tapeSubject.xy-uv,uv-tapeSubject.zw),vec2(0.));
  return smoothstep(.015,.12,length(outside));
}
vec2 tapeUV(vec2 uv){
  vec2 d=2.*uv-1.;
  float r=max(abs(d.x),abs(d.y));
  // Barrel bends the background only, with fixed screen edges and no crop.
  float curve=.075*(1.-r*r)*tapeMargin(uv);
  float jitter=.0018*sin(uv.y*239.+tapeTime*9.)*tapeMargin(uv);
  return clamp(uv-d*curve+vec2(jitter,0.),vec2(0.),vec2(1.));
}
vec3 tapeColor(vec3 rgb,vec2 uv){
  float n=fract(sin(dot(mod(floor(gl_FragCoord.xy),vec2(127.,131.))+floor(tapeTime*24.),vec2(12.9898,78.233)))*43758.5453)-.5;
  float lines=.94+.06*cos(gl_FragCoord.y*2.0944);
  float edge=smoothstep(.45,1.35,length(2.*uv-1.));
  float tracking=exp(-pow((uv.y-fract(tapeTime*.065+.13))*95.,2.));
  // Luminance noise, soft scanlines, rolling tape band and optical vignette.
  return max(vec3(0.),rgb*(lines*(1.-.19*edge))+
    vec3(n*.032+tracking*.025)+vec3(.012,.006,.003)*edge);
}
#endif
`
