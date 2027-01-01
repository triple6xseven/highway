// Exact original tide.js source at 9c9b6057e748332cb172de3b7a96a4158debb9c6.
// Source-only candidate: no textures, no extra pass, no GPU qualification.
#include <metal_stdlib>
using namespace metal;
struct CityReefParticulateUniform {
    float4x4 viewMatrix,projectionMatrix;
    float4 eyeTide,resolutionDepthChoir,sonar;
};
struct ReefPlanktonVertex {
    float3 position [[attribute(0)]];
};
struct ReefShaftVertex {
    float3 position [[attribute(0)]];
    float2 uv [[attribute(1)]];
};
struct ReefPlanktonVarying {
    float4 position [[position]];
    float pointSize [[point_size]];
    float3 hue;
    float bubble;
};
struct ReefShaftVarying {
    float4 position [[position]];
    float2 tile;
    float strength;
};
vertex ReefPlanktonVarying cityReefPlanktonVertex(ReefPlanktonVertex in [[stage_in]],constant CityReefParticulateUniform& src [[buffer(1)]]){
    const float3 position=in.position,cameraPosition=src.eyeTide.xyz;
    const float tideTime=src.eyeTide.w,abyss=src.resolutionDepthChoir.z,choirChord=src.resolutionDepthChoir.w;
    const float4 sonar=src.sonar;
    const float2 resolution=src.resolutionDepthChoir.xy;
    const float4x4 viewMatrix=src.viewMatrix,projectionMatrix=src.projectionMatrix;
    float3 hue;float bubble;
    // BEGIN plankton vertex body

        float id=position.y;
        float t=tideTime;
        bubble=step(.73f,position.z);
        float speed=.018f+.043f*id+.059f*bubble;
        float age=fract(id+t*speed);
        float3 p=float3(48.f*position.x,21.f*age-.3f,48.f*position.z);
        p.xz+=float2(.75f*cos(t*.72f+id*325.f),sin(id*137.f+t*.83f));
        p.xz+=48.f*floor((cameraPosition.xz-p.xz)/48.f+.5f);
        float4 mv=viewMatrix*float4(p,1.f);
        float4 glPosition=projectionMatrix*mv;
        float d=length(mv.xyz);
        float weight=smoothstep(.71f,2.4f,d)*(1.f-smoothstep(12.f,23.f,d))*smoothstep(.0f,.13f,age)*(1.f-smoothstep(.77f,1.f,age));
        float r=.01f+.018f*position.x+bubble*(.018f+.046f*id);
        float ring=sonar.w*max(0.f,1.f-abs(length(p.xz-sonar.xy)-sonar.z)*.1f);
        float pointSize=clamp(r*resolution.y*projectionMatrix[1][1]/max(1.f,-mv.z),1.f,41.f);
        hue=mix(float3(.29f,.82f,1.f),float3(.87f,.41f,1.f),step(.95f,id));
        hue*=abyss*weight*(.4f+.22f*sin(t*2.6f+id*599.f)+.46f*ring+.18f*choirChord);
      
    // END plankton vertex body
    ReefPlanktonVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.pointSize=pointSize;out.hue=hue;out.bubble=bubble;return out;
}
fragment float4 cityReefPlanktonFragment(ReefPlanktonVarying in [[stage_in]],float2 pointCoord [[point_coord]]){
    const float3 hue=in.hue;const float bubble=in.bubble;
    // BEGIN plankton fragment body

        float2 uv=pointCoord*2.f-1.f;
        float r=length(uv);
        float glow=1.f-smoothstep(.01f,.87f,r);
        float rim=(1.f-smoothstep(.04f,.2f,abs(r-.73f)))*.61f;
        float sparkle=1.f-smoothstep(.0f,.4f,length(uv+float2(.34f,.46f)));
        return float4(hue,mix(glow,.08f*glow+rim+sparkle,bubble));
      
    // END plankton fragment body
}
vertex ReefShaftVarying cityReefShaftVertex(ReefShaftVertex in [[stage_in]],uint vertexID [[vertex_id]],
    constant CityReefParticulateUniform& src [[buffer(1)]]){
    const float3 position=in.position,cameraPosition=src.eyeTide.xyz;
    const float2 uv=in.uv;
    const float tideTime=src.eyeTide.w;
    const float4x4 viewMatrix=src.viewMatrix,projectionMatrix=src.projectionMatrix;
    float2 tile;float strength;
    // BEGIN shafts vertex body

        tile=uv;
        float3 p=position;
        p.z+=2160.f*floor((cameraPosition.z-p.z)/2160.f+.5f);
        float phase=float(vertexID/4)*51.35f+tideTime*.68f;
        p.x+=sin(phase)*(1.43f-uv.y);
        float d=distance(cameraPosition,p);
        strength=(.61f+.28f*cos(phase*.86f))*(1.f-smoothstep(58.f,147.f,d))*smoothstep(3.f,16.f,d);
        float4 glPosition=projectionMatrix*viewMatrix*float4(p,1.f);
      
    // END shafts vertex body
    ReefShaftVarying out;
    out.position=glPosition;out.position.z=.5f*(out.position.z+out.position.w);
    out.tile=tile;out.strength=strength;return out;
}
fragment float4 cityReefShaftFragment(ReefShaftVarying in [[stage_in]],constant CityReefParticulateUniform& src [[buffer(1)]]){
    const float2 tile=in.tile;const float strength=in.strength,abyss=src.resolutionDepthChoir.z;
    // BEGIN shafts fragment body

        float mask=1.f-smoothstep(0.f,.99f,abs(tile.x));
        mask*=.83f+.17f*sin(tile.x*35.f);
        mask*=.19f+.57f*smoothstep(.0f,.56f,tile.y);
        mask*=1.f-smoothstep(.66f,1.f,tile.y);
        return float4(.23f,.81f,1.f,.51f*mask*strength*abyss);
      
    // END shafts fragment body
}
