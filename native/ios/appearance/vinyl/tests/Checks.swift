import Foundation

struct Original: Decodable {
    let motifs, faces, collections: [String]; let inkColors:[Int]
    struct Row:Decodable {let name:String,colors:[Int],layers:[VinylLayer]}
    let liveries:[Row]
    struct Transform:Decodable {let clip:[Int],t:[Double],r:Double,s:[Double]}
    struct Case:Decodable {let layer:VinylLayer,placement:[Transform]}
    let cases:[Case], all:[String], testRasters:[String],wordInputs:[String],wordOutputs:[String]
}
private func insist(_ b:Bool,_ label:String = #function) throws {if !b {throw NSError(domain:label,code:1)}}
private func refuse(_ action:()throws->Void) throws {do{try action()}catch{return};throw NSError(domain:"expected refusal",code:2)}

@main struct Checks {
 @MainActor static func main()throws {
    let o=try JSONDecoder().decode(Original.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
    try insist(VinylCatalog.motifs == o.motifs && VinylCatalog.faces == o.faces && VinylCatalog.collections == o.collections && VinylCatalog.inkColors == o.inkColors)
    for (i,r) in o.liveries.enumerated() {
        let own=VinylCatalog.rows[i];try insist(own.name==r.name && own.colors==r.colors && own.layers==r.layers)
        try insist(try NativeVinyl.vectorWire(own.layers)==o.all[i])
        try insist(try NativeVinyl.decodeWire(o.all[i]) == .vectors(own.layers))
    }
    var placements=0
    for v in o.cases {
        let rows=NativeVinyl.placements(v.layer);try insist(rows.count==v.placement.count)
        for(p,b) in zip(rows,v.placement){
            try insist(b.clip==[p.clipX,p.clipY,p.clipWidth,p.clipHeight])
            for(a,b) in zip([p.tx,p.ty,p.rotation,p.sx,p.sy],[b.t[0],b.t[1],b.r,b.s[0],b.s[1]]){try insist(abs(a-b)<1e-12)}
            placements+=1
        }
    }
    for (i,s) in o.wordInputs.enumerated(){try insist(VinylLayer.words(s).utf8.elementsEqual(o.wordOutputs[i].utf8))}
    let l=try VinylLayer.new(motif:16,face:3)
    try insist(l.x==164 && l.angle==90 && l.label=="AFTERGLOW")
    let side=try l.changed(face:2);try insist(side.x==500 && side.y==610 && side.angle==0)
    try insist(try side.changed(face:3).x==166)
    var rejected=0
    func neg(_ a:()throws->Void)throws{try refuse(a);rejected+=1}
    let invalid=["[]","[[16,0,0,0,2,0,1]]","[[0,0,0,0,2,0,1,null]]","[[0,0,0,0,2,0,1,\"x\"]]","[[1,6,0,0,2,0,1]]","[[28,0,0,0,2,0,1]]","[[0,0,0,0,1,0,1]]","[[0,0,0,0,161,0,1]]","[[0,0,0,0,2,181,1]]","[[0,0,1001,0,2,0,1]]","[[0,0,0,-1,2,0,1]]","[[0,0,0,0,2,0,-1]]","[[0,0,0,0,2,0,16777216]]","[[0,true,0,0,2,0,1]]","[[1.5,0,0,0,2,0,1]]","[[16,0,0,0,2,0,1,\"\\u2066\"]]","2AAAA","3////","2AAAA="]
    for s in invalid {try neg{_=try NativeVinyl.decodeWire(s)}}
    for pattern in 0..<3 {
        var bytes=Data([123]) // nonzero Data.startIndex is a valid caller input
        for i in 0..<512*512{
            let b=(i>>9)%8
            let rgba:[UInt8]=pattern == 0 ? [255,10,234,7] : pattern == 1 ? [123,56,254,UInt8(8+b*14)] : [UInt8((b*113)&255),255,1,b==0 ? 0 : 254]
            bytes.append(contentsOf:rgba)
        }
        let raw=try NativeVinyl.rasterWire(rgba:bytes.dropFirst(),side:512)
        try insist(raw==o.testRasters[pattern])
        guard case let .runs(side,triples)=try NativeVinyl.decodeWire(raw) else {throw VinylFault.invalid}
        try insist(side==512 && triples.count>0)
        let flat=try NativeVinyl.expandRuns(side:side,triples:triples)
        try insist(flat.count==512*512*4)
        for i in stride(from:0,to:flat.count,by:4*263){
            let j=bytes.startIndex+1+i,al=bytes[j+3]
            let ideal:[UInt8]=al<8 ? [0,0,0,0] : [(bytes[j]>>4)*17,(bytes[j+1]>>4)*17,(bytes[j+2]>>4)*17,max(1,al>>4)*17]
            try insist(flat[i..<(i+4)].elementsEqual(ideal))
        }
    }
    var cache=VinylWireCache()
    for i in 0..<9{try cache.put(String(format:"%016x",i),o.all[0])}
    try insist(cache.count==8 && cache.text(for:"0000000000000000")==nil)
    try cache.put("0000000000000001",o.all[1]);try cache.put("0000000000000009",o.all[2])
    try insist(cache.text(for:"0000000000000001")==o.all[1] && cache.text(for:"0000000000000002")==nil)
    try neg{try cache.put("BAD",o.all[1])};try neg{try cache.put("ffffffffffffffff","[]")}
    try neg{_=try NativeVinyl.expandRuns(side:128,triples:Data([0,2,3]))}
    let dir = URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
    let store=VinylFileStore(directory:dir),other=VinylFileStore(directory:dir)
    let first=try VinylEdit(vehicleID:31,store:store)
    try first.selectLook(2);let p=try first.preview()
    try first.duplicate(0);try first.move(1,by:1);try first.remove(at:2)
    try neg{_=try first.apply(p,displayed:{_ in true})}
    let v=try first.preview()
    try neg{_=try first.apply(v,displayed:{_ in false})};try insist(try store.read(31).generation==0)
    let accepted=try first.apply(v,displayed:{_ in true});try insist(accepted.generation==1 && NativeVinyl.printID(accepted.printID ?? "") && accepted.layers==first.draft)
    try neg{_=try first.cancel{_ in}}
    let stale=try VinylEdit(vehicleID:31,store:other),b=try VinylEdit(vehicleID:31,store:store)
    try b.clear();let clear=try b.apply(b.preview(),displayed:{_ in true});try insist(clear.generation==2 && clear.printID==nil)
    let c=try VinylEdit(vehicleID:31,store:store);try c.selectLook(2);let restored=try c.apply(c.preview(),displayed:{_ in true});try insist(restored.generation==3)
    try neg{_=try stale.apply(stale.preview(),displayed:{_ in true})}
    try neg{_=try stale.cancel{_ in throw VinylFault.scope}}
    try insist(stale.isOpen && stale.draft == accepted.layers)
    try insist(try stale.cancel{r in try insist(r==restored)}==restored)
    // Exact control epoch survives old closures retained by UIKit, but rejects
    // them before reading a mutable selected layer after clear/rebuild.
    var controls=VinylControlEpoch();let oldMenu=controls.current
    let epochEdit=try VinylEdit(vehicleID:2,store:store)
    try epochEdit.append(l)
    try insist(controls.accepts(oldMenu))
    controls.invalidate();try epochEdit.clear()
    var obsoleteMutations=0
    if controls.accepts(oldMenu) {obsoleteMutations+=1;try epochEdit.remove(at:0)}
    try insist(obsoleteMutations==0 && epochEdit.draft.isEmpty)
    let newMenu=controls.current
    if controls.accepts(newMenu) {try epochEdit.append(l)}
    try insist(epochEdit.draft == [l])
    try neg{_=try epochEdit.cancel{_ in throw VinylFault.scope}}
    try insist(epochEdit.isOpen && epochEdit.draft==[l] && (try store.read(2).generation)==0)
    try insist(try epochEdit.cancel{_ in}.generation==0)
    let d=try VinylEdit(vehicleID:1,store:store);try d.append(l);let earlier=try d.preview()
    try neg{_=try d.apply(earlier,displayed:{_ in try! d.clear();return true})}
    try insist(try d.cancel{_ in}.generation==0)
    for car in 0..<33 where car != 31 {try insist(try store.read(car).generation==0)}
    try neg{_=try store.read(33)}
    let poison=dir.appendingPathComponent("Highway.VinylStudio.v1/vinyl-1.json")
    try Data("{}".utf8).write(to:poison);try neg{_=try store.read(1)}
    try Data(repeating:1,count:VinylFileStore.maxRecordBytes+1).write(to:poison);try neg{_=try store.read(1)}
    // No original transfer packets are sent. Replay the offset/route contract across a split Unicode surrogate.
    let id="abcdef0100000023", emoji=try VinylLayer(16,0,0,0,2,0,1,"🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅🌅")
    let wire=try NativeVinyl.vectorWire(Array(repeating:emoji,count:90)), units=Array(wire.utf16)
    var pull=try VinylPull(id,via:2)
    func chunk(_ slot:Int,_ at:Int)->VinylChunk{.init(printID:id,seat:slot,at:at,size:units.count,units:Array(units[at..<min(units.count,at+VinylPull.step)]))}
    let step=VinylPull.step
    try neg{_=try pull.receive(chunk(0,0))};try neg{_=try pull.receive(chunk(2,step))}
    try insist(try pull.receive(chunk(2,0))==nil);try neg{_=try pull.receive(chunk(2,0))}
    try pull.restart(via:1);try neg{_=try pull.receive(chunk(2,step))}
    for at in stride(from:0,to:units.count,by:step){let result=try pull.receive(chunk(1,at));if at+step>=units.count{try insist(result == .vectors(Array(repeating:emoji,count:90)))}}
    try neg{_=try pull.receive(chunk(1,0))}
    print("VINYL_SWIFT_SOURCE_PASS looks=\(o.liveries.count) motifs=\(o.motifs.count) placementCases=\(o.cases.count) placements=\(placements) originalWireVectors=\(o.all.count) originalRasters=3 rejected=\(rejected) variants=33 actualFileCAS=true physicsWrites=0")
 }
}
