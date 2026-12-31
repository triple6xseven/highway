"""One real iOS16 target, single staged application graph."""
from pathlib import Path
import tempfile,subprocess,sys,importlib.util,hashlib,json
here=Path(__file__).resolve().parent
owner,graph=map(Path,sys.argv[1:3])
files=sorted(graph.glob('*.swift'))
digest=lambda files:hashlib.sha256((json.dumps({p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
assert len(files)==341 and digest(files)=='864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133'
spec=importlib.util.spec_from_file_location('nextgen_build',here.parent/'solo/product-package/build.py')
build=importlib.util.module_from_spec(spec);spec.loader.exec_module(build)
with tempfile.TemporaryDirectory() as td:
    d=Path(td);_,manifest,*_=build.assembly.prepare(owner,d)
    flags=manifest['default_flags']+['HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_TIDAL_LIVE_CANDIDATE']
    sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(d/'sdk-cache'),*[x for f in flags for x in ('-D',f)],*map(str,files)]
    if len(sys.argv)==3:
        subprocess.run([*cmd,'-typecheck'],check=True)
        print('ASHLEY_TIDAL_LIVE_IPHONEOS_PASS inputs=341 target=arm64-apple-ios16.0 physicalDevice=false',flush=True)
    else:
        exe=Path(sys.argv[3])
        assert not exe.exists()
        subprocess.run([*cmd,'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)],check=True)
        print('ASHLEY_TIDAL_LIVE_LINK_PASS inputs=341 app=HighwayNative target=arm64-apple-ios16.0',flush=True)
