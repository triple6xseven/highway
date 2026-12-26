// The same packed asphalt map as the rolling Highway road. The City has
// separate material owners for its terrain and connected mountain deck;
// neither requires another texture, draw pass, or per-frame material scan.
const owners=new WeakMap()
export function installPcCitySurface(u,material,build){
  let owner=owners.get(u)
  if(!owner)owners.set(u,owner={enabled:!!u.pcEffects?.value,materials:[]})
  const entry={material,build,stock:material.fragmentShader,pc:null}
  owner.materials.push(entry)
  if(owner.enabled)assign(entry,true)
  return material
}
function assign(entry,enabled){
  entry.material.fragmentShader=enabled?(entry.pc??=entry.build()):entry.stock
  entry.material.needsUpdate=true
}
// Call after the road has updated its shared pcAsphalt sampler. The stock
// shader never mentions the sampler and remains valid after its disposal.
export function setPcCitySurface(u,enabled){
  const owner=owners.get(u),next=enabled===true
  if(!owner||owner.enabled===next)return
  owner.enabled=next
  for(const entry of owner.materials)assign(entry,next)
}

// Reuse the grain height and packed tangent normal/roughness/ambient
// visibility atlas baked by asphaltRelief. Eight metre periods divide
// both the toroidal City span and the rolling-road 960m wrap.
// Terminal scene teardown must not leave the retired material generation
// in the registry if an aborted City build is replaced on this renderer.
export function releasePcCitySurface(u){
  const owner=owners.get(u)
  if(!owner)return
  if(owner.enabled)for(const entry of owner.materials)assign(entry,false)
  owners.delete(u)
}
export const pcCityAsphaltGLSL=`
  uniform sampler2D pcAsphalt;
  uniform float pcNormalMap,pcRoughnessMap,pcMaterialAO,pcParallaxFx;
  vec2 cityParallax(vec2 uv,vec2 stride){
    float before=1.-textureLod(rough,uv,2.).g;
    for(int i=1;i<=6;i++){
      uv-=stride;
      float after=(1.-textureLod(rough,uv,2.).g)-float(i)/6.;
      if(after<=0.)return uv+stride*clamp(-after/max(before-after,.0001),0.,1.);
      before=after;
    }
    return uv;
  }
  vec3 cityAsphalt(vec3 col,vec2 uv,vec3 dpX,vec3 dpY,vec2 duX,vec2 duY,vec3 pos,float dist,float wet){
    // The blend is exactly zero on bright emitters and beyond the
    // authored range. No relief texture or tangent work can affect them.
    if(dist>=62.||max(col.r,max(col.g,col.b))>=.85)return col;
    float det=duX.x*duY.y-duX.y*duY.x;
    if(abs(det)<1.e-12)return col;
    vec3 t=normalize((dpX*duY.y-dpY*duX.y)*sign(det));
    vec3 b=(dpY*duX.x-dpX*duY.x)*sign(det);
    b=normalize(b-t*dot(b,t));
    vec3 n=normalize(cross(t,b));n*=n.y<0.?-1.:1.;
    vec3 view=(cameraPosition-pos)/max(dist,.001);
    float footprint=max(length(duX),length(duY))*128.;
    float close=(1.-smoothstep(8.,24.,dist))*(1.-smoothstep(.75,2.,footprint));
    bool maps=pcNormalMap>.5||pcRoughnessMap>.5||pcMaterialAO>.5;
    if(maps&&pcParallaxFx>.5&&close>.001){
      // Six height intersections, bounded at grazing angles. The UV
      // displacement never changes the lane, road edge or tyre contact.
      vec2 stepUV=vec2(dot(view,t),dot(view,b))*(.16/8./6.)/max(dot(view,n),.24);
      uv=cityParallax(uv,stepUV*close);
    }
    vec4 mat=maps?textureGrad(pcAsphalt,uv,duX,duY):vec4(.5,.5,.65,1.);
    vec2 xy=mat.rg*2.-1.;
    vec3 normal=pcNormalMap>.5?normalize(t*xy.x+b*xy.y+n*sqrt(max(.001,1.-dot(xy,xy)))):n;
    vec3 light=normalize(vec3(-.44,.39,-.81)),h=normalize(view+light);
    float baseRough=pcRoughnessMap>.5?mat.b:.65;
    float roughness=mix(baseRough,max(.20,baseRough*.60),wet);
    float gloss=pow(max(0.,dot(h,normal)),mix(78.,6.,roughness*roughness));
    float diffuse=clamp(dot(normal,light)-dot(n,light),-.6,.6);
    float fade=(1.-smoothstep(35.,62.,dist))*(1.-smoothstep(.38,.85,max(col.r,max(col.g,col.b))));
    vec3 lit=col*(1.+.62*diffuse)*mix(.45,1.,pcMaterialAO>.5?mat.a:1.)+vec3(.09,.064,.08)*gloss*(1.-roughness);
    return mix(col,lit,fade);
  }
`
