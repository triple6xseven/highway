#!/usr/bin/env python3
"""Translate the selected non-PC, no-course source shader branches; compile/readback required on Apple."""
from pathlib import Path
import re,sys,hashlib
src=Path(sys.argv[1]);out=Path(sys.argv[2]);H=lambda b:hashlib.sha256(b).hexdigest()
def read(name):return (src/name).read_text()
def body(s):
 i=s.index('void main(){')+len('void main(){');j=s.rfind('}');return s[i:j]
def conv(s):
 s=re.sub(r'\bvec([234])\b',r'float\1',s);s=re.sub(r'\bmat([234])\b',lambda m:'float'+m[1]+'x'+m[1],s)
 s=re.sub(r'\bmod\(', 'modp(',s);s=s.replace('atan(l.y,l.x)','atan2(l.y,l.x)').replace('atan(p.y,p.x)','atan2(p.y,p.x)')
 s=s.replace('gl_FrontFacing','front').replace('gl_FragCoord.xy','screen(in.position,u)')
 s=s.replace('texture2D(rough,1.08*n,-1.)','rough.sample(roughSampler,1.08*n,bias(-1.))')
 s=re.sub(r'texture2D\(rough,', 'rough.sample(roughSampler,',s)
 s=re.sub(r'textureLod\(rough,([^\n;]+?),0\.\)',r'rough.sample(roughSampler,\1,level(0.))',s)
 s=s.replace('sRGBTransferEOTF(', 'eotf4(').replace('gl_FragColor=','return ').replace('discard;', 'discard_fragment();')
 # GLSL decimal literals are float; avoid Metal double arithmetic/overload ambiguity.
 s=re.sub(r'(?<![\w.])((?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?)(?![\w.])',r'\1f',s)
 # GLSL implicit scalar/vector constructors are not all identical to MSL;
 # these selected comparisons use scalar/vector operations and built-ins.
 return s
