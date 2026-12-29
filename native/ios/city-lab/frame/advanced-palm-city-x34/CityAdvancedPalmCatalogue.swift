import Foundation

enum CityAdvancedPalmError:Error,Equatable {case invalidCatalogue,invalidHistory,invalidSource,incompatibleTarget,stale}

/// One exact full original forest.palm registry. Visual placement ownership
/// spans 22 source tiles, not a widened physical City authority. Only the
/// 12 original palms in the authentic six-tile physical archive can receive
/// the existing committed local hit IDs. Everything else is source static
/// visual context, never a streamed floor or collider.
struct CityAdvancedPalmCatalogue {
    static let sourceBytes=11140,sourceSHA256="795192447cbd9afaa1459f9f7afc8c7c92dea34a9fa2d0e8f347ce4243bd0b1a"
    static let ecoReach=292.0+172.0*0.08,ecoCapacity=31
    private struct Wire:Decodable {
        let schema,cityVersion:Int
        let sourceRevision,sourceTree,sourceGeometrySHA256:String
        let world:Double
        let palms:[Site]
    }
    private struct Site:Decodable {
        let id,owner:Int
        let x,y,z,angle,scale,h:Double
        var placement:NativePalmPlacement {.init(id:id,x:x,y:y,z:z,angle:angle,scale:scale)}
    }
    private struct Tile {
        let x,z:Double
        var sites:[Site]
    }
    private let tiles:[Tile],archive:CityTileArchive
    let physicalIDs:Set<Int>
    var count:Int {tiles.reduce(0){$0+$1.sites.count}}
    var tileCount:Int {tiles.count}

