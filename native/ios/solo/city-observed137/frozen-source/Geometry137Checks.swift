import Foundation
@main @MainActor enum Geometry137Checks{
    enum Failure:Error{case check(String)}
    struct Witness:Decodable {
        struct Fixture:Decodable {
            struct Point:Decodable{let x,y,z,margin:Double,expected:Bool}
            struct Contact:Decodable{struct Result:Decodable{let nx,nz,depth:Double;let nxBits,nzBits,depthBits:String};let x,y,z,s,c,length,width,radius:Double,expected:Result?}
            let owner,id:Int,points:[Point],contacts:[Contact]
        }
        let sourceRevision,sourceTree:String,records:[Fixture]
    }
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func main()throws{
        let r=URL(fileURLWithPath:CommandLine.arguments[1]),p=r.appendingPathComponent("CityHeliosPhysicalAssetsX44"),h=r.appendingPathComponent("CityFullHeightStoreV1")
        let receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let a=try CityTileArchive(data:Data(contentsOf:p.appendingPathComponent("terrain-observed-137.json")),scope:.qualifiedAsterionObservedWestX51,heightRoot:h,matchedCollision:receipt)
        let data=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]));try require(CityArchiveDigest.hex(data)=="9334640c2e5b24a2dcc7dfad45343b5baddfe9c7949af4beb373c8cdecedd40f","prior exact original typed shape fixture")
        let o=try JSONDecoder().decode(Witness.self,from:data)
        try require(o.sourceRevision==CityTileGrid.sourceRevision&&o.sourceTree==CityTileGrid.sourceTree,"original source identity")
        let cache=try CityTileCache(archive:a,capacity:4),lease=cache.begin()
        var owners=Set<Int>(),points=0,sat=0,hit=0,words=0,exact=0,excluded=0
        for r in o.records{
            if r.owner==109{try require(a.staticCollider(r.id)==nil && !a.tileIDs.contains(109),"original profile owner stays outside");excluded+=1;continue}
            guard let w=try cache.admit([r.owner],lease:lease),let b=a.staticCollider(r.id),a.scope.extraSeal?.qualifiedOrchid(b,owner:r.owner)==true else{throw Failure.check("exact actual matching typed shape")}
            let raw=try w.readOnlyCollisionTile(r.owner)
            try require(raw.staticRecords.first{$0.serial==r.id}?.orchidStem==b.orchidStem,"actual raw matched source shape")
            let shape=try CityOrchidContactGeometry(b),reads=(a.seekReads,cache.collisionSeekReads)
            for q in r.points{try require(shape.inside(x:q.x,y:q.y,z:q.z,margin:q.margin)==q.expected,"actual new typed point shape original");points+=1}
            for q in r.contacts{let actual=shape.contact(x:q.x,y:q.y,z:q.z,s:q.s,c:q.c,length:q.length,width:q.width,radius:q.radius);sat+=1
                switch(actual,q.expected){case(nil,nil):break;case(let x?,let y?):
                    hit+=1
                    for (n,v) in zip([x.nx,x.nz,x.depth],[y.nxBits,y.nzBits,y.depthBits]){guard let e=UInt64(v,radix:16)else{throw Failure.check("original exact JS word")};words+=1;if n.bitPattern==e{exact+=1};try require(n.bitPattern==e,"actual inherited source SAT exact word")}
                default:throw Failure.check("actual new typed source SAT miss/hit mismatch")}
            }
            try require(a.seekReads==reads.0&&cache.collisionSeekReads==reads.1,"actual source geometry local no I/O");owners.insert(r.owner)
        }
        try require(owners==[110,111,112]&&excluded==1&&points==5376*7/8&&sat==3528*7/8&&exact==words,"full original valid source shape set")
        print("OBSERVED137_ACTUAL_TYPED_SHAPE_REGRESSION_PASS owners=3 stems=7 sourceExcluded=1 points="+String(points)+" sat="+String(sat)+" positiveSAT="+String(hit)+" exactWords="+String(exact)+"/"+String(words)+" matchedOwner=true noQueryIO=true noNewResponseGrant=true")
    }
}