head='''#include <metal_stdlib>
using namespace metal;
// Source-specific Switchback mobile clear-weather branch only. No generic
// mountain/Arcade/plaza/PC shader paths. Actual source geometry and texture.
struct SBU {float4x4 clip;float4 eye,screen,view,atmos,route,quality,horizonColor,sunWorld,ridges,lampOrigin,lampSpread,tail,right,up,forward;};
constexpr sampler roughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
inline float modp(float a,float b){return a-b*floor(a/b);} inline float2 modp(float2 a,float b){return a-b*floor(a/b);}
inline float3 eotf(float3 c){return select(c/12.92f,pow(max((c+.055f)/1.055f,0.f),float3(2.4f)),c>.04045f);} inline float4 eotf4(float4 c){return float4(eotf(c.xyz),c.w);}
inline float2 screen(float4 p,constant SBU &u){return float2(p.x,u.screen.y-p.y);}
inline float threshold(float4 p,constant SBU &u){return fract(52.982f*fract(dot(screen(p,u),float2(.06711056f,.00583715f))));}
inline float stripe(float x,float width){float aa=.0005f+.64f*fwidth(x);return 1.f-smoothstep(width-aa,width+aa,abs(x));}
inline float repeatStripe(float s,float period,float width,float aa){return 1.f-smoothstep(width-aa,width+aa,abs(modp(s,period)-.5f*period));}
inline float litArea(float x,float width){return floor(x)*width+min(fract(x),width);}
inline float bars(float x,float start,float width){float dx=max(.001f,fwidth(x));float a=x-start-.5f*dx;return clamp((litArea(a+dx,width)-litArea(a,width))/dx,0.f,1.f);}
inline float wire(float v,float width){float px=max(.0005f,fwidth(v));return (1.f-smoothstep(width-px*.5f,width+px*.5f,abs(v)))*min(1.f,width*2.5f/px);}
inline float noise(texture2d<float> rough,float2 p){return rough.sample(roughSampler,p).b;}
inline float sharp(texture2d<float> rough,float2 p){return rough.sample(roughSampler,p).g;}
'''
# Source sky function and rearLight specialized to SBU (not a fake light).
road=read('road.frag.glsl')
rear=road[road.index('  vec3 rearLight'):road.index('\n\n  uniform vec3 horizonColor;')].replace('float lift){','float lift, constant SBU &u){\n    float4 lampOrigin=u.lampOrigin;float3 lampSpread=u.lampSpread.xyz;')
reflection=road[road.index('  vec3 sky(vec2 screen)'):road.index('\n\n  float coverageThreshold()')].replace('vec3 sky(vec2 screen){','vec3 skyReflection(vec2 screen,constant SBU &u){\n    float sun=u.screen.w,aspect=u.view.x,horizon=u.screen.z,scale=u.view.y,submerged=u.atmos.x;')
head+=conv(rear+reflection)
# Original no-course rail and actual circuit pavement branches.
railStart=road.index('        col=vec3(.105,.077,.202)')
rail=road[railStart:road.index('\n      }\n    }else{',railStart)]
grainStart=road.index('      vec2 uv=vec2(x,s);');grainEnd=road.index('      if(passRoad>.5){',grainStart);grain=road[grainStart:grainEnd]
classicStart=road.index('        float glare=exp(-abs(scr.x-sun)');classicEnd=road.index('\n        if(plaza>.5',classicStart);classic=road[classicStart:classicEnd].replace('sky(reflected)','skyReflection(reflected,u)')
circuitStart=road.index('        if(circuit>.5){');circuitEnd=road.index('\n      }\n      col+=neon*stripe',circuitStart);circuit=road[circuitStart:circuitEnd]
endStart=road.index('      col+=neon*stripe(a-7.99');endEnd=road.index('\n    }\n    gl_FragColor=',endStart);ending=road[endStart:endEnd].replace('rearLight(local.xz,fleck,wet,tail.z,lift)','rearLight(local.xz,fleck,wet,tail.z,lift,u)')
head+='''\nstruct RoadOut{float4 position [[position]];float3 local;float2 crossSection;float along;};
vertex RoadOut switchbackRoadV(const device float*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],const device float*station [[buffer(2)]],uint id [[vertex_id]]){
    uint i=id*5;float3 p=float3(vertices[i],vertices[i+1],vertices[i+2]);RoadOut o;o.position=u.clip*float4(p,1);o.local=p;o.crossSection=float2(vertices[i+3],vertices[i+4]);o.along=station[id]*u.route.w;return o;
}
fragment float4 switchbackRoadF(RoadOut in [[stage_in]],constant SBU &u [[buffer(1)]],texture2d<float> rough [[texture(0)]]){
    float x=in.crossSection.x,h=in.crossSection.y,a=abs(x),d=in.along,s=d+u.route.x,alongAA=.0005f+.64f*fwidth(d);
    float2 scr=screen(in.position,u)/u.screen.xy;float3 local=in.local,horizonColor=u.horizonColor.xyz,tail=u.tail.xyz;
    float horizon=u.screen.z,sun=u.screen.w,aspect=u.view.x,clock=u.view.z,dream=u.view.w,detail=u.quality.x,roadRange=u.quality.y,flow=u.quality.w;
    float deep=u.atmos.x,magic=u.atmos.y,nitro=u.atmos.w,lapPosition=u.route.z,direction=u.route.w,lift=0.f,wide=0.f,circuit=1.f,fullMirror=1.f,finishIn=-200.f;float4 storm=float4(0.f);
    float beat=flow>0.f?sin(.327249235f*s-clock*4.5f):0.f;float dist=abs(d),end=roadRange;
    if(dist>end*.81f&&(dist>=end||smoothstep(end*.81f,end,dist)>threshold(in.position,u)))discard_fragment();
    float fog=smoothstep(52.f,.97f*roadRange,dist);float fogEnd=.97f*roadRange;
    if(fog>=1.f&&dist>fogEnd+2.f*fwidth(dist)+.05f)return eotf4(float4(horizonColor,1.f));
    float3 neon=mix(float3(1.f,.045f,.4f),float3(.035f,.87f,1.f),float(x>0.f));
    neon=mix(neon,mix(float3(.94f,.58f,.21f),float3(.11f,.99f,.84f),float(x>0.f)),magic);
    if(nitro>0.f){float lights=1.f-smoothstep(0.f,.32f,abs(sin(.9817477f*s)));neon+=nitro*(.2f+.65f*lights)*float3(.3f,.75f,1.f);}
    if(flow>0.f)neon=mix(neon,float3(.18f,1.f,.84f),flow*(.63f+.32f*beat));
    float3 col;
    if(a>8.3999f&&h>.0001f){float seam=repeatStripe(s,4.f,.044f,alongAA);
'''+conv(rail)+'''\n    }else{\n'''+conv(grain+classic+circuit+ending)+'''\n    }return eotf4(float4(mix(col,horizonColor,fog),1.f));
}
'''
# Horizon original mobile sky/solar disk/ridges/sea, all original atmospheric branches.
head+='''\nstruct EnvOut{float4 position [[position]];float3 vWorld;};
vertex EnvOut switchbackHorizonV(const device packed_float3*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],constant uint &kind [[buffer(2)]],uint id [[vertex_id]]){
    float3 p=float3(vertices[id]);float planeDepth=0.f;
    if(kind==0||kind==1){p.x+=kind==0?u.ridges.x:u.ridges.y;p.z=(-290.f+float(kind)*47.f)*u.route.w;planeDepth=kind==0?.9999875f:.999978f;}
    else if(kind==2){p+=u.eye.xyz;planeDepth=1.f;}
    else if(kind==3){p=p*u.sunWorld.w+u.sunWorld.xyz;planeDepth=.999995f;}
    else {p.z-=204.f*u.route.w;float t=p.z-u.route.y;p.y=-3.6f+sin(t*.58904862f+u.view.z*1.54f+p.x*.18f)*.28f+sin(t*.19634954f+p.x*.45f-u.view.z*1.2f)*.31f;}
    EnvOut o;o.vWorld=p;o.position=u.clip*float4(p,1.f);if(kind!=4)o.position.z=planeDepth*o.position.w;return o;
}
fragment float4 switchbackHorizonF(EnvOut in [[stage_in]],constant SBU &u [[buffer(1)]],constant uint &kind [[buffer(2)]],texture2d<float> rough [[texture(0)]]){
    float3 vWorld=in.vWorld,cameraPosition=u.eye.xyz,horizonColor=u.horizonColor.xyz;
    float2 resolution=u.screen.xy;float horizon=u.screen.z,sun=u.screen.w,aspect=u.view.x,scale=u.view.y,clock=u.view.z,dream=u.view.w;
    float submerged=u.atmos.x,magic=u.atmos.y,dusk=u.atmos.z,detail=u.quality.x,run=u.route.y;
'''
ridge=body(read('horizon.ridge0.frag.glsl'));sky=body(read('horizon.sky.frag.glsl'));sun=body(read('horizon.sun.frag.glsl'));sea=body(read('horizon.sea.frag.glsl'))
# PC canopy GLSL is never active in this scoped clear non-PC phone lane.
sky=re.sub(r'\s*if\(magic<\.1\)col=pcCloudCanopy[^;]+;','',sky)
# Source functions noise()/sharp() use a global GLSL sampler; explicit texture parameter in Metal.
def env(s):
 s=conv(s).replace("float2x2(cos(turn),sin(turn),-sin(turn),cos(turn))","float2x2(float2(cos(turn),sin(turn)),float2(-sin(turn),cos(turn)))");s=re.sub(r'\bnoise\(', 'noise(rough,',s);s=re.sub(r'\bsharp\(', 'sharp(rough,',s);s=s.replace('return eotf4(float4(col,1.f));\n          return;','return eotf4(float4(col,1.f));').replace('return eotf4(float4(pearl,1.f));\n        return;','return eotf4(float4(pearl,1.f));');return s
