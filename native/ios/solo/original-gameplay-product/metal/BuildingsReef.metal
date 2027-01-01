#include <metal_stdlib>
using namespace metal;
// Exact static original facadeShader stock Eco branches. Clear qualified
// material uses abyss=storm=squall=0; dynamic marble/shelter tags are
// excluded by the source-index runs, not replaced with invented solids.
struct X34BuildingVertex {packed_float3 p;uchar4 tint;};
struct X34BuildingUniform {float4x4 clip;float4 words[16];};
struct X34BuildingVary {float4 position [[position]];float3 world,paint;float2 streetUV,tile;float kind [[flat]];};
vertex X34BuildingVary cityX34BuildingVertex(uint id [[vertex_id]],device const X34BuildingVertex* vertices [[buffer(0)]],constant X34BuildingUniform& u [[buffer(1)]],constant float4& draw [[buffer(2)]]){
    X34BuildingVertex v=vertices[id];float3 local=float3(v.p),world=local+float3(draw.x,0.f,draw.y);float4 gl=u.clip*float4(world,1.f);
    uint corner=id%4;X34BuildingVary q;q.position=float4(gl.xy,(gl.z+gl.w)*.5f,gl.w);q.world=world;q.paint=float3(v.tint.xyz)/255.f;q.streetUV=local.xz;q.tile=float2(corner==1||corner==2 ? 1.f:0.f,corner>1 ? 1.f:0.f);q.kind=float(v.tint.w);return q;
}
inline float x34mod(float x,float y){return x-y*floor(x/y);}
inline float x34ink(float a,float period,float width,float aa){float c=abs(x34mod(a+.5f*period,period)-.5f*period);return (1.f-smoothstep(width-aa,width+aa,c))*min(1.f,width*2.f/aa);}
inline float x34stripe(float a,float p,float w){return x34ink(a,p,w,.001f+.51f*fwidth(a));}
inline float x34line(float d,float w){float aa=.001f+.62f*fwidth(d);return 1.f-smoothstep(w-aa,w+aa,abs(d));}
inline float3 x34skyline(float3 n,float d,constant X34BuildingUniform& u){float facing=.48f+.14f*n.z-.1f*n.x+.16f*n.y;float3 base=u.words[1].xyz*.62f+float3(.023f,.011f,.078f)+u.words[3].xyz*.065f;return mix(base,u.words[2].xyz,mix(facing,1.f,smoothstep(.59f*u.words[13].x,u.words[13].y,d)));}
inline float3 x34rear(float2 point,float fleck,float wet,float brake,float lift,constant X34BuildingUniform& u){float4 lampOrigin=u.words[6];float3 spread=u.words[7].xyz;float2 delta=point-lampOrigin.xy;if(dot(delta,delta)>196.f)return float3(0.f);float back=dot(delta,float2(-lampOrigin.w,lampOrigin.z)),side=abs(dot(delta,lampOrigin.zw)+.07f*fleck),lamp=side-spread.x,bounce=exp(-lamp*lamp*spread.y);bounce=mix(bounce,max(bounce,1.f-smoothstep(.63f,1.08f,side)),spread.z);bounce*=exp(-lift-abs(back)*.51f)*smoothstep(-.56f,.17f,back);return float3(1.f,.03f,.095f)*bounce*(.62f+.38f*wet+.4f*fleck+brake*.48f);}
inline float x34EOTF(float x){return x<=.04045f?x*.0773993808f:pow(x*.9478672986f+.0521327014f,2.4f);}
fragment float4 cityX34BuildingFragment(X34BuildingVary in [[stage_in]],constant X34BuildingUniform& u [[buffer(1)]],constant float4& draw [[buffer(2)]],texture2d<float> rough [[texture(0)]],texture2d<float> adverts [[texture(1)]],texture2d<float> stores [[texture(2)]],texture2d<float> passes [[texture(3)]],sampler roughS [[sampler(0)]],sampler advertS [[sampler(1)]],sampler storeS [[sampler(2)]],sampler passS [[sampler(3)]]){
    float3 v=in.world,paint=in.paint,eye=u.words[0].xyz,zenith=u.words[1].xyz,haze=u.words[2].xyz,accent=u.words[3].xyz;float2 streetUV=in.streetUV,tile=in.tile;float kind=in.kind,reach=u.words[13].x,clock=u.words[12].x,lift=u.words[14].y;
    float dist=length(v-eye);float3 n=normalize(cross(dfdx(v),-dfdy(v)));bool solidFace=kind<1.5f||kind==4.f||kind==5.f;float cutoff=solidFace?reach:.88f*reach;
    // Metal raster y is down; original GL_FragCoord.y and dFdy grow up.
    if(draw.w==0.f){float2 glPixel=float2(in.position.x,draw.z-in.position.y);float threshold=fract(52.982f*fract(dot(glPixel,float2(.06711056f,.00583715f))));if(dist>cutoff*.76f&&(dist>=cutoff||smoothstep(cutoff*.76f,cutoff,dist)>threshold))discard_fragment();}
    float3 color=paint;float light=.54f+.3f*n.y+.18f*n.z-.12f*n.x;float2 wall=float2(abs(n.z)>.5f?streetUV.x:streetUV.y,v.y);float rim=1.f-abs(dot(n,eye-v))/max(.001f,dist);
    if(kind<.5f)color*=light;
    else if(kind<1.5f){color=color*light+.12f*zenith+.16f*haze*rim;if(abs(n.y)<.5f){float style=fract(dot(paint,float3(3.1f,7.3f,9.7f)));float2 bay=float2(1.7f+style*2.15f,3.1f+fract(style*5.f)*1.5f),uv=wall/bay+style*14.f,inkAA=.001f+.51f*fwidth(uv);float door=step(.16f,v.y)*(1.f-step(4.32f,v.y));if(door>0.f){float glass=.34f+.24f*sin(floor(wall.x/5.f)*3.f);color=mix(zenith*.18f,accent*.68f+.24f*paint,glass);color*=1.f-.88f*max(x34stripe(wall.x,2.4f,.079f),x34stripe(v.y,3.52f,.066f));color+=accent*.32f*x34line(v.y-1.6f,.044f);}else{float tenant=fract(52.982f*fract(dot(floor(uv),float2(.06711056f,.00583715f))));float glass=x34ink(uv.x,1.f,.21f+.21f*style,inkAA.x)*x34ink(uv.y,1.f,.34f-.18f*style,inkAA.y);color+=mix(accent,float3(1.f,.51f,.77f),step(.74f,tenant))*glass*(.055f+.42f*step(.61f,tenant));color+=paint*x34ink(uv.y,1.f,.033f,inkAA.y)*.57f;}color+=accent*.77f*x34line(v.y-4.39f,.077f);}}
    else if(kind<2.5f)color*=1.22f;
    else if(kind<3.5f){float dx=abs(x34mod(v.x+60.f,120.f)-60.f);float stripe=1.f-smoothstep(.085f,.35f,abs(x34mod(v.z-.59f*dx+clock*4.f,4.f)-2.f));color+=float3(.31f,.98f,1.f)*stripe*(1.f-smoothstep(3.f,4.f,dx));color+=float3(.81f,.23f,.55f)*x34line(dx-6.57f,.14f);}
    else if(kind<4.5f)color*=light+.19f*rough.sample(roughS,wall/24.f).g;
    else if(kind<5.5f){float ribs=.5f+.5f*cos(tile.x*12.566f);color*=light+.15f+.09f*rough.sample(roughS,wall/8.f).g-.26f*ribs;color+=rim*.12f*haze;}
    else if(kind<6.5f){float2 uv=2.f*tile-1.f,q=uv*float2(2.7f,4.4f);float arch=length(float2(uv.x,max(0.f,2.f*uv.y-1.f)));float lead=1.f-max(x34stripe(q.x+q.y,.72f,.035f),x34stripe(q.x-q.y,.72f,.035f));float shard=.52f+.43f*cos(floor((q.x+q.y)/.72f)*2.f+floor((q.x-q.y)/.72f));color=mix(zenith,paint*(.43f+.75f*shard)+float3(.11f,.04f,.32f),lead*(1.f-smoothstep(.88f,.96f,arch)));color+=float3(.64f,.42f,.13f)*x34line(arch-.924f,.018f);}
    else if(kind<7.5f){float flash=.14f*sin(2.7f*clock+.31f*v.y);color*=(.65f+rim*.54f+abs(n.x)*.22f+flash);color+=float3(.22f,.2f,.26f)*pow(rim,2.f);}
    else if(kind==8.f){float slot=abs(n.x)<.1f&&abs(n.z)<.1f?max(fwidth(tile.x),fwidth(tile.y)):0.f;float axis=abs(x34mod(streetUV.x+60.f,120.f)-60.f)<12.f?tile.x:tile.y;color*=1.f-.72f*x34stripe(axis-.2f,.2f,.04f)*(1.f-smoothstep(.04f,.18f,slot));}
    else if(kind<9.5f){float2 water=float2(tile.x*1.5f,v.y*.023f+clock*.24f);float flow=rough.sample(roughS,water).b+rough.sample(roughS,2.f*water).g;float gleam=pow(abs(tile.x-.5f)*2.f,4.f);color+=float3(.47f,.36f,.15f)*flow*flow+.39f*gleam;}
    else if(kind<10.5f){color*=.45f+.53f*tile.y+.17f*rim+.1f*sin(1.7f*clock+.4f*v.y);color+=.13f*accent*pow(tile.x,3.f);}
    else if(kind<11.5f){float3 grain=rough.sample(roughS,streetUV/17.f).rgb;float lane=abs(tile.y-.5f)*2.f,noise=.55f*grain.g+.33f*grain.r+.12f*grain.b;float2 delta=v.xz-u.words[6].xy;float longitudinal=dot(delta,float2(u.words[6].w,-u.words[6].z))-2.15f,side=abs(dot(delta,u.words[6].zw));float sheen=pow(max(0.f,lane-.015f),6.f)*(.09f+.29f*noise);float3 edge=mix(float3(.24f,.87f,1.f),paint,step(.5f,tile.y));color=float3(.143f,.121f,.211f)+float3(.21f,.205f,.29f)*noise+.11f*rim*haze;color+=edge*sheen+.082f*accent*pow(1.f-lane,5.f);color+=float3(.78f,.93f,1.f)*exp(-.073f*abs(longitudinal)-abs(side-.72f)/max(.4f,.1f*longitudinal+.32f))*smoothstep(1.f,3.f,longitudinal)*.56f*exp(-lift);color+=x34rear(v.xz,noise,.42f,u.words[9].x,lift,u);float pad=max(.001f,fwidth(lane));color+=float3(.63f,.59f,.56f)*(1.f-smoothstep(.007f,.007f+pad,abs(lane-.914f)))*(.009f/(.009f+pad));}
    else if(kind==32.f){float glow=1.f-smoothstep(0.f,.56f,distance(tile,float2(.5f,.4f)));color=mix(.48f*paint,float3(.82f,.93f,1.f),glow);}
    else if(kind>=40.f){color=passes.sample(passS,float2(tile.x,1.f-(kind-40.f+.025f+.95f*(1.f-tile.y))/17.f)).rgb;}
    else if(kind>19.5f){float2 panel=float2(tile.x,1.f-(kind-20.f+.015f+.97f*(1.f-tile.y))*.25f);color=stores.sample(storeS,panel).rgb;float gleam=pow(max(0.f,cos(tile.x*18.f+tile.y*1.5f+dot(normalize(v-eye).xz,float2(4.f,2.f)))),12.f);color=color*(1.f-rim*.37f)+.23f*haze*(rim+gleam);}
    else {float2 panel=float2(tile.x,1.f-(kind-12.f+(1.f-tile.y))*.125f);color=adverts.sample(advertS,panel).rgb;float scan=.91f+.09f*sin(tile.y*104.f+clock*3.f);color*=mix(scan,1.f,smoothstep(20.f,100.f,dist));}
    // Original clear stock conditions exactly exclude abyss/storm/squall
    // and PC-relief/lighting variants. They are rejected at plan admission.
    float3 silhouette=solidFace?x34skyline(n,dist,u):haze,lit=mix(color,silhouette,smoothstep(reach*.22f,cutoff*.94f,dist));
    return float4(x34EOTF(lit.x),x34EOTF(lit.y),x34EOTF(lit.z),1.f);
}

