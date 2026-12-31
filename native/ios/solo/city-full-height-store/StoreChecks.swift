import Foundation

@main struct StoreChecks {
    static func require(_ value:Bool,_ message:String) {
        if !value{fatalError(message)}
    }
    static func refuses(_ expected:CityFullHeightStore.Failure,_ body:()throws->Void){
        do{try body();fatalError("accepted invalid state: \(expected)")}
        catch let e as CityFullHeightStore.Failure{require(e==expected,"wrong refusal: \(e)")}
        catch{fatalError("unexpected failure: \(error)")}
    }
    static func main()throws{
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let file=root.appendingPathComponent("height.bin"),index=root.appendingPathComponent("height.json")
        let s=try CityFullHeightStore(fileURL:file,manifestURL:index)
        require(s.residentHeightBytes==0 && s.verifiedReads==0,"cold admission must not read heights")
        // Test-only full bytes; the storage owner never loads the whole file.
        let reference=try Data(contentsOf:file)
        // A caller which already owns immutable decoded snapshots may
        // borrow authenticated bytes without installing a duplicate cache.
        let detached=try CityFullHeightStore(fileURL:file,manifestURL:index)
        let separate=try detached.verifiedTile(0)
        require(separate==reference.subdata(in:16..<6740) && detached.residentIDs.isEmpty && detached.verifiedReads==1 && detached.verifiedReadNS>0,"independent transport without second cache")
        refuses(.tile){_ = try detached.verifiedTile(-1)}
        refuses(.tile){_ = try detached.verifiedTile(324)}
        require(detached.verifiedReads==1 && detached.residentHeightBytes==0,"bad transport ID accessed disk/cache")
        var words=0,peakBytes=0
        for start in stride(from:0,to:324,by:4){
            let ids=Array(start..<min(start+4,324))
            try s.install(ids)
            require(s.residentIDs==ids,"actual owner window")
            peakBytes=max(peakBytes,s.residentHeightBytes)
            for id in ids{for row in 0..<41{for column in 0..<41{
                let p=16+id*6724+(row*41+column)*4
                let expected=UInt32(reference[p]) | UInt32(reference[p+1])<<8 | UInt32(reference[p+2])<<16 | UInt32(reference[p+3])<<24
                let actual=try s.heightWord(tileID:id,column:column,row:row)
                require(actual==expected && Float(bitPattern:actual).isFinite,"wrong height word")
                words+=1
            }}}
        }
        require(words==544644 && s.verifiedReads==324 && peakBytes==26896,"inventory or resident bound")
        let last=s.residentIDs
        try s.install(Array(last.reversed()))
        require(s.verifiedReads==324,"same window performed disk work")
        try s.install([320,321,0,1])
        require(s.verifiedReads==326 && s.residentIDs==[0,1,320,321],"overlap reuse")
        for _ in 0..<10_000{_ = try s.height(tileID:0,column:40,row:40)}
        require(s.verifiedReads==326,"sampling repeated disk work")
        let retained=s.residentIDs
        refuses(.window){try s.install([])}
        refuses(.window){try s.install([0,0])}
        refuses(.window){try s.install([0,1,2,3,4])}
        refuses(.window){try s.install([-1])}
        refuses(.window){try s.install([324])}
        refuses(.coordinate){_ = try s.heightWord(tileID:0,column:41,row:0)}
        refuses(.tile){_ = try s.heightWord(tileID:7,column:1,row:1)}
        require(s.residentIDs==retained && s.verifiedReads==326,"invalid input mutated window")
        let tmp=root.appendingPathComponent("negative",isDirectory:true)
        try FileManager.default.createDirectory(at:tmp,withIntermediateDirectories:false)
        defer{try? FileManager.default.removeItem(at:tmp)}
        let badFile=tmp.appendingPathComponent("height.bin"),badIndex=tmp.appendingPathComponent("height.json")
        var corrupt=reference
        corrupt[0]^=1;try corrupt.write(to:badFile)
        refuses(.header){_ = try CityFullHeightStore(fileURL:badFile,manifestURL:index)}
        try reference.dropLast().write(to:badFile)
        refuses(.size){_ = try CityFullHeightStore(fileURL:badFile,manifestURL:index)}
        var manifest=try Data(contentsOf:index);manifest[0]^=1;try manifest.write(to:badIndex)
        refuses(.manifest){_ = try CityFullHeightStore(fileURL:file,manifestURL:badIndex)}
        // Corrupt an unresident tile after valid opening. No partial commit
        // on a mixed old+new window, including one freshly verified tile.
        try reference.write(to:badFile)
        let bad=try CityFullHeightStore(fileURL:badFile,manifestURL:index)
        try bad.install([0,1])
        let old=try bad.heightWord(tileID:0,column:0,row:0)
        let writer=try FileHandle(forWritingTo:badFile)
        let off=16+7*6724
        try writer.seek(toOffset:UInt64(off));try writer.write(contentsOf:Data([reference[off]^1]));try writer.close()
        refuses(.tile){try bad.install([0,6,7])}
        let after=try bad.heightWord(tileID:0,column:0,row:0)
        require(bad.residentIDs==[0,1] && old==after,"corrupt file changed old window")
        refuses(.tile){_ = try bad.heightWord(tileID:6,column:0,row:0)}
        bad.retire();s.retire()
        require(s.residentHeightBytes==0 && bad.residentHeightBytes==0,"retirement")
        struct Ground:Decodable {
            struct Row:Decodable{let x,z,height,gx,gz,street:Double;let owners:[Int]}
            let sourceRevision,sourceTree:String;let samples:[Row]
        }
        let witness=try JSONDecoder().decode(Ground.self,from:Data(contentsOf:root.appendingPathComponent("ground-witness.json")))
        require(witness.sourceRevision==CityFullHeightStore.sourceRevision && witness.sourceTree==CityFullHeightStore.sourceTree && witness.samples.count==1392,"pinned ground witness")
        let sampler=try CityFullGroundSampler(store:s,bendsURL:root.appendingPathComponent("bends.bin"))
        var maxResidual=0.0,groundExact=0
        for row in witness.samples{
            try sampler.prepare(x:row.x,z:row.z)
            require(s.residentIDs==row.owners,"wrong +/-9 m owner halo")
            let reads=s.verifiedReads,actual=try sampler.sample(x:row.x,z:row.z)
            require(s.verifiedReads==reads,"query accessed disk")
            for (a,b) in zip([actual.height,actual.gx,actual.gz,actual.street],[row.height,row.gx,row.gz,row.street]){
                let error=abs(a-b)
                require(a.isFinite && b.isFinite && error<=1e-10,"full source ground mismatch at \(row.x),\(row.z)")
                maxResidual=max(maxResidual,error);if a==b{groundExact+=1}
            }
        }
        do{try sampler.prepare(x:.nan,z:0);fatalError("NaN accepted")}catch CityFullGroundSampler.Failure.coordinate{}
        do{try sampler.prepare(x:0,z:10000001);fatalError("out of range accepted")}catch CityFullGroundSampler.Failure.coordinate{}
        try sampler.prepare(x:0,z:127)
        refuses(.tile){_ = try sampler.elevation(x:960,z:960)}
        s.retire()
        print("ASHLEY_CITY_FULL_GROUND_PASS samples=1392 comparisons=5568 exact=\(groundExact) maxResidual=\(maxResidual) noQueryDisk=true gameplayAdmission=false physicalDevice=false")

        print("ASHLEY_CITY_FULL_NATIVE_STORAGE_PASS words=\(words) tiles=324 peakCommittedHeightBytes=\(peakBytes) sameWindowReads=0 samplingReads=0 invalidAndCorruptRefused=true atomicSwap=true gameplayAdmission=false physicalDevice=false")
    }
}
