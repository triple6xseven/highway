// Exact original source 9c9b6057e748332cb172de3b7a96a4158debb9c6.
// Garden and original islands.glb Manta opaque material source only.
// Existing shared authenticated tide texture; no new light/texture/refraction pass.
// Source token qualification, not Apple SDK/GPU execution evidence.
#include <metal_stdlib>
using namespace metal;
struct CityReefGardenUniform {
    float4x4 viewMatrix,glProjection;
    float4 eyeTide,hazeAbyss,accentChoir,sonar,reachStorm;
};
struct ReefGardenVertex {
    float3 position [[attribute(0)]];
    uchar4 tone [[attribute(1)]];
};
struct ReefMantaVertex {
    float3 position [[attribute(0)]];
    float4 color [[attribute(1)]]; // exact ushort4Normalized source attribute
};
struct ReefGardenVarying {
    float4 position [[position]];
    float3 world,paint;
    float neon,ring;
};
struct ReefMantaVarying {
    float4 position [[position]];
    float3 world,hue;
    float glint;
};
constexpr sampler reefGardenTideSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
static float4 sRGBTransferEOTF(float4 c){
    // Exact Three r187 colorspace_pars_fragment.glsl source branch.
    return float4(select(pow(c.rgb*.9478672986f+float3(.0521327014f),float3(2.4f)),c.rgb*.0773993808f,c.rgb<=float3(.04045f)),c.a);
}
// BEGIN original waterPattern
float3 waterPattern(float2 point,constant CityReefGardenUniform& src,texture2d<float> tideMap){
    float2 current=float2(.007f,-.009f)*src.eyeTide.w;
    float2 st=point/45.f;
    float2 move=.019f*float2(sin(st.y*12.56637f+1.23f*src.eyeTide.w),cos(st.x*12.56637f+src.eyeTide.w));
    float3 wide=tideMap.sample(reefGardenTideSampler,point.yx/30.f+move-current).rgb;
    float3 fine=tideMap.sample(reefGardenTideSampler,st+current+.041f*wide.gb-move.yx).rgb;
    return fine*(.73f+.43f*wide.g)+wide*.36f;
  }
// END original waterPattern
// BEGIN original filteredSun
float filteredSun(float3 world,constant CityReefGardenUniform& src,texture2d<float> tideMap){
    float3 wave=waterPattern(world.xz-world.y*float2(.52f,-.22f),src,tideMap);
    return (.85f*wave.r+.34f*wave.g)*(.41f+.44f*wave.b);
  }
// END original filteredSun
// BEGIN original fogCity
float3 fogCity(float3 c,float range,constant CityReefGardenUniform& src){
    float r=src.reachStorm.x*(1.f-.44f*src.reachStorm.y);
    float3 dry=mix(c,src.hazeAbyss.xyz,smoothstep(r*.23f,r*.91f,range)*.85f+smoothstep(r*.68f,r,range)*.15f);
    if(src.hazeAbyss.w<.001f)return dry;
    float3 scatter=float3(.061f,.48f,.61f)+.31f*src.hazeAbyss.xyz;
    float depth=1.f-exp(-.009f*max(range-5.f,0.f));
    float3 tinted=c*mix(float3(1.f),float3(.21f,.76f,.92f),depth);
    float3 wet=mix(tinted,mix(scatter,src.hazeAbyss.xyz,smoothstep(59.f,199.f,range)),depth);
    return mix(dry,wet,src.hazeAbyss.w);
  }
