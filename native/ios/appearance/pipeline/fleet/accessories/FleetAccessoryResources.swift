import Foundation

enum FleetAccessoryFailure: Error, Equatable { case manifest, digest, descriptor, wrongStock, invalidVehicle, invalidPlan }

struct FleetAccessoryChoice: Decodable, Equatable {
    let id: String
    let part, code: Int
    let digest: String?
    let splitIndex, splitVertex: Int
}

struct FleetAccessoryVehicle: Decodable {
    let vehicleID: Int
    let name, stockBody: String
    let stockVertexCount, stockIndexCount: Int
    let wingCuts: [Int]
    let slots: [[FleetAccessoryChoice]]
}

/// Exact offline output, bound to the existing independently qualified stock
/// corpus. No name-based resource lookup or unauthorized stock substitution.
struct FleetAccessoryCatalog {
    private struct Wire: Decodable {
        let format,sourceTree:String
        let version,threeRevision:Int
        let vehicles:[FleetAccessoryVehicle]
        let assets:[String:FleetStockAsset]
    }
    static let expectedSHA256 = "24e690fc3009f9ccb9bbf2d249b02292e4db0d57ce53f024c30d1b6ec4ec9a14"
    static let names = ["front","skirts","arches","rear","wing"]
    let format, sourceTree: String
    let version, threeRevision: Int
    let vehicles: [FleetAccessoryVehicle]
    let assets: [String:FleetStockAsset]

    static func checked(_ data: Data, stock: FleetStockCatalog, sha256: (Data)->String)throws->Self {
        guard data.count>0 && data.count<=512*1024 else {throw FleetAccessoryFailure.manifest}
        guard sha256(data)==expectedSHA256 else{throw FleetAccessoryFailure.digest}
        let c=try JSONDecoder().decode(Wire.self,from:data)
        guard c.format=="HighwayAccessoryFleet",c.version==1,c.sourceTree==stock.sourceTree,c.threeRevision==stock.threeRevision,
              c.vehicles.count==33,stock.vehicles.count==33,c.assets.count==575 else{throw FleetAccessoryFailure.manifest}
        var total=0
        for (hash,a) in c.assets {
            guard hash.utf8.count==64,hash.utf8.allSatisfy({(48...57).contains($0)||(97...102).contains($0)}),
                  a.kind=="stock.finish", a.layout==1,a.stride==28,(1...32768).contains(a.vertexCount),
                  (3...196608).contains(a.indexCount),a.indexCount%3==0,
                  a.byteCount==128+a.stride*a.vertexCount+2*a.indexCount,a.byteCount<=2*1024*1024
            else{throw FleetAccessoryFailure.descriptor}
            total+=a.byteCount;guard total<=64*1024*1024 else{throw FleetAccessoryFailure.manifest}
        }
        var used=Set<String>()
        for (id,v) in c.vehicles.enumerated(){
            let s=stock.vehicles[id]
            guard s.vehicleID==id,v.vehicleID==id,s.name==v.name,v.stockBody==s.body,v.wingCuts==s.wingCuts,
                  let body=stock.assets[s.body],body.vertexCount==v.stockVertexCount,body.indexCount==v.stockIndexCount,
                  v.slots.count==5 else{throw FleetAccessoryFailure.wrongStock}
            for slot in NativeBodySlot.allCases {
                let choices=v.slots[slot.rawValue]
                guard choices.count==slot.maximumPart+1 else{throw FleetAccessoryFailure.descriptor}
                for (p,l) in choices.enumerated(){
                    let code=NativeBodyKitCode.stock.fitting(p,at:slot)
                    guard l.id=="vehicle.\(id).\(names[slot.rawValue]).part-\(p)",l.part==p,l.code==code.rawValue
                    else{throw FleetAccessoryFailure.descriptor}
                    if p==0||(slot == .wing && p==1){
                        guard l.digest==nil,l.splitIndex==0,l.splitVertex==0 else{throw FleetAccessoryFailure.descriptor}
                    } else {
                        guard let hash=l.digest,let payload=c.assets[hash] else{throw FleetAccessoryFailure.descriptor}
                        if slot != .wing && p<slot.signaturePart {
                            guard l.splitIndex>0,l.splitIndex<payload.indexCount,l.splitIndex%3==0,
                                  l.splitVertex>0,l.splitVertex<payload.vertexCount else{throw FleetAccessoryFailure.descriptor}
                        }else{
                            guard l.splitIndex==0,l.splitVertex==0 else{throw FleetAccessoryFailure.descriptor}
                        }
                        used.insert(hash)
                    }
                }
            }
        }
        guard used==Set(c.assets.keys) else{throw FleetAccessoryFailure.manifest}
        return .init(format:c.format,sourceTree:c.sourceTree,version:c.version,threeRevision:c.threeRevision,vehicles:c.vehicles,assets:c.assets)
    }

