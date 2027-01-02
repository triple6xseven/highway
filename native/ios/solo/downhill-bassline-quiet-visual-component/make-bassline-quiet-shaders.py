#!/usr/bin/env python3
"""Translate only the authentic muted visual material branches. No audio,
external asset fetch, waveform, music source, analyser, or variable spectrum.
These are uncompiled private shader sources, not Apple/GPU qualification."""
import pathlib,hashlib,json,re,sys
source,stock,out=map(pathlib.Path,sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest();a=json.loads((source/'BasslineSourceAppearance.json').read_bytes());assert H((source/'BasslineSourceAppearance.json').read_bytes())=='40d9c1746eed26b666b1fe55a818ed931ddf3434321197015eea1f59cdfecd6d' and a['visualOnly'] and not a['actualAudioInput'];pins=a['sourceVisualShaderFiles'];src={}
for n,p in pins.items():
 for ext,key in [('vertex','vertexSHA'),('fragment','fragmentSHA')]:
  b=(source/p[ext]).read_bytes();assert H(b)==p[key];src[n+'.'+ext]=b.decode()
base=stock.read_text();head='''#include <metal_stdlib>
using namespace metal;
// Exact original authored visual-only quiet branches. Every measured
// spectral value is a compile-time zero. No audio uniforms or API.
constant float quietBand[16]={0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0};
constant float3 quietEnergy=float3(0),quietPhase=float3(0),quietAccent=float3(0);
constant float quietBass=0,quietPulse=0,quietLevel=0,quietActive=0;
static inline float glmod(float x,float y){return x-y*floor(x/y);}
static inline float threshold(float2 q){return fract(52.982*fract(dot(q,float2(.06711056,.00583715))));}
static inline bool dissolve(float d,float start,float end,float t){return d>start&&(d>=end||smoothstep(start,end,d)>t);}
static inline float3 srgbEOTF(float3 c){return select(pow(max(c*.9478672986+float3(.0521327014),float3(0)),float3(2.4)),c*.0773993808,c<=float3(.04045));}
constexpr sampler roughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
struct SceneU{float4x4 vp;float4 centerDepth,eyeRange,tintAngle,lowClock,highHeight;};
struct SkyOut{float4 position [[position]];float3 ray;};
'''
# MSL screen origin is top-left; source WebGL derivatives use lower-left.
def gl(s):
 s=re.sub(r'\bvec([234])\b',r'float\1',s);s=re.sub(r'\batan\(', 'atan2(', s);s=re.sub(r'\bmod\(', 'glmod(',s);s=re.sub(r'\binversesqrt\(', 'rsqrt(',s);s=re.sub(r'\bdFdx\(', 'dfdx(',s);s=re.sub(r'\bdFdy\(([^()]*)\)',r'(-dfdy(\1))',s)
 for x,y in {'musicBands':'quietBand','musicEnergy':'quietEnergy','musicPhase':'quietPhase','musicAccent':'quietAccent','musicBass':'quietBass','musicPulse':'quietPulse','musicLevel':'quietLevel','musicActive':'quietActive','musicTau':'visualTau','farEnergy':'quietEnergy','farPhase':'quietPhase','farAccent':'quietAccent'}.items():s=re.sub(r'\b'+x+r'\b',y,s)
 return s
# The source shader functions receive an actual visual clock and texture,
# never signal information. Pass both explicitly through the helper graph
# (Metal has no global mutable texture/uniform objects).
def add_context(code):
 names=set(re.findall(r'^\s*(?:float[234]?)\s+(\w+)\s*\(',code,re.M));edits=[]
 pattern=re.compile(r'\b('+'|'.join(sorted(names,key=len,reverse=True))+r')\s*\(')
 for m in pattern.finditer(code):
  start=m.end();depth=1;j=start
  while depth and j<len(code):
   if code[j]=='(':depth+=1
   elif code[j]==')':depth-=1
   j+=1
  assert depth==0;end=j-1;line=code[code.rfind('\n',0,m.start())+1:m.start()];decl=re.fullmatch(r'\s*float[234]?\s+',line) is not None
  v=(', ' if code[start:end].strip() else '')+('float quietClock, texture2d<float> quietRough' if decl else 'quietClock, quietRough');edits.append((end,v))
 for i,v in sorted(edits,reverse=True):code=code[:i]+v+code[i:]
 return code
sky=src['BasslineSky.fragment'];i=sky.index('  vec4 basslineEnergy()');j=sky.rindex('  void main(){');s=gl(sky[i:j]);s=s.replace('const float bassTau','constant float bassTau');s=re.sub(r'\bclock\b','quietClock',s);s=s.replace('texture2D(rough,','quietRough.sample(roughSampler,');s=add_context(s)
# Actual original sky's linear dither preserved, no audio or alternate image.
s+= '''\nfragment float4 basslineQuietSkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]],texture2d<float> quietRough [[texture(0)]]) {
 float3 r=normalize(in.ray),sky=srgbEOTF(bassSky(r,u.lowClock.w,quietRough));
 float2 coord=float2(in.position.x,u.highHeight.w-in.position.y);
 float noise=fract(52.9829*fract(dot(coord,float2(.06711056,.00583715))))-.5;
 return float4(clamp(sky+noise*.0039*smoothstep(-.18,-.12,r.y),0.,1.),1.);
}\n'''
# Actual reactive paint6 at zero, not the smaller generic paint6 fallback.
road=src['BasslineRoad.fragment'];h=road[road.index('  float basslineBand('):road.index('  vec3 blackSunAsphalt(')];h=gl(h).replace('const float visualTau','constant float visualTau');h=h.replace('float3 basslineGloss(float3 neon,float x,float s,float wet,float3 grain,float3 grit){','float3 basslineGloss(float3 neon,float x,float s,float wet,float3 grain,float3 grit,float3 local,float3 cameraPosition,float3 horizonColor){').replace('if(fullMirror>.5){','if(true){');assert 'if(fullMirror' not in h
roadU=base[base.index('struct RoadU {'):base.index('struct PaintOut')];roadCommon=base[base.index('struct RoadOut {'):base.index('fragment float4 saffronRoadFragment')];z=roadCommon.index('vertex RoadOut saffronRoadVertex');e=roadCommon.index('static inline float glmod');roadCommon=roadCommon[:z]+roadCommon[e:];roadCommon=roadCommon.replace('static inline float glmod(float x,float y){return x-y*floor(x/y);}\n','').replace('static inline float threshold(float2 q){return fract(52.982*fract(dot(q,float2(.06711056,.00583715))));}\n','').replace('static inline bool dissolve(float d,float start,float end,float t){return d>start&&(d>=end||smoothstep(start,end,d)>t);}\n','')
prior=base[base.index('fragment float4 saffronRoadFragment'):];a0=prior.index('    // Exact ordinary');b0=prior.index('    float x=');prior=prior[:a0]+prior[b0:];prior=prior.replace('saffronRoadFragment','basslineQuietRoadFragment').replace('float3 neon=mix(float3(.96,.24,.25),float3(.39,.75,.99),float(x>0.)),col;','float3 neon=mix(float3(.075,.96,1.),float3(1.,.12,.84),step(0.,x)),col;')
ri=road.index('      if(passPaint==6.){',road.index('    if ((passPaint==5.||a>'));rj=road.index('      }else if(passPaint==5.){',ri);rail=gl(road[ri+len('      if(passPaint==6.){'):rj]);bi=road.index('        if(passPaint==6.){',rj);bj=road.index('        }else if(passPaint==5.){',bi);body=gl(road[bi+len('        if(passPaint==6.){'):bj]);a1=prior.index('        col=float3(.105');b1=prior.index('\n    }else{',a1);c1=prior.index('        float blue=');d1=prior.index('        if(abs(d+u.stationTail.x)',c1);r=prior[:a1]+rail+prior[b1:c1]+body+prior[d1:];r=r.replace('x*musicRoadDirection,ms=musicRoadStation+d*musicRoadDirection','x,ms=u.horizonDistance.w+d').replace('basslineGloss(neon,mx,ms,wet,grain,grit)','basslineGloss(neon,mx,ms,wet,grain,grit,in.local,u.eyeRange.xyz,u.horizonDistance.xyz)')
# Body source retains the original authored material code even in silence.
bodyshader='''
struct BodyU{float4x4 vp;float4 translationDepth,eyeRange,fogColorNear,fogEndScreen;};
struct BodyVertex{packed_float3 xyz,rgb;};
struct BodyOut{float4 position [[position]];float3 local,relativeEye,color;float viewDepth,material;};
vertex BodyOut basslineQuietBodyVertex(uint i [[vertex_id]],constant BodyU&u [[buffer(1)]],const device BodyVertex*v [[buffer(0)]],const device uchar*tag [[buffer(2)]]){
 BodyOut o;o.local=float3(v[i].xyz);float3 world=o.local+u.translationDepth.xyz;o.position=u.vp*float4(world,1);o.relativeEye=world-u.eyeRange.xyz;o.viewDepth=o.position.w;o.color=float3(v[i].rgb);o.material=floor(float(tag[i])*.0625)/15.;return o;
}
fragment float4 basslineQuietBodyFragment(BodyOut in [[stage_in]],constant BodyU&u [[buffer(1)]]){
 float d=length(in.relativeEye),range=u.eyeRange.w;float2 gc=float2(in.position.x,u.fogEndScreen.y-in.position.y);
 if(dissolve(d,.94*range,.995*range,threshold(gc)))discard_fragment();
 float4 diffuseColor=float4(in.color,1.);float bassMaterial=in.material;float3 bassPosition=in.local,hwEye=in.relativeEye;
'''
b=src['BasslineBody.fragment'];x=b.index('          if(bassMaterial>.18)');y=b.index('          float e=clamp(bassGlow',x);bodyshader+=gl(b[x:y])+'''\n diffuseColor.rgb=mix(diffuseColor.rgb,float3(.020,.008,.057),.47*smoothstep(.70*range,.98*range,d));
 float fog=smoothstep(u.fogColorNear.w,u.fogEndScreen.x,in.viewDepth);return float4(mix(diffuseColor.rgb,u.fogColorNear.xyz,fog),1.);
}\n'''
# Far: preserve typed register/bin/station tag and static original material.
# Fold offsets are authenticated source resources; quiet energy makes all
# actual original displacement exactly zero. Alpha blend + depth write
# and source renderOrder=-100 are pipeline requirements, not wetness.
farhead='''
struct FarU{float4x4 vp;float4 eyeReach,lap,mistHeight;};
struct FarVertex{packed_float3 xyz,rgb,anchor;float registerTag;};
struct FarOut{float4 position [[position]];float3 world,color,bassLocal;float bassSeed,registerTag;};
vertex FarOut basslineQuietFarVertex(uint i [[vertex_id]],constant FarU&u [[buffer(1)]],const device FarVertex*v [[buffer(0)]]){
 float3 p=float3(v[i].xyz),a=float3(v[i].anchor),lap=u.lap.xyz;float cycle=floor(dot(u.eyeReach.xyz-a,lap)/dot(lap,lap)+.5);
 FarOut o;o.world=p+cycle*lap;o.position=u.vp*float4(o.world,1);o.color=float3(v[i].rgb);o.bassLocal=p-a;o.bassSeed=fract(sin(dot(a.xz,float2(.1271,.3117)))*43758.5453);o.registerTag=v[i].registerTag;return o;
}
static inline float cityHash(float n){n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);}
static inline float cityLine(float a,float width,float aa){return 1.-smoothstep(width,width+max(.003,aa),abs(a));}
fragment float4 basslineQuietFarFragment(FarOut in [[stage_in]],constant FarU&u [[buffer(1)]]){
 float d=length(in.world-u.eyeReach.xyz),farReach=u.eyeReach.w;if(d>=farReach)discard_fragment();float3 bassLocal=in.bassLocal,farMist=u.mistHeight.xyz;float bassSeed=in.bassSeed,farWet=in.registerTag;float4 diffuseColor=float4(in.color,1.);
'''
f=src['BasslineFar.fragment'];x=f.index('      vec4 envelope=basslineEnergy();');y=f.index('\n\t#include <alphamap_fragment>',x);part=gl(f[x:y]).replace('float4 envelope=basslineEnergy();','float4 envelope=float4(0.);');farhead+=part+'\n return diffuseColor;\n}\n';farhead=farhead.replace('farWet','registerTag')
# Source zero visual baseline plus actual non-audio sky time and road phase.
shader=head+s+roadU+roadCommon+h+r+bodyshader+farhead
assert 'uniform float music' not in shader and 'musicBands' not in shader and 'texture2D' not in shader and 'saffronRoadFragment' not in shader and 'layout2ScaledRidgeVertex' not in shader
# Typed quiet auxiliary passes. These are isolated visual component sources;
# source default soundfield is not submitted, synthetic visibility only.
aux = r"""
struct AuxU{float4x4 vp,view;float4 eyeRange,lap,control;};
// eyeRange.xyz world eye, w valleyRange; control.x atelierReach,
// control.y explicit synthetic visual visibility (default zero), .w viewport height.
struct MeterOut{float4 position [[position]];float3 eye,hue;float2 signal;};
vertex MeterOut basslineQuietMeterVertex(uint i [[vertex_id]],constant AuxU&u [[buffer(1)]],const device packed_float3*xyz [[buffer(0)]],const device packed_float3*color [[buffer(2)]],const device float2*meter [[buffer(3)]],const device packed_float3*anchor [[buffer(4)]]) {
 float3 a=float3(anchor[i]),lap=u.lap.xyz;float cyc=floor(dot(u.eyeRange.xyz-a,lap)/max(dot(lap,lap),1.)+.5);float3 w=float3(xyz[i])+cyc*lap;
 MeterOut o;o.position=u.vp*float4(w,1);o.eye=(u.view*float4(w,1)).xyz;o.hue=float3(color[i]);o.signal=float2(meter[i].y,0);return o;
}
fragment float4 basslineQuietMeterFragment(MeterOut in [[stage_in]],constant AuxU&u [[buffer(1)]]) {
 float3 eye=in.eye,hue=in.hue;float2 signal=in.signal;float valleyRange=u.eyeRange.w,t=threshold(float2(in.position.x,u.control.w-in.position.y));
"""
def mainbody(name):
 s=src[name+'.fragment'];a=s.index('void main(){')+len('void main(){');b=s.rindex('}');s=s[a:b];s=re.sub(r'^\s*#include[^\n]*\n','\n',s,flags=re.M);return gl(s).strip()
def dither(code):
 return re.sub(r'dissolve\(([^()]*),([^()]*),([^()]*)\)',r'dissolve(\1,\2,\3,t)',code)
def ret(code,expr='return '):return code.replace('discard;','discard_fragment();').replace('gl_FragColor=',expr)
aux+=ret(dither(mainbody('BasslineMeters')))+'\n}\n'
aux+=r"""
struct KineticOut{float4 position [[position]];float3 eye,hue,engraving;float2 atelierLOD;};
vertex KineticOut basslineQuietKineticVertex(uint i [[vertex_id]],constant AuxU&u [[buffer(1)]],const device packed_float3*xyz [[buffer(0)]],const device ushort*color [[buffer(2)]],const device packed_float3*anchor [[buffer(3)]],const device short2*basis [[buffer(4)]],const device uchar4*signal [[buffer(5)]],const device short4*joint [[buffer(6)]]){
 float3 q=float3(xyz[i]),a=float3(anchor[i]),lap=u.lap.xyz;float4 tag=float4(signal[i]),j=float4(joint[i]);float kind=tag.x,enamel=tag.w/255.,part=j.w;
 // Every original moving amplitude and phase is zero. Retain the old
 // shell/footings and quiet engraved metal, rather than inventing motion.
 if(kind>=5.){float reach=length(q.xz);float2 lever=float2(reach,q.y-j.y/512.);if(reach>.0001)q.xz*=max(0.,lever.x)/reach;q.y=j.y/512.+lever.y;}
 float cy=floor(dot(u.eyeRange.xyz-a,lap)/max(dot(lap,lap),1.)+.5);float2 b=max(float2(-1),float2(basis[i])/32767.);float3 w=a+cy*lap+float3(q.x*b.x+q.z*b.y,q.y,q.x*b.y-q.z*b.x);
 KineticOut o;o.position=u.vp*float4(w,1);o.eye=(u.view*float4(w,1)).xyz;o.hue=float3(color[3*i],color[3*i+1],color[3*i+2])/65535.;o.engraving=float3(dot(float3(xyz[i]),float3(.27,1.,.51)),enamel,kind);o.atelierLOD=float2(distance(u.eyeRange.xyz,a+cy*lap),part<-.5?q.y-.18:100.);return o;
}
fragment float4 basslineQuietKineticFragment(KineticOut in [[stage_in]],constant AuxU&u [[buffer(1)]]){
 float3 eye=in.eye,hue=in.hue,engraving=in.engraving;float2 atelierLOD=in.atelierLOD;float valleyRange=u.eyeRange.w,atelierReach=u.control.x,t=threshold(float2(in.position.x,u.control.w-in.position.y));
""";aux+=ret(dither(mainbody('BasslineKinetic')))+'\n}\n'
aux+=r"""
struct AtelierOut{float4 position [[position]];float3 eye,polish,meta;float2 lighting;};
vertex AtelierOut basslineQuietAtelierVertex(uint i [[vertex_id]],uint instance [[instance_id]],constant AuxU&u [[buffer(1)]],const device short*xyz [[buffer(0)]],const device char*norm [[buffer(2)]],const device uchar4*fittings [[buffer(3)]],const device float4*seats [[buffer(4)]],const device float2*bases [[buffer(5)]]) {
 float3 p=float3(xyz[3*i],xyz[3*i+1],xyz[3*i+2])*.01,n=max(float3(-1),float3(norm[3*i],norm[3*i+1],norm[3*i+2])/127.);float4 f=float4(fittings[i]),seat=seats[instance];float2 h=bases[instance];float3 a=seat.xyz;
 // Silence leaves the actual authored impeller, string and piston at
 // rest. No input channel can move them here.
 float3 wp=a+float3(p.x*h.x+p.z*h.y,p.y,p.x*h.y-p.z*h.x)*seat.w,wn=float3(n.x*h.x+n.z*h.y,n.y,n.x*h.y-n.z*h.x);
 AtelierOut o;o.eye=(u.view*float4(wp,1)).xyz;o.polish=(u.view*float4(wn,0)).xyz;o.meta=float3(f.x,f.w/255.,distance(u.eyeRange.xyz,a));o.lighting=float2(0,clamp(o.meta.z/max(u.control.x,.001),0.,1.));o.position=u.vp*float4(wp,1);return o;
}
fragment float4 basslineQuietAtelierFragment(AtelierOut in [[stage_in]],constant AuxU&u [[buffer(1)]]){
 float3 eye=in.eye,polish=in.polish,meta=in.meta;float2 lighting=in.lighting;float t=threshold(float2(in.position.x,u.control.w-in.position.y));
""";aux+=ret(dither(mainbody('BasslineAtelier')))+'\n}\n'
aux+=r"""
struct DistrictOut{float4 position [[position]];float3 pigment,local,viewPos;float distanceToEye,paintCode;};
vertex DistrictOut basslineQuietDistrictVertex(uint i [[vertex_id]],uint instance [[instance_id]],constant AuxU&u [[buffer(1)]],const device short*xyz [[buffer(0)]],const device uchar*color [[buffer(2)]],const device char4*hinge [[buffer(3)]],const device float4x4*models [[buffer(4)]]) {
 float3 p=.05*float3(xyz[3*i],xyz[3*i+1],xyz[3*i+2]);float4 world=models[instance]*float4(p,1);DistrictOut o;o.position=u.vp*world;o.local=p;o.viewPos=(u.view*world).xyz;o.distanceToEye=length(o.viewPos);o.paintCode=floor(float(hinge[i].w)*.25);o.pigment=float3(color[3*i],color[3*i+1],color[3*i+2])/255.;return o;
}
fragment float4 basslineQuietDistrictFragment(DistrictOut in [[stage_in]]){
 float3 pigment=in.pigment,local=in.local,viewPos=in.viewPos;float distanceToEye=in.distanceToEye,paintCode=in.paintCode,accentLight=0.,lightLane=0.;
""";aux+=ret(mainbody('BasslineCityDistrict').replace('sRGBTransferEOTF(float4(pigment,1.)).rgb','srgbEOTF(pigment)'))+'\n}\n'
# No default soundfield mesh. Synthetic Boolean visibility is NOT an audio
# channel and only reveals the exact source's quiet visual geometry.
aux+=r"""
struct SoundfieldOut{float4 position [[position]];float3 eye,hue;float edgeV,signalV,crestV,traceV;};
vertex SoundfieldOut basslineQuietVisualRibbonVertex(uint i [[vertex_id]],constant AuxU&u [[buffer(1)]],const device packed_float3*xyz [[buffer(0)]],const device packed_float3*anchor [[buffer(2)]],const device float2*basis [[buffer(3)]],const device packed_float3*signal [[buffer(4)]]) {
 float3 waveSignal=float3(signal[i]);float s=waveSignal.x,k=waveSignal.y,e=waveSignal.z;int lane=int(k+.5);float tau=6.28318530718;
 float slow=tau*s/400.+k*1.58,travel=tau*s/(lane<2?152.:lane==2?96.:56.)+k*.87;
 float cross=sin(slow)*(10.+k*2.9)+cos(slow*2.+k)*2.,y=max(9.2,15.9+k*3.1+3.6*cos(slow));cross+=e*(.31+k*.055);y+=e*.46*cos(travel)*.35+.12*(1.-abs(e));
 float3 a=float3(anchor[i]),lap=u.lap.xyz;float n=floor(dot(u.eyeRange.xyz-a,lap)/max(dot(lap,lap),1.)+.5);float2 b=basis[i];float3 p=float3(xyz[i])+n*lap+float3(cross*b.x,y,cross*b.y);
 float3 warm=float3(.65,.12,.43),cool=float3(.1,.56,.82),gold=float3(.76,.38,.16);SoundfieldOut o;o.hue=k<.5?warm:k<1.5?gold:k<2.5?mix(warm,cool,.45):cool;o.edgeV=e;o.signalV=0.;o.crestV=0.;o.traceV=s+k*18.;o.eye=(u.view*float4(p,1)).xyz;o.position=u.vp*float4(p,1);return o;
}
fragment float4 basslineQuietVisualRibbonFragment(SoundfieldOut in [[stage_in]],constant AuxU&u [[buffer(1)]]) {
 float3 eye=in.eye,hue=in.hue;float edgeV=in.edgeV,signalV=in.signalV,crestV=in.crestV,traceV=in.traceV,valleyRange=u.eyeRange.w;
 if(u.control.y!=1.)discard_fragment(); // no runtime input, explicit private visibility proof only
""";ribbon=gl(mainbody('BasslineVisualSoundfield')).replace('clamp(quietActive,0.,1.)','1.');aux+=ret(ribbon)+'\n}\n'
shader+=aux
assert 'uniform float music' not in shader and 'musicBands' not in shader and 'texture2D' not in shader and 'saffronRoadFragment' not in shader and 'layout2ScaledRidgeVertex' not in shader
name='BasslineQuietScene.metal';(out/name).write_text(shader);print(name,H(shader.encode()),len(shader))
