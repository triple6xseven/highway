#!/usr/bin/env python3
"""Build a test-only side-by-side candidate. Never edit the checked-in City owner."""
import hashlib
from pathlib import Path
import sys
if len(sys.argv) not in (3,4) or (len(sys.argv)==4 and sys.argv[3]!='--corrupt-digest'):
    raise SystemExit('usage: prepare_experiment.py <actual binding> <temporary output> [--corrupt-digest]')
src, target = map(Path, sys.argv[1:3])
s=src.read_text()
if hashlib.sha256(src.read_bytes()).hexdigest() != '061dc359ffc31ca866def45d339784ec7f1dd98c744c0249b0a3d3d5ec90a6e0':
    raise SystemExit('CityFrameBinding preimage changed; re-audit instead of benchmarking another owner')
where='@MainActor\nfinal class CityFrameBinding {'
if s.count(where)!=1: raise ValueError('class boundary')
c=s[s.index(where):].replace(where,'@MainActor\nfinal class CachedCityFrameBinding {',1)
def rewrite(old,new):
    global c
    if c.count(old)!=1: raise ValueError('unexpected preimage: '+old)
    c=c.replace(old,new,1)
rewrite('''        let artifactDigests:[String:String]''','''        let metadata:[String:LODMetadata]
    }
    private struct LODMetadata {
        let resource:CityVisualResourceKey
        let bounds:NativeAssetBounds
        let geometryBytes:UInt64
        let requiresImport:Bool''')
rewrite('''        pack=Pack(generation:generation,asset:a,artifactDigests:Dictionary(uniqueKeysWithValues:catalog.artifacts.map{($0.id,$0.sha256)}))''','''        let digests=Dictionary(uniqueKeysWithValues:catalog.artifacts.map{($0.id,$0.sha256)})
        var metadata=[String:LODMetadata]()
        for lod in a.lods {
            let ids=Set(lod.meshes.flatMap(\\.artifactIds)+lod.textureIds.compactMap{id in a.textures.first(where:{$0.id==id})?.artifactID})
            let hashes=ids.sorted().compactMap{digests[$0]}
            guard hashes.count==ids.count else{throw CityFrameError.invalidCatalog}
            let resource=CityVisualResourceKey(generation:generation,assetID:a.id,lodID:lod.id,assetSourceRevision:a.source.revision,payloadSHA256:hashes)
            metadata[lod.id]=LODMetadata(resource:resource,bounds:lod.restBounds,geometryBytes:lod.budget.geometryBytes,requiresImport:lod.meshes.contains(where:{$0.meshContract.importOnly}))
        }
        pack=Pack(generation:generation,asset:a,metadata:metadata)''')
rewrite('''                let artifactIDs=Set(lod.meshes.flatMap(\\.artifactIds)+lod.textureIds.compactMap{id in pack.asset.textures.first(where:{$0.id==id})?.artifactID})
                let hashes=artifactIDs.sorted().compactMap{pack.artifactDigests[$0]}
                guard hashes.count==artifactIDs.count else {throw CityFrameError.invalidCatalog}''','''                guard let m=pack.metadata[lod.id] else{throw CityFrameError.invalidCatalog}''')
rewrite('''                    resource:.init(generation:generation,assetID:pack.asset.id,lodID:lod.id,assetSourceRevision:pack.asset.source.revision,payloadSHA256:hashes),
                    visualRestBounds:lod.restBounds,declaredGeometryBytes:lod.budget.geometryBytes,
                    requiresImport:lod.meshes.contains(where:{$0.meshContract.importOnly})))''','''                    resource:m.resource,visualRestBounds:m.bounds,declaredGeometryBytes:m.geometryBytes,
                    requiresImport:m.requiresImport))''')
if len(sys.argv)==4:
    # Negative witness: still builds a real frame with expected pose / world
    # and LOD, but silently drops the sealed artifact digest from every row.
    rewrite('payloadSHA256:hashes)', 'payloadSHA256:[])')
# Keep both independent owner implementations in one file and binary. The
# authentic original precedes this candidate verbatim for paired measurement.
target.write_text(s+'\n'+c)
