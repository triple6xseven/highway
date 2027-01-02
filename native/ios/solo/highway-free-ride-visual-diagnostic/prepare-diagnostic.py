#!/usr/bin/env python3
"""Private diagnostics only: keep exact #109 original source, native shader and
comparison thresholds. Materialize a temporary instrumentation copy. Never use
this as a source/Metal acceptance substitute or a product renderer."""
import hashlib,pathlib,shutil,sys
source,output=map(pathlib.Path,sys.argv[1:]);assert not output.exists()
pins={
 'HighwayWideRoadAppleChecks.swift':'b4bece9158020758c1b4fff9cfe6101dc4d693e7b952878918887c00d4608acd',
 'HighwayHorizonAppleChecks.swift':'aa4c91a146cf4d7c9327dcb00d76cb214b8f44e75b4e1e3eb261051821d6ce49',
 'check-visual-host.sh':'0abaa99f44c397046088d8deb1a6b604eb3747243b9f06f2b33babbc6346ee7c',
 'check-visual-apple.sh':'234dfb6f2e7ae44adb5465e9f2d54046123878d6a307655b61c9454e63b6aa90',
 'HighwayWideRoadHorizon.metal':'ffcd6a9864b92eccbb80b228869ee3041b0fefe7553dd6c54866be2f48b258f7',
}
for name,digest in pins.items():assert hashlib.sha256((source/name).read_bytes()).hexdigest()==digest,name
shutil.copytree(source,output)
def once(text,old,new):
 assert text.count(old)==1,old
 return text.replace(old,new)
for name in ['HighwayWideRoadAppleChecks.swift','HighwayHorizonAppleChecks.swift']:
 p=output/name;t=p.read_text();road='Road' in name
 t=once(t,'var receipt=[[String:Any]]();let lookup','var rejected=[String](),receipt=[[String:Any]]();let lookup')
 before='actual=try render(f),again=try render(f);try require(actual==again && actual.count==expected.count && actual.count==e.bytes,'
 t=once(t,before,'actual=try render(f),again=try render(f);let readbackName=f.id+".rgba8";try actual.write(to:out.appendingPathComponent(readbackName));if actual != again{try again.write(to:out.appendingPathComponent(f.id+".repeat.rgba8"))};try require(actual==again && actual.count==expected.count && actual.count==e.bytes,')
 t=once(t,'func percentile(_ p:Double)->Int{errors[min(errors.count-1,Int(Double(errors.count-1)*p))]}','func percentile(_ p:Double)->Int{errors.isEmpty ? 255:errors[min(errors.count-1,Int(Double(errors.count-1)*p))]}')
 if road:
  old='try require(sourceCoverage==e.coverage && actualCoverage>2000 && errors.count>2000 && union>0,f.id+" original and Metal coverage")'
  new='let coverageOK=sourceCoverage==e.coverage && actualCoverage>2000 && errors.count>2000 && union>0'
 else:
  old='try require(sourceCoverage==e.coverage && actualCoverage>w*h*99/100 && errors.count>2000 && union>0,f.id+" exact source and Metal horizon coverage")'
  new='let coverageOK=sourceCoverage==e.coverage && actualCoverage>w*h*99/100 && errors.count>2000 && union>0'
 t=once(t,old,new)
 t=once(t,'let iou=Double(both)/Double(union)','let iou=union>0 ? Double(both)/Double(union):0')
 t=once(t,'try require(iou>=0.98 && p50<=3 && p95<=16 && p99<=45,f.id+" predeclared cross-GPU bound")','let boundOK=coverageOK && iou>=0.98 && p50<=3 && p95<=16 && p99<=45;if !boundOK{rejected.append(f.id)}')
 t=once(t,'let name=f.id+".rgba8";try actual.write(to:out.appendingPathComponent(name));receipt.append(["id":f.id,"sha256":sha(actual),','receipt.append(["id":f.id,"sha256":sha(actual),"coveragePass":coverageOK,"predeclaredBoundPass":boundOK,')
 t=once(t,'"frames":receipt];try JSONSerialization','"frames":receipt,"allPredeclaredBoundsPass":rejected.isEmpty,"rejected":rejected,"diagnosticInstrumentationOnly":true];try JSONSerialization')
 if road:
  t=once(t,'print("FREE_RIDE_ACTUAL_APPLE_GPU_WIDE_ROAD_PASS",receipt.count,"actualStage=false productActivation=false")','print("FREE_RIDE_ACTUAL_APPLE_GPU_WIDE_ROAD_DIAGNOSTIC",receipt.count,"rejected",rejected,"actualStage=false productActivation=false");fflush(nil);try require(rejected.isEmpty,"unchanged predeclared cross-GPU bounds rejected \\(rejected)")')
 else:
  t=once(t,'print("FREE_RIDE_ACTUAL_APPLE_GPU_WIDE_HORIZON_PASS",receipt.count,"actualStage=false productActivation=false")','print("FREE_RIDE_ACTUAL_APPLE_GPU_WIDE_HORIZON_DIAGNOSTIC",receipt.count,"rejected",rejected,"actualStage=false productActivation=false");fflush(nil);try require(rejected.isEmpty,"unchanged predeclared cross-GPU bounds rejected \\(rejected)")')
 assert 'iou>=0.98 && p50<=3 && p95<=16 && p99<=45' in t
 p.write_text(t)
p=output/'check-visual-host.sh';t=p.read_text();lines=t.splitlines(keepends=True)
# Earlier exact parent already ran this unchanged iPhoneOS SDK component and
# four host suites. Only regenerate the exact actual R4 road/horizon GPU
# inputs (native bytes were absent from the failed artifact), not source data.
omit=('if [[ $(uname -s) == Darwin ]];then xcrun --sdk iphoneos swiftc ','compile HighwayChaseChecks ','compile HighwayVisualDomainChecks ','compile HighwayStockVisualChecks ','compile HighwayHorizonChecks ')
assert sum(any(x.startswith(q) for q in omit) for x in lines)==len(omit)
p.write_text(''.join(x for x in lines if not any(x.startswith(q) for q in omit)))
print('FREE_RIDE_VISUAL_DIAGNOSTIC_EXACT_PARENT_INSTRUMENTATION_PASS',len(pins),'original shader/thresholds/source preserved')
