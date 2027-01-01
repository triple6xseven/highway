// Exact original source 9c9b6057e748332cb172de3b7a96a4158debb9c6.
// Original wraiths.js 96c7f8f5ec0b7d60658d0a8852fdcbf01c8d25e89d32f074ac6b2a78caa27ab2.
// Keep original procedural surface, near/far geometry and dust point source.
// No new textures, passes, refraction or alternate material. Source shader
// semantics verified; Apple SDK/GPU execution remains unqualified.
#include <metal_stdlib>
using namespace metal;
struct CityReefWraithUniform {
    float4x4 modelView;
    float4x4 glProjection;
    float4 eyeClock;
    float4 originStrength;
    float4 parameters;
};
struct CityReefWraithVarying {
    float4 position [[position]];
    float2 coord;
    float4 pigment;
    float kind [[flat]];
    float edge;
};
struct CityReefWraithDustVarying {
    float4 position [[position]];
    float4 mote;
    float pointSize [[point_size]];
};
static inline float sourceMod(float x,float y){return x-y*floor(x/y);}
vertex CityReefWraithVarying cityReefWraithVertex(uint vertexID [[vertex_id]],uint instanceID [[instance_id]],
    device const float* vertices [[buffer(0)]],constant CityReefWraithUniform& src [[buffer(1)]],device const float4x4* matrices [[buffer(2)]]) {
    const uint base=vertexID*5;
    const float3 position=float3(vertices[base],vertices[base+1],vertices[base+2]);
    const float2 strand=float2(vertices[base+3],vertices[base+4]);
    const float4x4 instanceMatrix=matrices[instanceID];
    const float4x4 modelMatrix=float4x4(float4(1,0,0,0),float4(0,1,0,0),float4(0,0,1,0),float4(src.originStrength.xyz,1));
    const float4x4 modelViewMatrix=src.modelView,projectionMatrix=src.glProjection;
    const float3 cameraPosition=src.eyeClock.xyz;
    const float clock=src.eyeClock.w,strength=src.originStrength.w,farLimit=src.parameters.x;
    const float pi=3.14159265f;
    float kind,edge;float2 coord;float4 pigment;
    // BEGIN exact GLSL medusa vertex body

    float x=position.x, t=position.y;
    kind=position.z;
    coord=float2(x,t);
    edge=0.f;
    float size=length(instanceMatrix[0].xyz);
    float seed=size*7.451f;
    float wave=clock*(1.46f+.128f*size)+seed;
    float pulse=.5f+.5f*sin(wave);
    float spread=.955f+.086f*sin(wave-.91f);
    float hue=.5f+.5f*sin(seed*1.365f);
    float width=0.f;
    float2 card=float2(0.f);
    float3 p=float3(0.f);
    if(kind<.5f || kind==4.f){
      p.y=kind<.5f?.24f:.012f;
      card=float2(x,2.f*t-1.f)*(kind<.5f?float2(1.8f,1.46f):float2(.72f,.79f));
    }else if(kind<=2.f){
      float a=strand.x;
      bool veil=kind>1.5f;
      float fall=t*strand.y;
      float ripple=wave*1.35f+6.f*a+fall*4.f;
      float r=(veil?.33f:.79f)*spread;
      r+=t*(.09f+.13f*sin(ripple*.72f));
      a+=t*(.53f*sin(wave*.65f+a)-.45f);
      float2 radial=float2(cos(a),sin(a));
      float2 drift=float2(.46f*sin(wave*.48f+fall*1.7f),.29f*cos(wave*.78f+fall*1.3f));
      p.xz=radial*r+t*(drift+float2(.37f,.04f))+.08f*t*float2(sin(ripple),cos(1.43f*ripple));
      p.y=.12f-fall*(1.f+.072f*sin(wave+fall));
      float taper=1.f-.84f*t;
      width=veil ? taper*(.108f+.062f*cos(ripple*1.45f)) : .0125f*taper;
      width+=.014f*smoothstep(.957f,1.f,t);
      edge=sin(12.f*fall+wave*2.7f+a);
    }else if(kind==3.f){
      float a=pi*x;
      float petal=cos(10.f*a);
      float rim=smoothstep(.54f,1.f,t);
      float outer=sin(t*1.88f);
      float r=outer*(1.f+rim*(spread-1.f+.039f*petal));
      p.xz=r*float2(cos(a),sin(a));
      p.y=(.84f+.13f*pulse)*cos(t*1.79f)+.088f;
      p.y+=rim*(.061f*petal+.045f*sin(a*5.f+wave)+.027f*sin(20.f*a+wave));
      float3 n=normalize(float3(p.x,1.14f*cos(t*1.79f),p.z));
      float3 toward=normalize(cameraPosition-(modelMatrix*instanceMatrix[3]).xyz);
      edge=1.f-abs(dot(normalize(float3x3(instanceMatrix[0].xyz,instanceMatrix[1].xyz,instanceMatrix[2].xyz)*n),toward));
    }else if(kind==5.f){
      float a=pi*x+.27f*wave;
      float r=.176f*sin(pi*t)*(.93f+.19f*cos(a*5.f));
      p=float3(cos(a)*r,.42f-.82f*t,sin(a)*r);
      edge=.5f+.5f*sin(pi*x*5.f+wave*.47f);
    }else{
      // Small beads follow the same breathing rhythm as the bell.
      float a=strand.x+wave*.18f;
      p=float3(.69f*cos(a),-.19f*strand.y+.12f*sin(2.f*a+wave),.69f*sin(a));
      card=float2(x,2.f*t-1.f)*.079f;
      edge=.5f+.5f*sin(a*5.f+wave*1.9f);
    }
    float4 mv=modelViewMatrix*instanceMatrix*float4(p,1.f);
    float d=-mv.z;
    float fade=smoothstep(3.f,11.f,d)*(1.f-smoothstep(farLimit*.42f,farLimit,d));
    if(kind==1.f || kind==2.f){
      // Give distant thread filaments subpixel coverage without a giant halo.
      float visible=max(width,.00145f*max(0.f,d)/size);
      fade*=min(1.f,.24f+width/visible);
      card.x=x*visible;
    }
    mv.xy+=size*card;
    pigment=float4(hue,pulse,strength*fade,wave);
    float4 glPosition=projectionMatrix*mv;
  
    // END exact GLSL medusa vertex body
    CityReefWraithVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.coord=coord;out.pigment=pigment;out.kind=kind;out.edge=edge;
    return out;
}
// BEGIN exact GLSL wire helper
float wire(float v,float width){
    float px=max(.0005f,fwidth(v));
    return (1.f-smoothstep(width-px*.5f,width+px*.5f,abs(v)))*min(1.f,width*2.5f/px);
  }
  
