"""Actual Apple SDK qualification of the combined physical candidate, no activation."""
import importlib.util,platform,subprocess,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
EXPECTED='133e8ede3f8f91015fde4765f29e744ecc8ec1bab9491799e0a78606ebba59d9'
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 overlay.need(platform.system()=='Darwin','actual Apple SDK required')
 owner,graph=map(lambda p:Path(p).resolve(),sys.argv[1:])
 files={p.name:p.read_bytes() for p in graph.iterdir()}
 overlay.need(len(files)==293 and overlay.digest(files)==EXPECTED,'exact 293 source graph required')
 spec=importlib.util.spec_from_file_location('build39',HERE.parent/'product-package/build.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 with tempfile.TemporaryDirectory(prefix='hwy-asterion-sdk-') as name:
  d=Path(name);_,manifest,*_=m.assembly.prepare(owner,d)
  flags=manifest['default_flags']+['HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE']
  sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
  run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(graph.glob('*.swift')))
  print('ASHLEY_ASTERION_PRODUCT_IPHONEOS_PASS inputs=293 graphSHA='+EXPECTED+' activation=false physicalDevice=false',flush=True)
if __name__=='__main__':main()
