// Exact original source material equations: street-view.js and nightlife.js
// X28 shader catalog; original geometry is 32B stride, not an approximated prop.
#include <metal_stdlib>
using namespace metal;
struct X30StreetVertex { packed_float3 position; packed_float3 pivot; float hinge; uchar4 tint; };
struct X30StreetInstance { float4x4 matrix; float4 palette,event; };
struct X30StreetUniforms { float4x4 clip,view,projection; float4 camera,haze,accent,metrics,fog; };
static_assert(sizeof(X30StreetVertex)==32,"source vertex stride");
static_assert(sizeof(X30StreetInstance)==96,"source instance stride");
static_assert(sizeof(X30StreetUniforms)==272,"source aligned uniform ABI");
struct X30StreetResult { float3 world,paint; float2 uv; float kind,cover; };
struct X30StreetVary { float4 position [[position]]; float3 world,paint; float2 uv; float kind [[flat]]; float cover [[flat]]; };
inline float4 streetDepth(float4 p) {p.z=(p.z+p.w)*.5f;return p;}
inline float streetNoise(float n) {return fract(sin(n*29.12f+71.7f)*4712.83f);}
inline float3 streetRoll(float3 p,float3 axis,float angle){float c=cos(angle),s=sin(angle);return p*c+cross(axis,p)*s+axis*dot(axis,p)*(1.f-c);}
inline X30StreetResult cityX30StreetProject(X30StreetVertex src,X30StreetInstance i,uint corner,float3 camera){
    const float3 position=float3(src.position),pivot=float3(src.pivot);const float age=i.event.x;
    float3 part=position,delta=float3(0.f);float4x4 m=i.matrix;
    if(age>=0.f&&src.hinge<0.f){
        float2 world=i.event.yz/max(1.f,length(i.event.yz));
        float3 local=transpose(float3x3(m[0].xyz,m[1].xyz,m[2].xyz))*float3(world.x,0.f,world.y);
        float3 axis=normalize(float3(local.z,.0001f,-local.x));
        float t=age*(1.38f+min(.92f,.018f*length(i.event.yz)));float swing=1.57f*smoothstep(0.f,1.f,t);
        if(t>1.f)swing-=.27f*abs(sin((t-1.f)*7.f))*exp(-3.6f*(t-1.f));
        part=streetRoll(position-pivot,axis,swing)+pivot;
    }else if(age>=0.f){
        float a=streetNoise(src.hinge+m[1].w),b=streetNoise(src.hinge+7.13f),speed=length(i.event.yz);
        float2 along=i.event.yz/max(1.f,speed);float drive=min(1.f,speed*.033f);
        float2 velocity=along*(.92f+drive*(2.f+a*7.f))+float2(-along.y,along.x)*((b-.5f)*(3.f+6.f*drive));
        float3 axis=normalize(float3(a-.51f,b-.49f,.3f));float v0=.6f+(2.f+drive*6.f)*b;
        float first=(v0+sqrt(v0*v0+26.f*max(.05f,pivot.y)))/13.f,t=max(0.f,age-first),bounce=max(0.f,t*(first*2.7f-6.5f*t));
        float height=age<first?pivot.y+age*(v0-6.5f*age):bounce;
        float spin=(age-.68f*t)*(3.f+9.f*a);
        part=streetRoll(position-pivot,axis,spin)+pivot;
        delta.xz=velocity*(1.f-exp(-1.28f*age));
        delta.y=height-pivot.y+.074f*smoothstep(0.f,.2f,age)+dot(delta.xz,float2(m[0].w,m[2].w));
    }
    X30StreetResult out;out.world=(m*float4(part,1.f)).xyz+delta;out.cover=i.event.w;
    if(age>=0.f){float3 center=(m*float4(pivot,1.f)).xyz+delta;out.cover*=smoothstep(1.7f,4.6f,distance(center,camera));}
    out.paint=float3(src.tint.xyz)/255.f;out.kind=float(src.tint.w);
    if(out.kind==1.f)out.paint=i.palette.xyz;
    if(out.kind>=6.f){
        if(out.kind==9.f)out.paint=i.event.y==6.f?float3(1.f,.13f,.31f):i.event.y==7.f?float3(1.f,.68f,.11f):float3(.11f,1.f,.78f);
        bool on=age<0.f&&(out.kind==i.event.y||out.kind==9.f);out.paint=on?out.paint*1.63f:out.paint*.13f;
    }
    out.uv=float2(corner==1||corner==2?1.f:0.f,corner>1?1.f:0.f);return out;
}
vertex X30StreetVary cityX30StreetVertex(uint vertexID [[vertex_id]],uint instanceID [[instance_id]],device const X30StreetVertex* vertices [[buffer(0)]],constant X30StreetUniforms& u [[buffer(1)]],constant X30StreetInstance* rows [[buffer(2)]]){
    X30StreetResult q=cityX30StreetProject(vertices[vertexID],rows[instanceID],vertexID%4,u.camera.xyz);
    X30StreetVary out;out.position=streetDepth(u.clip*float4(q.world,1.f));out.world=q.world;out.paint=q.paint;out.uv=q.uv;out.cover=q.cover;out.kind=q.kind;return out;
}
inline float streetEOTF(float x){return x<=.04045f?x*.0773993808f:pow(x*.9478672986f+.0521327014f,2.4f);}
inline float3 streetFog(float3 c,float d,constant X30StreetUniforms& u){
    float r=u.metrics.y*(1.f-.44f*u.fog.x);float3 dry=mix(c,u.haze.xyz,smoothstep(r*.23f,r*.91f,d)*.85f+smoothstep(r*.68f,r,d)*.15f);
    if(u.fog.y<.001f)return dry;
    float3 scatter=float3(.061f,.48f,.61f)+.31f*u.haze.xyz;float depth=1.f-exp(-.009f*max(d-5.f,0.f));
    float3 tinted=c*mix(float3(1.f),float3(.21f,.76f,.92f),depth);
    float3 wet=mix(tinted,mix(scatter,u.haze.xyz,smoothstep(59.f,199.f,d)),depth);return mix(dry,wet,u.fog.y);
}
fragment float4 cityX30StreetFragment(X30StreetVary v [[stage_in]],constant X30StreetUniforms& u [[buffer(1)]],texture2d<float> adverts [[texture(0)]],sampler advertSampler [[sampler(0)]]) {
    // GL_FragCoord and dFdy grow UP from the bottom. Metal's raster Y grows
    // down. Convert both, not the texture UV that already carries GL v=0.
    float2 glPixel=float2(v.position.x,u.metrics.w-v.position.y);
    float threshold=fract(52.982f*fract(dot(glPixel,float2(.06711056f,.00583715f))));
    if(v.cover<.999f&&threshold>v.cover) discard_fragment();
    float3 normal=normalize(cross(dfdx(v.world),-dfdy(v.world)));
    float light=.67f+.24f*normal.y+.17f*normal.z-.137f*normal.x;
    float rim=1.f-abs(dot(normal,normalize(u.camera.xyz-v.world)));
    float3 hue=v.paint*max(.3f,light)+.099f*u.accent.xyz*rim+.061f*u.haze.xyz;
    if(v.kind==2.f||v.kind==9.f)hue=v.paint*1.14f;
    if(v.kind>=6.f&&v.kind<=8.f){float2 p=v.uv*2.f-1.f;float r=dot(p,p);hue=mix(v.paint+max(0.f,1.f-r*2.f)*v.paint.gbr*.27f,float3(.106f,.09f,.16f),smoothstep(.59f,.85f,r));}
    if(v.kind==5.f)hue=v.paint*(1.12f+.32f*sin(13.f*v.world.y+u.metrics.x*5.f+v.world.x+v.world.z));
    if(v.kind==3.f)hue=adverts.sample(advertSampler,float2(v.uv.x,1.f-(5.f+1.f-v.uv.y)*.125f)).rgb;
    float3 c=streetFog(hue,length(v.world-u.camera.xyz),u);
    return float4(streetEOTF(c.x),streetEOTF(c.y),streetEOTF(c.z),1.f);
}
struct X30GlowVertex {float4 position [[position]];float pointSize [[point_size]];float3 hue;};
vertex X30GlowVertex cityX30StreetGlowVertex(uint id [[vertex_id]],constant X30StreetUniforms& u [[buffer(1)]],constant float4* points [[buffer(2)]]){
    float4 point=points[id*2];float3 q=point.xyz;q.xz+=2160.f*floor((u.camera.xz-q.xz)/2160.f+.5f);
    float4 pos=u.view*float4(q,1.f);float d=length(pos.xyz),reach=u.metrics.y;
    float fade=(1.f-smoothstep(.21f*reach,.64f*reach,d))*smoothstep(1.f,5.f,d);X30GlowVertex out;
    if(fade==0.f||pos.z>=0.f){out.position=streetDepth(float4(3.f,3.f,3.f,1.f));out.pointSize=1.f;out.hue=float3(0.f);}
    else{float scale=u.metrics.w*u.projection[1][1]*.5f/(-pos.z);out.pointSize=clamp(scale*point.w,1.f,128.f);pos.z+=min(1.13f,point.w*.2f);out.position=streetDepth(u.projection*pos);float3 tint=points[id*2+1].xyz;out.hue=tint*tint*fade;}
    return out;
}
fragment float4 cityX30StreetGlowFragment(X30GlowVertex v [[stage_in]],float2 point [[point_coord]]){
    float r=2.f*length(point-.5f);return float4(v.hue,.78f*exp(-r*7.f)+.12f*(1.f-smoothstep(.15f,.96f,r)));
}
// Isolated parity lane; test harness reads the same function used by draw.
// Output three float4 per input: world+cover, paint+kind, uv and GL z/w.
kernel void cityX30StreetVertexProbe(device const X30StreetVertex* vertices [[buffer(0)]],constant X30StreetUniforms& u [[buffer(1)]],device const X30StreetInstance* rows [[buffer(2)]],device float4* result [[buffer(3)]],constant uint& count [[buffer(4)]],uint id [[thread_position_in_grid]]){
    if(id>=count)return;X30StreetResult q=cityX30StreetProject(vertices[id],rows[id],id%4,u.camera.xyz);float4 clip=u.clip*float4(q.world,1.f);
    result[3*id]=float4(q.world,q.cover);result[3*id+1]=float4(q.paint,q.kind);result[3*id+2]=float4(q.uv,clip.zw);
}
