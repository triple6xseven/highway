"""Typecheck the single complete product graph, not just projected host physics."""
from pathlib import Path
import tempfile,subprocess,sys,importlib.util
here=Path(__file__).resolve().parent
owner,graph=map(Path,sys.argv[1:])
assert len(list(graph.glob('*.swift')))==331
spec=importlib.util.spec_from_file_location('nextgen_build',here.parent/'solo/product-package/build.py')
build=importlib.util.module_from_spec(spec);spec.loader.exec_module(build)
with tempfile.TemporaryDirectory() as td:
 d=Path(td);_,manifest,*_=build.assembly.prepare(owner,d)
 flags=manifest['default_flags']+['HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE']
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 subprocess.run(['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',str(d/'sdk-cache'),*[x for f in flags for x in ('-D',f)],*map(str,sorted(graph.glob('*.swift')))],check=True)
 print('ASHLEY_TIDAL_SPORT_IPHONEOS_PASS inputs=331 target=arm64-apple-ios16.0 activation=false noIPA=true physicalDevice=false',flush=True)
