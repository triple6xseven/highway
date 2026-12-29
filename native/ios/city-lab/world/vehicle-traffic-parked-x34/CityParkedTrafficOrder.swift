import Foundation

/// Actual pinned first-visible Orbital source sphere seed. Three lazily caches
/// instance boundingSphere when first admitted to its sorted opaque list.
/// Not a center of current compacted rows, nor a normalized/NDC depth key.
struct CityParkedTrafficSortSource {
    struct Seed {let color:Int,ids:[Int],matrixSHA:String,center:SIMD3<Double>,radius:Double}
    static let witnessSHA="4e636b02a22ffdf21b2d3b734dbc1208a89a76d4bd15e3911fb0be9b8af25955"
    static let initial:[Seed]=[
        .init(color:0,ids:[31],matrixSHA:"35eb699e56d956a7ecbef17d999d3450be7557135432e934c59e1b0a5f1dcc16",center:.init(-39.126857430931004,0.6325723379850388,24.522816550754577),radius:2.3077716292966435),
        .init(color:1,ids:[28,32],matrixSHA:"6e86f3452167845211b79856a093d47e837253808787d35201b965a540a07d87",center:.init(-48.835347022391204,0.7075723260641098,24.471042450849776),radius:9.818020896909633),
        .init(color:2,ids:[29,33],matrixSHA:"f2181d719582dc93d1e97ccbdee4371b45006ebcabaf8e67443ca06554a83f29",center:.init(-39.12938262221995,0.5575723499059677,24.524687150978586),radius:9.806035789307245),
        .init(color:3,ids:[30],matrixSHA:"ad4d6b4f94c6cf9b97d62a6ebca6f1aa17752a8df73ef2ffa6f149acd6d15076",center:.init(-48.82656444466082,0.6325723379850388,24.477481333803155),radius:2.3077716203119727)]
    struct Key:Equatable {let color:Int,z:Double}
    static func matchesInitial(_ selection:CityParkedTrafficSelection)->Bool {
        guard selection.batches.count==4,selection.hiddenIDs.isEmpty else{return false}
        return zip(initial,selection.batches).allSatisfy{seed,b in
            guard seed.ids==b.ids,b.columns.count==seed.ids.count*4 else{return false}
            let raw=b.columns.flatMap{[$0.x.bitPattern.littleEndian,$0.y.bitPattern.littleEndian,$0.z.bitPattern.littleEndian,$0.w.bitPattern.littleEndian]}
            return raw.withUnsafeBytes{CityArchiveDigest.hex(Data($0))}==seed.matrixSHA
        }
    }
    static func keys(glClipColumns c:[SIMD4<Double>],selection:CityParkedTrafficSelection)throws->[Key] {
        guard c.count==4,selection.batches.count==4,c.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite&&abs(v[$0])<=1e8}})else{throw CityParkedTrafficError.invalidQuery}
        return try initial.compactMap{seed in
            if selection.batches[seed.color].ids.isEmpty{return nil}
            let v=seed.center,z=c[0].z*v.x+c[1].z*v.y+c[2].z*v.z+c[3].z
            guard z.isFinite else{throw CityParkedTrafficError.invalidQuery}
            return .init(color:seed.color,z:z)
        }
    }
    static func sorted(_ keys:[Key])->[Int] {
        // Same groupOrder, renderOrder, facade material ID, instanced variant.
        // Original mesh object IDs increase in source color construction order.
        keys.sorted{$0.z==$1.z ? $0.color<$1.color:$0.z<$1.z}.map(\.color)
    }
}

