import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Readout:Decodable{let v,vx,heading,yaw,slip:Double}
private struct Geometry:Decodable{let face:Bool,nx,nz,depth:Double}
private struct Row:Decodable{
    let input:CityWallState,previousY:Double,expected:CityWallState,readout:Readout,reason:String?,ids:[Int],candidates:Int,geometry:Geometry?,projectOnly:Bool
    let historyBefore:CityWallHistory?,tick:Int?
}
private struct Trace:Decodable{let name:String,rows:[Row]}
private struct Oracle:Decodable{let sourceRevision,sourceTree:String,direct:[Row],traces:[Trace],coverage:[String:Int]}
private struct E{
    var body=0.0,history=0.0,readout=0.0,geometry=0.0,comparisons=0,exact=0
    mutating func numbers(_ got:[Double],_ want:[Double],_ label:String,stage:WritableKeyPath<E,Double>)throws{
        try require(got.count==want.count,label+" size")
        for (i,pair) in zip(got,want).enumerated(){let (a,b)=pair,e=abs(a-b)
            if !a.isFinite || !b.isFinite || e>max(2e-12,abs(b)*2e-13){throw Fail("\(label)[\(i)] \(a) != \(b), error \(e)")}
            self[keyPath:stage]=max(self[keyPath:stage],e);comparisons+=1;if a==b{exact+=1}
        }
    }
    mutating func hist(_ a:CityWallHistory,_ b:CityWallHistory,_ label:String)throws{
        try require(a.hits==b.hits&&a.gameHits==b.gameHits&&a.hitSide==b.hitSide&&((a.hitArm==nil)==(b.hitArm==nil)),label+" hit history identity")
        try numbers([a.invulnerable,a.impact,a.impactSpeed,a.scrape,a.bump,a.hitArm ?? 0],[b.invulnerable,b.impact,b.impactSpeed,b.scrape,b.bump,b.hitArm ?? 0],label+" history",stage:\.history)
    }
    mutating func state(_ a:CityWallState,_ b:CityWallState,_ label:String)throws{
        let p=a.body,q=b.body
        try require(p.airborne==q.airborne&&p.reverse==q.reverse,label+" airborne/reverse")
        try numbers([p.x,p.z,p.altitude,p.mx,p.mz,p.azimuth,p.s,p.yawRate,p.rollRate,p.pitchRate,p.airV,p.tumbleRoll,p.tumblePitch,p.bankRate,p.endRate],
                    [q.x,q.z,q.altitude,q.mx,q.mz,q.azimuth,q.s,q.yawRate,q.rollRate,q.pitchRate,q.airV,q.tumbleRoll,q.tumblePitch,q.bankRate,q.endRate],label+" actual wall body",stage:\.body)
        try hist(a.history,b.history,label)
    }
    mutating func answer(_ got:CityWallReceipt,_ row:Row,_ label:String)throws{
        try state(got.state,row.expected,label)
        try numbers([got.readout.v,got.readout.vx,got.readout.heading,got.readout.yaw,got.readout.slip],
                    [row.readout.v,row.readout.vx,row.readout.heading,row.readout.yaw,row.readout.slip],label+" source post-wall readout",stage:\.readout)
        try require(got.originalCandidates==row.candidates,label+" authentic initial source candidates")
        if let strike=got.strike,let geom=row.geometry{
            try require(row.ids==[strike.serial] && geom.face && strike.projectionOnly==row.projectOnly,label+" source face/one-projection identity")
            try numbers([strike.nx,strike.nz,strike.depth],[geom.nx,geom.nz,geom.depth],label+" source geometry",stage:\.geometry)
            try require(strike.countedHit==(row.expected.history.hits>row.input.history.hits),label+" counted original hit")
            try require(strike.scraped==(row.expected.history.scrape>row.input.history.scrape),label+" original scrape transition")
        }else{try require(got.strike==nil && row.ids.isEmpty,label+" genuine contact presence")}
    }
}
@main struct Regression137Wall {
    @MainActor static func main()throws{
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),p=root.appendingPathComponent("CityHeliosPhysicalAssetsX44"),h=root.appendingPathComponent("CityFullHeightStoreV1")
        let receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let a=try CityTileArchive(data:Data(contentsOf:p.appendingPathComponent("terrain-observed-137.json")),scope:.qualifiedAsterionObservedWestX51,heightRoot:h,matchedCollision:receipt)
        let bytes=try Data(contentsOf:URL(fileURLWithPath:args[2]));try require(CityArchiveDigest.hex(bytes)=="795d03583fa799e1c3777a8f7c55dc4303aa7e167acd656b8bf2bf9e7fe0f9af","prior qualified original wall oracle exact pin")
        let oracle=try JSONDecoder().decode(Oracle.self,from:bytes)
        try require(oracle.sourceRevision==CityTileGrid.sourceRevision&&oracle.sourceTree==CityTileGrid.sourceTree&&oracle.direct.count==7568,"actual source identity")
        let owner=try CityGroundedWallResponseOwner(archive:a,referenceTrig:.node24LinuxX64),wl=owner.begin()
        var resident:[Int]=[],e=E(),counts=[String:Int](),accepted=Set<Int>(),family=[String:Int]()
        for (i,row) in oracle.direct.enumerated(){
            let label="old48/current137/"+String(i+1),q=row.input.body
            let needed=try Set([(q.x,q.z),(q.x-1,q.z),(q.x+1,q.z),(q.x,q.z-1),(q.x,q.z+1)].map{try CityTileGrid.owner($0.0,$0.1)}).sorted()
            try require(needed.count<=4&&needed.allSatisfy{a.tileIDs.contains($0)},label+" actual source gradient window")
            if needed != resident{_=try owner.admit(needed,lease:wl);resident=needed}
            do{
                let result=try owner.candidate(row.input,previousY:row.previousY,lease:wl)
                try require(row.reason==nil,label+" unsupported prior original branch accepted")
                try e.answer(result,row,label)
                counts[result.strike==nil ? "clear":row.projectOnly ? "projectionOnly":"strike",default:0]+=1
                if let hit=result.strike {accepted.insert(hit.serial);family[a.staticCollider(hit.serial)!.kind,default:0]+=1}
            }catch let error as CityWallError{
                let why:String
                switch error {
                case .unsupportedRounded(let id):why="rounded";try require(row.ids.first==id,label+" rounded exact source ID")
                case .unsupportedTip(let id):why="tip";try require(row.ids.first==id,label+" tip exact source ID")
                case .unsupportedMultiple(let first,let second):why="multiple";try require(row.ids.count>1&&row.ids[0]==first&&row.ids[1]==second,label+" multiple exact source IDs")
                case .unsupportedProjection:why="projection"
                case .unsupportedCollider(let id):why="collider";try require(row.ids.first==id,label+" exact source collider")
                default:throw Fail(label+" unexpected source wall error "+String(describing:error))
                }
                try require(row.reason==why,label+" unexpected actual refusal "+why)
                counts[why,default:0]+=1
            }
        }
        try require(counts==oracle.coverage&&accepted==[339,340,341,342,384,385,386,433,434,435,436,484,485,486,487,530,531,533,534,743,747,748]&&Set(family.keys)==["tower","house","keep","spire"],"all prior exact wall response and refusals preserved")
        try require(owner.retire(wl)&&owner.residentHeightBytes==0,"actual old wall owner retires")
        print("OBSERVED137_PRIOR_WALL_RESPONSE_REGRESSION_PASS probes=7568 counts="+String(describing:counts.sorted{$0.key<$1.key})+" acceptedIDs="+String(describing:accepted.sorted())+" exact="+String(e.exact)+"/"+String(e.comparisons)+" maxGeometry="+String(e.geometry)+" maxBody="+String(e.body)+" maxReadout="+String(e.readout)+" maxHistory="+String(e.history))
    }
}
