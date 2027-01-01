#!/usr/bin/env python3
"""Generate private Mac test-only probe from authenticated original Apple renderer.
No alternate geometry, fabricated drawable or production source mutation.
"""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent

def read(p,h):
 b=p.read_bytes();assert hashlib.sha256(b).hexdigest()==h,p;return b.decode()
def edit(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def source(repo):
 solo=repo/'native/ios/solo'
 p=read(solo/'city-asterion-product-drawable/AppleProductSmoke.swift','e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79').split('        // Actual product (not the qualificationForMetalTest constructor).')[0]
 p=edit(p,'@main @MainActor enum AppleProductSmoke','@main @MainActor enum AppleSW205Probe')
 p=edit(p,'a.count==7','a.count==9')
 p=edit(p,'let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot)\n        let archive=try CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','''let heightRoot=physicalRoot.deletingLastPathComponent().appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let sealed=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38,heightRoot:heightRoot)
        let sealedArchive=try CityTileArchive(data:sealed.terrain,scope:sealed.scope,heightRoot:heightRoot)
        let newBytes=try Data(contentsOf:URL(fileURLWithPath:a[7]))
        try need(CityArchiveDigest.hex(newBytes)=="273fe6048b8a72ba8b9b907a3f2322700c02c95e966bbed3b668233a476e58c8","pinned 205 archive bytes")
        let candidate=CityHeliosProductAssets(terrain:newBytes,registry:sealed.registry,npcGround:sealed.npcGround,scope:.hostSW205,heightRoot:heightRoot)
        let candidateArchive=try CityTileArchive(data:candidate.terrain,scope:candidate.scope,heightRoot:heightRoot)''')
 p=edit(p,'let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:lab.appendingPathComponent("frame/advanced-palm-city-x34/fixtures/PalmCityPlacements.json")),archive:archive)','let palmBytes=try Data(contentsOf:lab.appendingPathComponent("frame/advanced-palm-city-x34/fixtures/PalmCityPlacements.json"))')
 p=edit(p,'CityTrafficRegistry(data:physical.registry)','CityTrafficRegistry(data:sealed.registry)')
 p=edit(p,'func makeGPU()throws','func makeGPU(_ palms:CityAdvancedPalmCatalogue)throws')
 for name in ('library','makeGPU','target'):
  p=edit(p,'        func '+name+'(','        @MainActor func '+name+'(')
 relic=read(solo/'city-expanded-relic-gpu/AppleRelicTail.swift.txt','08213cfe122ddf7f8046854e71bae2d7f949710d8de85bd3a9bdd0e0ceed2261')
 copied=relic[relic.index('        func copied('):relic.index('        func draw(')]
 copied=edit(copied,'        func copied(','        @MainActor func copied(')
 copied=edit(copied,'            func words(','            @MainActor func words(')
 return p+copied+(HERE/'AppleSW205Tail.swift.txt').read_text()
if __name__=='__main__':
 repo,out=map(Path,sys.argv[1:]);out.write_text(source(repo))