// Optional vertex path. Exact original vertex tag remapping, local-space
// rigid transform before the original periodic translation and clip.
inline float4 ashleyFacadeLocal(float3 p,uint tag,constant float4x4* matrices,thread uint& material){
    material=tag;
    if(tag>=200 && tag<228){material=4;return matrices[3+tag-200]*float4(p,1.f);}
    if(tag>=160 && tag<184){uint t=tag-160;material=t%8;return matrices[t/8]*float4(p,1.f);}
    return float4(p,1.f);
}
vertex X34BuildingVary cityAshleyDynamicFacadeVertex(uint id [[vertex_id]],device const X34BuildingVertex* vertices [[buffer(0)]],constant X34BuildingUniform& u [[buffer(1)]],constant float4& draw [[buffer(2)]],constant float4x4* matrices [[buffer(3)]]){
    X34BuildingVertex v=vertices[id];uint material;
    float3 local=ashleyFacadeLocal(float3(v.p),uint(v.tint.w),matrices,material).xyz;
    float3 world=local+float3(draw.x,0.f,draw.y);float4 gl=u.clip*float4(world,1.f);
    uint corner=id%4;X34BuildingVary q;q.position=float4(gl.xy,(gl.z+gl.w)*.5f,gl.w);q.world=world;q.paint=float3(v.tint.xyz)/255.f;q.streetUV=local.xz;q.tile=float2(corner==1||corner==2 ? 1.f:0.f,corner>1 ? 1.f:0.f);q.kind=float(material);return q;
}

