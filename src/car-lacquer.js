// Hero-body-only layer for the PC preset. Coordinates are in car metres:
// the flake pattern sticks to the panel, not the camera or the road. No
// texture allocation, second draw, framebuffer, noise animation or capture.
export const lacquerGLSL = `
uniform float pcFresnel,pcMetalFlakes;
#ifdef PC_ENVIRONMENT
uniform samplerCube pcEnvironmentMap;
uniform float pcEnvironmentReady,pcEnvironmentMaxMip;
uniform vec2 pcEnvironmentRotation;

// A linear cube render target, in world directions. Empty texels retain
// analytic sky; occupancy alpha and premultiplied scene radiance remain
// consistent after real mip filtering. Never treat black sky as a mirror.
vec3 pcClearcoatRadiance(vec3 reflectedSky,vec3 nrm,vec3 toEye,float gloss){
  if(pcEnvironmentReady<.5)return reflectedSky;
  vec3 direction=reflect(-toEye,nrm);
  direction.xz=mat2(pcEnvironmentRotation.x,-pcEnvironmentRotation.y,pcEnvironmentRotation.y,pcEnvironmentRotation.x)*direction.xz;
  float roughness=mix(.42,.14,clamp(gloss,0.,1.));
  float lod=clamp(pcEnvironmentMaxMip,0.,8.)*roughness;
  vec4 sampleAt=textureLod(pcEnvironmentMap,direction,lod);
  if(any(isnan(sampleAt))||any(isinf(sampleAt)))return reflectedSky;
  float occupancy=clamp(sampleAt.a,0.,1.);
  if(occupancy<=0.)return reflectedSky;
  // Bound the light to the actually occupied portion of the linear
  // capture. No HDR spikes from a small lamp or interpolated alpha fringe.
  vec3 captured=clamp(sampleAt.rgb,vec3(0.),vec3(occupancy));
  return mix(reflectedSky,reflectedSky*(1.-occupancy)+captured,.85);
}
#endif
vec3 pcCarLacquer(vec3 color, vec3 tint, vec3 reflectedSky, vec3 nrm, vec3 toEye,
                  vec3 relativeWorld, vec2 panelUV, vec3 panelInfo, bool isPaint,float gloss) {
  vec3 local = vec3(panelUV, panelInfo.x);
  // Face projection avoids stretching the field along the rocker panels.
  vec2 uv = (panelInfo.y > .59 ? local.xz : panelInfo.z > .63 ? local.xy : local.zy) * 128.;
  // Evaluate derivatives before the paint mask. Rates at material seams
  // intentionally kill very fine glints rather than producing a bright edge.
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  vec3 dpdx = dFdx(relativeWorld), dpdy = dFdy(relativeWorld);
  if (!isPaint) return color;
  float nv = clamp(abs(dot(nrm, toEye)), 0., 1.);
  float grazing = 1. - nv;
  float f = .04 + pcFresnel * .96 * grazing*grazing*grazing*grazing*grazing;
  // Dielectric topcoat reflects the existing view-dependent sky with an
  // untinted specular response; retain the tinted substrate below it.
  #ifdef PC_ENVIRONMENT
  reflectedSky=pcClearcoatRadiance(reflectedSky,nrm,toEye,gloss);
  #endif
  vec3 coated = mix(color, reflectedSky, f);
  if(pcMetalFlakes<.5)return coated;
  float span = max(length(dx), length(dy));
  // Much finer cells, with the discrete contribution gone before the
  // pattern reaches pixel pitch. Keep the unresolved substrate as a broad,
  // dim metallic lobe instead of bright screen-door pixels.
  float resolve = 1. - smoothstep(.24, .65, span);
  vec3 sun = normalize(vec3(-.32,.42,-1.));
  vec3 hv = toEye + sun;
  vec3 halfV = hv * inversesqrt(max(1.e-8, dot(hv,hv)));
  vec3 metal = mix(vec3(.84,.88,1.), clamp(tint,0.,1.), .56);
  float averageNH=max(dot(nrm,halfV),0.);
  coated += metal*((1.-f)*.018*pow(averageNH,8.)*max(dot(nrm,sun),0.));
  if (resolve <= 0.) return coated;
  vec2 cell = floor(uv);
  vec3 q = fract(vec3(cell.xyx) * vec3(.1031,.1030,.0973));
  q += dot(q, q.yxz + 33.33);
  vec3 h = fract((q.xxy + q.yzz) * q.zyx);
  vec2 centre = .5 + .32*(h.xy - .5);
  float edge = max(.035, min(.22, span*.5));
  float flake = 1. - smoothstep(.14-edge, .22+edge, length(fract(uv)-centre));
  vec3 py = cross(dpdy,nrm), px = cross(nrm,dpdx);
  vec3 tu = py*dx.x + px*dy.x, tv = py*dx.y + px*dy.y;
  float scale = inversesqrt(max(1.e-10, max(dot(tu,tu),dot(tv,tv))));
  vec3 fn = normalize(nrm + .52*scale*((h.x-.5)*tu+(h.y-.5)*tv));
  float nh = max(dot(fn,halfV),0.);
  // A deterministic roughness field changes the width of the metallic
  // substrate's GGX lobe per flake, below the smooth clear coat.
  float rough = mix(.23,.48,h.z);
  float a2 = rough*rough*rough*rough;
  float den = (nh*nh)*(a2-1.)+1.;
  float micro = min(1.5, a2/max(1.e-6, den*den)) * max(dot(fn,sun),0.);
  return coated + metal * ((1.-f)*micro*flake*resolve*.13);
}
`
