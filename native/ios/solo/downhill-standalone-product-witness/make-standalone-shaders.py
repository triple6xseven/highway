#!/usr/bin/env python3
import pathlib,sys,re,subprocess,json,hashlib
source,shared,salt,out=map(pathlib.Path,sys.argv[1:]);src=source/'src';H=lambda b:hashlib.sha256(b).hexdigest();git=lambda *a:subprocess.check_output(['git','-C',str(source),*a],text=True).strip();assert git('rev-parse','2bb35b1ea71b80acae63d5effbf8e616adc08274:src')=='bdbde5d7dbbece7035d350a02891de8e59e17daf';git('diff','--quiet','2bb35b1ea71b80acae63d5effbf8e616adc08274','--','src')
surface=(src/'surface.js').read_text();sky=(src/'touge-sky.js').read_text();cloud=(src/'pc-cloud-canopy.js').read_text();assert 'if(pcAerialFx<.5||ray.y<.045||cameraPosition.y>400.)return base;' in cloud
salt=salt.read_text();shared=shared.read_text();head=salt[:salt.index('fragment float4 saltglassSkyFragment')];head=head.replace('// Exact original late passSky route=8 branch, default mobile pcAerialFx=0.','// Exact original standalone mobile pass sky and authored paint.').replace('// This is not the first eight generic dusk program and does not add audio.','// No legacy skyline geometry; source default pcAerialFx=0.')
far=salt[salt.index('struct FarU '):];# common exact opaque wet/dry far source already handles wet threshold.
roadU=shared[shared.index('struct RoadU {'):shared.index('struct PaintOut')];roadCommon=shared[shared.index('struct RoadOut {'):shared.index('fragment float4 saffronRoadFragment')];a=roadCommon.index('vertex RoadOut saffronRoadVertex');b=roadCommon.index('static inline float glmod');roadCommon=roadCommon[:a]+roadCommon[b:];rough='constexpr sampler roughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);\n'
road=shared[shared.index('fragment float4 saffronRoadFragment'):];a=road.index('    // Exact ordinary');b=road.index('    float x=');road=road[:a]+road[b:];road=road.replace('float3 neon=mix(float3(.96,.24,.25),float3(.39,.75,.99),float(x>0.)),col;','NEON').replace('saffronRoadFragment','ROAD_FRAGMENT')
ra=road.index('        col=float3(.105');rb=road.index('\n    }else{',ra);ba=road.index('        float blue=');bb=road.index('        if(abs(d+u.stationTail.x)',ba)
origRails=surface[surface.index('    if ((passPaint==5.||a>'):surface.index('      vec2 uv=vec2(x,s);',surface.index('    if ((passPaint==5.||a>'))];origBody=surface[surface.index('        }else if(passPaint==1.){',surface.index('          // Common plaza still')):surface.index('        }else if(passPaint==4.){',surface.index('          // Common plaza still'))];
assert origRails.count('}else if(passPaint==1.){')==1 and origBody.count('}else if(passPaint==1.){')==1
# Exact source GLSL to Metal equivalents for this limited language subset.
def translate(s):
 s=re.sub(r'\bvec([234])\b',r'float\1',s);s=re.sub(r'\batan\(', 'atan2(',s);s=re.sub(r'\bmod\(', 'glmod(',s);return s

def branch(text,n):
 marker=f'}}else if(passPaint=={n}.){{';i=text.index(marker)+len(marker);j=text.index('}else',i) if '}else' in text[i:] else len(text);return translate(text[i:j].strip('\n ').rstrip())

def glsl(module,export):
 u=(src/module).as_uri();return subprocess.check_output(['node','--input-type=module','-e',f'import {{ {export} as code }} from "{u}";process.stdout.write(code);'],text=True)
rest=sky[sky.index('  vec3 lanternRestSky('):sky.index('  void main(){',sky.index('  vec3 lanternRestSky('))]
assert 'source default' in head
hashRest='static inline float restHash(float2 p){return hashStar(p);}\n'
black=translate(glsl('touge-eclipse-sky.js','blackSunSkyGLSL'));sun=translate(glsl('touge-sunline-sky.js','sunlineSkyGLSL'));blackRoad=translate(glsl('black-sun-road.js','blackSunRoadGLSL'));plans=[('Sunline','sunline',1,sun,'sunlineSky(normalize(in.ray),u.lowClock.xyz,u.highHeight.xyz)','float3 neon=mix(float3(1.,.26,.46),float3(.31,.91,1.),float(x>0.)),col;'),('LanternRest','lanternRest',2,translate(rest),'lanternRestSky(normalize(in.ray))','float3 neon=float3(.81,.59,.35),col;'),('BlackSun','blackSun',3,black,'blackSunSky(normalize(in.ray))','float3 neon=mix(float3(.67,.37,1.),float3(.20,.80,1.),step(0.,x)),col;')]
for name,case,index,skyCode,expr,neon in plans:
 r=road[:ra]+branch(origRails,index)+road[rb:ba]+branch(origBody,index)+'\n'+road[bb:]
 r=r.replace('NEON',neon).replace('ROAD_FRAGMENT',case+'RoadFragment')
 # source formulas preserve legacy road UV independent of physical width.
 assert '#if' not in r and 'passPaint' not in r and 'music' not in r and 'float3 col' not in r
 scene=head+roadU+rough+roadCommon+hashRest+skyCode+f'\nfragment float4 {case}SkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]]) {{return float4(srgbEOTF({expr}),1.);}}\n'+(blackRoad if index==3 else '')+r+'\n'+far
 assert 'layout2ScaledRidgeVertex' not in scene and 'ridgePalette' not in scene and 'music' not in scene and 'vec3' not in scene and 'vec2' not in scene and 'texture2D' not in scene
 print(name,H(scene.encode()),len(scene));(out/(name+'Scene.metal')).write_text(scene)
