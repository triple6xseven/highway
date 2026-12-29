#!/usr/bin/env python3
"""Typecheck exact Metal-probe wait helpers without importing Metal.
Prevents a cheap Swift access-control error consuming an Apple runner. No
GPU execution or simulation is supplied; actual immutable receipt types are
read from the exact published owner commit.
"""
import os,re,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[3]
PINS={'0a7d0cb408d7595b0b17517c0ecad02208e94583','c2400efa5cdf94075fe21b2c36635b503bda8bf2'}
def run(*a,**kw):return subprocess.run(list(map(str,a)),**kw)
def main():
 owner=Path(sys.argv[1]).resolve();rev=subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()
 if rev not in PINS:raise ValueError('exact X35/X44 owner required')
 rel='native/ios/city-lab/stage/CityPracticeStage.swift';s=subprocess.check_output(['git','-C',str(owner),'show',rev+':'+rel],text=True)
 a=s.index('struct CityStageCommandIdentity:');b=s.index('struct CityStageDrainReceipt:',a);receipts=s[a:b]
 probes=[HERE/'tests/CityActualGPUChecks.swift',REPO/'native/ios/appearance/integration/paused-garage/PausedAppleGPUChecks.swift']
 with tempfile.TemporaryDirectory(prefix='hwy-gpu-access-') as name:
  work=Path(name);actual=work/'ActualReceipts.swift';actual.write_text('import Foundation\n'+receipts)
  for p in probes:
   s=p.read_text();m=re.search(r'(?m)^    (?:@MainActor )?static func main\(\)',s)
   if not m or s.count('private static func wait(_ box:TerminalBox)')!=1:raise ValueError('missing exact private helper '+p.name)
   fragment=s[:m.start()].replace('import Metal\n','',1).replace('@main ','',1)+'}\n'
   f=work/p.name;f.write_text(fragment)
   cmd=[os.environ.get('SWIFTC','swiftc'),'-typecheck','-swift-version','5','-parse-as-library','-module-cache-path',work/'modules',actual,f]
   run(*cmd,check=True)
   # Same private type and method scope, deliberately revert the observed
   # access bug. Require the exact compiler refusal, not an arbitrary error.
   f.write_text(fragment.replace('private static func wait(_ box:TerminalBox)','static func wait(_ box:TerminalBox)',1))
   bad=run(*cmd,text=True,capture_output=True)
   if bad.returncode==0 or 'parameter uses a private type' not in bad.stderr:raise ValueError('compiler failed to refuse old access '+p.name+' '+bad.stderr)
 print('ASHLEY_GPU_PROBE_HELPERS_PASS exactHelpers=2 compilerRefusals=2 realMetal=false',flush=True)
if __name__=='__main__':main()