    private init(tiles:[Tile],archive:CityTileArchive,physicalIDs:Set<Int>){self.tiles=tiles;self.archive=archive;self.physicalIDs=physicalIDs}
    static func load(data:Data,archive:CityTileArchive)throws->Self {
        guard data.count==sourceBytes,CityArchiveDigest.hex(data)==sourceSHA256,
              archive.scope == .qualifiedWest,archive.tileIDs==CityTileGrid.qualifiedWestIDs,
              archive.streetCount==236 else{throw CityAdvancedPalmError.invalidCatalogue}
        let w:Wire
        do{w=try JSONDecoder().decode(Wire.self,from:data)}catch{throw CityAdvancedPalmError.invalidCatalogue}
        guard w.schema==1,w.cityVersion==4,w.world==CityTileGrid.world,w.sourceRevision==CityTileGrid.sourceRevision,
              w.sourceTree==CityTileGrid.sourceTree,w.sourceGeometrySHA256==NativePalmPack.sourceGLBSHA,
              w.palms.map(\.id)==Array(6538...6613)else{throw CityAdvancedPalmError.invalidCatalogue}
        var groups=[Tile](),groupIndex=[Int:Int](),physical=Set<Int>()
        for site in w.palms {
            guard [site.x,site.y,site.z,site.angle,site.scale,site.h].allSatisfy(\.isFinite),
                  (-1080..<1080).contains(site.x),(-1080..<1080).contains(site.z),(-100...200).contains(site.y),
                  (0...6.28).contains(site.angle),(1.04...2.17).contains(site.scale),site.h==10*site.scale,
                  site.owner==(try CityTileGrid.owner(site.x,site.z)) else{throw CityAdvancedPalmError.invalidCatalogue}
            if let collider=archive.streetCollider(site.id) {
                guard collider.kind=="palm",collider.sound=="wood",collider.x==site.x,collider.y==site.y,collider.z==site.z,
                      collider.h==site.h,collider.w==0.29,collider.d==0.29,collider.mass==86,collider.sn==0,collider.cs==1,
                      collider.queryRange==5 else{throw CityAdvancedPalmError.invalidCatalogue}
                physical.insert(site.id)
            }
            // Source Map insertion order, not sorted tile ID or arbitrary
            // dictionary enumeration. Source forest groups use the 120m
            // floor grid, same as exact City owner IDs.
            if let i=groupIndex[site.owner]{groups[i].sites.append(site)}
            else {let (tx,tz)=CityTileGrid.origin(site.owner);groupIndex[site.owner]=groups.count;groups.append(.init(x:tx+60,z:tz+60,sites:[site]))}
        }
        let expectedPhysical:Set<Int>=[6559,6562,6564,6567,6570,6574,6597,6600,6602,6605,6608,6612]
        guard groups.count==22,physical==expectedPhysical else{throw CityAdvancedPalmError.invalidCatalogue}
        // Scan only once at resource admission; no unrecognized archive palm
        // may disappear from the authored registry. No per-frame archive scan.
        for id in 0..<11310 {if archive.streetCollider(id)?.kind=="palm",!physical.contains(id){throw CityAdvancedPalmError.invalidCatalogue}}
        return .init(tiles:groups,archive:archive,physicalIDs:physical)
    }
    /// All active history comes from the actual source snapshot, which the
    /// caller's current CityAdvancedViewAdmission holds. Never synthesize a
    /// collision using a visual crown, ID, proximity or animation.
    func palmEvents(_ history:CityStreetHistory,time:Double)throws->[NativePalmVisualHit] {
        guard time.isFinite,(0...1_000_000_000).contains(time),history.active.count<=CityStreetResponseKernel.activeLimit,
              history.revision==history.total,history.time.map({$0==time}) ?? (time==0 && history.active.isEmpty && history.total==0) else{throw CityAdvancedPalmError.invalidHistory}
        var last=0,seen=Set<Int>(),hits=[NativePalmVisualHit]()
        for event in history.active {
            guard let collider=archive.streetCollider(event.id),collider.kind != "post",collider.sound==event.sound,
                  event.at.isFinite,event.at>=0,event.at<=time,event.seq>last,event.seq<=history.revision,
                  [event.vx,event.vz].allSatisfy({$0.isFinite && abs($0)<=200 && $0.rounded(.towardZero)==$0}),
                  seen.insert(event.id).inserted else{throw CityAdvancedPalmError.invalidHistory}
            last=event.seq
            if collider.kind=="palm" {
                guard physicalIDs.contains(event.id)else{throw CityAdvancedPalmError.invalidHistory}
                hits.append(.init(id:event.id,at:event.at,vx:event.vx,vz:event.vz))
            }
        }
        return hits
    }
    struct Selection {
        let batch:NativePalmDrawBatch
        let visitedTiles,visitedSites,visibleBeforeBudget:Int
        let physicalIDs:[Int],contextIDs:[Int]
        fileprivate init(batch:NativePalmDrawBatch,visitedTiles:Int,visitedSites:Int,visibleBeforeBudget:Int,physicalIDs:[Int],contextIDs:[Int]){
            self.batch=batch;self.visitedTiles=visitedTiles;self.visitedSites=visitedSites;self.visibleBeforeBudget=visibleBeforeBudget
            self.physicalIDs=physicalIDs;self.contextIDs=contextIDs
        }
    }
    /// Numeric source projector only, intentionally unable to authorize any
    /// draw. Public host tests may supply controlled original events/planes;
    /// the actual Metal adapter instead accepts a current typed Stage frame.
    /// Original reduced-motion Eco: 61% range +16m, 16m frustum spheres,
    /// nearest 31 only if over-capacity, stable ties, same authored LOD.
    func project(_ input:CityTerrainVisualInput,time:Double,hits:[NativePalmVisualHit])throws->Selection {
        try CityTerrainVisualContext.validate(input)
        guard abs(input.x)<=1_000_000,abs(input.z)<=1_000_000,
              input.reach==Self.ecoReach,time.isFinite,(0...1_000_000_000).contains(time),hits.count<=physicalIDs.count else{throw CityAdvancedPalmError.invalidSource}
        var events=[Int:NativePalmVisualHit]()
        for h in hits {
            guard physicalIDs.contains(h.id),h.at.isFinite,h.at>=0,h.at<=time,
                  [h.vx,h.vz].allSatisfy({$0.isFinite && abs($0)<=200 && $0.rounded(.towardZero)==$0}),
                  events.updateValue(h,forKey:h.id)==nil else{throw CityAdvancedPalmError.invalidHistory}
        }
        let p=NativePalmPlayerImage(x:input.x,z:input.z),cx=(floor(p.x/120)+0.5)*120,cz=(floor(p.z/120)+0.5)*120,
            span=input.reach*0.61+76,cover=span+60+0.0001,radius=input.reach*0.61+16,limit=radius*radius
        struct Row {let site:Site;let range:Double;let ordinal:Int}
        var visible=[Row](),visitedTiles=0,visitedSites=0
        // At most 22 tile centers, 76 real trees. Original coarse tile and
        // exact span retained. Evaluate all six source per-tree planes as
        // original forestPlaneMask's conservative scalar fallback; no
        // approximation by mesh bounds or distance to camera eye.
        for tile in tiles {
            guard abs(CityTileGrid.wrap(tile.x-cx))<=cover,abs(CityTileGrid.wrap(tile.z-cz))<=cover else{continue}
            let tx=tile.x-p.x,tz=tile.z-p.z,sx=2160*floor((tx+1080)/2160),sz=2160*floor((tz+1080)/2160),dx=tx-sx,dz=tz-sz
            guard abs(dx)<=span,abs(dz)<=span else{continue}
            visitedTiles+=1
            let sameImage=abs(dx)<1020 && abs(dz)<1020
            for site in tile.sites {
                visitedSites+=1
                let x=sameImage ? site.x-p.x-sx:CityTileGrid.wrap(site.x-p.x),z=sameImage ? site.z-p.z-sz:CityTileGrid.wrap(site.z-p.z),d=x*x+z*z
                if d>limit{continue}
                if input.planes.contains(where:{$0[0]*(p.x+x)+$0[1]*(site.y+site.h*0.46)+$0[2]*(p.z+z)+$0[3] < -16}){continue}
                if let hit=events[site.id],time-hit.at<16{continue} // original reduced-motion hide immediately; no collider mutation
                visible.append(.init(site:site,range:d,ordinal:visible.count))
            }
        }
        let count=visible.count
        if visible.count>Self.ecoCapacity{visible.sort{a,b in a.range==b.range ? a.ordinal<b.ordinal:a.range<b.range}}
        var rows=[NativePalmDrawSite]();rows.reserveCapacity(min(visible.count,Self.ecoCapacity))
        for row in visible.prefix(Self.ecoCapacity) {
            let site=row.site
            guard let matrix=try NativePalmInstance.matrix(site:site.placement,player:p,time:time,hit:events[site.id],reduced:true) else{throw CityAdvancedPalmError.invalidSource}
            rows.append(.init(siteID:site.id,matrix:matrix))
        }
        let batch=try NativePalmDrawBatch(rows)
        return .init(batch:batch,visitedTiles:visitedTiles,visitedSites:visitedSites,visibleBeforeBudget:count,
                     physicalIDs:batch.siteIDs.filter{physicalIDs.contains($0)},contextIDs:batch.siteIDs.filter{!physicalIDs.contains($0)})
    }
}
