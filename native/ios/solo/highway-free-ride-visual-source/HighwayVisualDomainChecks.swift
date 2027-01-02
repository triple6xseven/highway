import Foundation
@main enum HighwayVisualDomainChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Failure(description:context)}}
    struct Blob:Decodable{let path,sha256:String;let bytes:Int}
    struct Visibility:Decodable{let factor,detail,road,traffic,abbey:Double}
    struct Atmosphere:Decodable{let sea,magic:Double}
    struct ExpectedBatch:Decodable {let id:String,count:Int;let matrix,opacity,livery,board,atlas,instanceColor:[Float]?}
    struct Frame:Decodable{let name:String,seed,tick,district:Int;let station,flow,clock:Double;let visibility:Visibility;let atmosphere:Atmosphere;let roadSHA256:String;let roadBlob:Blob;let roadEvery7:[Float];let packets:[ExpectedBatch]}
    struct Oracle:Decodable{let schema:Int;let sourceRevision:String;let frames:[Frame]}
    struct Record:Decodable{let command:PassAssistCommand}
    struct Tape:Decodable{let seed:Int;let steps:[Record]}
    struct Compare {
        var numeric=0,maxAbsolute=0.0,maxPath="",exactWords=0
        mutating func scalar(_ a:Double,_ b:Double,_ path:String)throws{let d=abs(a-b),limit=max(2e-5,abs(b)*2e-7);guard a.isFinite,b.isFinite,d<=limit else{throw Failure(description:"\(path) native \(a) vs source \(b), delta \(d), limit \(limit)")};numeric+=1;if d>maxAbsolute{maxAbsolute=d;maxPath=path}}
        mutating func array(_ a:[Float]?,_ b:[Float]?,_ path:String)throws {
            try require((a==nil)==(b==nil),path+" optional identity")
            if let a,let b{try require(a.count==b.count,path+" shape \(a.count) vs \(b.count)");for (i,p) in zip(a,b).enumerated(){try scalar(Double(p.0),Double(p.1),path+"[\(i)]");if p.0.bitPattern==p.1.bitPattern{exactWords+=1}}}
        }
        mutating func rows(_ a:NativeHighwayVisualDomain.Batch,_ b:ExpectedBatch,_ path:String)throws {
            try require(a.id==b.id && a.count==b.count,path+" count \(a.count) vs \(b.count)")
            for (name,x,y) in [("matrix",a.matrix,b.matrix),("opacity",a.opacity,b.opacity),("livery",a.livery,b.livery),("board",a.board,b.board),("atlas",a.atlas,b.atlas),("instanceColor",a.instanceColor,b.instanceColor)]{try array(x,y,path+" "+name)}
        }
    }
    static func reject(_ action:()throws->Void)throws{do{try action()}catch{return};throw Failure(description:"wrong/stale packet accepted")}
    static func main()throws {
        let d=JSONDecoder(),root=URL(fileURLWithPath:CommandLine.arguments[1]),source=URL(fileURLWithPath:CommandLine.arguments[2]),desc=URL(fileURLWithPath:CommandLine.arguments[3]),oracle=try d.decode(Oracle.self,from:Data(contentsOf:root.appendingPathComponent("FRAMES.json")))
        try require(oracle.schema==1 && oracle.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && oracle.frames.count==54,"actual source visual scope")
        // External sha verified real file before this executable runs. The
        // original descriptor cannot be any alternate input or counts.
        let plaza=try HighwayPlazaDescriptors.checked(Data(contentsOf:desc),sha256:{_ in CommandLine.arguments[4]})
        var total=Compare(),frames=0,npcs=0,plazas=0,allActive=Set<String>(),roadWords=0
        let names=Array(Set(oracle.frames.map(\.name))).sorted()
        for name in names {
            let tape=try d.decode(Tape.self,from:Data(contentsOf:source.appendingPathComponent(name+".json"))),seed=UInt32(tape.seed)
            var ride=try HighwayFreeRideSourceRide(seed:seed),prior=0,serial:[Int:UInt64]=[:],domains=[Int:NativeHighwayVisualDomain](),localFrames=0
            for frame in oracle.frames.filter({$0.name==name}) {
                try require(frame.tick>=prior && frame.tick<=tape.steps.count && frame.seed==tape.seed,"actual source visual ordering")
                for i in prior..<frame.tick{_=try ride.step(tape.steps[i].command)};prior=frame.tick
                let snap=ride.snapshot,path="\(name) tick=\(frame.tick) district=\(frame.district)"
                if domains[frame.district]==nil{domains[frame.district] = .init(generation:UUID(),seed:seed,start:SoloHighwayDistrict(rawValue:frame.district)!,plaza:plaza)}
                let domain=domains[frame.district]!,next=(serial[frame.district] ?? 0)+1;serial[frame.district]=next
                let presentation=NativeHighwayVisualDomain.Presentation(clock:frame.clock,flow:frame.flow,detail:frame.visibility.detail,factor:frame.visibility.factor,aspect:2,eco:false,reduced:false)
                let out=try domain.withFrame(generation:domain.generation,serial:next,snapshot:snap,presentation:presentation){packet -> NativeHighwayVisualDomain.Packet in
                    try domain.validateForEncoding(packet);try require(packet.tick==frame.tick && packet.batches.count==37,path+" actual packet identity")
                    try total.scalar(packet.station,frame.station,path+" station");try total.scalar(packet.atmosphere.sea,frame.atmosphere.sea,path+" sea");try total.scalar(packet.atmosphere.magic,frame.atmosphere.magic,path+" magic")
                    let raw=try Data(contentsOf:root.appendingPathComponent(frame.roadBlob.path));try require(raw.count==16870*4 && raw.count==frame.roadBlob.bytes && packet.road.count==16870,path+" exact source road layout")
                    let src:[Float]=raw.withUnsafeBytes{b in stride(from:0,to:b.count,by:4).map{Float(bitPattern:UInt32(littleEndian:b.loadUnaligned(fromByteOffset:$0,as:UInt32.self)))}}
                    try total.array(packet.road,src,path+" full original ribbon");roadWords+=src.count
                    try require(Set(packet.batches.keys)==Set(frame.packets.map(\.id)),path+" actual pool identity")
                    for row in frame.packets{let actual=packet.batches[row.id]!;try total.rows(actual,row,path+" "+row.id);if actual.count>0{allActive.insert(row.id)}}
                    npcs+=packet.visibleTraffic;if packet.plazaVisible{plazas+=1};return packet
                }
                try reject{try domain.validateForEncoding(out)};try reject{_=try domain.withFrame(generation:domain.generation,serial:next,snapshot:snap,presentation:presentation){_ in ()}}
                try require(ride.snapshot==snap,path+" visual altered physical source owner");frames+=1;localFrames+=1
            }
            for domain in domains.values{domain.retire()};print("FREE_RIDE_ACTUAL_SOURCE_VISUAL_PACKET_CASE_PASS",name,localFrames,"last committed",prior)
        }
        try require(frames==54 && npcs>0 && plazas>0,"source packet coverage")
        print("FREE_RIDE_ACTUAL_NATIVE_VISUAL_PACKET_PASS",frames,"actual original road words",roadWords,"numeric",total.numeric,"bitExact",total.exactWords,"max",total.maxAbsolute,"path",total.maxPath,"sourceNPCDraws",npcs,"plazaFrames",plazas,"activePools",allActive.sorted(),"Metal=false productActivation=false")
    }
}
