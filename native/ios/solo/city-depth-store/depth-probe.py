"""Compose direct actual-route test from authenticated existing setup and local tail."""
from pathlib import Path
import hashlib
HERE=Path(__file__).resolve().parent
def pinned(p,sha):
 b=p.read_bytes()
 assert hashlib.sha256(b).hexdigest()==sha,p
 return b.decode()
def source(repo):
 solo=repo/'native/ios/solo'
 prefix=pinned(solo/'city-asterion-product-drawable/AppleProductSmoke.swift','e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79')
 prefix=prefix.split('        // Actual product (not the qualificationForMetalTest constructor).')[0]
 def edit(s,a,b):
  assert s.count(a)==1,a
  return s.replace(a,b,1)
 prefix=edit(prefix,'a.count==7','a.count==8')
 prefix=edit(prefix,'CityHeliosPhysicalResourcesX44.load(root:physicalRoot)','CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38,heightRoot:physicalRoot.deletingLastPathComponent().appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))')
 prefix=edit(prefix,'CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','CityTileArchive(data:physical.terrain,scope:physical.scope)')
 tail=pinned(solo/'city-expanded-admission/AppleContinuousTail.swift.txt','841d085b1f991090b0b54faad9588b1b0073725e804f5eeee02011d51a2cb8dc')
 head=tail[:tail.index('        for t in 0...journey.rows.count {')]
 head=edit(head,'a[8]','a[7]')
 loop=tail[tail.index('        for t in 0...journey.rows.count {'):tail.index('            if t==0 || changed || windowChanged || t%240==0 || t==journey.rows.count {')]
 body='''        struct Capture {
            let rgba:[UInt32],depth:[UInt32]?,draws:[Int]
            let cpuMS,gpuMS:Double
        }
        var baselineGPU=[Double](),candidateGPU=[Double](),pairedDiff=[Double]()
        var aaMismatch=0,abMismatch=0
        var pixelComparisons:UInt64=0
'''
 return prefix+head+body+loop+(HERE/'AppleDepthTail.swift.txt').read_text()
if __name__=='__main__':
 import sys
 repo,out=map(Path,sys.argv[1:]);assert not out.exists();out.write_text(source(repo))
