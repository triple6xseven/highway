#include <metal_stdlib>
using namespace metal;

// Exact scoped NON-PERIOD_COAT stock material, including plate glyphs,
// opaque cabin, factory print and mixed triangle corners. Source equations
// shared with qualified Kaido dry profile; added original plate branch.
// No stripe/vinyl, weather, water, fog or browser postprocessing here.
struct LegacyFleetVertex {
    float4 position;
    float4 normal;
    float4 finish;
};
struct LegacyFleetUniforms {
    float4x4 viewProjection;
    float4x4 model;
    float4 eyeBrake;
    float4 paint;
    float4 rim;
    float4 glyphs0,glyphs1;
    float4 plate; // x length (1...8)
};
struct LegacyFleetVarying {
    float4 position [[position]];
    float3 normal;
    float3 eye;
    float4 coat;
    float2 panel;
    float3 world;
};

static float3 safeUnit(float3 v, float3 fallback) {
    float d=dot(v,v);
    return d>1.e-12f ? v*rsqrt(d) : fallback;
}
static float3x3 directNormal(float4x4 m) {
    return float3x3(m[0].xyz,m[1].xyz,m[2].xyz);
}

// Original solid body and solid USE_INSTANCING vertex branches. The optical
// cabin remains tag 5 in an opaque mesh; do NOT create a transparent pass.
static LegacyFleetVarying fleetVertex(LegacyFleetVertex v,float4x4 model,float4x4 instance,
                                  float4 eyeBrake,float3 paint,float3 rim,float4 signs0,float4 signs1,float length,bool wheel) {
    float4 p=v.position;
    float3 axis=v.normal.xyz;
    if(!wheel && v.finish.w==4.f){
        float pitch=min(.068f,.392f/max(1.f,length));
        p.x=v.finish.x<length?(v.finish.x+v.finish.y-length*.5f)*pitch:0.f;
    }
    if(wheel){p=instance*p;axis=directNormal(instance)*axis;}
    LegacyFleetVarying out;
    out.position=model*p;
    out.normal=directNormal(model)*axis;
    out.world=out.position.xyz;out.eye=out.world-eyeBrake.xyz;
    float4 finish=v.finish;
    if(wheel){
        out.panel=float2(0);
        out.coat=finish.w>2.f ? float4(finish.rgb*rim,finish.w-2.f):finish;
        return out;
    }
    out.panel=float2(v.position.x,finish.w<0.f?v.position.y:0.f);
    float3 base=finish.w<0.f ? finish.rgb*paint:finish.rgb;
    if(finish.w<0.f) {
        float facing=abs(out.normal.y);
        base*=(.56f+.5f*facing)*smoothstep(-.075f,.75f,v.position.y);
        base+=paint*.089f;
        base+=float3(.038f,.002f,.023f)*(1.f-facing);
        base+=float3(.052f,.031f,.003f)*facing;
    }
    if(finish.w>1.f&&finish.w<=2.f)base+=eyeBrake.w*float3(.6f,.21f,.095f);
    out.coat=float4(base,finish.w>1.f?0.f:abs(finish.w));
    if(finish.w>2.f)out.coat=float4(finish.rgb*rim,finish.w-2.f);
    if(finish.w==5.f){
        // Source GLSL multiplies a ROW eye direction by mat3(modelMatrix).
        // Do not transpose the model twice or use the world-x axis in place
        // of the authored local window-side normal.
        float3 local=safeUnit(out.eye,float3(0,0,1))*directNormal(model);
        bool sideLight=abs(v.normal.x)>.7f;
        float span=sideLight?v.position.z+.31f*local.z:v.position.x+.38f*local.x;
        out.panel=float2(span,-v.position.y-.26f*local.y);
        out.coat=float4(finish.rgb,-2.f);
    }
    if(finish.w==6.f){out.panel.y=v.position.y;out.coat=float4(finish.rgb,.36f);}
    if(finish.w==4.f){
        uint index=uint(finish.x);
        float glyph=index<4?signs0[index]:signs1[index-4];
        float2 uv=mix(float2(.02f,.035f),float2(.98f,.965f),finish.yz);
        out.panel=(float2(fmod(glyph,16.f),floor(glyph/16.f))+uv)/float2(16.f,8.f);
        out.coat=float4(0.f,0.f,0.f,-1.f);
    }
    return out;
}

