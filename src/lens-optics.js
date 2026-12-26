// Functions for the existing final resolve, in scene-linear space. None of
// the optional lens effects requires a framebuffer, scene copy or DOM filter.
export const DEFAULT_FISHEYE=.5
export const MAX_FISHEYE=16
export function normalizeFisheye(value){
  return Number.isFinite(value)?Math.max(-MAX_FISHEYE,Math.min(MAX_FISHEYE,value)):DEFAULT_FISHEYE
}
// A camera-led wide lens inspired by skate follow-cam photography. The
// perspective capture opens with the slider; a bounded stereographic-like
// radial projection then compresses the outskirts rather than magnifying
// one central bubble. The apparent centre field ALSO widens monotonically.
export const DEFAULT_WIDE_FISHEYE=.7
export function normalizeWideFisheye(value){
  return Number.isFinite(value)?Math.max(0,Math.min(1,value)):DEFAULT_WIDE_FISHEYE
}
export function wideFisheyeFov(fov,strength=DEFAULT_WIDE_FISHEYE){
  const t=normalizeWideFisheye(strength)
  if(!t)return fov
  const base=Math.tan(fov*Math.PI/360)
  const capture=Math.min(Math.max(base,Math.tan(132*Math.PI/360)),base*(1+1.65*t))
  return 360/Math.PI*Math.atan(capture)
}
export function wideBarrelCoefficient(baseFov,captureFov,strength=DEFAULT_WIDE_FISHEYE){
  const t=normalizeWideFisheye(strength)
  if(!t)return 0
  const base=Math.tan(baseFov*Math.PI/360),capture=Math.tan(captureFov*Math.PI/360)
  // At every strength: tan(alpha_out) = centre*tan-coordinate /
  // (1-k*r²). The centre field widens by up to 35%, and the real capture
  // expands farther to admit peripheral world geometry. At maximum this
  // approaches a wide stereographic camera, with no cropped corners.
  const centre=Math.min(capture,base*(1+.35*t))
  return Math.max(0,Math.min(.7,1-centre/capture))
}
export function projectWideLabel(ndc,widthFraction,heightFraction,k){
  if(!(k>0)||!Number.isFinite(ndc.x)||!Number.isFinite(ndc.y))return ndc
  const x=ndc.x*widthFraction,y=ndc.y*heightFraction
  const sum=(1-k)+Math.sqrt((1-k)*(1-k)+4*k*(x*x+y*y))
  if(!Number.isFinite(sum)||sum<=0)return ndc
  // Stable positive root of r_source=(1-k)*r/(1-k*r²).
  const scale=2/sum
  ndc.x*=scale;ndc.y*=scale
  return ndc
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
uniform float wideBarrel;
float lensRadius2(vec2 uv){
  vec2 p=(2.*uv-1.)*sensor.xy;
  return dot(p,p);
}
vec2 lensUV(vec2 uv,float r2){
  if(wideBarrel>0.){
    float scale=(1.-wideBarrel)/(1.-wideBarrel*r2);
    return .5+(uv-.5)*scale;
  }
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

// Title-only raster, chroma and analog signal are owned separately.
export {titleTapeGLSL} from './title-tape.js'
