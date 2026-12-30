"""Actual iPhoneOS SDK check of the expanded collection seam. No new IPA
until the real build43 iPhone lifecycle and collection GPU are checked."""
from pathlib import Path
import subprocess,sys,tempfile,platform,importlib.util
import overlay
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[3]
owner,graph=map(lambda p:Path(p).resolve(),sys.argv[1:])
overlay.need(platform.system()=='Darwin','actual Apple SDK required')
overlay.need(len(list(graph.glob('*.swift')))==309 and overlay.digest({p.name:p.read_bytes() for p in graph.iterdir()})=='7b8407fcca58257916b57a227e33cdefa9f77d8da56039d70c4d765abeaf9d64','exact expanded relic graph')
spec=importlib.util.spec_from_file_location('build39',HERE.parent/'product-package/build.py');build=importlib.util.module_from_spec(spec);spec.loader.exec_module(build)
with tempfile.TemporaryDirectory(prefix='hwy-expanded-relic-sdk-') as name:
 d=Path(name);_,manifest,*_=build.assembly.prepare(owner,d)
 flags=manifest['default_flags']+['HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW',overlay.FLAG]
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 subprocess.run(list(map(str,['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(graph.glob('*.swift'))])),check=True)
 print('ASHLEY_EXPANDED_RELIC_SDK_PASS inputs=309 graphSHA=7b8407fcca58257916b57a227e33cdefa9f77d8da56039d70c4d765abeaf9d64 sdk=iphoneos collectionCandidate=true ipa=false physicalDevice=false',flush=True)