// Exact original clear-weather facade reef suffix, from pinned facade.fragment.glsl.
// A separate candidate entry uses the already shared authenticated tide texture.
constexpr sampler x34ReefTideSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
inline float3 x34ReefWaterPattern(float2 point,float tideTime,texture2d<float> tideMap){
    float2 current=float2(.007f,-.009f)*tideTime;
    float2 st=point/45.f;
    float2 move=.019f*float2(sin(st.y*12.56637f+1.23f*tideTime),cos(st.x*12.56637f+tideTime));
    float3 wide=tideMap.sample(x34ReefTideSampler,point.yx/30.f+move-current).rgb;
    float3 fine=tideMap.sample(x34ReefTideSampler,st+current+.041f*wide.gb-move.yx).rgb;
    return fine*(.73f+.43f*wide.g)+wide*.36f;
}
inline float x34ReefFilteredSun(float3 world,float tideTime,texture2d<float> tideMap){
    float3 wave=x34ReefWaterPattern(world.xz-world.y*float2(.52f,-.22f),tideTime,tideMap);
    return (.85f*wave.r+.34f*wave.g)*(.41f+.44f*wave.b);
}
inline float3 x34ReefFogCity(float3 c,float range,float reach,float3 haze,float abyss,float stormZ){
    float r=reach*(1.f-.44f*stormZ);
    float3 dry=mix(c,haze,smoothstep(r*.23f,r*.91f,range)*.85f+smoothstep(r*.68f,r,range)*.15f);
    if(abyss<.001f)return dry;
    float3 scatter=float3(.061f,.48f,.61f)+.31f*haze;
    float depth=1.f-exp(-.009f*max(range-5.f,0.f));
    float3 tinted=c*mix(float3(1.f),float3(.21f,.76f,.92f),depth);
    float3 wet=mix(tinted,mix(scatter,haze,smoothstep(59.f,199.f,range)),depth);
    return mix(dry,wet,abyss);
}