// END exact GLSL wire helper
fragment float4 cityReefWraithFragment(CityReefWraithVarying in [[stage_in]],bool frontFacing [[front_facing]]) {
    const float2 coord=in.coord;const float4 pigment=in.pigment;
    const float kind=in.kind,edge=in.edge;
    // BEGIN exact GLSL medusa fragment body

    float t=coord.y, x=coord.x;
    float glow=pigment.y, phase=pigment.w;
    float3 ice=float3(.027f,.91f,1.f);
    float3 violet=float3(.53f,.108f,1.f);
    float3 gold=float3(1.f,.52f,.092f);
    float3 silk=mix(ice,violet,.09f+.77f*pigment.x);
    float3 pearl=mix(float3(.29f,1.f,.86f),float3(.78f,.45f,1.f),pigment.x);
    float3 light;
    float alpha=0.f;
    // The part ID is constant across the triangle. Perspective interpolation
    // can otherwise turn a halo (4) into the opaque jewel on some mobile GPUs.
    if(kind<.5f || kind==4.f || kind>5.5f){
      float2 q=float2(x,2.f*t-1.f);
      float r=dot(q,q);
      if(kind<.5f){
        light=silk*(.115f+.038f*glow)*exp(-4.84f*r);
      }else if(kind<5.f){
        light=gold*(.45f+.23f*glow)*exp(-6.3f*r);
        light+=gold*.33f*exp(-abs(q.y)*49.f-abs(x)*3.3f);
      }else{
        light=(.23f+.72f*edge)*(gold*exp(-5.f*r)+float3(1.f,.88f,.5f)*exp(-27.f*r));
      }
      light*=1.f-smoothstep(.64f,1.f,r);
    }else if(kind<=2.f){
      float f=1.f-x*x;
      float w=smoothstep(.86f,1.f,edge);
      float fade=1.f-smoothstep(.76f,1.f,t);
      float3 tip=mix(pearl,gold,smoothstep(.8f,1.f,t));
      if(kind<1.5f){
        light=f*tip*((.5f+w*.54f)*(.2f+.8f*fade)+.85f*smoothstep(.956f,1.f,t));
      }else{
        float curl=.43f+.31f*cos(x*9.f+edge*3.f);
        light=(silk*curl+pearl*.24f*w)*f*fade*.91f;
        light+=gold*.43f*wire(x-.54f*edge,.043f)*fade;
        alpha=f*fade*.23f;
      }
    }else if(kind<3.5f){
      float a=x*31.4159265f;
      float rib=abs(sin(a*.5f));
      float petals=cos(a);
      float tips=wire(t-.978f,.014f)+.52f*wire(t-.91f,.008f);
      float arch=wire(t-.74f-.108f*petals,.009f);
      float leaf=wire(rib-.43f*sin(t*4.15f),.041f);
      float vein=wire(rib,.023f);
      float lace=wire(t-.53f-.13f*cos(a*2.f),.006f);
      float pearlDot=wire(t-.743f,.025f)*wire(rib-.59f,.115f);
      float ray=.5f+.5f*sin(16.f*t-phase*2.f);
      float fresnel=edge*edge*edge;
      light=silk*(.057f+.09f*ray+.24f*fresnel+.13f*petals*petals);
      light+=pearl*(.37f*leaf+.63f*vein+.28f*lace+.93f*tips+.17f*ray*ray);
      light+=gold*(.59f*arch+.86f*pearlDot);
      light+=float3(.35f,.76f,.83f)*fresnel*fresnel*.43f;
      alpha=.32f+.3f*fresnel;
      if(!frontFacing){light*=.29f;alpha*=.37f;}
    }else{
      float gem=1.f-abs(t-.42f);
      light=gold*(.75f+edge*.72f)+float3(1.f,.91f,.54f)*pow(gem,6.f);
      alpha=.76f;
    }
    return float4(light,alpha)*pigment.z;
  
    // END exact GLSL medusa fragment body
}
vertex CityReefWraithDustVarying cityReefWraithDustVertex(uint vertexID [[vertex_id]],
    device const float* vertices [[buffer(0)]],constant CityReefWraithUniform& src [[buffer(1)]]) {
    const uint base=vertexID*3;
    const float3 position=float3(vertices[base],vertices[base+1],vertices[base+2]);
    const float4x4 modelViewMatrix=src.modelView,projectionMatrix=src.glProjection;
    const float clock=src.eyeClock.w,strength=src.originStrength.w,station=src.parameters.y;
    const float2 resolution=src.parameters.zw;
    float4 mote;
    // BEGIN exact GLSL dust vertex body

        float phase=clock*.83f+position.z*7.f;
        float3 p=position;
        p.x+=.62f*sin(phase)+.27f*cos(phase*1.31f);
        p.y+=.86f*cos(phase*.66f)+.2f*sin(phase*1.28f);
        p.z=6.f-sourceMod(p.z-station,92.f);
        float4 mv=modelViewMatrix*float4(p,1.f);
        float d=-mv.z;
        float brightness=.24f+.72f*pow(.5f+.5f*sin(phase*2.f),3.f);
        mote=float4(mix(float3(.048f,.89f,.95f),float3(1.f,.64f,.21f),step(.31f,sin(position.x*71.f))),
          brightness*strength*smoothstep(1.f,8.f,d)*(1.f-smoothstep(42.f,87.f,d)));
        float pointSize=clamp(.19f*resolution.y/max(1.f,d),1.f,15.f);
        float4 glPosition=projectionMatrix*mv;
      
    // END exact GLSL dust vertex body
    CityReefWraithDustVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.mote=mote;out.pointSize=pointSize;return out;
}
fragment float4 cityReefWraithDustFragment(CityReefWraithDustVarying in [[stage_in]],float2 pointCoord [[point_coord]]) {
    const float4 mote=in.mote;
    // BEGIN exact GLSL dust fragment body

        float2 p=pointCoord*2.f-1.f;
        float r=dot(p,p);
        float glint=.42f*exp(-4.f*r)+.76f*exp(-21.f*r);
        return float4(mote.rgb,mote.a*glint);
      
    // END exact GLSL dust fragment body
}
