"""Actual Metal microbenchmark and compilation only; no package."""
from pathlib import Path
import importlib.util,subprocess,sys,hashlib
HERE=Path(__file__).resolve().parent
src,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert not out.exists();out.mkdir()
def run(*a):subprocess.run(list(map(str,a)),check=True)
p=HERE.parent/'metal-deployment-hotfix'/'compat.py'
spec=importlib.util.spec_from_file_location('compat',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
hashes={
 'TerrainCandidate':'210dea31df17ce785a5df714fc44da04e12a020caa34460c8feca600eb9524f9',
 'BuildingsCandidate':'37171d67585c1d6bff2e420b2373d3a5e975913d24ff05d049b01f3e5f4f42e1',
 'StripeBenchmark':'913bed574a6f49129e9f9da34c6a64452131880e5ce3afe5b062c2062917b659'}
count=0
for n,h in hashes.items():
 f=src/(n+'.metal');assert hashlib.sha256(f.read_bytes()).hexdigest()==h
 a=out/(n+'.air');lib=out/(n+'.metallib')
 run('xcrun','--sdk','iphoneos','metal','-std=metal3.0','-mios-version-min=16.0','-fno-fast-math','-c',f,'-o',a)
 run('xcrun','--sdk','iphoneos','metallib',a,'-o',lib)
 count+=m.verify_metal(lib.read_bytes())
print(f'ASHLEY_CITY_TEMPORAL_AA_IPHONEOS_PASS libraries=3 airTriples={count} ios=16.0 productionActivation=false',flush=True)
a=out/'probe-mac.air';lib=out/'probe-mac.metallib'
run('xcrun','--sdk','macosx','metal','-std=metal3.0','-mmacosx-version-min=13.0','-fno-fast-math','-c',src/'StripeBenchmark.metal','-o',a)
run('xcrun','--sdk','macosx','metallib',a,'-o',lib)
run('xcrun','--sdk','macosx','swiftc','-O','-parse-as-library','-swift-version','5','-module-cache-path',out/'modules',HERE/'Benchmark.swift','-o',out/'probe')
run(out/'probe',lib)
