// Generated from exact City source 9c9b6057 (stock inside-opaque).
// Fragment SHA-256 122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d; vertex SHA-256 f92a0e2dc10879917a6a993d65027287fa06ea006d097dc68241ea4639b65cf5.
// This source is not an Apple compile/Metal execution receipt.
#include <metal_stdlib>
using namespace metal;
struct CityStockTerrainUniforms {
    float4 camera,zenith,haze,accent,marker,groundTint,lampOrigin,lampSpread,sonar,carEye,storm,squall;
    float4 time;        // clock,tideTime,submerged,abyss
    float4 atmosphere;  // reach,horizonRange,twilight,detail
    float4 effects;     // fullMirror,lift,courtPulse,shadowRange
    float4 extra;       // playerShadow,choirChord,unused,unused
};
struct CityTerrainDrawUniforms { float4x4 clipFromWorld; float4 tile; };
struct CityTerrainVarying {
    float4 position [[position]];
    float3 world;
    float laneShift;
    float4 localInk;
    float2 trailMark;
    uint hasDistrictFinish [[flat]];
};
constexpr sampler terrainMipSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
constexpr sampler terrainGardenSampler(coord::normalized,address::repeat,filter::linear);
constexpr sampler terrainNearestSampler(coord::normalized,address::repeat,filter::nearest);
inline float cityMod(float x,float y){return x-y*floor(x/y);}
inline float2 cityMod(float2 x,float y){return x-y*floor(x/y);}
// Three r187 colorspace_pars_fragment.glsl.js exact transfer constants.
inline float citySRGBChannel(float x){return x<=0.04045f?x*0.0773993808f:pow(x*0.9478672986f+0.0521327014f,2.4f);}
inline float4 citySRGBToLinear(float4 value){return float4(citySRGBChannel(value.x),citySRGBChannel(value.y),citySRGBChannel(value.z),value.w);}
  float2 dirtRoute(float2 p){
    float2 a=cityMod(p+1080.f,2160.f)-1080.f;
    if(abs(a.x-(-1020.f))<36.f && a.y<=1080.f && a.y>=360.f)
      return float2(abs(a.x-(-1020.f)-sin(((1080.f)-a.y)*0.02617993877991494f)*(4.4f)),1.f);
if(abs(a.x-(-540.f))<36.f && a.y<=-360.f && a.y>=-1080.f)
      return float2(abs(a.x-(-540.f)-sin(((-360.f)-a.y)*0.02617993877991494f)*(-5.7f)),2.f);
if(abs(a.x-(180.f))<36.f && a.y<=720.f && a.y>=360.f)
      return float2(abs(a.x-(180.f)-sin(((720.f)-a.y)*0.02617993877991494f)*(5.1f)),3.f);
    return float2(60.f,0.f);
  }


