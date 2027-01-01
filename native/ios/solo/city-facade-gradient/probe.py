from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
def read(p,h):
 b=p.read_bytes();assert hashlib.sha256(b).hexdigest()==h,p;return b.decode()
def edit(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b)
def source(repo):
 solo=repo/'native/ios/solo'
 prefix=read(solo/'city-asterion-product-drawable/AppleProductSmoke.swift','e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79').split('        // Actual product (not the qualificationForMetalTest constructor).')[0]
 prefix=edit(prefix,'a.count==7','a.count==9')
 prefix=edit(prefix,'CityHeliosPhysicalResourcesX44.load(root:physicalRoot)','CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38)')
 prefix=edit(prefix,'CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','CityTileArchive(data:physical.terrain,scope:physical.scope)')
 prefix=edit(prefix,'func makeGPU()throws->CityAsterionSceneMetal{','@MainActor func makeGPU(_ facadeName:String="Buildings")throws->CityAsterionSceneMetal{')
 prefix=edit(prefix,'facadeLibrary:library("Buildings"),trafficLibrary:','facadeLibrary:library(facadeName),trafficLibrary:')
 relic=read(solo/'city-expanded-relic-gpu/AppleRelicTail.swift.txt','08213cfe122ddf7f8046854e71bae2d7f949710d8de85bd3a9bdd0e0ceed2261')
 copied=relic[relic.index('        func copied('):relic.index('        func draw(')]
 copied=edit(copied,'        func copied(','        @MainActor func copied(')
 continuous=read(solo/'city-expanded-admission/AppleContinuousTail.swift.txt','841d085b1f991090b0b54faad9588b1b0073725e804f5eeee02011d51a2cb8dc')
 head=continuous[:continuous.index('        for t in 0...journey.rows.count {')]
 head=edit(head,'a[8]','a[7]')
 loop=continuous[continuous.index('        for t in 0...journey.rows.count {'):continuous.index('            if t==0 || changed || windowChanged || t%240==0 || t==journey.rows.count {')]
 loop=edit(loop,'for t in 0...journey.rows.count {','for t in 0...9361 {')
 return prefix+copied+head+(HERE/'ProbeTail.swift.txt').read_text()+loop+'            if focus.contains(t) {\n'+(HERE/'CaptureTail.swift.txt').read_text()
if __name__=='__main__':
 repo,dst=map(Path,sys.argv[1:]);dst.write_text(source(repo))