fragment float4 cityX34BuildingReefFragment(X34BuildingVary in [[stage_in]],constant X34BuildingUniform& u [[buffer(1)]],constant float4& draw [[buffer(2)]],texture2d<float> rough [[texture(0)]],texture2d<float> adverts [[texture(1)]],texture2d<float> stores [[texture(2)]],texture2d<float> passes [[texture(3)]],texture2d<float> tideMap [[texture(4)]],sampler roughS [[sampler(0)]],sampler advertS [[sampler(1)]],sampler storeS [[sampler(2)]],sampler passS [[sampler(3)]]){
    float3 v=in.world,paint=in.paint,eye=u.words[0].xyz,zenith=u.words[1].xyz,haze=u.words[2].xyz,accent=u.words[3].xyz;float2 streetUV=in.streetUV,tile=in.tile;float kind=in.kind,reach=u.words[13].x,clock=u.words[12].x,lift=u.words[14].y;
    float dist=length(v-eye);float3 n=normalize(cross(dfdx(v),-dfdy(v)));bool solidFace=kind<1.5f||kind==4.f||kind==5.f;float cutoff=solidFace?reach:.88f*reach;
    // Metal raster y is down; original GL_FragCoord.y and dFdy grow up.
    if(draw.w==0.f){float2 glPixel=float2(in.position.x,draw.z-in.position.y);float threshold=fract(52.982f*fract(dot(glPixel,float2(.06711056f,.00583715f))));if(dist>cutoff*.76f&&(dist>=cutoff||smoothstep(cutoff*.76f,cutoff,dist)>threshold))discard_fragment();}
    float3 color=paint;float light=.54f+.3f*n.y+.18f*n.z-.12f*n.x;float2 wall=float2(abs(n.z)>.5f?streetUV.x:streetUV.y,v.y);float rim=1.f-abs(dot(n,eye-v))/max(.001f,dist);
    if(kind<.5f)color*=light;
    else if(kind<1.5f){color=color*light+.12f*zenith+.16f*haze*rim;if(abs(n.y)<.5f){float style=fract(dot(paint,float3(3.1f,7.3f,9.7f)));float2 bay=float2(1.7f+style*2.15f,3.1f+fract(style*5.f)*1.5f),uv=wall/bay+style*14.f,inkAA=.001f+.51f*fwidth(uv);float door=step(.16f,v.y)*(1.f-step(4.32f,v.y));if(door>0.f){float glass=.34f+.24f*sin(floor(wall.x/5.f)*3.f);color=mix(zenith*.18f,accent*.68f+.24f*paint,glass);color*=1.f-.88f*max(x34stripe(wall.x,2.4f,.079f),x34stripe(v.y,3.52f,.066f));color+=accent*.32f*x34line(v.y-1.6f,.044f);}else{float tenant=fract(52.982f*fract(dot(floor(uv),float2(.06711056f,.00583715f))));float glass=x34ink(uv.x,1.f,.21f+.21f*style,inkAA.x)*x34ink(uv.y,1.f,.34f-.18f*style,inkAA.y);color+=mix(accent,float3(1.f,.51f,.77f),step(.74f,tenant))*glass*(.055f+.42f*step(.61f,tenant));color+=paint*x34ink(uv.y,1.f,.033f,inkAA.y)*.57f;}color+=accent*.77f*x34line(v.y-4.39f,.077f);}}
    else if(kind<2.5f)color*=1.22f;
    else if(kind<3.5f){float dx=abs(x34mod(v.x+60.f,120.f)-60.f);float stripe=1.f-smoothstep(.085f,.35f,abs(x34mod(v.z-.59f*dx+clock*4.f,4.f)-2.f));color+=float3(.31f,.98f,1.f)*stripe*(1.f-smoothstep(3.f,4.f,dx));color+=float3(.81f,.23f,.55f)*x34line(dx-6.57f,.14f);}
    else if(kind<4.5f)color*=light+.19f*rough.sample(roughS,wall/24.f).g;
    else if(kind<5.5f){float ribs=.5f+.5f*cos(tile.x*12.566f);color*=light+.15f+.09f*rough.sample(roughS,wall/8.f).g-.26f*ribs;color+=rim*.12f*haze;}
    else if(kind<6.5f){float2 uv=2.f*tile-1.f,q=uv*float2(2.7f,4.4f);float arch=length(float2(uv.x,max(0.f,2.f*uv.y-1.f)));float lead=1.f-max(x34stripe(q.x+q.y,.72f,.035f),x34stripe(q.x-q.y,.72f,.035f));float shard=.52f+.43f*cos(floor((q.x+q.y)/.72f)*2.f+floor((q.x-q.y)/.72f));color=mix(zenith,paint*(.43f+.75f*shard)+float3(.11f,.04f,.32f),lead*(1.f-smoothstep(.88f,.96f,arch)));color+=float3(.64f,.42f,.13f)*x34line(arch-.924f,.018f);}
    else if(kind<7.5f){float flash=.14f*sin(2.7f*clock+.31f*v.y);color*=(.65f+rim*.54f+abs(n.x)*.22f+flash);color+=float3(.22f,.2f,.26f)*pow(rim,2.f);}
    else if(kind==8.f){float slot=abs(n.x)<.1f&&abs(n.z)<.1f?max(fwidth(tile.x),fwidth(tile.y)):0.f;float axis=abs(x34mod(streetUV.x+60.f,120.f)-60.f)<12.f?tile.x:tile.y;color*=1.f-.72f*x34stripe(axis-.2f,.2f,.04f)*(1.f-smoothstep(.04f,.18f,slot));}
    else if(kind<9.5f){float2 water=float2(tile.x*1.5f,v.y*.023f+clock*.24f);float flow=rough.sample(roughS,water).b+rough.sample(roughS,2.f*water).g;float gleam=pow(abs(tile.x-.5f)*2.f,4.f);color+=float3(.47f,.36f,.15f)*flow*flow+.39f*gleam;}
    else if(kind<10.5f){color*=.45f+.53f*tile.y+.17f*rim+.1f*sin(1.7f*clock+.4f*v.y);color+=.13f*accent*pow(tile.x,3.f);}
    else if(kind<11.5f){float3 grain=rough.sample(roughS,streetUV/17.f).rgb;float lane=abs(tile.y-.5f)*2.f,noise=.55f*grain.g+.33f*grain.r+.12f*grain.b;float2 delta=v.xz-u.words[6].xy;float longitudinal=dot(delta,float2(u.words[6].w,-u.words[6].z))-2.15f,side=abs(dot(delta,u.words[6].zw));float sheen=pow(max(0.f,lane-.015f),6.f)*(.09f+.29f*noise);float3 edge=mix(float3(.24f,.87f,1.f),paint,step(.5f,tile.y));color=float3(.143f,.121f,.211f)+float3(.21f,.205f,.29f)*noise+.11f*rim*haze;color+=edge*sheen+.082f*accent*pow(1.f-lane,5.f);color+=float3(.78f,.93f,1.f)*exp(-.073f*abs(longitudinal)-abs(side-.72f)/max(.4f,.1f*longitudinal+.32f))*smoothstep(1.f,3.f,longitudinal)*.56f*exp(-lift);color+=x34rear(v.xz,noise,.42f,u.words[9].x,lift,u);float pad=max(.001f,fwidth(lane));color+=float3(.63f,.59f,.56f)*(1.f-smoothstep(.007f,.007f+pad,abs(lane-.914f)))*(.009f/(.009f+pad));}
    else if(kind==32.f){float glow=1.f-smoothstep(0.f,.56f,distance(tile,float2(.5f,.4f)));color=mix(.48f*paint,float3(.82f,.93f,1.f),glow);}
    else if(kind>=40.f){color=passes.sample(passS,float2(tile.x,1.f-(kind-40.f+.025f+.95f*(1.f-tile.y))/17.f)).rgb;}
    else if(kind>19.5f){float2 panel=float2(tile.x,1.f-(kind-20.f+.015f+.97f*(1.f-tile.y))*.25f);color=stores.sample(storeS,panel).rgb;float gleam=pow(max(0.f,cos(tile.x*18.f+tile.y*1.5f+dot(normalize(v-eye).xz,float2(4.f,2.f)))),12.f);color=color*(1.f-rim*.37f)+.23f*haze*(rim+gleam);}
    else {float2 panel=float2(tile.x,1.f-(kind-12.f+(1.f-tile.y))*.125f);color=adverts.sample(advertS,panel).rgb;float scan=.91f+.09f*sin(tile.y*104.f+clock*3.f);color*=mix(scan,1.f,smoothstep(20.f,100.f,dist));}
    // Original clear stock conditions exactly exclude abyss/storm/squall
    // and PC-relief/lighting variants. They are rejected at plan admission.
    // Original clear-weather submerged facade branch; storm/squall remain
    // exact zero in typed source admission, not silently ignored.
    float abyss=u.words[12].w;
    if(abyss>.01f&&dist<reach){
      float pattern=x34ReefFilteredSun(v+float3(v.y*.44f,0.f,v.y*.07f),u.words[12].y,tideMap);
      color+=abyss*float3(.18f,.79f,1.f)*pattern*(.3f+.44f*max(0.f,n.y)+.38f*rim);
      color*=mix(float3(1.f),float3(.61f,.8f,.97f),abyss);
      color=mix(color,x34ReefFogCity(color,dist,reach,haze,abyss,u.words[10].z),abyss);
    }
    float3 silhouette=solidFace?x34skyline(n,dist,u):haze,lit=mix(color,silhouette,smoothstep(reach*.22f,cutoff*.94f,dist));
    return float4(x34EOTF(lit.x),x34EOTF(lit.y),x34EOTF(lit.z),1.f);
}