vertex CityTerrainVarying cityTerrainStockVertex(uint vertexID [[vertex_id]],device const packed_float3* packedVertices [[buffer(0)]],constant CityTerrainDrawUniforms& draw [[buffer(1)]],texture2d<float> bendField [[texture(0)]],texture2d<float> gardens [[texture(1)]]) {
    CityTerrainVarying out;
    float2 tileOrigin=draw.tile.xy;
    float2 central=cityMod(tileOrigin+1080.0f,2160.0f)-1080.0f;
    const float pad=31.0f;
    float2 court=central-480.0f;
    float temple=central.x+480.0f;
    out.hasDistrictFinish=uint((abs(central.x)<73.0f+pad&&abs(central.y)<73.0f+pad)||(abs(court.x)<218.0f+pad&&abs(court.y)<249.0f+pad)||(abs(temple)<19.43f+pad&&abs(central.y)<247.0f+pad));
    float4 p=float4(float3(packedVertices[vertexID]),1.0f);
    p.xz+=tileOrigin; // source heightField already baked into position.y
    float2 uv=(p.xz+1080.0f+1.5f)/2160.0f;
    out.world=p.xyz;
    out.trailMark=dirtRoute(p.xz);
    out.localInk=gardens.sample(terrainGardenSampler,p.xz/2160.0f+0.5f,level(0.0f));
    out.laneShift=bendField.sample(terrainNearestSampler,float2(uv.y,0.5f),level(0.0f)).r;
    out.position=draw.clipFromWorld*p;
    return out;
}

  float3 pocketGround(float2 p){
    float3 outInk=float3(0.f);
    if(p.x<610.f||p.x>990.f)return outInk;
    if(abs(p.x-840.f)<150.f&&abs(p.y-(-960.f))<105.f){
      float2 uv=(p-float2(840.f,-960.f))/float2(150.f,105.f);
      float t=clamp((1.f-dot(uv,uv))*1.24f,0.f,1.f);
      outInk[0]=t*t*(3.f-2.f*t);
    }
if(abs(p.x-840.f)<115.f&&abs(p.y-(240.f))<125.f){
      float2 uv=(p-float2(840.f,240.f))/float2(115.f,125.f);
      float t=clamp((1.f-dot(uv,uv))*1.24f,0.f,1.f);
      outInk[1]=t*t*(3.f-2.f*t);
    }
if(abs(p.x-720.f)<110.f&&abs(p.y-(720.f))<195.f){
      float2 uv=(p-float2(720.f,720.f))/float2(110.f,195.f);
      float t=clamp((1.f-dot(uv,uv))*1.24f,0.f,1.f);
      outInk[2]=t*t*(3.f-2.f*t);
    }
    return outInk;
  }


  // 45 m and 30 m both divide the circumference. Crossing the map seam
  // therefore keeps wave illumination continuous.
  float3 waterPattern(float2 point,constant CityStockTerrainUniforms& srcUniform,texture2d<float> tideMap){
    float2 current=float2(.007f,-.009f)*srcUniform.time.y;
    float2 st=point/45.f;
    float2 move=.019f*float2(sin(st.y*12.56637f+1.23f*srcUniform.time.y),cos(st.x*12.56637f+srcUniform.time.y));
    float3 wide=tideMap.sample(terrainMipSampler,point.yx/30.f+move-current).rgb;
    float3 fine=tideMap.sample(terrainMipSampler,st+current+.041f*wide.gb-move.yx).rgb;
    return fine*(.73f+.43f*wide.g)+wide*.36f;
  }
  float filteredSun(float3 world,constant CityStockTerrainUniforms& srcUniform,texture2d<float> tideMap){
    float3 wave=waterPattern(world.xz-world.y*float2(.52f,-.22f),srcUniform,tideMap);
    return (.85f*wave.r+.34f*wave.g)*(.41f+.44f*wave.b);
  }




  // Advect two banks over the repeating world in whole spatial cycles.
  // Bright window cores penetrate farther than concrete at street level.
  float3 veil(float3 c, float range, float3 world,constant CityStockTerrainUniforms& srcUniform){
    if(srcUniform.storm.z<.002f||srcUniform.time.w>.99f||range<=6.f)return c;
    // The veil starts at six metres. Its two moving waves displace the
    // top of the bank by at most 4+3 m. Above 26+7 m the layer is zero;
    // past the last tint band even its moving hue is entirely overwritten.
    bool above=world.y-srcUniform.camera.y>=33.f;
    bool distant=range>=.82f*srcUniform.atmosphere.x;
    float current=0.f,bank=0.f;
    if(!above||!distant){
      float2 p=world.xz*.002908882f;
      current=sin(p.x*19.f+p.y*11.f+srcUniform.time.x*.081f);
      if(!above){
        float eddy=sin(p.y*33.f-p.x*8.f-srcUniform.time.x*.063f);
        float layer=1.f-smoothstep(1.f,26.f,world.y-srcUniform.camera.y+current*4.f+eddy*3.f);
        bank=layer*(.62f+.23f*current+.15f*eddy);
      }
    }
    float reachFog=smoothstep(6.f,66.f,range);
    float thick=srcUniform.storm.z*(.25f+.75f*srcUniform.storm.z)*reachFog*(.26f+.54f*bank);
    float hot=smoothstep(.57f,1.18f,max(c.x,max(c.y,c.z)));
    float3 cloud=srcUniform.haze.xyz;
    if(!distant){
      float3 glow=mix(float3(.21f,.49f,.59f),float3(.53f,.19f,.53f),.5f+.5f*current);
      cloud=mix(srcUniform.haze.xyz,glow,.48f+.27f*bank);
      cloud=mix(cloud,srcUniform.haze.xyz,smoothstep(.44f*srcUniform.atmosphere.x,.82f*srcUniform.atmosphere.x,range));
    }
    return mix(c,cloud,thick*(1.f-.55f*hot)*(1.f-srcUniform.time.w));
  }
  float3 fogCity(float3 c, float range,constant CityStockTerrainUniforms& srcUniform){
    float r=srcUniform.atmosphere.x*(1.f-.44f*srcUniform.storm.z);
    float3 dry=mix(c,srcUniform.haze.xyz,smoothstep(r*.23f,r*.91f,range)*.85f+smoothstep(r*.68f,r,range)*.15f);
    if(srcUniform.time.w<.001f)return dry;
    float3 scatter=float3(.061f,.48f,.61f)+.31f*srcUniform.haze.xyz;
    float depth=1.f-exp(-.009f*max(range-5.f,0.f));
    float3 tinted=c*mix(float3(1.f),float3(.21f,.76f,.92f),depth);
    float3 wet=mix(tinted,mix(scatter,srcUniform.haze.xyz,smoothstep(59.f,199.f,range)),depth);
    return mix(dry,wet,srcUniform.time.w);
  }
  float edgeInk(float d,float w,float aa){
    return 1.f-smoothstep(w-aa,w+aa,abs(d));
  }
  float line(float d,float w,float dw){return edgeInk(d,w,.001f+.62f*dw);}
  float dashInk(float a,float period,float width,float aa){
    float c=abs(cityMod(a+.5f*period,period)-.5f*period);
    return (1.f-smoothstep(width-aa,width+aa,c))*min(1.f,width*2.f/aa);
  }
  float stripe(float a,float period,float width,float dw){return dashInk(a,period,width,.001f+.51f*dw);}


  float3 rearLight(float2 surfacePoint, float fleck, float wet, float brake, float lift,constant CityStockTerrainUniforms& srcUniform){
    float2 delta=surfacePoint-srcUniform.lampOrigin.xy;
    if(dot(delta,delta)>196.f)return float3(0.f);
    float back=dot(delta,float2(-srcUniform.lampOrigin.w,srcUniform.lampOrigin.z));
    float side=abs(dot(delta,srcUniform.lampOrigin.zw)+.07f*fleck);
    float lamp=side-srcUniform.lampSpread.x;
    float bounce=exp(-lamp*lamp*srcUniform.lampSpread.y);
    bounce=mix(bounce,max(bounce,1.f-smoothstep(.63f,1.08f,side)),srcUniform.lampSpread.z);
    bounce*=exp(-lift-abs(back)*.51f)*smoothstep(-.56f,.17f,back);
    // Only the actual tail lamps illuminate here. Fixed cyan rails at
    // +/-1m used to light the road even during an ordinary drift and
    // contradict custom exhaust colours. The nozzle-aligned, depth-tested
    // plume pass already reflects the displayed nitro's actual colour.
    return float3(1.f,.03f,.095f)*bounce*(.62f+.38f*wet+.4f*fleck+brake*.48f);
  }

  float glasslineLaneGuide(float2 p){
    if(p.y<-251.00f||
      p.y>11.00f)return 1.f;

      if(abs(p.y-(0.00f))<11.f)
        return max(1.f-smoothstep(370.00f,378.00f,p.x),
          smoothstep(702.00f,710.00f,p.x));
      if(abs(p.y-(-120.00f))<11.f)
        return max(1.f-smoothstep(528.50f,536.50f,p.x),
          smoothstep(663.50f,671.50f,p.x));
      if(abs(p.y-(-240.00f))<11.f)
        return max(1.f-smoothstep(526.50f,534.50f,p.x),
          smoothstep(665.50f,673.50f,p.x));
    return 1.f;
  }
  float glasslineBypassArrow(float2 p,float alongAA,float lateralAA,float dist){
    float lane=p.y-120.00f;
    float side=abs(lane)-7.12f;
    if(abs(side)>.98f+lateralAA||dist>100.f)return 0.f;
    float along=p.x-(p.x<540.00f?396.00f:684.00f);
    if(abs(along)>2.24f+alongAA)return 0.f;
    along*=sign(lane);
    float shaft=edgeInk(along+.59f,1.53f,alongAA)*edgeInk(side,.156f,lateralAA);
    float width=.81f*clamp((2.08f-along)/1.52f,0.f,1.f);
    float head=edgeInk(along-1.32f,.76f,alongAA)*edgeInk(side,width,lateralAA);
    return max(shaft,head)*(1.f-smoothstep(65.f,100.f,dist));
  }












