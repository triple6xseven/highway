"""Private actual Stage asset-to-cache wiring over exact verified matched41 graph."""
from pathlib import Path
import hashlib,json,sys
here=Path(__file__).resolve().parent;graph,out=map(Path,sys.argv[1:]);assert not out.exists()
sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:p.read_bytes()for p in graph.iterdir()}
assert len(files)==347 and sha((json.dumps({n:sha(b)for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())=='284519e5085e936783dbe7b74685516da62cea865776d6f44fc20a9209242bc0'
def edit(s,a,b):
 assert s.count(a)==1,(a[:150],s.count(a));return s.replace(a,b,1)
n='CityHeliosProductBindingX44.swift';s=files[n].decode()
s=s.replace('import Foundation\n','import Foundation\n#if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE && canImport(CryptoKit)\nimport CryptoKit\n#endif\n',1)
s=edit(s,'''        let npc=try CityTrafficOnlyTerrain(data:payloads[2])
        return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc,scope:domain.scope,heightRoot:heightRoot)''','''        let npc=try CityTrafficOnlyTerrain(data:payloads[2])
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if domain == .extended41{
            let receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:root)
            guard receipt.matchesHeightRoot(heightRoot)else{throw Failure.invalidRoot}
            return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc,scope:domain.scope,heightRoot:heightRoot,matchedCollision:receipt)
        }
        #endif
        return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc,scope:domain.scope,heightRoot:heightRoot)''')
s+='\n'+(here/'CollisionAssetReceipt.swift.txt').read_text();files[n]=s.encode()
n='CityPracticeStage.swift';s=files[n].decode()
s=edit(s,'''            archive=try CityTileArchive(data:helios.terrain,scope:helios.scope,heightRoot:helios.heightRoot)
            registry=try CityTrafficRegistry(data:helios.registry)''','''            #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            if helios.scope == .qualifiedAsterionCombinedX47{
                guard let receipt=helios.matchedCollisionReceipt,damageOrbitalWitness,start == .orbital else{throw CityStageError.unsupportedScope}
                archive=try CityTileArchive(data:helios.terrain,scope:helios.scope,heightRoot:helios.heightRoot,matchedCollision:receipt)
            }else{
                guard helios.matchedCollisionReceipt==nil else{throw CityStageError.unsupportedScope}
                archive=try CityTileArchive(data:helios.terrain,scope:helios.scope,heightRoot:helios.heightRoot)
            }
            #else
            archive=try CityTileArchive(data:helios.terrain,scope:helios.scope,heightRoot:helios.heightRoot)
            #endif
            registry=try CityTrafficRegistry(data:helios.registry)''')
s=edit(s,'''    let heightRoot:URL?
    init(terrain:Data,registry:Data,npcGround:CityTrafficOnlyTerrain,scope:CityPhysicalArchiveScope = .qualifiedHeliosX36,heightRoot:URL?=nil){
        self.terrain=terrain;self.registry=registry;self.npcGround=npcGround;self.scope=scope;self.heightRoot=heightRoot
    }
}''','''    let heightRoot:URL?
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    let matchedCollisionReceipt:CityMatchedCollisionAssetReceipt?
    #endif
    init(terrain:Data,registry:Data,npcGround:CityTrafficOnlyTerrain,scope:CityPhysicalArchiveScope = .qualifiedHeliosX36,heightRoot:URL?=nil){
        self.terrain=terrain;self.registry=registry;self.npcGround=npcGround;self.scope=scope;self.heightRoot=heightRoot
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        matchedCollisionReceipt=nil
        #endif
    }
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    init(terrain:Data,registry:Data,npcGround:CityTrafficOnlyTerrain,scope:CityPhysicalArchiveScope,heightRoot:URL?,matchedCollision:CityMatchedCollisionAssetReceipt){
        self.terrain=terrain;self.registry=registry;self.npcGround=npcGround;self.scope=scope;self.heightRoot=heightRoot;matchedCollisionReceipt=matchedCollision
    }
    #endif
}''')
s+='''
#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
extension CityPracticeStage {
    fileprivate var matchedStageCollisionWitness:CityMatchedStageCollisionWitness?{session.matchedStageCollisionWitness}
}
extension CityHeliosProductSession {
    var matchedStageCollisionWitness:CityMatchedStageCollisionWitness?{stage.matchedStageCollisionWitness}
}
#endif
''';files[n]=s.encode()
n='CityTileArchive.swift';s=files[n].decode()
s=edit(s,'''    var matchedHeightStoreInternalIDs:[Int]{heightSource?.residentIDs ?? []}
    #endif''','''    var matchedHeightStoreInternalIDs:[Int]{heightSource?.residentIDs ?? []}
    // Set only by the exact typed receipt convenience constructor, before
    // publishing this archive. Never attached/replaced during play.
    private(set) var matchedCollisionReceipt:CityMatchedCollisionAssetReceipt?=nil
    convenience init(data:Data,scope:CityPhysicalArchiveScope,heightRoot:URL?,matchedCollision receipt:CityMatchedCollisionAssetReceipt)throws{
        guard scope == .qualifiedAsterionCombinedX47,receipt.matchesHeightRoot(heightRoot)else{throw CityTileError.unsupportedSource}
        try self.init(data:data,scope:scope,heightRoot:heightRoot)
        matchedCollisionReceipt=receipt
    }
    #endif''')
s=edit(s,'''        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        collisionStore=nil
        #endif
    }
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Explicit qualification constructor''','''        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let receipt=archive.matchedCollisionReceipt{
            guard archive.scope == .qualifiedAsterionCombinedX47 else{throw CityTileError.unsupportedSource}
            collisionStore=try receipt.openStore()
        }else{collisionStore=nil}
        #endif
    }
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Explicit qualification constructor''')
s+='''
#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
/// Read-only evidence from the actual physical cache, not a second owner.
struct CityMatchedStageCollisionWitness:Equatable {
    let enabled:Bool,revision:UInt64
    let heightIDs,collisionIDs:[Int]
    let heightBytes,collisionEncodedBytes:Int
    let heightSeekReads,collisionSeekReads,collisionSeekBytes:Int
    let heightStoreInternalIDs,collisionStoreInternalIDs:[Int]
    let metrics:CityTileCache.Metrics
}
extension CityTileCache {
    func matchedStageCollisionWitness(lease request:CityTileLease)->CityMatchedStageCollisionWitness?{
        guard lease==request,let current,accepts(current)else{return nil}
        return .init(enabled:collisionStore != nil,revision:current.revision,heightIDs:current.tileIDs,collisionIDs:current.collisionTileIDs,
            heightBytes:current.residentHeightBytes,collisionEncodedBytes:current.residentCollisionEncodedBytes,
            heightSeekReads:archive.seekReads,collisionSeekReads:collisionSeekReads,collisionSeekBytes:collisionSeekBytes,
            heightStoreInternalIDs:archive.matchedHeightStoreInternalIDs,collisionStoreInternalIDs:collisionStoreInternalIDs,metrics:metrics)
    }
}
#endif
''';files[n]=s.encode()
# Read-only actual owner witness through the existing Stage→session→bridge→support→contact→cache chain.
for n,extension in [('CityContact.swift','''extension CityContactOwner {
    func matchedStageCollisionWitness(lease:CityTileLease)->CityMatchedStageCollisionWitness?{cache.matchedStageCollisionWitness(lease:lease)}
}'''),('CityVehicleSupport.swift','''extension CityVehicleSupportOwner {
    var matchedStageCollisionWitness:CityMatchedStageCollisionWitness?{
        guard let activeLease,let current,contact.accepts(current)else{return nil}
        return contact.matchedStageCollisionWitness(lease:activeLease)
    }
}'''),('CityVehicleMotion.swift','''extension CityVehicleMotionBridge {
    var matchedStageCollisionWitness:CityMatchedStageCollisionWitness?{support.matchedStageCollisionWitness}
}'''),('CityVehicleSession.swift','''extension CityVehicleSession {
    var matchedStageCollisionWitness:CityMatchedStageCollisionWitness?{bridge.matchedStageCollisionWitness}
}''')]:
 files[n]+= ('\n#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE\n'+extension+'\n#endif\n').encode()
out.mkdir();[(out/n).write_bytes(b)for n,b in files.items()]
print('CITY_MATCHED_STAGE_CANDIDATE',len(files),sha((json.dumps({n:sha(b)for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()),'sameActualFactory=true exactSibling=true defaultOff=true noNewDriveScope=true')