#if HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_CHASE_VIEW
/// Same actual first material/source custody as the live stage. Prime once
/// from the original Orbital first visible *exact* matrix prefixes before
/// any GPU upload; no arbitrary camera callback. If initial source prefixes
/// differ, this candidate does not invent a cached sphere or sort order.
@MainActor final class CityParkedTrafficOrderOwner {
    @MainActor struct Prepared {
        let source:CityParkedTrafficPlan,colors:[Int]
        fileprivate let owner:UUID,material:CityAdvancedClearMaterialFrame
        fileprivate weak var materialOwner:CityAdvancedClearMaterialOwner?
    }
    private weak var authority:CityParkedTrafficAuthority?
    private weak var seededMaterialOwner:CityAdvancedClearMaterialOwner?
    private let physicalOwner:ObjectIdentifier,id=UUID()
    private var retired=false
    private init(authority:CityParkedTrafficAuthority,frame:CityParkedTrafficAuthority.Frame,materialOwner:CityAdvancedClearMaterialOwner){self.authority=authority;seededMaterialOwner=materialOwner;physicalOwner=frame.stamp.physicalOwner}
    /// Real X32 material index0 precedes Stage render index1 dt0. Original
    /// first prefix determines exact cached centers regardless of viewport
    /// if all four actual first rows really match, not if caller asserts it.
    static func prime(authority:CityParkedTrafficAuthority,run:CityParkedTrafficAuthority.Run,frame:CityParkedTrafficAuthority.Frame,
                      materialOwner:CityAdvancedClearMaterialOwner,first:CityAdvancedClearMaterialFrame)throws->CityParkedTrafficOrderOwner? {
        guard authority.matchesCurrent(frame,run:run,query:frame.query),frame.stamp.tick==0,frame.stamp.warp==0,frame.stamp.clock==0,frame.stamp.x==0,frame.stamp.z==127,
              CityParkedTrafficSortSource.matchesInitial(frame.selection) else{return nil}
        return try materialOwner.withAccepted(first){actual in
            let c=actual.camera
            guard c.presentationIndex==0,c.displaySeconds==0,actual.sourceClock==0,Self.sameSource(actual,frame),
                  authority.matchesCurrent(frame,run:run,query:frame.query) else{return nil}
            _=try CityParkedTrafficPlan(authority:authority,run:run,frame:frame,query:frame.query,glClipColumns:c.view.glClip,material:actual.uniform,width:c.width,height:c.height)
            return .init(authority:authority,frame:frame,materialOwner:materialOwner)
        } ?? nil
    }
    private static func sameSource(_ m:CityAdvancedClearMaterialFrame,_ f:CityParkedTrafficAuthority.Frame)->Bool {
        let c=m.camera,p=c.pose.pose.snapshot
        return c.pose.physicalOwner==f.stamp.physicalOwner && p.ticks==f.stamp.tick && p.pose.time==f.stamp.clock && p.recoveryWarp==f.stamp.warp &&
               p.pose.body.x==f.stamp.x && p.pose.body.z==f.stamp.z && c.terrainInput.tick==f.stamp.tick
    }
    func retire(){retired=true;authority=nil;seededMaterialOwner=nil}
    func prepare(authority:CityParkedTrafficAuthority,run:CityParkedTrafficAuthority.Run,frame:CityParkedTrafficAuthority.Frame,
                 materialOwner:CityAdvancedClearMaterialOwner,materialFrame:CityAdvancedClearMaterialFrame)throws->Prepared? {
        guard !retired,self.authority===authority,seededMaterialOwner===materialOwner,frame.stamp.physicalOwner==physicalOwner,authority.matchesCurrent(frame,run:run,query:frame.query)else{return nil}
        // Source material owner is checked anew on every receipt against
        // the actual first scene owner; a same-number duplicate cannot
        // borrow the seed. Actual Stage cuts keep this same owner.
        return try materialOwner.withAccepted(materialFrame){actual in
            guard Self.sameSource(actual,frame)else{return nil};let c=actual.camera
            let p=try CityParkedTrafficPlan(authority:authority,run:run,frame:frame,query:frame.query,glClipColumns:c.view.glClip,material:actual.uniform,width:c.width,height:c.height)
            let colors=CityParkedTrafficSortSource.sorted(try CityParkedTrafficSortSource.keys(glClipColumns:c.view.glClip,selection:frame.selection))
            return .init(source:p,colors:colors,owner:id,material:actual,materialOwner:materialOwner)
        } ?? nil
    }
    func matches(_ p:Prepared)->Bool {
        guard !retired,authority != nil,p.owner==id,p.source.frame.stamp.physicalOwner==physicalOwner,p.source.isCurrent(),let owner=p.materialOwner,owner===seededMaterialOwner else{return false}
        return (try? owner.withAccepted(p.material){actual in Self.sameSource(actual,p.source.frame)&&p.source.isCurrent()})==true
    }
}
#endif