fragment float4 cityTerrainStockFragment(CityTerrainVarying stageIn [[stage_in]],constant CityStockTerrainUniforms& srcUniform [[buffer(0)]],texture2d<float> rough [[texture(0)]],texture2d<float> cityInk [[texture(1)]],texture2d<float> tideMap [[texture(2)]]) {
    float3 v=stageIn.world;
    float laneShift=stageIn.laneShift;
    uint hasDistrictFinish=stageIn.hasDistrictFinish;
    float4 localInk=stageIn.localInk;
    float2 trailMark=stageIn.trailMark;

    const float span=2160.f,edge=1080.f,area=480.f,pitch=120.f;
    float2 coord=v.xz,p=coord;
    float dist=length(v-srcUniform.camera.xyz);
    float phase=cityMod(p.x+edge+area,span)-edge;
    float2 lane=abs(cityMod(p+pitch*.5f,pitch)-pitch*.5f);
    if(abs(phase)<pitch*1.5f){
      lane.x=min(abs(phase-laneShift),abs(abs(phase)-pitch));
      if(abs(phase-laneShift)<abs(abs(phase)-pitch))p.x-=laneShift;
    }
    float a=min(lane.x,lane.y);
    float s=lane.x<lane.y?p.y:p.x;
    float2 local=cityMod(coord+edge,span)-edge;
    float2 greek=float2(phase,local.y),cathedral=float2(0.f);
    float focus=0.f,radius=0.f,plaza=0.f,orbit=0.f,track=0.f,path=0.f,court=0.f,yard=0.f;
    if(hasDistrictFinish!=0){
      cathedral=cityMod(coord-area+edge,span)-edge;
      focus=length(local);
      radius=length(cathedral);
      plaza=1.f-smoothstep(72.f,73.f,focus);
      orbit=1.f-smoothstep(135.f,136.f,radius);
      track=1.f-smoothstep(19.f,19.43f,abs(greek.x));
      track*=1.f-smoothstep(197.f,247.f,abs(greek.y));
      yard=max(max(plaza,orbit),track);
      path=abs(cathedral.x);
      court=(1.f-smoothstep(153.f,218.f,path))*(1.f-smoothstep(213.f,249.f,abs(cathedral.y)));
    }
    float road=1.f-smoothstep(10.47f,10.64f,a);
    float3 n=rough.sample(terrainMipSampler,coord/30.f).rgb;
    float wet=rough.sample(terrainMipSampler,coord/float2(80.f,160.f)+float2(.003f*srcUniform.time.x,0.f)).g;
    float fleck=n.r-.47f;
    float grain=max(0.f,1.f-abs(n.g-.48f)*2.f);
    float glow=grain*grain*grain;
    float4 lighting=cityInk.sample(terrainMipSampler,coord/span+.5f);
    float3 ink=lighting.rgb;
    // The court replaces the full street finish. Only its blend band
    // needs both materials. Road interiors skip the sidewalk pattern.
    float glancing=1.f-clamp((srcUniform.camera.y-v.y)/max(dist,.001f),0.f,1.f);
    float shine=glancing*glancing*glancing;
    float2 farUV=coord/float2(30.f,240.f);
    float pools=srcUniform.effects.x>.5f?rough.sample(terrainMipSampler,farUV+float2(.035f*n.g,0.f)).g:.23f+.24f*n.b;
    float3 color=float3(0.f);
    // Evaluate the EXACT original fragment operands on joined quad lanes
    // before any spatially varying court/seal/curb/road/marking branch.
    // Derivatives under divergent flow have undefined MSL results.
    float row=floor((a-10.87f)*1.5f);
    float u=s+row*.742f;
    float arc=0.f;
    float dy=0.f;
    float x=0.f;
    float z=0.f;
    float2 block=float2(0.f);
    float chain=0.f;
    float mid=0.f;
    float orb=0.f;
    float fold=0.f;
    float petal=0.f;
    if(hasDistrictFinish!=0){
      arc=atan2(coord.y,coord.x);
      dy=abs(focus-44.f);
      x=cathedral.x+.18f*fleck+.16f*wet;
      z=cathedral.y+.48f*fleck;
      block=float2(x+2.f*floor(z/2.f),z);
      chain=abs(1.f-abs(path-8.98f)-abs(cityMod(cathedral.y+1.6f,3.2f)-1.6f));
      mid=abs(cityMod(cathedral.y+16.f,32.f)-16.f);
      orb=length(float2(path,mid));
      fold=abs(atan2(path,mid+.001f));
      petal=2.62f+.51f*cos(12.f*fold);
    }
    // Original court texture UV includes the actual prior rough sample.
    float2 courtRippleUV=float2(x/24.f,z/94.f)+.047f*n.rg;
    float2 courtRippleDX=dfdx(courtRippleUV),courtRippleDY=dfdy(courtRippleUV);
    float quadWidth0=fwidth(p.x+p.y);
    float quadWidth1=fwidth(p.x);
    float quadWidth2=fwidth(p.y);
    float quadWidth3=fwidth(a-10.87f);
    float quadWidth4=fwidth(u);
    float quadWidth5=fwidth(a-10.89f);
    float quadWidth6=fwidth(u+.018f);
    float quadWidth7=fwidth(a-11.02f);
    float quadWidth8=fwidth(s-4.f);
    float quadWidth9=fwidth(s);
    float quadWidth10=fwidth(a-11.55f);
    float quadWidth11=fwidth(s+8.f);
    float quadWidth12=fwidth(a+.21f);
    float quadWidth13=fwidth(abs(a-9.78f));
    float quadWidth14=fwidth(s-1.4f);
    float quadWidth15=fwidth(a-9.95f);
    float quadWidth16=fwidth(a-10.7f);
    float quadWidth17=fwidth(dy-2.f);
    float quadWidth18=fwidth(dy-1.6f);
    float quadWidth19=fwidth(dy-2.7f);
    float quadWidth20=fwidth(arc*44.f);
    float quadWidth21=fwidth(focus-70.f);
    float quadWidth22=fwidth(focus-21.f);
    float quadWidth23=fwidth(focus-21.7f);
    float quadWidth24=fwidth(abs(greek.x)-17.f);
    float quadWidth25=fwidth(abs(radius-108.f)-6.f);
    float quadWidth26=fwidth(block.x);
    float quadWidth27=fwidth(block.y);
    float quadWidth28=fwidth(path-9.47f);
    float quadWidth29=fwidth(path-9.06f);
    float quadWidth30=fwidth(path-8.67f);
    float quadWidth31=fwidth(chain);
    float quadWidth32=fwidth(orb-petal);
    float quadWidth33=fwidth(orb-3.54f);
    float quadWidth34=fwidth(orb-3.65f);
    float quadWidth35=fwidth(orb-1.24f);
    float quadWidth36=fwidth(path);
    float quadWidth37=fwidth(radius-45.f);
    float quadWidth38=fwidth(radius-42.f);
    float quadWidth39=fwidth(radius-73.f);
    float quadWidth40=fwidth(radius-44.f);
    // Source road-marking footprints were inside the outer court branch.
    float da=fwidth(a);
    float ds=.001f+.51f*fwidth(s);
    float aa=.001f+.62f*da;
    float repeatAA=.001f+.51f*da;
    float across=lane.x<lane.y?p.x:p.y;
    float acrossAA=.001f+.51f*fwidth(across);
    float crossAA=.001f+.62f*fwidth(max(lane.x,lane.y));
    if(court<1.f){
      float seal=max(yard,road);
      float3 stone=float3(0.f);
      if(seal<1.f){
        stone=srcUniform.groundTint.xyz*(.27f+.29f*n.g+.21f*wet+.21f*fleck);
        stone+=srcUniform.accent.xyz*.083f*stripe(p.x+p.y,4.f,.025f,quadWidth0);
        float grid=max(stripe(p.x,4.f,.031f,quadWidth1),stripe(p.y,4.f,.031f,quadWidth2));
        stone*=1.f-.48f*grid;
        float coast=(1.f-smoothstep(143.f,233.f,abs(local.x)))*(1.f-smoothstep(143.f,233.f,abs(abs(local.y)-area)));
        float woods=(1.f-smoothstep(151.f,236.f,abs(local.x+area)))*(1.f-smoothstep(147.f,230.f,abs(abs(local.y)-area)));
        if(coast>.01f){
          float tide=sin(.59f*local.y+.3f*srcUniform.time.x+13.f*wet);
          float gleam=smoothstep(.57f,.98f,tide)*smoothstep(.41f,.7f,n.b);
          float3 pools=mix(srcUniform.zenith.xyz*.34f,srcUniform.haze.xyz*.82f,.19f+.64f*wet+.11f*tide)+.31f*gleam*srcUniform.accent.xyz;
          stone=mix(stone,pools,coast*smoothstep(12.f,16.f,a));
        }
        if(woods>.01f){
          float3 soil=mix(float3(.066f,.043f,.15f),srcUniform.accent.xyz*.35f,n.b*n.b);
          soil+=.18f*srcUniform.groundTint.xyz*glow+.21f*srcUniform.accent.xyz*smoothstep(.66f,.83f,n.g);
          stone=mix(stone,soil,woods*smoothstep(10.9f,13.f,a));
        }
        float curb=1.f-smoothstep(11.f,13.f,a);
        stone=mix(stone,srcUniform.haze.xyz*.52f+.21f*fleck,curb*.7f);
        if(a>10.42f&&a<22.f&&dist<110.f){
          // Alternating offset paving stones, bevels and slotted srcUniform.storm drains.
          float path=(1.f-max(coast,woods))*(1.f-smoothstep(15.f,22.f,a))*(1.f-smoothstep(55.f,110.f,dist));
          float seam=max(stripe(a-10.87f,.66667f,.014f,quadWidth3),stripe(u,1.484f,.012f,quadWidth4));
          float rim=max(stripe(a-10.89f,.66667f,.016f,quadWidth5),stripe(u+.018f,1.484f,.011f,quadWidth6));
          float3 slab=srcUniform.groundTint.xyz*(.57f+.24f*fleck)+.16f*srcUniform.haze.xyz+.041f*glow;
          slab*=.95f+.054f*sin(row*132.f+floor(u/1.484f)*13.f);
          slab+=.13f*rim;
          slab*=1.f-.74f*seam;
          float gutter=line(a-11.02f,.16f,quadWidth7)*stripe(s-4.f,12.f,.67f,quadWidth8);
          slab=mix(slab,float3(.039f,.042f,.082f)+.24f*stripe(s,.091f,.014f,quadWidth9),gutter);
          slab+=line(a-11.55f,.064f,quadWidth10)*stripe(s,3.f,.5f,quadWidth9)*float3(.85f,.51f,.19f);
          stone=mix(stone,slab,path);
        }
      }
      float3 neon=mix(float3(.98f,.093f,.48f),float3(.078f,.93f,1.f),step(pitch*.5f,cityMod(lane.x<lane.y?p.x:p.y,pitch)));
      // Blend floor and edge lighting at terrain vertices. Use the existing
      // roughness samples for ground variation rather than a new fragment read.
      float living=dot(localInk,float4(1.f));
      if(living>.005f){
        float3 localHue=localInk.x*float3(.89f,.55f,.31f)+localInk.y*float3(.39f,.92f,.99f)
          +localInk.z*float3(1.f,.34f,.1f)+localInk.w*float3(.88f,.52f,.92f);
        neon=neon*(1.f-living*.69f)+localHue*.69f;
        float3 bed=float3(.086f,.25f,.23f)*localInk.x+float3(.23f,.18f,.38f)*localInk.y+float3(.21f,.081f,.12f)*localInk.z+float3(.077f,.25f,.36f)*localInk.w;
        float3 landscape=bed*(.48f+.85f*wet)+localHue*(.17f*glow+.26f*smoothstep(.71f,.91f,n.b));
        float side=smoothstep(11.f,20.f,a);
        stone=stone*(1.f-side*living*.92f)+landscape*side;
      }
      float3 pocketInk=pocketGround(local);
      float pocketCover=dot(pocketInk,float3(1.f));
      if(pocketCover>0.f){
        // Refinish the existing verge strips; leave white/yellow guidance alone.
        // On each side the second tone stays distinct without more emitters.
        float side=step(pitch*.5f,cityMod(lane.x<lane.y?p.x:p.y,pitch));
        float3 rim=pocketInk.x*mix(float3(.31f,.66f,.54f),float3(.19f,.49f,.59f),side)
          +pocketInk.y*mix(float3(.81f,.31f,.16f),float3(.76f,.48f,.21f),side)
          +pocketInk.z*mix(float3(.58f,.47f,.77f),float3(.31f,.45f,.75f),side);
        neon=neon*(1.f-.77f*pocketCover)+.77f*rim;
      }
      if(pocketCover>0.f&&a>12.f){
        // Slate bedding, leaf litter and chalk crust share the resident surface reads.
        // Fade microcontrast before it becomes crawl at the far/mobile LOD.
        float3 soil=pocketInk[0]*float3(0.15f,0.22f,0.24f)+pocketInk[1]*float3(0.26f,0.17f,0.1f)+pocketInk[2]*float3(0.29f,0.29f,0.37f);
        float3 mineral=soil*(.56f+.54f*n.r+.29f*n.b)+.15f*ink*pocketCover;
        float nearby=1.f-smoothstep(27.f,93.f,dist);
        float3 weathering=float3(
          smoothstep(.34f,.66f,.54f*n.r+.46f*n.b)-.5f,
          smoothstep(.42f,.71f,.67f*n.b+.33f*n.r)-.44f,
          smoothstep(.45f,.70f,.70f*n.g+.30f*n.r)-.38f);
        mineral*=1.f+nearby*.43f*dot(pocketInk,weathering);
        float falloff=smoothstep(12.f,21.f,a);
        stone=stone*(1.f-.91f*min(1.f,pocketCover)*falloff)+mineral*.91f*falloff;
      }
      float suburb=(1.f-yard)*smoothstep(10.3f,12.7f,max(lane.x,lane.y));
      float3 asphalt=float3(0.f);
      if(seal>0.f){
        float lamp=exp(-abs(a-10.38f)*.7f);
        asphalt=mix(float3(.096f,.071f,.172f),float3(.025f,.092f,.146f),srcUniform.time.z);
        asphalt+=.16f*fleck+.13f*wet+.04f*n.g;
        asphalt+=srcUniform.haze.xyz*shine*(.14f+.49f*pools+.13f*wet);
        asphalt+=neon*lamp*(.4f+.49f*n.g);
        asphalt+=mix(srcUniform.haze.xyz,srcUniform.accent.xyz,pools)*.11f*glow;
        if(srcUniform.storm.y>.001f&&srcUniform.effects.x>.5f){
          float smear=pow(max(0.f,pools+.25f*wet),3.f);
          float3 mirror=mix(neon,srcUniform.accent.xyz,.19f)*(.32f*exp(-abs(a-7.24f))+.17f*smear);
          asphalt=mix(asphalt,asphalt*.72f+mirror+float3(.14f,.28f,.46f)*smear*shine,srcUniform.storm.y);
        }
        float tracks=exp(-abs(abs(a-4.9f)-.92f)*1.6f);
        asphalt*=1.f-tracks*.13f;
        if(pocketCover>0.f){
          // Broad aggregate at the verge and rubbed wheel tracks, no fine stripes.
          float apron=smoothstep(7.5f,10.45f,a)*(.36f+.64f*n.b);
          float surface=pocketCover*(1.f-smoothstep(25.f,83.f,dist));
          float3 dust=pocketInk.x*float3(.11f,.15f,.15f)+pocketInk.y*float3(.20f,.126f,.063f)
            +pocketInk.z*float3(.19f,.186f,.21f);
          asphalt=asphalt*(1.f-surface*.12f*tracks)+dust*(.17f*apron*surface);
        }
        // A sequence of repaired joints and a recessed gutter break up the
        // regular asphalt tiles. Use signed metres so it stays stable at speed.
        float repair=stripe(s+8.f,29.f,1.4f,quadWidth11)*stripe(a+.21f,2.61f,.51f,quadWidth12);
        float seams=line(abs(a-9.78f),.092f,quadWidth13);
        asphalt*=1.f-suburb*(.13f*repair+.32f*seams);
        asphalt+=suburb*stripe(s-1.4f,6.6f,.38f,quadWidth14)*line(a-9.95f,.13f,quadWidth15)*float3(.39f,.28f,.23f);
      }
      stone*=1.f-suburb*.22f*line(a-10.7f,.76f,quadWidth16);
      color=mix(stone,asphalt,seal);
      color*=1.f-.56f*ink.r;
      color+=(float3(1.f,.017f,.38f)*ink.g+float3(.024f,.63f,.94f)*ink.b)*(.18f+.43f*pools+.15f*fleck);
      float inter=smoothstep(10.f,11.f,max(lane.x,lane.y));
      float markings=inter*(1.f-yard);
      if(trailMark.y>.82f&&a>10.f){
        // Use the surface atlas for gravel grains and two worn wheel ruts.
        float q=abs(trailMark.x+n.r*.17f-.085f);
        float verge=1.f-smoothstep(8.f,13.4f,q+1.6f*n.b);
        float3 rock=trailMark.y<1.5f?float3(.29f,.103f,.112f):
          trailMark.y<2.5f?float3(.227f,.118f,.292f):float3(.4f,.226f,.199f);
        float grooves=smoothstep(.35f,1.3f,abs(q-2.1f));
        float3 path=rock*(.43f+.75f*n.r+.36f*n.g+.25f*grooves);
        path+=rock*max(0.f,n.b-.61f)*1.85f+float3(.36f,.195f,.24f)*(1.f-smoothstep(.055f,.21f+.002f*dist,abs(q-7.f))) * (1.f-smoothstep(42.f,86.f,dist));
        // Close trail finishes share the existing atlas, mesh and pass.
        // Leave the far response and paved crossings on their old path.
        if(dist<99.f && q<13.4f && a>12.f){
          float closeGrain=(1.f-smoothstep(38.f,99.f,dist))*smoothstep(12.f,17.f,a);
          if(trailMark.y<1.5f){
            // Cinder: charcoal ash with warm, angular grains between the tracks.
            float shale=smoothstep(.57f,.84f,n.b)*smoothstep(.36f,.66f,n.g);
            float3 cinder=mix(float3(.105f,.078f,.092f),float3(.30f,.135f,.088f),n.r);
            cinder+=float3(.29f,.10f,.045f)*shale*(.64f+.36f*grooves);
            path=mix(path,cinder,.72f*closeGrain);
          }else if(trailMark.y<2.5f){
            // Orchid: damp violet gravel and shallow pale wash in the ruts.
            float runoff=(1.f-grooves)*smoothstep(.40f,.79f,wet);
            float3 washed=mix(float3(.173f,.118f,.218f),float3(.28f,.225f,.32f),n.g);
            washed+=float3(.077f,.16f,.17f)*runoff+float3(.123f,.078f,.20f)*smoothstep(.64f,.89f,n.r);
            path=mix(path,washed,.68f*closeGrain);
          }else{
            // Siren: continuous wind ripples soften where tyres compress the sand.
            float dune=.5f+.5f*cos(coord.y*1.52f+coord.x*.36f+2.7f*n.g);
            float3 sand=mix(float3(.328f,.206f,.175f),float3(.56f,.39f,.272f),n.r);
            sand+=float3(.085f,.044f,.020f)*dune*(.33f+.67f*grooves);
            path=mix(path,sand,.73f*closeGrain);
          }
        }
        color=mix(color,path,verge*smoothstep(10.f,15.f,a));
      }
      if(markings>0.f){
        float guide=1.f;
        if(lane.y<lane.x&&local.x>360.00f&&local.x<720.00f)
          guide=glasslineLaneGuide(local);
        if(abs(a-10.26f)<.75f+aa){
          color+=edgeInk(a-10.32f,.095f,aa)*neon*markings*1.1f;
          color+=edgeInk(a-9.69f,.105f,aa)*float3(.66f,.83f,.97f)*markings;
          color+=neon*edgeInk(a-10.f,.15f,aa)*dashInk(s,3.2f,.43f,ds)*markings;
          color+=neon*edgeInk(a-10.87f,.13f,aa)*dashInk(s,6.4f,.74f,ds)*markings;
        }
        if(min(abs(a-9.2f),abs(a-54.2f))<.33f+repeatAA)
          color*=1.f-(.34f-.18f*glow)*dashInk(a-9.2f,45.f,.33f,repeatAA)*dashInk(s,1.1f,.29f,ds)*markings;
        if(abs(a-5.f)<.077f+aa)
          color+=edgeInk(a-5.f,.077f,aa)*dashInk(s,11.f,2.15f,ds)*float3(.62f,.67f,.91f)*markings*guide;
        color+=edgeInk(a-.166f,.058f,aa)*float3(1.f,.72f,.23f)*markings*guide;
      }
      if(lane.y<lane.x&&abs(local.y-120.00f)<10.f&&
        local.x>360.00f&&local.x<720.00f){
        float arrow=glasslineBypassArrow(local,ds,acrossAA,dist);
        float3 enamel=float3(.82f,.62f,.34f)*(1.f-.36f*ink.r-.16f*srcUniform.storm.y);
        color=mix(color,enamel,arrow*.93f);
      }
      float crossDist=max(lane.x,lane.y)-12.f;
      if(road>0.f&&abs(crossDist)<1.62f+crossAA){
          color+=float3(.59f,.62f,.65f)*edgeInk(crossDist,1.62f,crossAA)*dashInk(across,1.3f,.34f,acrossAA)*road*(1.f-yard);
      }
      if(plaza>0.f){
        color+=srcUniform.accent.xyz*plaza*(.48f*line(dy-2.f,.114f,quadWidth17)+.5f*line(dy-1.6f,.062f,quadWidth18)+
          .72f*line(dy-2.7f,.34f,quadWidth19)*stripe(arc*44.f,1.7f,.09f,quadWidth20)+.53f*line(focus-70.f,.19f,quadWidth21));
        color+=float3(1.f,.29f,.49f)*plaza*(line(focus-21.f,.224f,quadWidth22)+.63f*line(focus-21.7f,.082f,quadWidth23));
      }
      if(hasDistrictFinish!=0){
        color+=float3(1.f,.67f,.31f)*line(abs(greek.x)-17.f,.19f,quadWidth24)*track;
        color+=srcUniform.accent.xyz*line(abs(radius-108.f)-6.f,.18f,quadWidth25)*orbit;
      }
    }
    // The Drowned Court has a mirror-wet night procession inlaid with
    // brass. The bearing and repeating seams use the same local metres as
    // the crossing judge, including on the far side of the map boundary.
    if(court>.0f){
      float hall=1.f-smoothstep(10.f,12.f,path);
      float nave=max(1.f-smoothstep(99.f,138.f,radius),hall);
      float seam=max(stripe(block.x,4.f,.026f,quadWidth26),stripe(block.y,2.f,.026f,quadWidth27));
      float ripple=rough.sample(terrainMipSampler,courtRippleUV,gradient2d(courtRippleDX,courtRippleDY)).b;
      float3 pavement=float3(.044f,.018f,.112f)+.033f*fleck+float3(.045f,.018f,.09f)*glow;
      pavement+=float3(.025f,.076f,.139f)*ripple;
      pavement*=(1.f-.44f*seam);
      float gleam=.23f+.4f*shine+.62f*pools+.31f*n.g;
      float bands=abs(x+fleck*.71f);
      float soaked=(.66f+.48f*cos(z*.3927f-1.6f*wet))*gleam;
      pavement+=float3(.72f,.19f,.68f)*exp(-abs(bands-7.9f)*.81f)*soaked;
      pavement+=float3(.03f,.54f,.88f)*exp(-abs(bands-5.8f)*.89f)*gleam*.58f;
      pavement+=float3(.82f,.36f,.19f)*exp(-abs(x)*.94f)*(.12f+.37f*glow)*shine;
      pavement+=float3(.31f,.28f,.54f)*pow(max(0.f,2.f*pools-1.f),3.f)*.52f;
      float trim=line(path-9.47f,.098f,quadWidth28)+.48f*line(path-9.06f,.044f,quadWidth29)+.67f*line(path-8.67f,.031f,quadWidth30);
      float3 gold=float3(1.f,.59f,.182f);
      float3 cool=float3(.31f,.89f,1.f);
      pavement+=gold*(trim+.68f*line(chain,.074f,quadWidth31))*.87f;
      float emblem=line(orb-petal,.052f,quadWidth32)+line(orb-3.54f,.02f,quadWidth33)+line(orb-3.65f,.057f,quadWidth34)+.58f*line(orb-1.24f,.037f,quadWidth35);
      emblem+=line(path,.058f,quadWidth36)*smoothstep(3.66f,4.2f,orb)*.88f;
      pavement+=mix(gold,cool,.46f+.38f*cos(.11f*srcUniform.time.x-z*.11f))*emblem*(.55f+1.8f*srcUniform.effects.z);
      float echo=exp(-abs(cityMod(z+8.f-srcUniform.time.x*4.f,16.f)-8.f)*2.f);
      pavement+=float3(.46f,.22f,.71f)*echo*(.23f+srcUniform.effects.z)*glow;
      float3 moat=mix(float3(.015f,.039f,.096f),float3(.12f,.19f,.34f),ripple);
      moat+=float3(.046f,.37f,.45f)*pow(max(0.f,2.f*wet-.25f),3.f)*.11f;
      moat+=float3(.42f,.095f,.33f)*pow(abs(.5f+.5f*cos(.7f*x+.41f*n.g)),8.f)*pools;
      // The gallery's side wings are masonry, not a through street.
      // Keep the open flank avenues and the central nave unchanged.
      float gallery=(1.f-smoothstep(10.f,15.f,abs(cathedral.y-(-120.00f))))
        *smoothstep(13.f,20.f,path)*(1.f-smoothstep(101.f,108.f,path));
      float causeway=max((1.f-smoothstep(11.f,14.f,a))*(1.f-gallery),nave);
      color=mix(color,mix(moat,pavement,causeway)*(1.f-.47f*ink.r),court);
      color+=court*cool*(.56f*line(radius-45.f,.113f,quadWidth37)+.33f*line(radius-42.f,.061f,quadWidth38)+.74f*line(radius-73.f,.181f,quadWidth39));
      color+=court*gold*line(radius-44.f,.06f,quadWidth40);
    }
    // Warm lamps use the remaining channel of the existing shadow atlas.
    color+=float3(1.f,.55f,.144f)*lighting.a*(.175f+.4f*pools+.16f*wet+.25f*shine)*(1.f+.33f*srcUniform.storm.y);
    const float shoreHandoff=.38f;
    if(srcUniform.time.w>.006f){
      // Global shore depth moves continuously, but its two road finishes
      // used to swap in one frame. Preserve the caustic motifs on either side.
      float reefAlpha=smoothstep(.006f,.043f,srcUniform.time.w);
      float seabed=srcUniform.time.w*reefAlpha;
      float ripple=filteredSun(v,srcUniform,tideMap);
      // Route inlays use the existing surface pass. Marks continue across
      // the periodic seam and fade out before the pressure wall.
      float lane=abs(local.x)-120.f;
      if(abs(lane)<10.f && abs(local.y)>610.f){
        float edgeLight=1.f-smoothstep(.08f,.27f,abs(abs(lane)-8.65f));
        float marks=1.f-smoothstep(.1f,.34f,abs(cityMod(local.y-abs(lane)*.54f,12.f)-6.f));
        float3 hue=local.x<0.f?float3(1.f,.61f,.12f):float3(1.f,.11f,.48f);
        color+=hue*seabed*(edgeLight+.46f*marks*(1.f-smoothstep(1.f,2.f,abs(lane))))*
          smoothstep(610.f,670.f,abs(local.y))*(1.f-smoothstep(62.f,145.f,dist));
      }
      // Share the roughness read between both finishes. Through the overlap
      // the srcUniform.time.z shimmer uses n.b, already sampled for the street.
      float liquid=n.b;
      if(srcUniform.time.w>shoreHandoff)
        liquid=mix(liquid,rough.sample(terrainMipSampler,coord/22.f+srcUniform.time.x*float2(.011f,-.016f)).b,smoothstep(shoreHandoff,.68f,srcUniform.time.w));
      color*=mix(float3(1.f),float3(.53f,.71f,.83f),seabed);
      color+=seabed*float3(.27f,.96f,1.f)*ripple*(.39f+.38f*liquid)*(1.f-.33f*road)*(1.f-smoothstep(42.f,122.f,dist));
      color+=seabed*float3(.013f,.18f,.195f)*glow*liquid;
      float echo=abs(distance(v.xz,srcUniform.sonar.xy)-srcUniform.sonar.z);
      color+=reefAlpha*srcUniform.sonar.w*(.44f*exp(-echo*1.6f)+.14f*exp(-echo*.21f))*float3(.32f,.98f,1.f);
      color+=reefAlpha*srcUniform.extra.y*.42f*float3(.85f,.21f,.76f)*(.53f+ripple);
    }
    if(srcUniform.time.z>.15f&&srcUniform.time.w<shoreHandoff){
      float shallow=1.f-smoothstep(.006f,shoreHandoff,srcUniform.time.w);
      // Wet land may already have this layer. Don't pop it in abruptly
      // when a dry approach first acquires its wetness from the reef.
      shallow*=mix(1.f,smoothstep(.15f,.24f,srcUniform.time.z),smoothstep(.006f,.14f,srcUniform.time.w));
      float wave=rough.sample(terrainMipSampler,coord/40.f+float2(.001f,.007f)*srcUniform.time.x).b;
      float caustic=abs(sin(3.2f*wave+.33f*coord.x+.5f*srcUniform.time.x)+cos(.45f*coord.y+5.f*n.g+.27f*srcUniform.time.x));
      color+=float3(.19f,.89f,1.f)*shallow*pow(srcUniform.time.z,2.f)*(.25f*exp(-caustic*6.f)+.059f*glow);
    }
    if(srcUniform.squall.x>.002f&&srcUniform.time.w<.1f){
      float powder=srcUniform.squall.x*smoothstep(.23f,.87f,wet+.47f*fleck);
      // Slush gathers beyond the tyre paths. Keep signs and lanes visible.
      float bank=mix(.78f,.14f+.14f*smoothstep(6.f,10.f,a),road);
      color=mix(color,float3(.63f,.73f,.92f)*(.8f+.15f*n.b)+.19f*ink,powder*bank);
    }
    float2 delta=coord-srcUniform.lampOrigin.xy;
    float front=-(delta.y*srcUniform.lampOrigin.z-delta.x*srcUniform.lampOrigin.w)-2.15f;
    float side=abs(dot(delta,srcUniform.lampOrigin.zw));
    if(front>1.f)color+=float3(.78f,.93f,1.f)*exp(-.073f*front-abs(side-.72f)/max(.4f,.1f*front+.32f))*smoothstep(1.f,3.f,front)*(.29f+.29f*srcUniform.atmosphere.z)*exp(-srcUniform.effects.y);
    color+=rearLight(coord,fleck,wet,srcUniform.carEye.x,srcUniform.effects.y,srcUniform);
    if(srcUniform.storm.z>.002f){
      float cone=1.f-smoothstep(.56f,1.f,side/(2.4f+max(0.f,front)*.33f));
      color+=srcUniform.storm.z*(float3(.13f,.21f,.25f)*cone*smoothstep(.5f,6.f,front)*(1.f-smoothstep(8.f,32.f,front))+.36f*ink);
    }
    // Keep an anchor on the actual terrain through the arc of a jump.
    // The projected contact softens and spreads with wheel clearance.
    if(srcUniform.extra.x>.5f&&srcUniform.effects.y>=.1f&&srcUniform.effects.y<18.f&&srcUniform.effects.w>0.f){
      float blur=.86f+.31f*srcUniform.effects.y;
      float2 patchDist=max(float2(side,abs(front+2.15f))-float2(.68f,1.63f),float2(0.f));
      float shade=(1.f-smoothstep(.06f,blur,length(patchDist)))*.77f*exp(-.158f*srcUniform.effects.y);
      color*=1.f-shade*(1.f-smoothstep(10.f,18.f,srcUniform.effects.y));
    }
    return citySRGBToLinear(float4(veil(fogCity(color,dist,srcUniform),dist,v,srcUniform),1.f));


}
// Numeric probe shared-source contract, not a substitute drawing shader:
// returns original road/plaza/neon/one-metre texture inputs at fixed LOD0.
struct CityMaterialProbe {float4 coordinate;};
struct CityMaterialProbeValue {float4 a,b,c,d;};
kernel void cityTerrainMaterialProbe(device const CityMaterialProbe* probes [[buffer(0)]],device CityMaterialProbeValue* result [[buffer(1)]],constant CityStockTerrainUniforms& srcUniform [[buffer(2)]],constant uint& count [[buffer(3)]],texture2d<float> rough [[texture(0)]],texture2d<float> cityInk [[texture(1)]],uint id [[thread_position_in_grid]]) {
    if(id>=count)return;
    float3 p=probes[id].coordinate.xyz;
    float2 coord=p.xz;
    float2 lane=abs(cityMod(coord+60.0f,120.0f)-60.0f);
    float a=min(lane.x,lane.y);
    float road=1.0f-smoothstep(10.47f,10.64f,a);
    float plaza=1.0f-smoothstep(72.0f,73.0f,length(cityMod(coord+1080.0f,2160.0f)-1080.0f));
    float3 neon=mix(float3(.98f,.093f,.48f),float3(.078f,.93f,1.0f),step(60.0f,cityMod(lane.x<lane.y?coord.x:coord.y,120.0f)));
    float3 n=rough.sample(terrainMipSampler,coord/30.0f,level(0.0f)).rgb;
    float wet=rough.sample(terrainMipSampler,coord/float2(80.0f,160.0f)+float2(.003f*srcUniform.time.x,0.0f),level(0.0f)).g;
    float4 ink=cityInk.sample(terrainMipSampler,coord/2160.0f+.5f,level(0.0f));
    float range=length(p-srcUniform.camera.xyz);
    float3 fogged=fogCity(neon,range,srcUniform);
    result[id].a=float4(a,road,plaza,wet);
    result[id].b=float4(neon,range);
    result[id].c=float4(n,ink.r);
    result[id].d=citySRGBToLinear(float4(fogged,1.0f));
}
