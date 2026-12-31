"""Compile the exact diagnostic-only graph for the actual iPhoneOS SDK."""
from pathlib import Path
import tempfile,subprocess,sys,importlib.util
from overlay import digest
here=Path(__file__).resolve().parent
owner,graph=map(Path,sys.argv[1:])
assert digest({p.name:p.read_bytes() for p in graph.iterdir()})=='efba675076d0a7c1049c1d30ff9620e8afbf9a9af795fff1aa30586397fd0f31'
spec=importlib.util.spec_from_file_location('budget_build',here.parent/'product-package/build.py')
build=importlib.util.module_from_spec(spec);spec.loader.exec_module(build)
with tempfile.TemporaryDirectory() as td:
 d=Path(td)
 _,manifest,*_=build.assembly.prepare(owner,d)
 flags=manifest['default_flags']+['HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE']
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 subprocess.run(['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',str(d/'sdk-cache'),*[x for f in flags for x in ('-D',f)],*map(str,sorted(graph.glob('*.swift')))],check=True)
 print('ASHLEY_CITY_FRAME_BUDGET_IPHONEOS_PASS inputs=314 target=arm64-apple-ios16.0 twoFlightRuntime=false noIPA=true physicalDevice=false',flush=True)
