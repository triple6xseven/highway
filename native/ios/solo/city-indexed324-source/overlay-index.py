#!/usr/bin/env python3
"""Isolated source-host overlay on exact final134; never modify shared sources."""
from pathlib import Path
import hashlib,json,sys
here=Path(__file__).resolve().parent
graph,out=map(Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest()
files={p.name:sha(p.read_bytes())for p in graph.iterdir()}
assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
out.mkdir(parents=True,exist_ok=False)
def one(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b)
a=(graph/'CityTileArchive.swift').read_text()
a=one(a,'    let spawn:CityOrbitalSpawn\n    let inputBytes:Int','''    #if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    private struct IndexedCatalog:Decodable {
        let schema,cityVersion:Int
        let sourceRevision,sourceTree:String
        let world,block,cell:Double
        let xAxis,zAxis,yAxis,units,heading:String
        let spawn:CityOrbitalSpawn
        let totalChunks,totalStatic,totalStreet:Int
        let staticRecords:[CityStaticCollider],streetRecords:[CityStreetCollider]
        let qualifiedSourceArchiveSHA:String,qualifiedTileIDs:[Int]
    }
    private(set) var indexedMetadata:CityIndexedPhysicalDirectory?=nil

    /// Qualification-only compact archive view. No global decoded tile table,
    /// no cold terrain/collision tile reads. Existing global static/street
    /// maps remain a bounded guarded compatibility catalogue for long-lived
    /// history/palm/legacy visual contracts. No records of new scope owners.
    init(indexURL:URL,catalogURL:URL,scope:CityPhysicalArchiveScope,heightRoot:URL,matchedCollision receipt:CityMatchedCollisionAssetReceipt)throws{
        guard scope == .qualifiedAsterionObservedSouthX50,scope.extraEnabled,
              scope.extraSeal?.sha==CityIndexedPhysicalDirectory.sourceArchiveSHA,
              receipt.matchesHeightRoot(heightRoot) else{throw CityTileError.unsupportedSource}
        let index=try CityIndexedPhysicalDirectory.load(indexURL)
        let bytes=try CityIndexedPhysicalDirectory.guardedCatalog(catalogURL)
        let wire:IndexedCatalog
        do{wire=try JSONDecoder().decode(IndexedCatalog.self,from:bytes)}catch{throw CityTileError.invalidPayload}
        guard wire.schema==scope.schema,wire.cityVersion==4,wire.sourceRevision==CityTileGrid.sourceRevision,
              wire.sourceTree==CityTileGrid.sourceTree,wire.world==2160,wire.block==120,wire.cell==3,
              wire.xAxis=="east",wire.yAxis=="up",wire.zAxis=="south",wire.units=="metres",wire.heading=="clockwiseFromNorth",
              wire.totalChunks==324,wire.totalStatic==1369,wire.totalStreet==11310,
              wire.qualifiedSourceArchiveSHA==CityIndexedPhysicalDirectory.sourceArchiveSHA,
              wire.qualifiedTileIDs==scope.ids,index.guardedIDs==scope.ids,
              wire.spawn==CityOrbitalSpawn(id:"orbital",x:0,z:127,heading:0) else{throw CityTileError.unsupportedSource}
        guard wire.staticRecords.count==scope.staticCount,wire.streetRecords.count==scope.streetCount,
              CityTileGrid.exactOrder(wire.staticRecords.map(\\.serial),limit:1369,maxCount:scope.staticCount),
              CityTileGrid.exactOrder(wire.streetRecords.map(\\.id),limit:11310,maxCount:scope.streetCount)else{throw CityTileError.invalidIdentity}
        for s in wire.staticRecords{try s.validate(allowAsterion:true,allowDamage:true,additional:scope.extraSeal)}
        for s in wire.streetRecords{try s.validate(allowAsterion:true,allowDamage:true,additional:scope.extraSeal)}
        let source=try CityFullHeightStore(fileURL:heightRoot.appendingPathComponent("height.bin"),manifestURL:heightRoot.appendingPathComponent("height.json"))
        guard index.matches(source)else{throw CityIndexedPhysicalDirectory.Failure.pack}
        self.scope=scope;spawn=wire.spawn;inputBytes=bytes.count+CityIndexedPhysicalDirectory.indexBytes
        sealed=[:];heightSource=source;indexedMetadata=index;matchedCollisionReceipt=receipt
        staticRecords=Dictionary(uniqueKeysWithValues:wire.staticRecords.map{($0.serial,$0)})
        streetRecords=Dictionary(uniqueKeysWithValues:wire.streetRecords.map{($0.id,$0)})
    }

    /// The actual cache has already authenticated this source collision
    /// payload within the candidate transaction. Prepare lazy physical
    /// height/metadata from the SAME owner, never seek during a query.
    fileprivate func activateIndexed(_ id:Int,source raw:CityFullCollisionTile)throws->CityTileSnapshot{
        guard let index=indexedMetadata,let heightSource,let seal=scope.extraSeal,scope.ids.contains(id) else{throw CityTileError.unavailableTile}
        let entry=try index.entry(id)
        let (x,z)=CityTileGrid.origin(id),cx=x+60,cz=z+60
        guard entry.guarded,entry.id==id,raw.id==id,raw.x==Int(x),raw.z==Int(z),raw.encodedBytes==entry.collisionBytes,
              entry.region==raw.region,entry.seed==raw.seed,
              raw.region==(seal.region(id) ?? ((CityTileGrid.asterionOwnerIDs.contains(id) || [148,167].contains(id)) ? 3:4)),
              Double(raw.seed)==(max(abs(cx),abs(cz))<720 ? (cx+660)/120+12*(cz+660)/120:144+Double(id)),
              raw.ramps.isEmpty else{throw CityTileError.invalidGeometry}
        let pool=raw.pool.map{CityPoolFeature(index:$0.index,x:$0.x,y:$0.y,z:$0.z,r:$0.r)}
        let expectedPool:CityPoolFeature?
        switch id{case 170:expectedPool = .init(index:0,x:-52,y:0,z:76,r:12)
        case 171:expectedPool = .init(index:1,x:46,y:0,z:75,r:11)
        default:expectedPool=seal.pool(id)}
        guard pool==expectedPool,raw.wallRows.count==16,raw.contactBins.count==36 else{throw CityTileError.invalidGeometry}
        // Exact independently source-locked row digests + original old
        // archive projection proof replace the all-owner cold scan.
        // Narrow supported shape equality remains checked by cache below.
        let bytes=try heightSource.verifiedTile(id)
        guard bytes.count==entry.heightBytes else{throw CityTileError.invalidGeometry}
        let tile=SealedCityTile(id:id,raw:bytes,staticOwned:raw.staticOwned,staticNearby:raw.staticNearby,
            wallRows:raw.wallRows,streetOwned:raw.streetOwned,contactBins:raw.contactBins,pool:pool,floorRamps:raw.ramps.map(\\.id))
        for i in 0..<1681{let h=Float(bitPattern:tile.word(i));guard h.isFinite,(-100...200).contains(h)else{throw CityTileError.invalidGeometry}}
        return tile.activate(raw:bytes)
    }
    fileprivate func validateIndexedSeams(_ tiles:[Int:CityTileSnapshot])throws{
        // All 324 source seams are offline exact; additionally compare live
        // neighbor words before a new immutable resident window can publish.
        for (id,a) in tiles{
            if let b=tiles[(id/18)*18+(id%18+1)%18]{for j in 0..<41{
                guard try a.heightWord(i:40,j:j)==b.heightWord(i:0,j:j)else{throw CityTileError.invalidSeam}
            }}
            if let b=tiles[((id/18+1)%18)*18+id%18]{for i in 0..<41{
                guard try a.heightWord(i:i,j:40)==b.heightWord(i:i,j:0)else{throw CityTileError.invalidSeam}
            }}
        }
    }
    #endif

    let spawn:CityOrbitalSpawn
    let inputBytes:Int''')
a=one(a,'    var tileIDs:[Int]{sealed.keys.sorted()}','''    var tileIDs:[Int]{
        #if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let indexedMetadata{return indexedMetadata.guardedIDs}
        #endif
        return sealed.keys.sorted()
    }''')
a=one(a,'''            collisionStore=try receipt.openStore()
        }else{collisionStore=nil}''','''            collisionStore=try receipt.openStore()
        }else{collisionStore=nil}
        #if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION
        if let index=archive.indexedMetadata{
            guard let collisionStore,index.matches(collisionStore)else{throw CityIndexedPhysicalDirectory.Failure.pack}
        }
        #endif''')
a=one(a,'        collisionStore=try CityFullCollisionStore(fileURL:collisionFileURL,manifestURL:collisionManifestURL)','''        collisionStore=try CityFullCollisionStore(fileURL:collisionFileURL,manifestURL:collisionManifestURL)
        #if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION
        if let index=archive.indexedMetadata{
            guard let collisionStore,index.matches(collisionStore)else{throw CityIndexedPhysicalDirectory.Failure.pack}
        }
        #endif''')
a=one(a,'''            else{next[id]=try archive.activate(id);decoded+=1}''','''            else{
                #if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
                if archive.indexedMetadata != nil{continue} // source packs first, one actual owner
                #endif
                next[id]=try archive.activate(id);decoded+=1
            }''')
a=one(a,'''                guard let physical=next[id]else{throw CityTileError.invalidMembership}
                let raw=try prepared.value.readOnlyTile(id)''','''                let raw=try prepared.value.readOnlyTile(id)
                #if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION
                if archive.indexedMetadata != nil{
                    next[id]=try archive.activateIndexed(id,source:raw);decoded+=1
                }
                #endif
                guard let physical=next[id]else{throw CityTileError.invalidMembership}''')
a=one(a,'        // All validation/decodes succeeded. During an atomic transition the','''        #if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if archive.indexedMetadata != nil{
            guard next.keys.sorted()==ids,collisionNext?.value.tileIDs==ids else{throw CityTileError.invalidMembership}
            try archive.validateIndexedSeams(next)
        }
        #endif
        // All validation/decodes succeeded. During an atomic transition the''')
(out/'CityTileArchive.swift').write_text(a)

h=(graph/'CityFullHeightStore.swift').read_text()
h=one(h,'    deinit{try? file.close()}','''    #if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION
    func matchesIndexedEntry(_ entry:CityIndexedPhysicalDirectory.Entry)->Bool{
        let id=entry.id
        guard manifest.tiles.indices.contains(id)else{return false}
        let tile=manifest.tiles[id]
        return tile.id==id && entry.heightOffset==Self.headerBytes+id*Self.tileBytes &&
            entry.heightBytes==Self.tileBytes && entry.heightSHA==tile.sha256
    }
    #endif
    deinit{try? file.close()}''')
(out/'CityFullHeightStore.swift').write_text(h)
c=(graph/'CityFullCollisionStore.swift').read_text()
c=one(c,'    deinit{try? file.close()}','''    #if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION
    func matchesIndexedEntry(_ entry:CityIndexedPhysicalDirectory.Entry)->Bool{
        guard directory.tiles.indices.contains(entry.id)else{return false}
        let tile=directory.tiles[entry.id]
        return tile.id==entry.id && tile.offset==entry.collisionOffset &&
            tile.bytes==entry.collisionBytes && tile.sha256==entry.collisionSHA
    }
    #endif
    deinit{try? file.close()}''')
(out/'CityFullCollisionStore.swift').write_text(c)
(out/'CityIndexedPhysicalDirectory.swift').write_bytes((here/'CityIndexedPhysicalDirectory.swift').read_bytes())
print('INDEXED324_ISOLATED_OVERLAY',[(p.name,sha(p.read_bytes()))for p in sorted(out.iterdir())])
