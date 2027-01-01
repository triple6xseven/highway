"""Private source experiment on exact Build56 facade-only candidate.
Normal lit candidate unchanged. Marker variants use the exact same diffuse
helper and source raw material identity; no product shader modifications.
"""
from pathlib import Path
import hashlib,sys,subprocess,importlib.util
sys.dont_write_bytecode=True
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p,h):
 b=Path(p).read_bytes();assert sha(b)==h,p;return b.decode()
def once(s,a,b,n=1):
 assert s.count(a)==n,(a[:120],s.count(a));return s.replace(a,b)
CANDIDATE='6848ce15cbede9f54190cdb240c1ae49eb37621b60a464718c0688ac76ba5c19'
OWNER='f7179e91e74b3fc0c661f935de171b90a833c5339428db386c41b2c78298d4c8'
MAP='92336220bf67a170a850f6de2d0e5834f8cabaa650668808e650883c3642b8e8'
SCENE='b350343717c461cb8a7e2e758a4de38149b46e3e8a15156d8fab18936558266d'
def marker(candidate,sentinel):
 # Duplicate only candidate fragment's output for diagnostic. Leave original
 # stock fragment and rail functions byte-identical in this library.
 start=candidate.index('fragment float4 cityX34BuildingReliefFragment(')
 prefix=candidate[:start];s=candidate[start:]
 s=once(s,'float3 color=paint;','bool diagnosticSelected=false;float3 color=paint;')
 call='color=facadeReliefDiffuse(color,v,eye,dpX,dpY,in.sourceKind,kind,dist,reliefAmount,u.words[13].z,reliefMap,roughS);'
 new='float3 diagnosticBefore=color;'+call+'diagnosticSelected=any(color!=diagnosticBefore);'
 s=once(s,call,new,3)
 # Both marker libraries execute same real helper and have distinct red
 # and blue sentinel codes. Encoded G is exact original/raw material kind.
 # Only a final pixel carrying both independent prescribed markers may be
 # attributed to the actual visible selected material. Later blend/cover
 # can obscure a marker: then the strict comparison rejects unknown changes.
 r,b0,b1=sentinel
 s=once(s,'return float4(x34EOTF(lit.x),x34EOTF(lit.y),x34EOTF(lit.z),1.f);',f'return float4(x34EOTF({r}.f/255.f),x34EOTF(in.sourceKind/255.f),x34EOTF((diagnosticSelected?{b1}.f:{b0}.f)/255.f),1.f);')
 return prefix+s

def prepare(repo,owner,graph,original_msl,resources,out):
 solo=repo/'native/ios/solo';prior=solo/'city-facade-cavity'
 read(prior/'prepare.py','712daaef293beeec6bb3c2cdf1daf0724b2a6ff19258d2b4ddc65fe31da18943');read(prior/'FacadeRelief.metalh','c70b85bfa73ec21a793b87ac7fb966cfdcf061ad6d227ad40108206f43e1d81c');read(prior/'bake.mjs','61fc693d28fa8ddeec9c9ad9f042eaca5821b6b9dc9c38eb36f1a727228ca1f2')
 result=out/'facade-relief'
 subprocess.run([sys.executable,str(prior/'prepare.py'),str(repo),str(owner),str(graph),str(result)],check=True)
 candidate=result/'BuildingsRelief.metal';src=read(candidate,CANDIDATE)
 original=Path(original_msl).read_bytes();assert src.encode().startswith(original),'exact original compiled combined Buildings library preserved'
 mapPath=result/'FacadeRelief.native.rgba8'
 rough=resources/'CityComposedVisualAssetsV1/CityPracticeAssets/textures/rough.bin'
 assert sha(rough.read_bytes())=='23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3'
 subprocess.run(['node',str(prior/'bake.mjs'),str(owner/'src/asphalt.js'),str(rough),str(mapPath)],check=True)
 assert len(mapPath.read_bytes())==65536 and sha(mapPath.read_bytes())==MAP
 ownerPath=result/'CityBuildingsVisualMetal.swift';private=read(ownerPath,OWNER)
 private=once(private,'    func validateAsterion(_ p:CityAsterionScenePacket,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws {','''    // Read-only private test texture; no new render authority.
    func facadeReliefTextureForMetalTest()throws->MTLTexture?{try shared.requireReady();return reliefTexture}
    func validateAsterion(_ p:CityAsterionScenePacket,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws {''')
 ownerPath.write_text(private)
 scene=read(graph/'CityAsterionSceneMetal.swift',SCENE)
 scene=once(scene,'    func setIntactDamageComparison(_ value:Bool){facade.setIntactComparison(value)}','    func setIntactDamageComparison(_ value:Bool){facade.setIntactComparison(value)}\n    func facadeReliefTextureForMetalTest()throws->MTLTexture?{try facade.facadeReliefTextureForMetalTest()}')
 scenePath=result/'CityAsterionSceneMetal.swift';scenePath.write_text(scene)
 outputs={'BuildingsRelief':[candidate]}
 for name,sentinel in [('BuildingsReliefMarker1',(37,19,231)),('BuildingsReliefMarker2',(179,61,203))]:
  p=result/(name+'.metal');p.write_text(marker(src,sentinel));outputs[name]=[p]
  assert p.read_bytes().startswith(original),'original rail/stock functions retained'
 print('FACADE_RELIEF_TARGET_SHADER_PLAN candidate='+CANDIDATE+' atlas='+MAP+' exactOriginalFunctions=true',flush=True)
 for n,ps in outputs.items():print(n,sha(ps[0].read_bytes()),flush=True)
 print('privateOwner',sha(ownerPath.read_bytes()),'privateScene',sha(scenePath.read_bytes()),flush=True)
 return outputs,ownerPath,scenePath,mapPath