head+='if(kind<=1){'+env(ridge)+'\n}else if(kind==2){'+env(sky)+'\n}else if(kind==3){'+env(sun)+'\n}else{'+env(sea)+'\n}}\n'
# Source actual instance pools. Preserve distinct source shader material kind.
# 0 basic,1 manta,2 chevron,3 cliff,4 falls,5 wave,6 tower,7 billboard,8 bubble,9 abbey,10 whale,11 shoal,12 wraith.
head+='''\nstruct PropV {float4 position,normal,color,uv,aux;};struct PropI{float4x4 transform;float4 fade;};
struct PropOut {float4 position [[position]];float3 local,normal,world,center;float4 color;float2 uv;float depth,fade;};
vertex PropOut switchbackPropV(const device PropV*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],const device PropI*instances [[buffer(2)]],constant uint &kind [[buffer(3)]],uint id [[vertex_id]],uint iid [[instance_id]]){
    PropV v=vertices[id];PropI i=instances[iid];float3 p=v.position.xyz;PropOut o;
    o.local=p;o.uv=v.uv.xy;o.center=i.transform[3].xyz;o.fade=i.fade.x;o.color=v.color;
    o.normal=float3x3(i.transform[0].xyz,i.transform[1].xyz,i.transform[2].xyz)*v.normal.xyz;
    if(kind==1){float span=abs(p.x)*.2f,phase=u.view.z*1.83f-span*1.8f+i.transform[3].x*.027f;p.y+=span*span*(2.f*sin(phase)+.42f);p.y+=max(0.f,p.z-2.f)*.19f*sin(phase-p.z);}
    else if(kind==4)p.x+=.027f*sin(u.view.z*1.1f+o.uv.y*6.28f);
    else if(kind==5)p.y+=.043f*sin(8.f*p.z+u.view.z*2.35f);
    if(kind==9){o.local=v.aux.xyz;o.normal=normalize(o.normal);}
    if(kind==10||kind==11){float clock=u.view.z,n=float(iid);o.color.xyz=v.aux.xyz;
        if(kind==10){float t=clamp(.41f-p.x*.0535f,0.f,1.f),phase=clock*2.15f+p.x*.235f+i.transform[3].x*.032f;p.z+=t*t*(2.44f*sin(phase)+.31f*sin(phase*1.7f));p.x+=t*t*.6f*cos(phase)*cos(phase);p.y+=smoothstep(1.75f,6.f,abs(p.z))*.73f*sin(clock*1.64f);o.color.xyz+=.095f*float3(.2f,.8f,1.f)*sin(clock*1.32f+p.x*1.14f+p.z*2.1f);}
        else{float t=clamp(.45f-p.x*.7f,0.f,1.f);p.z+=t*t*.27f*sin(n*3.2f+p.x*3.1f+clock*12.f);o.color.xyz=mix(o.color.xyz,o.color.zxy,fract(n*.618f)*.74f);o.color.xyz*=1.f+.32f*cos(n+clock*3.f);}
    }
    float4 world=i.transform*float4(p,1.f);o.world=world.xyz;o.position=u.clip*world;o.depth=o.position.w;
    if(kind==10||kind==11)o.fade=(1.f-smoothstep(46.f,158.f,length(o.world-u.eye.xyz)))*smoothstep(.05f,.76f,max(0.f,u.atmos.x-u.atmos.y));
    return o;
}
fragment float4 switchbackPropF(PropOut in [[stage_in]],constant SBU &u [[buffer(1)]],constant uint &kind [[buffer(3)]],texture2d<float> rough [[texture(0)]],bool front [[front_facing]]){
    float clock=u.view.z,submerged=u.atmos.x,nitro=u.atmos.w,detail=u.quality.x,roadRange=u.quality.y;
    float3 horizonColor=u.horizonColor.xyz,center=in.center,vLocal=in.local,normalV=in.normal,cameraPosition=u.eye.xyz;
    float2 coord=in.uv;float depth=in.depth;
    if(kind<10&&in.fade<1.f&&in.fade<=threshold(in.position,u))discard_fragment();
    if(kind<=1){
        // Same source MeshBasicMaterial linear Fog as the existing native
        // OriginalShowroom shader, including actual district colour weights.
        float3 fogColor=mix(eotf(float3(244.f,120.f,163.f)/255.f),eotf(float3(38.f,54.f,121.f)/255.f),u.atmos.x);
        fogColor=mix(fogColor,eotf(float3(6.f,52.f,82.f)/255.f),u.atmos.y);
        return float4(mix(in.color.xyz,fogColor,smoothstep(45.f,u.quality.y*(.98f-.19f*u.atmos.x),in.depth)),1.f);
    }
    else if(kind==2){float2 p=in.uv;
'''+conv(body(read('coast.chevron.frag.glsl')))+'\n}'
for i,name in enumerate(['district.cliff','district.falls','district.wave','district.tower','district.billboard','district.bubble'],3):
 fragment=body(read(name+'.frag.glsl'))
 # GLSL local identifiers cannot shadow Metal's address-space keyword or
 # generated explicit texture LOD helper. Rename only these source locals
 # BEFORE conversion, preserving all authored expressions and LOD calls.
 if name in ('district.falls','district.wave'):fragment=re.sub(r'\bthread\b','waterThread',fragment)
 if name=='district.tower':fragment=re.sub(r'\blevel\b','facadeLevel',fragment)
 head+='else if(kind=='+str(i)+'){'+conv(fragment)+'\n}'
