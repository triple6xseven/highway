import Foundation
@main @MainActor enum OrchidChecks {
    enum Failure:Error{case check(String)}
    struct Ledger:Decodable {
        struct Owner:Decodable {
            let id,x,z,region,seed:Int,staticOwned,staticNearby,streetOwned:[Int],wallRows:[UInt16],contactBins:[[Int]],heights,heightSHA:String
        }
        let sourceRevision,sourceTree:String,newOwners:[Int],owners:[Owner]
        let statics:[CityFullStaticRecord],streets:[CityFullStreetRecord]
    }
    struct Witness:Decodable{
        struct Fixture:Decodable{
            struct Point:Decodable{let x,y,z,margin:Double,expected:Bool}
            struct Boom:Decodable{let x,y,z,dx,dy,dz,limit,pad,expected:Double;let expectedBits:String}
            struct Contact:Decodable{struct Result:Decodable{let nx,nz,depth:Double;let nxBits,nzBits,depthBits:String};let x,y,z,s,c,length,width,radius:Double,expected:Result?}
            struct Floor:Decodable{let x,z,altitude,y,gx,gz:Double;let kind:String}
            let owner,id:Int,record:CityFullStaticRecord,points:[Point],booms:[Boom],contacts:[Contact],floors:[Floor]
        }
        let sourceRevision,sourceTree,ledgerSHA:String,records:[Fixture]
    }
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func read(_ url:URL,_ pin:String)throws->Data{
        let d=try Data(contentsOf:url);try require(CityArchiveDigest.hex(d)==pin,"source byte digest "+url.lastPathComponent);return d
    }
    static func main()throws{
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),ledgerURL=URL(fileURLWithPath:args[2]),witnessURL=URL(fileURLWithPath:args[3])
        let ledgerPin="c442bac636cfc32f642d7fcfc65b0250157c26b0dfd7ffad21f1a307b741a788"
        let l=try JSONDecoder().decode(Ledger.self,from:read(ledgerURL,ledgerPin))
        let witness=try JSONDecoder().decode(Witness.self,from:read(witnessURL,"9334640c2e5b24a2dcc7dfad45343b5baddfe9c7949af4beb373c8cdecedd40f"))
        try require(l.sourceRevision==CityTileGrid.sourceRevision&&l.sourceTree==CityTileGrid.sourceTree&&l.newOwners==[110,111,112]&&witness.ledgerSHA==ledgerPin&&witness.sourceRevision==l.sourceRevision&&witness.sourceTree==l.sourceTree,"source identity")
        let p=root.appendingPathComponent("CityHeliosPhysicalAssetsX44"),h=root.appendingPathComponent("CityFullHeightStoreV1"),c=root.appendingPathComponent("CityFullCollisionStoreV1")
        let receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let archive=try CityTileArchive(data:read(p.appendingPathComponent("terrain-observed-134.json"),"868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1"),scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt)
        let store=try CityFullCollisionStore(fileURL:c.appendingPathComponent("collision.bin"),manifestURL:c.appendingPathComponent("collision.json"))
        let height=try CityFullHeightStore(fileURL:h.appendingPathComponent("height.bin"),manifestURL:h.appendingPathComponent("height.json"))
        var rows=0,st=0,streets=0,words=0,checkedOwners=0
        for q in l.owners{
            let t=try store.verifiedTile(q.id),raw=try height.verifiedTile(q.id)
            try require(t.id==q.id&&t.x==q.x&&t.z==q.z&&t.seed==q.seed&&t.region==q.region&&t.staticOwned==q.staticOwned&&t.staticNearby==q.staticNearby&&t.streetOwned==q.streetOwned&&t.wallRows==q.wallRows&&t.contactBins==q.contactBins&&t.pool==nil&&t.ramps.isEmpty,"typed exact authenticated owner (q.id)")
            try require(raw.base64EncodedString()==q.heights&&CityArchiveDigest.hex(raw)==q.heightSHA,"source height exact")
            try require(t.staticRecords==l.statics.filter{q.staticNearby.contains($0.serial)}&&t.streetRecords==l.streets.filter{q.streetOwned.contains($0.id)},"source exact records")
            rows+=q.wallRows.count+q.contactBins.count;st+=t.staticRecords.count;streets+=t.streetRecords.count;words+=raw.count/4;checkedOwners+=1
        }
        try require(checkedOwners==3&&st==7&&streets==80&&rows==156&&words==5043&&store.residentIDs.isEmpty,"typed owner counts and no second residency")
        let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin()
        _=try cache.admit([189],lease:lease)
        let metrics=cache.metrics,reads=archive.seekReads,collisionReads=cache.collisionSeekReads
        for id in [109,110,111,112,166]{
            do{_=try cache.admit([id],lease:lease);throw Failure.check("unexpected current physical admission (id)")}
            catch CityTileError.invalidWindow {}
            try require(cache.metrics==metrics&&archive.seekReads==reads&&cache.collisionSeekReads==collisionReads,"old window atomic refusal, no query I/O")
        }
        print("ORCHID_TYPED_SOURCE_CACHE_PASS newOwners=\(checkedOwners) statics=\(st) street=\(streets) orderedBins=\(rows) heightWords=\(words) old134NoAdmission=true noSecondCache=true")
        var kernels=[Int:CityOrchidSourceKernel]()
        for owner in [109,110,111,112]{for value in try CityOrchidSourceKernel.authenticated(owner:owner,store:store){kernels[value.record.serial]=value}}
        try require(kernels.count==8&&store.residentIDs.isEmpty,"source-authenticated typed stem set")
        var insideCases=0,boomCases=0,contactCases=0,contactHits=0,wordsTotal=0,exact=0,maxResidual=0.0
        func compare(_ actual:Double,_ expected:Double,_ bits:String,_ label:String)throws{
            guard let word=UInt64(bits,radix:16) else{throw Failure.check("invalid exact JS source word")};let expected=Double(bitPattern:word);
            wordsTotal+=1;if actual.bitPattern==expected.bitPattern{exact+=1};let r=abs(actual-expected);maxResidual=max(maxResidual,r);try require(r<=max(2e-12,abs(expected)*2e-13),label+" residual=(r)")
        }
        for r in witness.records{
            guard let k=kernels[r.id]else{throw Failure.check("missing source shape")}
            try require(k.record==r.record&&k.owner==r.owner && !k.isDriveSlab,"actual source identity and stem floor skip")
            for q in r.points{let actual=try k.contains(x:q.x,y:q.y,z:q.z,margin:q.margin);try require(actual==q.expected,"actual original strict inside (r.id)");insideCases+=1}
            for q in r.booms{let actual=try k.boom(x:q.x,y:q.y,z:q.z,dx:q.dx,dy:q.dy,dz:q.dz,limit:q.limit,pad:q.pad);try compare(actual,q.expected,q.expectedBits,"actual original boom (r.id)");boomCases+=1}
            for q in r.contacts{let actual=try k.contact(x:q.x,y:q.y,z:q.z,s:q.s,c:q.c,length:q.length,width:q.width,radius:q.radius);contactCases+=1
                switch(actual,q.expected){case(nil,nil):break;case(let a?,let b?):
                    contactHits+=1;try compare(a.nx,b.nx,b.nxBits,"original SAT nx");try compare(a.nz,b.nz,b.nzBits,"original SAT nz");try compare(a.depth,b.depth,b.depthBits,"original SAT depth")
                default:throw Failure.check("original SAT miss/hit mismatch (r.id)")}
            }
            try require(r.floors.allSatisfy{$0.kind=="terrain"},"source actual floor skip witness")
        }
        try require(insideCases==5376&&boomCases==1792&&contactCases==3528&&contactHits==1359,"original proof counts")
        guard let one=kernels[1164] else{throw Failure.check("known stem")}
        do{_=try one.contains(x:.nan,y:0,z:0);throw Failure.check("invalid nonfinite input")}catch CityOrchidSourceKernel.Failure.input{}
        do{_=try one.contact(x:0,y:0,z:0,s:0,c:0,length:2,width:1,radius:0.135);throw Failure.check("invalid yaw")}catch CityOrchidSourceKernel.Failure.input{}
        let before=store.verifiedReads
        do{_=try CityOrchidSourceKernel.authenticated(owner:189,store:store);throw Failure.check("foreign owner accepted")}catch CityOrchidSourceKernel.Failure.owner{}
        try require(store.verifiedReads==before,"foreign owner refused pre-read")
        try store.install([109]);let residentReads=store.verifiedReads
        do{_=try CityOrchidSourceKernel.authenticated(owner:110,store:store);throw Failure.check("second resident cache granted")}catch CityOrchidSourceKernel.Failure.owner{}
        try require(store.verifiedReads==residentReads,"resident cache pre-read refusal")
        store.retire()
        print("ORCHID_TYPED_ACTUAL_ORIGINAL_GEOMETRY_PASS stems=8 point=\(insideCases) boom=\(boomCases) sat=\(contactCases) hits=\(contactHits) exactWords=\(exact)/\(wordsTotal) maxResidual=\(maxResidual) noWallResponseGrant=true noPhysicalDevice=true")
    }
}