static float4 fleetFragment(LegacyFleetVarying in,float plateAlpha) {
    float3 N=safeUnit(in.normal,float3(0,1,0));
    float3 V=safeUnit(in.eye,float3(0,0,1));
    float3 R=reflect(V,N);
    float sky=smoothstep(.015f,.39f,R.y);
    float band=max(0.f,1.f-abs(R.y-.12f)*8.f);
    float rim=1.f-abs(dot(N,V));
    float glare=max(0.f,dot(R,normalize(float3(-.32f,.21f,-1.f))));
    glare*=glare;glare*=glare;glare*=glare;
    float horizon=abs(R.y-.37f)+.19f*abs(R.x+.28f);
    float streak=1.f-smoothstep(0.f,.06f,abs(horizon-.31f));
    float3 rail=mix(float3(1.f,.04f,.42f),float3(.13f,.74f,1.f),smoothstep(-.1f,.3f,R.x));
    float beam=abs(R.y+.08f);
    float3 env=mix(float3(.061f,.007f,.076f),float3(.24f,.062f,.27f),sky);
    env+=float3(.81f,.29f,.07f)*band*band;
    env+=rail*(.51f*streak+.87f*(1.f-smoothstep(0.f,.105f,beam)));
    env+=float3(.99f,.33f,.13f)*glare*glare*glare;
    float3 base=in.coat.rgb;
    float gloss=max(0.f,in.coat.a);
    // Evaluate interpolated source panel.y AND coat.a in fragment; do not
    // interpolate an approximate painted flag.
    bool painted=in.panel.y>0.f && in.coat.a>=0.f;
    if(painted){
        float roll=1.f-smoothstep(0.f,.085f,abs(R.y-.54f+.17f*R.x));
        env+=mix(float3(.48f,.62f,.91f),rail,.34f)*(roll*.68f+sky*(.16f+.42f*rim*rim));
    }
    if(in.coat.a<-.5f && in.coat.a> -1.5f){
        float ink=smoothstep(.15f,.79f,plateAlpha);
        base=mix(float3(1.f,.865f,.68f),float3(.004f,.002f,.014f),ink);
        env=float3(0.f);
    }
    if(in.coat.a< -1.5f){
        float fresnel=rim*rim;
        float y=-in.panel.y;
        float seat=abs(abs(in.panel.x)-.365f);
        float shoulders=.126f*(1.f-smoothstep(.915f,.962f,y));
        float2 head=max(float2(0),float2(seat-.081f-shoulders,y-1.026f));
        float chair=1.f-smoothstep(.034f,.083f,length(head));
        float shade=smoothstep(.70f,1.18f,y)*(1.f-smoothstep(1.16f,1.4f,y));
        float3 inside=float3(.073f,.037f,.13f);
        base=in.coat.rgb+inside*shade*(.51f-.43f*chair);
        float sweep=R.x+.38f*R.y-.27f*R.z;
        float daylight=smoothstep(.74f,1.37f,y+.08f*R.x);
        float gleam=1.f-smoothstep(.003f,.051f,abs(sweep-.41f));
        float fringe=1.f-smoothstep(.002f,.016f,abs(sweep-.482f));
        float3 dusk=mix(float3(.033f,.063f,.17f),float3(.094f,.16f,.29f),sky);
        env=env*.45f+dusk*(.34f+.42f*R.y)+daylight*float3(.11f,.29f,.45f)
            +mix(rail,float3(.8f,.96f,1.f),.72f)*(.32f*gleam+.14f*fringe);
        gloss=.38f+.49f*fresnel;
    }
    return float4(base+gloss*env*(.31f+rim*rim),1.f);
}