# Abbey original source selected non-Drowned Court branch.
abbey=body(read('abbey.nave.frag.glsl'));abbey=re.sub(r'#ifdef DROWNED_COURT[\s\S]*?#endif','',abbey);abbey=abbey.replace('#ifndef DROWNED_COURT','').replace('#endif','')
head+='else if(kind==9){float3 pane=in.local,world=in.world;float strength=u.atmos.y,range=u.quality.z;'+conv(abbey)+'\n}'
fauna=body(read('fauna.whale.frag.glsl')).replace('#ifdef WHALE','if(kind==10){').replace('#endif','}')
head+='else if(kind==10||kind==11){float3 vPaint=in.color.xyz,local=in.local;float2 skin=in.uv;float horizonFade=in.fade;'+conv(fauna)+'\n} discard_fragment();return float4(0.f);}\n'
# Wraith uses world-space billboard expansion instead of old modelView.xy
# mutating, mathematically identical with source camera's right/up basis.
wv=body(read('wraith.near.vert.glsl'))
wv=wv.replace('position.x','v.position.x').replace('position.y','v.position.y').replace('position.z','v.position.z').replace('strand.x','v.aux.x').replace('strand.y','v.aux.y')
wv=wv.replace('kind=','kind=')
# Change authored output assignments to explicit scoped locals.
wv=wv.replace('kind=v.position.z;','float kind=v.position.z;').replace('coord=vec2(x,t);','float2 coord=float2(x,t);').replace('edge=0.;','float edge=0.;')
wv=wv.replace('instanceMatrix[','i.transform[').replace('mat3(instanceMatrix)','float3x3(i.transform[0].xyz,i.transform[1].xyz,i.transform[2].xyz)').replace('(modelMatrix*i.transform[3]).xyz','i.transform[3].xyz')
wv=wv.replace('vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);\n    float d=-mv.z;','float4 world=i.transform*float4(p,1.);\n    float d=dot(world.xyz-cameraPosition,u.forward.xyz);')
wv=wv.replace('mv.xy+=size*card;','world.xyz+=size*(card.x*u.right.xyz+card.y*u.up.xyz);')
wv=wv.replace('pigment=vec4(hue,pulse,strength*fade,wave);','float4 pigment=float4(hue,pulse,strength*fade,wave);').replace('gl_Position=projectionMatrix*mv;','WraithOut o;o.position=u.clip*world;o.coord=coord;o.pigment=pigment;o.kind=kind;o.edge=edge;return o;')
wf=body(read('wraith.near.frag.glsl'))
head+='''\nstruct WraithOut{float4 position [[position]];float2 coord;float4 pigment;float kind [[flat]];float edge;};
vertex WraithOut switchbackWraithV(const device PropV*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],const device PropI*instances [[buffer(2)]],constant uint &unused [[buffer(3)]],uint id [[vertex_id]],uint iid [[instance_id]]){
    PropV v=vertices[id];PropI i=instances[iid];float clock=u.view.z,strength=u.atmos.y,farLimit=u.ridges.w;float3 cameraPosition=u.eye.xyz;const float pi=3.14159265f;
'''+conv(wv)+'''\n}
fragment float4 switchbackWraithF(WraithOut in [[stage_in]],constant SBU &u [[buffer(1)]],bool front [[front_facing]]){float2 coord=in.coord;float4 pigment=in.pigment;float kind=in.kind,edge=in.edge;
'''+conv(wf)+'''\n}
'''
head+='''\nstruct PointOut{float4 position [[position]];float size [[point_size]];float4 mote;};
vertex PointOut switchbackPointV(const device PropV*vertices [[buffer(0)]],constant SBU &u [[buffer(1)]],constant uint &kind [[buffer(3)]],uint id [[vertex_id]]){
    float3 origin=vertices[id].position.xyz,p=origin;PointOut o;float clock=u.view.z;
    if(kind==13){p.z=10.f-modp(p.z-u.route.x,96.f);p.x+=sin(clock*.79f+p.y);p.y+=cos(clock*.38f+p.x);float glint=.56f+.39f*sin(clock*1.5f+origin.y*91.f);o.position=u.clip*float4(p,1.f);o.size=clamp(.065f*u.screen.y/max(1.f,o.position.w),1.f,6.f);o.mote=float4(1.f,.75f,.51f,glint);}
    else{float phase=clock*.83f+origin.z*7.f;p.x+=.62f*sin(phase)+.27f*cos(phase*1.31f);p.y+=.86f*cos(phase*.66f)+.2f*sin(phase*1.28f);p.z=6.f-modp(p.z-u.ridges.z,92.f);float d=dot(p-u.eye.xyz,u.forward.xyz);float brightness=.24f+.72f*pow(.5f+.5f*sin(phase*2.f),3.f);o.position=u.clip*float4(p,1.f);o.size=clamp(.19f*u.screen.y/max(1.f,d),1.f,15.f);o.mote=float4(mix(float3(.048f,.89f,.95f),float3(1.f,.64f,.21f),step(.31f,sin(origin.x*71.f))),brightness*u.atmos.y*smoothstep(1.f,8.f,d)*(1.f-smoothstep(42.f,87.f,d)));}return o;
}
fragment float4 switchbackPointF(PointOut in [[stage_in]],float2 uv [[point_coord]],constant uint &kind [[buffer(3)]]){
    if(kind==13)return float4(in.mote.rgb,in.mote.a*(1.f-smoothstep(.15f,.5f,length(uv-.5f))));
    float2 p=uv*2.f-1.f;float r=dot(p,p);float glint=.42f*exp(-4.f*r)+.76f*exp(-21.f*r);return float4(in.mote.rgb,in.mote.a*glint);
}
'''
# MSL stage flat attribute grammar is [[flat]]; stage_in attributes are fixed.
# Disabling selected source PC canopy is scope, not generic shader substitute.
assert 'instanceMatrix' not in head and 'modelViewMatrix' not in head and 'projectionMatrix' not in head and 'gl_FragColor' not in head and 'gl_Position' not in head
out.write_text(head);print('SWITCHBACK_SOURCE_SHADER_CANDIDATE',len(head.encode()),H(head.encode()),'Apple compilation pending')
