from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
def read(p,h):
 b=p.read_bytes()
 assert hashlib.sha256(b).hexdigest()==h,p
 return b.decode()
def edit(s,a,b):
 assert s.count(a)==1,(a,s.count(a))
 return s.replace(a,b)
def source(repo):
 solo=repo/'native/ios/solo'
 prefix=read(solo/'city-asterion-product-drawable/AppleProductSmoke.swift','e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79').split('        // Actual product (not the qualificationForMetalTest constructor).')[0]
 prefix=edit(prefix,'a.count==7','a.count==11')
 prefix=edit(prefix,'let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot)\n        let archive=try CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','''let sealed=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38)
        let newBytes=try Data(contentsOf:URL(fileURLWithPath:a[7]))
        let heightRoot=URL(fileURLWithPath:a[8],isDirectory:true)
        let physical=CityHeliosProductAssets(terrain:newBytes,registry:sealed.registry,npcGround:sealed.npcGround,scope:.hostNorth115,heightRoot:heightRoot)
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:heightRoot)''')
 relic=read(solo/'city-expanded-relic-gpu/AppleRelicTail.swift.txt','08213cfe122ddf7f8046854e71bae2d7f949710d8de85bd3a9bdd0e0ceed2261')
 copied=relic[relic.index('        func copied('):relic.index('        func draw(')]
 return prefix+copied+(HERE/'AppleTail.swift.txt').read_text()
if __name__=='__main__':
 repo,dst=map(Path,sys.argv[1:]);dst.write_text(source(repo))
