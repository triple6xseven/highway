"""Compile exact generated completion/latch and unchanged reducer, no GPU shim."""
from pathlib import Path
import hashlib, argparse, os, subprocess, sys, tempfile
HERE=Path(__file__).resolve().parent;LAB=HERE.parents[1];ROOT=LAB.parents[2]
BASE='fa816bd5069f6e05a76e22c346bb45e296877b43'
STAGE=LAB/'stage/CityPracticeStage.swift';REDUCER=HERE.parent/'CityPracticeFrameEvents.swift'
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--negative-controls',action='store_true');a=p.parse_args()
 for f in (STAGE,REDUCER):
  if f.is_symlink() or f.read_bytes()!=subprocess.check_output(['git','-C',str(ROOT),'show',BASE+':'+str(f.relative_to(ROOT))]):raise ValueError('exact source drift: '+str(f))
 with tempfile.TemporaryDirectory(prefix='x33-gpu-timing-') as d:
  tmp=Path(d);stage=tmp/'CityPracticeStage.swift';run(sys.executable,HERE/'make-stage-overlay.py',stage)
  text=stage.read_text();start='struct CityStageCommandIdentity:Equatable,Sendable {';end='struct CityStageRun:Equatable {fileprivate let token:UUID}\n'
  if text.count(start)!=1 or text.count(end)!=1:raise ValueError('portable declarations drift')
  declarations=text[text.index(start):text.index(end)+len(end)]
  # Structural audit of the actual Metal callback text, not an SDK or GPU
  # execution test: exact identity and terminal status precede driver timing;
  # real latch records the sole receipt forwarded to the existing callback.
  handler=text[text.index('command.addCompletedHandler{[self] exact in'):text.index('completion(receipt)')+len('completion(receipt)')]
  anchors=['guard ObjectIdentifier(exact)==expected else{return}', 'switch exact.status {case .completed:status = .completed;case .error:status = .failed;default:return}', '#if targetEnvironment(simulator)', 'receipt=MetalCompletion(identity:key,status:status)', '#else', 'if status == .completed {','gpuStartTime:exact.gpuStartTime,gpuEndTime:exact.gpuEndTime','}else{receipt=MetalCompletion(identity:key,status:status)}','#endif','guard latch.record(receipt) else{return}','completion(receipt)']
  at=0
  for anchor in anchors:
   found=handler.find(anchor,at)
   if found<0:raise ValueError('actual timing callback seam drift: '+anchor)
   at=found+len(anchor)
  # No host stand-in for GPU/driver classes. Compile exact declaration slice
  # plus actual unchanged reducer. Append controlled test in same file for
  # its fileprivate run-token constructor, never an app entrypoint.
  tests=(HERE/'StageGPUTimingChecks.swift.txt').read_text();swift=os.environ.get('SWIFTC','swiftc');run(swift,'--version')
  def build(name,decl,expected=None):
   source=tmp/(name+'.swift');source.write_text('import Foundation\n'+decl+tests);exe=tmp/name
   run(swift,'-Onone','-swift-version','5','-parse-as-library','-module-cache-path',tmp/'modules',source,REDUCER,'-o',exe)
   result=subprocess.run([str(exe)],capture_output=True,text=True)
   if expected is None:
    if result.returncode:raise ValueError(result.stdout+result.stderr)
    print(result.stdout.strip(),flush=True)
   else:
    if result.returncode==0 or expected not in result.stdout+result.stderr:raise ValueError('mutant did not reject '+name+': '+result.stdout+result.stderr)
    print('X33_GPU_TIMING_COMPILED_MUTANT_RED',name,expected,flush=True)
  build('timing',declarations)
  if a.negative_controls:
   controls=[('failedAllowed','if status == .completed,let start=gpuStartTime','if let start=gpuStartTime','failed terminal endpoints rejected'),
             ('zeroDriverStamp','start.isFinite,end.isFinite,start>0,end>start','start.isFinite,end.isFinite,start>=0,end>start','zero start terminal endpoints rejected'),
             ('overflowAllowed','milliseconds.isFinite && milliseconds>0 ? milliseconds:nil','milliseconds>0 ? milliseconds:nil','overflow duration terminal endpoints rejected')]
   for name,old,new,expected in controls:
    if declarations.count(old)!=1:raise ValueError('wrong mutation anchor: '+name)
    build(name,declarations.replace(old,new,1),expected)
  print('X33_GPU_TIMING_ACTUAL_OVERLAY_SHA',sha(stage),'source+portable gate only',flush=True)
if __name__=='__main__':main()