    private init(format:String,sourceTree:String,version:Int,threeRevision:Int,vehicles:[FleetAccessoryVehicle],assets:[String:FleetStockAsset]) {
        self.format=format;self.sourceTree=sourceTree;self.version=version;self.threeRevision=threeRevision;self.vehicles=vehicles;self.assets=assets
    }
}

struct FleetAccessorySpan: Equatable {
    let slot: NativeBodySlot
    let digest: String
    /// Original source corner order, half-open indices into this mesh.
    let indices: Range<Int>
}

struct FleetAccessoryPlan: Equatable {
    let vehicleID: Int
    let kit: NativeBodyKitCode
    let stockBody: String
    let stockIndices: [Range<Int>]
    let ordered: [FleetAccessorySpan]
    let stanceMM: Int
    let packedBytes: Int
    var requiredAssets:Set<String>{Set(ordered.map(\.digest))}
    var gpuPayloadBytes:Int{packedBytes-128*requiredAssets.count}
}

/// No geometry is constructed here, no new renderer or frame/physics state
/// is selected. Call only while preparing a new visual selection.
extension FleetAccessoryCatalog {
    func plan(vehicleID:Int,kit:NativeBodyKitCode)throws->FleetAccessoryPlan{
        guard vehicles.indices.contains(vehicleID) else{throw FleetAccessoryFailure.invalidVehicle}
        let v=vehicles[vehicleID]
        guard v.vehicleID==vehicleID else{throw FleetAccessoryFailure.invalidVehicle}
        let slots=NativeBodySlot.allCases
        let choices=slots.map{v.slots[$0.rawValue][kit.part(at:$0)]}
        var stockIndices:[Range<Int>]=[],last=0
        let cuts=kit.part(at:.wing)==0 ? [] : v.wingCuts
        for i in stride(from:0,to:cuts.count,by:2){
            if cuts[i]>last{stockIndices.append(last..<cuts[i])}
            last=cuts[i+1]
        }
        if v.stockIndexCount>last{stockIndices.append(last..<v.stockIndexCount)}
        var ordered:[FleetAccessorySpan]=[]
        func emit(_ slot:NativeBodySlot,side:Int)throws{
            let l=choices[slot.rawValue]
            guard let d=l.digest else{return}
            guard let a=assets[d] else{throw FleetAccessoryFailure.invalidPlan}
            let start=side==1 ? l.splitIndex : 0,end=side==0 ? l.splitIndex : a.indexCount
            guard start>=0,end<=a.indexCount,start<end,start%3==0,end%3==0
            else{throw FleetAccessoryFailure.invalidPlan}
            if let previous=ordered.last,previous.slot==slot,previous.digest==d,previous.indices.upperBound==start {
                ordered[ordered.count-1] = .init(slot:slot,digest:d,indices:previous.indices.lowerBound..<end)
            }else{
                ordered.append(.init(slot:slot,digest:d,indices:start..<end))
            }
        }
        for slot in slots where kit.part(at:slot)==slot.signaturePart {try emit(slot,side:2)}
        for slot in [NativeBodySlot.front,.rear] where kit.part(at:slot)==5 {try emit(slot,side:2)}
        for side in 0..<2 {for slot in slots where slot != .wing && (1...3).contains(kit.part(at:slot)) {
            try emit(slot,side:side)
        }}
        if (2...4).contains(kit.part(at:.wing)){try emit(.wing,side:2)}
        guard ordered.count<=9 else{throw FleetAccessoryFailure.invalidPlan}
        // Every selected asset is fully represented in original spans.
        for slot in slots{
            let spans=ordered.filter{$0.slot==slot},l=choices[slot.rawValue]
            if let d=l.digest,let a=assets[d]{
                var cursor=0
                for span in spans {
                    guard span.digest==d,span.indices.lowerBound==cursor else{throw FleetAccessoryFailure.invalidPlan}
                    cursor=span.indices.upperBound
                }
                guard cursor==a.indexCount else{throw FleetAccessoryFailure.invalidPlan}
            }else if !spans.isEmpty{throw FleetAccessoryFailure.invalidPlan}
        }
        let bytes=try Set(ordered.map(\.digest)).reduce(0){ n,d in
            guard let a=assets[d] else{throw FleetAccessoryFailure.invalidPlan}
            return n+a.byteCount
        }
        guard bytes<=2*1024*1024 else{throw FleetAccessoryFailure.invalidPlan}
        return .init(vehicleID:vehicleID,kit:kit,stockBody:v.stockBody,stockIndices:stockIndices,ordered:ordered,
                     stanceMM:[0,28,67,73,67][kit.part(at:.arches)],packedBytes:bytes)
    }
}

