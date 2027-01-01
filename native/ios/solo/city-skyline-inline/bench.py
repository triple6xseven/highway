"""Optimized host benchmark from exact source-selected row witness; no GPU.
Original selector/asset loader + exact extracted original wrap and digest."""
from pathlib import Path
import hashlib,sys,subprocess,os
HERE=Path(__file__).resolve().parent
args=sys.argv[1:];buildOnly=args[:1]==['--build-only'];runOnly=args[:1]==['--run-only'];args=args[1:] if buildOnly or runOnly else args
graph,witness,resources,out=map(Path,args);out.mkdir(exist_ok=True,parents=True)
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b.decode()
s=read(graph/'CityTileArchive.swift','9147f9134dfe1439ca908dbb6d011e34c76bb435abc0fa4766497296e808010a')
line='    static let world = 2160.0, half = 1080.0, block = 120.0, cell = 3.0\n';wrap='    static func wrap(_ x: Double) -> Double { x - world * floor((x + half) / world) }\n';assert s.count(line)==1 and s.count(wrap)==1
# Exact source methods used by standalone benchmark; broader collision types
# not needed and no collision/admission/cache code touched.
(out/'Core.swift').write_text('import Foundation\nenum CityTileGrid {\n'+line+wrap+'}\n'+s[s.index('enum CityArchiveDigest {'):])
for n,h in [('CitySkylineSelection.swift','9bade55fdef0ba8eddc864a5b5f077a52648ec2b2ce8ede7309fbc342e4e4ecd'),('CitySkylineVisualResources.swift','df882fc82bfb42b9f98773ead578f2ed6b6030d082e5d85a4d20eadc51b3d128')]:read(graph/n,h)
subprocess.run([sys.executable,'-B',str(HERE/'overlay.py'),str(graph),str(out/'candidate')],check=True)
# Uninstrumented timing executable and separate actually interposed glibc
# malloc-family executable. The earlier executable-only wrapper returned
# zero for both paths and is not accepted as allocation evidence.
common=[os.environ.get('SWIFTC','swiftc'),'-O','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',str(out/'modules'),str(out/'Core.swift'),str(graph/'CitySkylineSelection.swift'),str(graph/'CitySkylineVisualResources.swift'),str(out/'candidate/CitySkylineFixedSelector.swift'),str(out/'candidate/CitySkylineInlineWords.swift'),str(HERE/'Bench.swift')]
normal=out/'time';counter=out/'count-shared';library=out/'libskyline-count.so';sanity=out/'counter-check'
if not runOnly:
    obj=out/'time.o';subprocess.run(['cc','-O2','-fPIC','-c',str(HERE/'bench-consume.c'),'-o',str(obj)],check=True)
    subprocess.run(common+[str(obj),'-o',str(normal)],check=True)
    subprocess.run(['cc','-O2','-fPIC','-shared',str(HERE/'alloc-count.c'),'-o',str(library)],check=True)
    subprocess.run(['cc','-O2',str(HERE/'counter-check.c'),'-L'+str(out),'-lskyline-count','-Wl,-rpath,'+str(out),'-o',str(sanity)],check=True)
    subprocess.run(common+['-L',str(out),'-lskyline-count','-Xlinker','-rpath','-Xlinker',str(out),'-o',str(counter)],check=True)
if not buildOnly:
    subprocess.run([str(normal),str(resources),str(witness),'--time',str(out/'time.json')],check=True)
    env=dict(os.environ,LD_PRELOAD=str(library.resolve()))
    subprocess.run([str(sanity)],env=env,check=True)
    subprocess.run([str(counter),str(resources),str(witness),'--count',str(out/'count-shared.json')],env=env,check=True)
    measured=__import__('json').loads((out/'count-shared.json').read_text())
    assert all(v>0 for v in measured['packMallocCallsA']),'actual host allocator counter not engaged'