// END original fogCity
vertex ReefGardenVarying cityReefGardenVertex(ReefGardenVertex in [[stage_in]],uint instanceID [[instance_id]],
    constant CityReefGardenUniform& src [[buffer(1)]],device const float4x4* matrices [[buffer(2)]]) {
    const float4x4 instanceMatrix=matrices[instanceID],projectionMatrix=src.glProjection,viewMatrix=src.viewMatrix;
    const float3 position=in.position;
    const float4 tone=float4(in.tone),sonar=src.sonar;
    const float tideTime=src.eyeTide.w;
    float3 v,paint;float neon,ring;
    // BEGIN garden vertex body

    float3 root=instanceMatrix[3].xyz;
    float3 p=position;
    float phase=root.x*.66f+root.z*.43f;
    float age=tideTime*1.35f+phase;
    float dx=length(root.xz-sonar.xy);
    ring=sonar.w*max(0.f,1.f-abs(dx-sonar.z)*.069f);
    float amount=pow(max(0.f,p.y*.19f),1.25f);
    p.x+=sin(age+.72f*p.y)*amount*.39f+.31f*amount+.31f*ring;
    p.z+=cos(age*1.46f+p.y)*amount*.18f;
    v=(instanceMatrix*float4(p,1.f)).xyz;
    paint=tone.rgb/255.f;
    neon=tone.w*.00392156f*(.74f+.26f*sin(age+p.y*1.73f));
    float4 glPosition=projectionMatrix*viewMatrix*float4(v,1.f);
  
    // END garden vertex body
    ReefGardenVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.world=v;out.paint=paint;out.neon=neon;out.ring=ring;return out;
}
fragment float4 cityReefGardenFragment(ReefGardenVarying in [[stage_in]],
    constant CityReefGardenUniform& src [[buffer(1)]],texture2d<float> tideMap [[texture(0)]]) {
    const float3 v=in.world,paint=in.paint,cameraPosition=src.eyeTide.xyz,accent=src.accentChoir.xyz;
    const float neon=in.neon,ring=in.ring;
    // GLSL framebuffer upward dFdy -> negate Metal downward derivative.
    // BEGIN garden fragment body

    float d=distance(v,cameraPosition);
    float3 normal=normalize(cross(dfdx(v),-dfdy(v)));
    float rim=1.f-abs(dot(normal,normalize(v-cameraPosition)));
    float light=.48f+.32f*normal.y+.24f*normal.z-.22f*normal.x;
    float3 tint=paint*(light+rim*.27f+.86f*neon);
    if(d<70.f)tint+=filteredSun(v,src,tideMap)*float3(.17f,.56f,.67f)*(.34f+.59f*paint.b);
    tint+=neon*neon*float3(.31f,.28f,.39f);
    tint+=ring*(paint+.5f*accent)*(.55f+.55f*rim+neon);
    return sRGBTransferEOTF(float4(fogCity(tint,d,src),1.f));
  
    // END garden fragment body
}
vertex ReefMantaVarying cityReefMantaVertex(ReefMantaVertex in [[stage_in]],uint instanceID [[instance_id]],
    constant CityReefGardenUniform& src [[buffer(1)]],device const float4x4* matrices [[buffer(2)]]) {
    const float4x4 instanceMatrix=matrices[instanceID],projectionMatrix=src.glProjection,viewMatrix=src.viewMatrix;
    const float3 position=in.position;const float4 color=in.color;
    const float tideTime=src.eyeTide.w,choirChord=src.accentChoir.w;
    float3 v,hue;float glint;
    // BEGIN manta vertex body

        float3 p=position;
        float reach=abs(p.x)*.2f;
        float phase=tideTime*1.41f+instanceMatrix[0].w*1.75f-reach*2.35f-p.z*.29f;
        float wave=sin(phase);
        p.y+=reach*reach*(2.03f*wave+.34f);
        p.x*=1.f-reach*reach*.103f*wave*wave;
        float tail=max(0.f,p.z-2.f);
        p.y+=tail*.18f*sin(phase-p.z*.69f);
        p.x+=.22f*tail*cos(phase-.65f*p.z);
        v=(instanceMatrix*float4(p,1.f)).xyz;
        hue=sqrt(color.rgb);
        glint=pow(.5f+.5f*wave,5.f)*(.46f+.4f*choirChord);
        float4 glPosition=projectionMatrix*viewMatrix*float4(v,1.f);
      
    // END manta vertex body
    ReefMantaVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.world=v;out.hue=hue;out.glint=glint;return out;
}
fragment float4 cityReefMantaFragment(ReefMantaVarying in [[stage_in]],
    constant CityReefGardenUniform& src [[buffer(1)]],texture2d<float> tideMap [[texture(0)]]) {
    const float3 v=in.world,hue=in.hue,cameraPosition=src.eyeTide.xyz,accent=src.accentChoir.xyz;
    const float glint=in.glint,choirChord=src.accentChoir.w;
    // BEGIN manta fragment body

        float3 n=normalize(cross(dfdx(v),-dfdy(v)));
        float rim=1.f-abs(dot(normalize(v-cameraPosition),n));
        float3 color=hue*(.83f+glint)+.21f*rim*rim*accent;
        color+=float3(.16f,.42f,.71f)*(filteredSun(v,src,tideMap)+glint*.56f);
        color+=choirChord*mix(float3(.35f,.082f,.48f),float3(.23f,.71f,.64f),glint);
        return sRGBTransferEOTF(float4(fogCity(color,distance(v,cameraPosition),src),1.f));
      
    // END manta fragment body
}
