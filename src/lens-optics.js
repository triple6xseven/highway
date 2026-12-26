// Functions for the existing final resolve, in scene-linear space. None of
// the optional lens effects requires a framebuffer, scene copy or DOM filter.
const curvature=.50
// Widen the perspective capture before the inverse barrel map. Around the
// vanishing point the factors cancel: no faux zoom or supersized hero car.
export function fisheyeFov(fov){
  return Math.min(125,360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*(1+curvature)))
}

// The shader samples scene coordinates from displayed coordinates. A DOM
// label starts at a projected scene coordinate, so invert that mapping.
// One scalar solve, independent of direction/aspect; no objects allocated.
export function projectBarrelLabel(ndc,widthFraction,heightFraction){
  const x=ndc.x,y=ndc.y
  if(!Number.isFinite(x)||!Number.isFinite(y))return ndc
  const dx=x*widthFraction,dy=y*heightFraction,a=curvature*(dx*dx+dy*dy)
  if(!Number.isFinite(a))return ndc
  const top=1+curvature
  // t + a*t^3 = top. Start above the unique positive root; a distant
  // off-screen/depth-clipped marker does not need huge Newton steps.
  let t=a>1?Math.cbrt(top/a):top
  for(let i=0;i<6;i++){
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
  // Inverse barrel projection, normalized at the sensor diagonal. Its
  // radial derivative is positive and the coefficient <=1 on the entire
  // rectangle: no black corners, clamp streaks or discontinuous crop.
  return lensFlags.x<.5?uv:.5+(uv-.5)*((1.+${curvature.toFixed(2)}*r2)/${(1+curvature).toFixed(2)});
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
