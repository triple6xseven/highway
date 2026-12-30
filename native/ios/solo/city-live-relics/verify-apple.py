"""Actual Apple SDK with the explicit future local City ledger feature flag."""
import importlib.util,platform,subprocess,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
EXPECTED='85283699490f69345fe0cb4db677917a5f3ced795d125c54f1a6fe69961995c3'
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 overlay.need(platform.system()=='Darwin','actual Apple SDK required')
 owner,graph=map(lambda p:Path(p).resolve(),sys.argv[1:])
 files={p.name:p.read_bytes() for p in graph.iterdir()}
 overlay.need(len(files)==292 and overlay.digest(files)==EXPECTED,'exact 292 source graph required')
 build_path=HERE.parent/'product-package/build.py'
 spec=importlib.util.spec_from_file_location('build39',build_path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 with tempfile.TemporaryDirectory(prefix='hwy-live-relic-sdk-') as name:
  d=Path(name);_,manifest,*_=m.assembly.prepare(owner,d)
  flags=manifest['default_flags']+['HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE']
  sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
  run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(graph.glob('*.swift')))
  print('ASHLEY_CITY_RELIC_LIVE_IPHONEOS_PASS inputs=292 graphSHA='+EXPECTED+' candidateFlag=true runtime=false physicalDevice=false',flush=True)
if __name__=='__main__':main()