struct LegacyFleetPackedVertex {float3 p [[attribute(0)]];float3 n [[attribute(1)]];float4 f [[attribute(2)]];};
static LegacyFleetVertex expand(LegacyFleetPackedVertex v){return {float4(v.p,1),float4(v.n,0),v.f};}
static float4 metalClip(float4 p){p.z=.5f*(p.z+p.w);return p;}
vertex LegacyFleetVarying legacyFleetBodyVS(LegacyFleetPackedVertex packed [[stage_in]],constant LegacyFleetUniforms& u [[buffer(1)]]) {
    LegacyFleetVarying out=fleetVertex(expand(packed),u.model,float4x4(float4(1,0,0,0),float4(0,1,0,0),float4(0,0,1,0),float4(0,0,0,1)),u.eyeBrake,u.paint.rgb,u.rim.rgb,u.glyphs0,u.glyphs1,u.plate.x,false);
    out.position=metalClip(u.viewProjection*out.position);return out;
}
vertex LegacyFleetVarying legacyFleetWheelVS(LegacyFleetPackedVertex packed [[stage_in]],uint instanceID [[instance_id]],
    constant LegacyFleetUniforms& u [[buffer(1)]],constant float4x4* instances [[buffer(2)]]) {
    LegacyFleetVarying out=fleetVertex(expand(packed),u.model,instances[instanceID],u.eyeBrake,u.paint.rgb,u.rim.rgb,u.glyphs0,u.glyphs1,u.plate.x,true);
    out.position=metalClip(u.viewProjection*out.position);return out;
}
fragment float4 legacyFleetFS(LegacyFleetVarying in [[stage_in]],texture2d<float> atlas [[texture(0)]],sampler plateSampler [[sampler(0)]]) {
    // Derivatives evaluated before divergence; sample only actual glyph
    // fragments using the original automatic mip gradient.
    float2 dx=dfdx(in.panel),dy=dfdy(in.panel);
    float plateAlpha=0.f;
    if(in.coat.a<-.5f && in.coat.a> -1.5f)
        plateAlpha=atlas.sample(plateSampler,in.panel,gradient2d(dx,dy)).r;
    return fleetFragment(in,plateAlpha);
}

// Numeric source oracle only: evaluate identical vertex and fragment helpers
// at a 1/3 barycentric centre or original single vertex, base-level atlas.
// GLES observation raster uses unit w and same triangle centre.
struct LegacyFleetProbeInput {
    LegacyFleetVertex a,b,c;
    float4x4 model,instance;
    float4 eyeBrake,paint,rim,signs0,signs1,plate;
    uint4 mode; // x wheel, y triangle
};
struct LegacyFleetProbeOutput {float4 coat,panel,world,color;};
kernel void legacyFleetProbe(device const LegacyFleetProbeInput* inputs [[buffer(0)]],device LegacyFleetProbeOutput* outputs [[buffer(1)]],
    constant uint& count [[buffer(2)]],texture2d<float> atlas [[texture(0)]],sampler plateSampler [[sampler(0)]],uint id [[thread_position_in_grid]]) {
    if(id>=count)return;
    const LegacyFleetProbeInput p=inputs[id];
    LegacyFleetVarying a=fleetVertex(p.a,p.model,p.instance,p.eyeBrake,p.paint.rgb,p.rim.rgb,p.signs0,p.signs1,p.plate.x,p.mode.x!=0);
    if(p.mode.y!=0){
        LegacyFleetVarying b=fleetVertex(p.b,p.model,p.instance,p.eyeBrake,p.paint.rgb,p.rim.rgb,p.signs0,p.signs1,p.plate.x,p.mode.x!=0);
        LegacyFleetVarying c=fleetVertex(p.c,p.model,p.instance,p.eyeBrake,p.paint.rgb,p.rim.rgb,p.signs0,p.signs1,p.plate.x,p.mode.x!=0);
        a.coat=(a.coat+b.coat+c.coat)/3.f;a.panel=(a.panel+b.panel+c.panel)/3.f;
        a.eye=(a.eye+b.eye+c.eye)/3.f;a.normal=(a.normal+b.normal+c.normal)/3.f;a.world=(a.world+b.world+c.world)/3.f;
    }
    LegacyFleetProbeOutput r;
    float plateAlpha=(a.coat.a<-.5f && a.coat.a> -1.5f)?atlas.sample(plateSampler,a.panel,level(0.f)).r:0.f;
    r.coat=a.coat;r.panel=float4(a.panel,plateAlpha,1);r.world=float4(a.world,1);
    r.color=fleetFragment(a,plateAlpha);outputs[id]=r;
}