struct FleetAccessoryPrepared<Resource>{
    let plan:FleetAccessoryPlan
    let parts:[String:FleetStockPart<Resource>]
}

/// A bounded, transactional *one-selection* cache. Existing command custody
/// retains an immutable snapshot until its GPU use completes. No render-time
/// parses, mesh recomposition or buffer allocations, and no global fleet cache.
final class FleetAccessorySelection<Resource>{
    private(set) var current:FleetAccessoryPrepared<Resource>?
    private let catalog:FleetAccessoryCatalog
    private let sha256:(Data)->String
    init(catalog:FleetAccessoryCatalog,sha256:@escaping(Data)->String){self.catalog=catalog;self.sha256=sha256}

    @discardableResult
    func select(vehicleID:Int,kit:NativeBodyKitCode,stockBody:String,read:(String,Int)throws->Data,
                upload:(Data,FleetStockGeometry)throws->Resource)throws->FleetAccessoryPrepared<Resource>{
        if let old=current,old.plan.vehicleID==vehicleID,old.plan.kit==kit {
            guard old.plan.stockBody==stockBody else{throw FleetAccessoryFailure.wrongStock}
            return old
        }
        let plan=try catalog.plan(vehicleID:vehicleID,kit:kit)
        guard stockBody==plan.stockBody else{throw FleetAccessoryFailure.wrongStock}
        var parts:[String:FleetStockPart<Resource>]=[:]
        // Deterministic source first-use order, not Dictionary order.
        for span in plan.ordered where parts[span.digest]==nil {
            let hash=span.digest
            if let old=current?.parts[hash]{parts[hash]=old;continue}
            guard let d=catalog.assets[hash] else{throw FleetAccessoryFailure.descriptor}
            let b=try read(hash,d.byteCount),g=try FleetStockGeometry(b,descriptor:d,digest:hash,sha256:sha256)
            // Confirm the actual compact bytes honor split vertex boundaries,
            // not just signed catalogue counts. No private buffer issued until
            // validation of all ranges for this upload.
            try validateSplits(b,digest:hash,plan:plan)
            parts[hash] = .init(digest:hash,geometry:g,resource:try upload(b,g))
        }
        let selected=FleetAccessoryPrepared(plan:plan,parts:parts)
        current=selected
        return selected
    }
    private func validateSplits(_ data:Data,digest:String,plan:FleetAccessoryPlan)throws {
        let v=catalog.vehicles[plan.vehicleID]
        guard let descriptor=catalog.assets[digest]else{throw FleetAccessoryFailure.descriptor}
        let offset=128+descriptor.stride*descriptor.vertexCount
        try data.withUnsafeBytes{ (bytes:UnsafeRawBufferPointer) in
            for slot in NativeBodySlot.allCases{
                let choice=v.slots[slot.rawValue][plan.kit.part(at:slot)]
                guard choice.digest==digest,choice.splitIndex>0 else{continue}
                for i in 0..<descriptor.indexCount{
                    let p=offset+i*2,index=Int(bytes[p])|Int(bytes[p+1])<<8
                    guard i<choice.splitIndex ? index<choice.splitVertex : index>=choice.splitVertex
                    else{throw FleetAccessoryFailure.invalidPlan}
                }
            }
        }
    }
    func retire(){current=nil}
}
