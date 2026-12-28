import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Gradient:Decodable{let gx,gz:Double}
private struct Probe:Decodable{let x,z:Double,id:Int,height,street:Double,gradient:Gradient?,nearby,walls,contacts:[Int]}
private struct Lattice:Decodable{let id:Int,words:[UInt32],extrasSHA256:String}
private struct Edge:Decodable{let tile:Int,key:String,x0,z0,x1,z1:Double,words:[UInt32]}
private struct Seam:Decodable{let from,to:Int,key:String,wrap:Bool}
private struct Proof:Decodable{let id:Int,sha256:String}
private struct Route:Decodable{let x,z,dx,dz:Double,road:Bool,lane:String,required:[Int],id:Int,height,street:Double,gradient:Gradient,forward,back:Double,nearby,walls,contacts:[Int]}
private struct OraclePack:Decodable{let name:CityStreamingPack,probes:[Probe],lattice:[Lattice],edges:[Edge],seams:[Seam],route:[Route],staticRecords,streetRecords,poolRecords,rampRecords:[Proof]}
private struct Oracle:Decodable{let pin,tree,oldFourSHA256:String,packs:[OraclePack]}
private struct Counts{var probes=0,gradients=0,words=0,records=0,edges=0,seams=0,wrapSeams=0,nonflatWrap=0,route=0,transitions=0,decoded=0,reused=0,retired=0,peak=0,clearWall=0,blockedWall=0}

