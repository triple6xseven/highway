"""Actual source generation and native CPU / Apple SDK-only camera qualification."""
from pathlib import Path
import hashlib
import importlib.util
import os
import platform
import subprocess
import sys
import tempfile

HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
sys.dont_write_bytecode=True
def need(v,what):
    if not v:raise ValueError(what)
def digest(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def sources():
    p=LAB/'frame/x30-composition-qualification/verify-perspective-scene.py'
    spec=importlib.util.spec_from_file_location('x30_qualified_sources',p)
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);base=m.sources(False)
    # First 32 pin the real existing City physical/session owner.
    need(len(base)==73 and base[31].name=='CityVehicleSession.swift','unexpected canonical source list')
    required={'NativeRendererMath.swift','CityVehiclePose.swift','CityChaseWorld.swift','CityChaseCamera.swift',
              'CityTerrainVisualSelection.swift','CityTerrainVisualResource.swift'}
    extra=[f for f in base if f.name in required]
    need(len(extra)==len(required),'missing existing camera/pose/resource source')
    binding=Path(os.environ.get('X32_POSE_BINDING',LAB/'frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift')).resolve()
    files=list(base[:32])+extra+[binding,HERE/'CityAdvancedChaseWorld.swift',HERE/'CityAdvancedChaseCamera.swift']
    need(all(f.is_file() for f in files) and len(set(files))==len(files),'wrong owner sources')
    return files

FLAGS=['-swift-version','5','-parse-as-library','-D','HIGHWAY_CITY_CHASE_HOST_ONLY']
def main():
    a=sys.argv[1:]
    need(a and a[0] in ('cpu','mutants','iphoneos'),'cpu CONTEXT GLOBAL WEST REGISTRY RAW SOURCE | mutants CONTEXT GLOBAL | iphoneos')
    mode=a[0]
    files=sources()
    if mode=='iphoneos':
        need(len(a)==1 and platform.system()=='Darwin','actual Apple SDK required')
        sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
        run('xcrun','--sdk','iphoneos','swiftc',*FLAGS,'-target','arm64-apple-ios18.0','-sdk',sdk,'-typecheck',*files)
        print('X32_ADVANCED_CHASE_IPHONEOS_SDK_PASS actual Apple compilation, no GPU')
        return
    need(platform.system()=='Linux' and platform.machine()=='x86_64','actual Linux x64 source host required')
    need(len(a)==(7 if mode=='cpu' else 3),'wrong source/asset inputs')
    cc=os.environ.get('SWIFTC','swiftc')
    tests=[HERE/'WorldChecks.swift',HERE/'ActualCameraChecks.swift',HERE/'WorldHostMain.swift']
    with tempfile.TemporaryDirectory(prefix='x32-advanced-world-') as tmp:
        tmp=Path(tmp);pack=tmp/'world.json';oracle=tmp/'source.json'
        for root in [tmp,tmp/'repeat']:
            root.mkdir(exist_ok=True)
            run('node',HERE/'generate-world-oracle.mjs',root/'world.json',root/'source.json')
        need(digest(pack)==digest(tmp/'repeat/world.json') and digest(oracle)==digest(tmp/'repeat/source.json'),'source regeneration changed')
        flags=['-Onone','-whole-module-optimization','-module-cache-path',tmp/'modules',*FLAGS]
        params=[*a[1:3],pack,oracle]
        if mode=='cpu':
            exe=tmp/'host';run(cc,*flags,*files,*tests,'-o',exe)
            run(exe,*params,*a[3:])
        else:
            world=HERE/'CityAdvancedChaseWorld.swift';camera=HERE/'CityAdvancedChaseCamera.swift'
            for tag,path,old,new,expected in [
                ('ignore-dynamic-shelter',world,'if b.dynamic && abs(x)','if false && b.dynamic && abs(x)','dynamic shelter state guessed'),
                ('wrong-height-triangle',world,'if a+b<=1{let edge=','if a+b>=0{let edge=','exact original terrain height'),
                ('snap-boom',camera,'length=min(first.allowed,(1-a)*priorBoom!+a*first.allowed)','length=first.allowed','original second squeeze query'),
                ('wrong-castle-gaze',camera,'target.y+=1.74*arrival*facing*(1-smooth(14,65,court))','target.y+=0','original full terrain camera'),
            ]:
                source=path.read_text();need(source.count(old)==1,'mutation anchor drift '+tag)
                variant=tmp/(tag+'.swift');variant.write_text(source.replace(old,new))
                exe=tmp/(tag+'.test')
                run(cc,*flags,*[variant if f==path else f for f in files],*tests,'-o',exe)
                result=subprocess.run([str(exe),*map(str,params)],text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
                need(result.returncode==1 and 'X32_ADVANCED_WORLD_FAIL' in result.stdout and expected in result.stdout,
                     tag+' not rejected by expected source check '+result.stdout)
                print('X32_ADVANCED_CHASE_COMPILED_MUTANT_REJECTED',tag,expected,flush=True)
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit('X32_ADVANCED_CHASE_GATE_FAIL '+str(e))
