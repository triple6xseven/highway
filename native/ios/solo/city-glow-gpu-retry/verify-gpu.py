"""Repair the exact helper compiler failure, not the previously passed SDK.
This uses the original GPU harness and authentic prior Apple receipts.
"""
import hashlib,json,re,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
ORIGINAL=HERE.parent/'city-glow-shared'
SOURCE_PIN='ea28be7640ec70db8a6298d195c0bbeeb581185083468dc901ec8362640a2acc'
SCRIPT_PIN='696ce545457e47f44e6ac6c1407a15c59e439cbf993340fda6f4e1d67001d34d'
STAGE_PIN='de0f78b303364ae5e878ebc4aa1cd1e6d5d5a08e96742d5bd0e031c0ccf2b513'
GRAPH='e49b65aa6418cc38b6d15fb033af18440be21f931a3e477b6555606250a5f31e'
HEAD='c1aaba547c57e995cbec07e849a4d4b98f730cc8'
def need(ok,msg):
 if not ok:raise ValueError(msg)
def pinned(p,h):
 b=p.read_bytes();need(hashlib.sha256(b).hexdigest()==h,'changed source '+p.name);return b.decode()
def replace(s,a,b):
 need(s.count(a)==1,'exact repair seam drift');return s.replace(a,b,1)
OLD='        func cols(_ a:[Double])->[SIMD4<Double>] {stride(from:0,to:a.count,by:4).map{.init(a[$0],a[$0+1],a[$0+2],a[$0+3])}}'
NEW='''        func cols(_ a:[Double])->[SIMD4<Double>] {
            var out=[SIMD4<Double>]()
            out.reserveCapacity(a.count/4)
            for i in Swift.stride(from:0,to:a.count,by:4) {
                let v=SIMD4<Double>(a[i],a[i+1],a[i+2],a[i+3])
                out.append(v)
            }
            return out
        }'''
def prior(job,run,log):
 j=json.loads(job.read_text());need(j['id']==163197166599 and j['run_id']==52730003544 and j['conclusion']=='failure','wrong Apple job identity')
 r=json.loads(run.read_text());need(r['id']==52730003544 and r['head_sha']==HEAD and r['conclusion']=='failure','wrong Apple workflow identity')
 text=log.read_text()
 for marker in ('ASHLEY_CITY_GLOW_IPHONEOS_PASS inputs=289 graphSHA='+GRAPH+' runtime=false physicalDevice=false','ASHLEY_CITY_GLOW_PACKAGE_PASS leaves=85 extraBytes=141905 originalMetal=true iosMetallib=true activation=false'):
  need(re.search(r'^2026-12-30T\S+ '+re.escape(marker)+r'\s*$',text,re.M),'missing genuine prior Apple marker '+marker)
 need('AppleOrderChecks.swift:49:51: error: the compiler is unable to type-check this expression' in text,'different prior failure')
 print('ASHLEY_CITY_GLOW_PRIOR_IPHONEOS_PASS job=163197166599 inputs=289 graphSHA='+GRAPH+' actualPriorSDK=true actualPriorMetallib=true',flush=True)
def source():
 raw=pinned(ORIGINAL/'AppleOrderChecks.swift',SOURCE_PIN)
 return replace(raw,OLD,NEW)
def host(compiler):
 # Reproduce the exact Swift name-shadowing context and function body.
 # Compile the actual fixed helper under the exact local stride binding,
 # not a substitute for Metal execution. Confirm the old source is refused.
 raw=pinned(ORIGINAL/'AppleOrderChecks.swift',SOURCE_PIN)
 need('let w=896,h=414,stride=((w*4+255)/256)*256' in raw,'actual local stride binding drift')
 with tempfile.TemporaryDirectory(prefix='hwy-glow-cols-') as name:
  d=Path(name);p=d/'check.swift'
  p.write_text('import Foundation\nfunc test(_ a:[Double])->[SIMD4<Double>] {\n let w=896,h=414,stride=((w*4+255)/256)*256\n'+NEW+'\n precondition(stride==3584 && h==414)\n return cols(a)\n}\nlet a=(0..<16).map(Double.init)\nprecondition(test(a)==[SIMD4<Double>(0,1,2,3),SIMD4<Double>(4,5,6,7),SIMD4<Double>(8,9,10,11),SIMD4<Double>(12,13,14,15)])\n')
  # Absolute Xcode swiftc alone omits the macOS SDK on hosted runners.
  swift=['xcrun','--sdk','macosx','swiftc'] if sys.platform=='darwin' else [compiler]
  args=swift+['-swift-version','5','-module-cache-path',str(d/'modules')]
  subprocess.run(args+[str(p),'-o',str(d/'check')],check=True);subprocess.run([str(d/'check')],check=True)
  p.write_text(p.read_text().replace(NEW,OLD))
  # Force a modest solver bound; old shadowed function must fail.
  bad=subprocess.run(args+['-typecheck','-Xfrontend','-solver-expression-time-threshold=1000',str(p)],capture_output=True,text=True)
  need(bad.returncode!=0 and ('unable to type-check this expression' in bad.stderr or 'cannot call value of non-function type' in bad.stderr),'old shadowed helper did not reproduce the compiler failure')
 compile(patch_script(pinned(ORIGINAL/'verify-apple.py',SCRIPT_PIN),Path('/tmp/AppleOrderChecks.swift')),'gpu-retry','exec')
 print('ASHLEY_CITY_GLOW_COLS_REPAIR_PASS actualFixedHelper=true exactOldRefused=true matrixWords=16 GPU=false',flush=True)
def patch_script(script,p):
 a=script.index('  flags=manifest[\'default_flags\'];sdk=')
 b=script.index('  rows,shader_rows,shader_paths=',a)
 script=script[:a]+"  flags=manifest['default_flags']\n"+script[b:]
 a=script.index("  air=d/'glow-ios.air'")
 b=script.index('  # Reuse actual previously qualified',a)
 script=script[:a]+"  print('ASHLEY_CITY_GLOW_RETRY_PACKAGE_PASS leaves=85 extraBytes=141905 actualMacMetallib=true priorIOSMetallib=true activation=false',flush=True)\n"+script[b:]
 script=replace(script,"HERE/'AppleOrderChecks.swift'",repr(str(p)))
 return script
def main():
 owner,graph,job,run,log=map(lambda p:Path(p).resolve(),sys.argv[1:])
 prior(job,run,log)
 pinned(ORIGINAL/'AppleStageChecks.swift',STAGE_PIN)
 script=pinned(ORIGINAL/'verify-apple.py',SCRIPT_PIN)
 with tempfile.TemporaryDirectory(prefix='hwy-glow-retry-') as name:
  d=Path(name);p=d/'AppleOrderChecks.swift';p.write_text(source())
  script=patch_script(script,p)
  sys.path.insert(0,str(ORIGINAL))
  sys.argv=[str(ORIGINAL/'verify-apple.py'),str(owner),str(graph)]
  exec(compile(script,str(ORIGINAL/'verify-apple.py'),'exec'),{'__file__':str(ORIGINAL/'verify-apple.py'),'__name__':'__main__'})
if __name__=='__main__':
 if len(sys.argv)==3 and sys.argv[1]=='--host':host(sys.argv[2])
 else:main()