@main struct CityStreamingChecks {
    @MainActor static func main(){do{try checks()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func checks()throws{
        let argv=CommandLine.arguments
        let ringData=try Data(contentsOf:URL(fileURLWithPath:argv[1])),seamData=try Data(contentsOf:URL(fileURLWithPath:argv[2])),oldData=try Data(contentsOf:URL(fileURLWithPath:argv[3]))
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:argv[4])))
        try require(oracle.pin==CityTileGrid.sourceRevision&&oracle.tree==CityTileGrid.sourceTree,"original source identity")
        try require(CityStreamingDigest.hex(Data())=="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "SHA-256 empty vector")
        try require(CityStreamingDigest.hex(Data("abc".utf8))=="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "SHA-256 abc vector")
        try require(CityStreamingDigest.hex(Data(repeating:97,count:56))=="b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a","SHA-256 two-block padding vector")
        try require(CityStreamingDigest.hex(Data(repeating:97,count:64))=="ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb","SHA-256 full-block vector")
        try require(CityStreamingDigest.hex(oldData)==oracle.oldFourSHA256,"original v1 actual source byte proof")
        let ring=try CityStreamingArchive(data:ringData,pack:.heliosRing),seam=try CityStreamingArchive(data:seamData,pack:.torusSeam)
        try require(ring.tileIDs.count==16&&ring.sealedHeightBytes==107584&&ring.staticCount==95&&ring.streetCount==620,"actual next ring count")
        try require(seam.tileIDs.count==4&&seam.sealedHeightBytes==26896&&seam.staticCount==8&&seam.streetCount==137,"actual two-axis wrap witness count")
        let old=try CityTileArchive(data:oldData),oldCache=try CityTileCache(archive:old,capacity:4),oldLease=oldCache.begin(),oldWindow=try oldCache.admit(CityTileGrid.scopeIDs,lease:oldLease)!
        let compareCache=try CityStreamingCache(archive:ring),compareLease=compareCache.begin(),newWindow=try compareCache.admit(CityTileGrid.scopeIDs,lease:compareLease)!
        // Independent native v1/v2 agreement on every original physical
        // height/membership. Real outside contact-only IDs keep their ID
        // when their actual owning tile becomes part of the archive.
        for id in CityTileGrid.scopeIDs{
            let a=try oldWindow.tile(id),b=try newWindow.tile(id)
            for j in 0..<41{for i in 0..<41{try require(try a.heightWord(i:i,j:j)==b.heightWord(i:i,j:j),"old/new exact lattice \(id)/\(i)/\(j)")}}
            try require(a.staticOwned==b.metadata.staticOwned&&a.staticNearby==b.metadata.staticNearby&&a.wallRows==b.metadata.wallRows&&a.streetOwned==b.metadata.streetOwned&&a.contactBins==b.metadata.contactBins&&a.floorRamps==b.metadata.floorRamps&&a.pool?.index==b.metadata.pool&&a.roadCentrelines()==b.edges(),"old source physical membership \(id)")
        }
        let east=try compareCache.admit([171,172,189,190],lease:compareLease)!
        let owner=try east.tile(172),borrowed=try east.tile(171)
        for id in [7964,7965]{try require(owner.metadata.streetOwned.contains(id)&&borrowed.metadata.contactBins.contains(where:{$0.contains(id)})&&ring.streetRecord(id) != nil,"external source ID did not keep actual new owner \(id)")}
        // Old v1 reader's actual structural cap, independently from the
        // old cache's hard-coded scope. Append the real extra tile in its
        // original v1 wire form, keeping old source pin/header unchanged.
        var original=try dictionary(oldData),originalTiles=original["tiles"] as! [[String:Any]]
        let ringObject=try dictionary(ringData),expanded=ringObject["tiles"] as! [[String:Any]]
        var extra=expanded.first(where:{$0["id"] as? Int==172})!;extra.removeValue(forKey:"district");extra.removeValue(forKey:"extras")
        let sourcePool=try dictionary(ring.poolRecord(4)!.raw)
        extra["pool"]=["index":4,"x":sourcePool["x"]!,"y":sourcePool["y"]!,"z":sourcePool["z"]!,"r":sourcePool["r"]!]
        originalTiles.append(extra);originalTiles.sort{($0["id"] as! Int)<($1["id"] as! Int)};original["tiles"]=originalTiles
        do{_=try CityTileArchive(data:JSONSerialization.data(withJSONObject:original));throw Fail("v1 accepted fifth actual source tile")}
        catch CityTileError.invalidIdentity{}
        let oldMetrics=oldCache.metrics
        do{_=try oldCache.admit([171,172],lease:oldLease);throw Fail("v1 cache accepted actual extra owner")}
        catch CityTileError.invalidWindow{}
        try require(oldCache.accepts(oldWindow)&&oldCache.metrics==oldMetrics,"v1 failed actual admission changed current state")
        do{_=try CityTileGrid.streetDistance(120.01,60);throw Fail("v1 street physical scope accepted extra tile")}
        catch CityTileError.unavailableTile{}
        try require(oldCache.retire(oldLease)&&compareCache.retire(compareLease),"old/new baseline retired")
        var total=Counts()
        for (pack,archive) in zip(oracle.packs,[ring,seam]){try qualify(pack,archive:archive,counts:&total)}
        // Positive real special source metadata retained, not flattened
        // into generic box collision or an invented roof/pool surface.
        let special=try CityStreamingCache(archive:ring),lease=special.begin(),window=try special.admit([152,153,171,172],lease:lease)!
        try require(try window.tile(153).metadata.floorRamps==[4]&&window.tile(153).metadata.pool==2&&window.tile(152).metadata.pool==3&&window.tile(171).metadata.pool==1&&window.tile(172).metadata.pool==4,"actual ring ramp/pool metadata")
        let ramp=try dictionary(ring.rampRecord(4)!.raw);try require(ramp["name"] as? String=="Sunrise"&&ramp["h"] as? Double==5.7&&ramp["dir"] as? Int == -1,"actual source Sunrise ramp bytes")
        let extras=try dictionary(window.tile(171).metadata.extras);try require(extras["twilightMarket"] is [String:Any],"actual non-collider market placement bytes")
        let south=try special.admit([205,206,207,208],lease:lease)!
        try require(try south.tile(205).metadata.region==7&&south.tile(205).metadata.district=="Helios Plaza","actual source physical region distinct from label")
        try require(special.retire(lease),"special metadata owner retired")
        // Same requested set and identical revision number are not
        // authority across different cache owners or a new lease epoch.
        let first=try CityStreamingCache(archive:ring),second=try CityStreamingCache(archive:ring),l1=first.begin(),l2=second.begin()
        let a=try first.admit(CityTileGrid.scopeIDs,lease:l1)!,b=try second.admit(CityTileGrid.scopeIDs,lease:l2)!
        try require(a.revision==b.revision&&a.tileIDs==b.tileIDs&&first.accepts(a)&&second.accepts(b) && !first.accepts(b) && !second.accepts(a),"foreign window accepted with matching revision and tile set")
        let l3=first.begin(),c=try first.admit(CityTileGrid.scopeIDs,lease:l3)!
        try require(c.revision==a.revision&&first.accepts(c) && !first.accepts(a)&&first.window(lease:l1)==nil,"old epoch window accepted with matching revision")
        try require(try first.admit([999],lease:l1)==nil,"stale epoch attempted invalid admission validation")
        try require(first.retire(l3)&&second.retire(l2),"matched revision test owners retired")
        let rejected=try malformed(ringData:ringData,seamData:seamData,ring:ring)
        try require(total.words==33620 && total.probes==15620 && total.gradients==15438 && total.records==866 && total.edges==80 && total.seams==26 && total.wrapSeams==2 && total.nonflatWrap==1 && total.route==1042 && total.transitions>15 && total.clearWall>1000&&total.blockedWall>1000,"actual scope witnesses \(total)")
        print("\(total.words) bit-exact source Float32 lattice words; \(total.probes) exact source height/road/owner/ordered collider-bin samples, \(total.gradients) exact gradients, \(total.clearWall) clear/\(total.blockedWall) occupied wall queries")
        print("\(total.records) individual exact original source record hashes, \(total.edges) actual grid edge occurrences, \(total.seams) adjacency seams, \(total.wrapSeams) real global wrap seams (\(total.nonflatWrap) nonflat); old four exact and actual fifth v1 cap/refusal")
        print("\(total.route) actual source spatial route samples, \(total.transitions) committed window changes, \(total.decoded) newly decoded/\(total.reused) reused/\(total.retired) retired tile references; observed transient height bytes \(total.peak); \(rejected) distinct corrupt/malformed archives refused")
        try profile(oracle.packs[0],archive:ring)
        for (data,pack) in [(ringData,CityStreamingPack.heliosRing),(seamData,CityStreamingPack.torusSeam)]{
            var samples=[Double]()
            for i in 0..<8{let t=DispatchTime.now().uptimeNanoseconds,a=try CityStreamingArchive(data:data,pack:pack),elapsed=Double(DispatchTime.now().uptimeNanoseconds-t)/1e6
                try require(a.sha256==pack.sha256,"source content digest load profile");if i>0{samples.append(elapsed)}}
            samples.sort();print("Host full bounded pack decode/structure/SHA-256 \(pack.rawValue) p50 \(samples[3]) ms p95 \(samples[Int(Double(samples.count-1)*0.95)]) ms n=\(samples.count); no on-device loading claim")
        }
    }
    private static func dictionary(_ data:Data)throws->[String:Any]{guard let value=try JSONSerialization.jsonObject(with:data) as? [String:Any]else{throw Fail("bad fixture dictionary")};return value}
    @MainActor private static func qualify(_ oracle:OraclePack,archive:CityStreamingArchive,counts:inout Counts)throws{
        try require(archive.pack==oracle.name&&archive.sha256==archive.pack.sha256,"native source content lock")
        for (proofs,lookup) in [(oracle.staticRecords,archive.staticRecord),(oracle.streetRecords,archive.streetRecord),(oracle.poolRecords,archive.poolRecord),(oracle.rampRecords,archive.rampRecord)]{
            for proof in proofs{guard let r=lookup(proof.id)else{throw Fail("lost actual raw source record \(proof.id)")};try require(CityStreamingDigest.hex(r.raw)==proof.sha256,"changed exact original raw source record \(proof.id)");counts.records+=1}
        }
        let cache=try CityStreamingCache(archive:archive),lease=cache.begin()
        var edges=[String:[CityRoadCentreline]]()
        for lattice in oracle.lattice{
            let window=try cache.admit([lattice.id],lease:lease)!,tile=try window.tile(lattice.id)
            try require(CityStreamingDigest.hex(tile.metadata.extras)==lattice.extrasSHA256,"actual complete tile extra bytes \(lattice.id)")
            for j in 0..<41{for i in 0..<41{try require(try tile.heightWord(i:i,j:j)==lattice.words[j*41+i],"source height word \(lattice.id)/\(i)/\(j)");counts.words+=1}}
            let actual=tile.edges(),expected=oracle.edges.filter{$0.tile==lattice.id}
            try require(actual.count==expected.count,"source edge count")
            for (a,e) in zip(actual,expected){try require(a.key==e.key&&a.x0==e.x0&&a.z0==e.z0&&a.x1==e.x1&&a.z1==e.z1&&a.heightWords==e.words,"exact source centreline \(e.key)");edges[a.key,default:[]].append(a);counts.edges+=1}
        }
        for seam in oracle.seams{
            let pair=edges[seam.key] ?? []
            try require(pair.count==2,"source stable physical adjacency \(seam.key)")
            let a=pair[0],b=pair[1]
            try require(a.heightWords==b.heightWords&&CityTileGrid.wrap(a.x0)==CityTileGrid.wrap(b.x0)&&CityTileGrid.wrap(a.z0)==CityTileGrid.wrap(b.z0)&&CityTileGrid.wrap(a.x1)==CityTileGrid.wrap(b.x1)&&CityTileGrid.wrap(a.z1)==CityTileGrid.wrap(b.z1),"actual periodic shared edge mismatch \(seam.key)")
            counts.seams+=1
            if seam.wrap{counts.wrapSeams+=1;if a.heightWords.contains(where:{Float(bitPattern:$0) != 0}){counts.nonflatWrap+=1};try require(a.x0 != b.x0 || a.z0 != b.z0,"actual world wrap edge lost nearest image")}
        }
        for (i,p) in oracle.probes.enumerated(){
            let label=archive.pack.rawValue+"/"+String(i+1)
            try require(try CityTileGrid.owner(p.x,p.z)==p.id,label+" source periodic owner")
            let coords=p.gradient==nil ? [(p.x,p.z)]:[(p.x,p.z),(p.x+1,p.z),(p.x-1,p.z),(p.x,p.z+1),(p.x,p.z-1)]
            let ids=try Set(coords.map{try CityTileGrid.owner($0.0,$0.1)}).sorted(),w=try cache.admit(ids,lease:lease)!
            try require(try w.baseHeight(x:p.x,z:p.z)==p.height&&w.streetDistance(x:p.x,z:p.z)==p.street,label+" actual source triangle/road distance")
            try require(try w.nearbyStaticIDs(x:p.x,z:p.z)==p.nearby&&w.wallCandidateIDs(x:p.x,z:p.z)==p.walls&&w.streetCandidateIDs(x:p.x,z:p.z)==p.contacts,label+" actual source ordered candidate lists")
            if let g=p.gradient{let a=try w.baseGradient(x:p.x,z:p.z);try require(a.gx==g.gx&&a.gz==g.gz,label+" exact source gradient");counts.gradients+=1}
            else{do{_=try w.baseGradient(x:p.x,z:p.z);throw Fail(label+" sampled an unadmitted physical neighbour")}catch CityStreamingError.unavailableTile{}}
            counts.probes+=1;if p.walls.isEmpty{counts.clearWall+=1}else{counts.blockedWall+=1}
        }
        try require(cache.retire(lease),"probe cache retired")
        // Actual source data route, with the two disjoint wrap witness
        // lanes kept separate (not a synthetic continuous City drive).
        for lane in Set(oracle.route.map(\.lane)).sorted(){
            let rows=oracle.route.filter{$0.lane==lane},token=cache.begin();var previous:CityStreamingWindow?,decoded=0,reused=0,retired=0,peak=0,changes=0
            for row in rows{
                let requested=try CityStreamingAdmission.required(pack:archive.pack,x:row.x,z:row.z,dx:row.dx,dz:row.dz)
                try require(requested==row.required,"actual source gradient/lookahead required owners \(lane)")
                let old=previous?.tileIDs ?? [],oldMetrics=cache.metrics,w=try cache.admit(requested,lease:token)!
                if old==requested{try require(cache.metrics==oldMetrics&&w.revision==previous?.revision,"idempotent admission decoded or invalidated")}
                else{
                    let common=Set(old).intersection(requested).count;decoded+=requested.count-common;reused+=common;retired+=old.count-common;peak=max(peak,(old.count+requested.count-common)*CityTileGrid.tileBytes);changes+=1
                    if let previous{try require(!cache.accepts(previous),"previous immutable source window remained current")}
                }
                try require(cache.accepts(w)&&w.residentHeightBytes<=4*CityTileGrid.tileBytes&&cache.metrics.decoded==decoded&&cache.metrics.reused==reused&&cache.metrics.retired==retired&&cache.metrics.peakTransientHeightBytes==peak,"exact bounded window transaction")
                try routeCompare(w,row);counts.route+=1;previous=w
            }
            // Return to the exact original saved physical sample after
            // owner changes/eviction; no simulation state or score reset.
            let start=rows[0],restored=try cache.admit(start.required,lease:token)!
            try routeCompare(restored,start)
            let stable=cache.metrics
            for invalid in [[],[start.required[0],start.required[0]],[999],Array(archive.tileIDs.prefix(5))] where invalid.count != 4{
                do{_=try cache.admit(invalid,lease:token);throw Fail("invalid source window accepted")}
                catch CityStreamingError.invalidWindow{}
                try require(cache.accepts(restored)&&cache.metrics==stable,"failed window admission mutated committed set")
            }
            do{_=try CityStreamingAdmission.required(pack:archive.pack,x:0,z:-900,dx:1,dz:0);throw Fail("unqualified exterior owner permitted")}
            catch CityStreamingError.unavailableTile{}
            try require(cache.retire(token)&&cache.residentHeightBytes==0  && !cache.accepts(restored),"retire did not revoke active source authority")
            let next=cache.begin();try require(try cache.admit([999],lease:token)==nil&&cache.window(lease:token)==nil,"stale source lease accepted after new owner")
            _=cache.retire(next)
            counts.transitions+=changes;counts.decoded+=decoded;counts.reused+=reused;counts.retired+=retired;counts.peak=max(counts.peak,peak)
        }
        // Explicit worst-case full 4→4 replacement, separate from the
        // measured real route's overlap. Active bound excludes any caller
        // deliberately retaining the old immutable value.
        if archive.pack == .heliosRing{
            let token=cache.begin(),old=try cache.admit([151,152,169,170],lease:token)!,next=try cache.admit([187,188,205,206],lease:token)!
            try require(!cache.accepts(old)&&cache.accepts(next)&&next.residentHeightBytes==4*CityTileGrid.tileBytes&&cache.metrics.peakTransientHeightBytes==8*CityTileGrid.tileBytes&&cache.metrics.decoded==8&&cache.metrics.retired==4,"exact worst-case bounded old+new four-tile cache")
            try require(cache.retire(token)&&cache.residentHeightBytes==0,"worst case owner retirement")
        }
    }
    private static func routeCompare(_ w:CityStreamingWindow,_ r:Route)throws{
        let g=try w.baseGradient(x:r.x,z:r.z)
        try require(try CityTileGrid.owner(r.x,r.z)==r.id&&w.baseHeight(x:r.x,z:r.z)==r.height&&w.baseGradient(x:r.x,z:r.z).gx==r.gradient.gx&&g.gz==r.gradient.gz&&w.streetDistance(x:r.x,z:r.z)==r.street,"actual route centre/height/road/gradient")
        try require(try w.baseHeight(x:r.x+9*r.dx,z:r.z+9*r.dz)==r.forward&&w.baseHeight(x:r.x-9*r.dx,z:r.z-9*r.dz)==r.back,"actual independent source lookahead")
        try require(try w.nearbyStaticIDs(x:r.x,z:r.z)==r.nearby&&w.wallCandidateIDs(x:r.x,z:r.z)==r.walls&&w.streetCandidateIDs(x:r.x,z:r.z)==r.contacts,"actual source route stable collision-candidate IDs")
        if r.road{try require(r.street==0,"actual source street centreline route")}
    }
    @MainActor private static func malformed(ringData:Data,seamData:Data,ring:CityStreamingArchive)throws->Int{
        var n=0
        func reject(_ label:String,_ data:Data,_ pack:CityStreamingPack,_ expected:CityStreamingError)throws{
            do{_=try CityStreamingArchive(data:data,pack:pack);throw Fail(label+" accepted malformed source data")}
            catch let e as CityStreamingError{try require(e==expected,label+" wrong refusal \(e) != \(expected)");n+=1}
        }
        func alter(_ data:Data,_ f:(inout [String:Any])throws->Void)throws->Data{var d=try dictionary(data);try f(&d);return try JSONSerialization.data(withJSONObject:d)}
        func tile(_ data:Data,_ id:Int,_ f:(inout [String:Any])throws->Void)throws->Data{try alter(data){d in var rows=d["tiles"] as! [[String:Any]];let i=rows.firstIndex(where:{$0["id"] as? Int==id})!;try f(&rows[i]);d["tiles"]=rows}}
        func height(_ data:Data,_ id:Int,_ f:(inout Data)->Void)throws->Data{try tile(data,id){t in var d=Data(base64Encoded:t["heights"] as! String)!;f(&d);t["heights"]=d.base64EncodedString()}}
        try reject("source pin",try alter(ringData){$0["sourceRevision"]="wrong"},.heliosRing,.unsupportedSource)
        try reject("source pack",ringData,.torusSeam,.unsupportedSource)
        try reject("duplicate owner",try alter(ringData){d in var t=d["tiles"] as! [[String:Any]];t[1]["id"]=t[0]["id"];d["tiles"]=t},.heliosRing,.invalidIdentity)
        try reject("duplicate raw static id",try alter(ringData){d in var s=d["staticRecords"] as! [[String:Any]];s[1]["id"]=s[0]["id"];d["staticRecords"]=s},.heliosRing,.invalidIdentity)
        try reject("truncated height",try height(ringData,172){$0.removeLast()},.heliosRing,.invalidGeometry)
        try reject("nonfinite height",try height(ringData,172){d in d[0]=0;d[1]=0;d[2]=0xc0;d[3]=0x7f},.heliosRing,.invalidGeometry)
        try reject("new adjacent seam bit",try height(ringData,171){$0[(20*41+40)*4] ^= 1},.heliosRing,.invalidSeam)
        try reject("real north/south torus seam bit",try height(seamData,313){$0[(40*41+18)*4] ^= 1},.torusSeam,.invalidSeam)
        try reject("real east/west torus seam bit",try height(seamData,179){$0[(20*41+40)*4] ^= 1},.torusSeam,.invalidSeam)
        try reject("actual nonempty wall subcell",try tile(ringData,151){t in var w=t["wallRows"] as! [Int];let i=w.firstIndex(where:{$0 != 0})!;w[i]=0;t["wallRows"]=w},.heliosRing,.invalidMembership)
        try reject("actual street bin membership",try tile(ringData,172){t in var a=t["contactBins"] as! [[Int]];let i=a.firstIndex(where:{!$0.isEmpty})!;a[i].removeLast();t["contactBins"]=a},.heliosRing,.invalidMembership)
        try reject("actual Sunrise ramp membership",try tile(ringData,153){$0["floorRamps"]=[] as [Int]},.heliosRing,.invalidMembership)
        try reject("actual pool membership",try tile(ringData,152){$0["pool"]=NSNull()},.heliosRing,.invalidMembership)
        try reject("physical region cannot follow label",try tile(ringData,205){$0["region"]=4},.heliosRing,.invalidGeometry)
        // Structurally valid alterations must still fail the independently
        // pinned exact byte identity, not only malformed-shape detection.
        try reject("finite interior height tamper",try height(ringData,172){$0[(20*41+20)*4] ^= 1},.heliosRing,.invalidSourceBytes)
        try reject("valid mass/record bytes tamper",try alter(ringData){d in var r=d["streetRecords"] as! [[String:Any]];var o=try dictionary(Data(base64Encoded:r[0]["raw"] as! String)!);o["mass"]=(o["mass"] as! Double)+1;r[0]["raw"]=try JSONSerialization.data(withJSONObject:o).base64EncodedString();d["streetRecords"]=r},.heliosRing,.invalidSourceBytes)
        try reject("valid placement metadata tamper",try tile(ringData,151){$0["extras"]=Data("{\"walk\":0.5}".utf8).base64EncodedString()},.heliosRing,.invalidSourceBytes)
        var whitespace=ringData;whitespace.append(0x20);try reject("different valid serialized bytes",whitespace,.heliosRing,.invalidSourceBytes)
        try reject("oversized payload",Data(repeating:0,count:CityStreamingArchive.maxPayloadBytes+1),.heliosRing,.invalidPayload)
        let tmp=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString);defer{try? FileManager.default.removeItem(at:tmp)}
        try Data(repeating:0,count:CityStreamingArchive.maxPayloadBytes+1).write(to:tmp)
        do{_=try CityStreamingArchive.load(from:tmp,pack:.heliosRing);throw Fail("oversized disk pack accepted")}
        catch CityStreamingError.invalidPayload{n+=1}
        do{_=try CityStreamingCache(archive:ring,capacity:5);throw Fail("unbounded cache accepted")}
        catch CityStreamingError.invalidWindow{n+=1}
        return n
    }
    @MainActor private static func profile(_ oracle:OraclePack,archive:CityStreamingArchive)throws{
        var warm=[Double](),cold=[Double](),warmDecoded=0,coldDecoded=0,sampleChecksum=0.0
        for trial in 0..<12{
            for reuse in (trial%2==0 ? [true,false]:[false,true]){
                let cache=try CityStreamingCache(archive:archive),token=cache.begin();var decoded=0,checksum=0.0
                let begin=DispatchTime.now().uptimeNanoseconds
                for row in oracle.route{
                    let owner=reuse ? token:cache.begin(),ids=try CityStreamingAdmission.required(pack:archive.pack,x:row.x,z:row.z,dx:row.dx,dz:row.dz)
                    let w=try cache.admit(ids,lease:owner)!
                    let g=try w.baseGradient(x:row.x,z:row.z);checksum += try w.baseHeight(x:row.x,z:row.z)+g.gx+g.gz+w.baseHeight(x:row.x+9*row.dx,z:row.z+9*row.dz)+w.baseHeight(x:row.x-9*row.dx,z:row.z-9*row.dz)
                    if !reuse{decoded+=cache.metrics.decoded}
                }
                let elapsed=Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6
                if reuse{decoded=cache.metrics.decoded;warm.append(elapsed);warmDecoded=decoded;sampleChecksum=checksum}
                else{cold.append(elapsed);coldDecoded=decoded}
                // Same independent source-route queries in both policies.
                let expected=oracle.route.reduce(0.0){$0+($1.height+$1.gradient.gx+$1.gradient.gz+$1.forward+$1.back)}
                try require(checksum==expected,"actual route profile lost source data")
            }
        }
        try require(warmDecoded<coldDecoded,"cache did not reuse actual source tiles")
        warm.sort();cold.sort();func p(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("Host paired data-window route (\(oracle.route.count) same source samples, n=\(warm.count)): rolling p50 \(p(warm,0.5)) ms p95 \(p(warm,0.95)) vs cold owner p50 \(p(cold,0.5)) ms p95 \(p(cold,0.95)); decoded \(warmDecoded) vs \(coldDecoded), exact source sample checksum \(sampleChecksum). No renderer, device FPS or full RAM claim.")
    }
}
