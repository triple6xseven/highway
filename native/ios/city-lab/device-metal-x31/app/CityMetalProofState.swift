import Foundation

/// Presentation/export boundary only. The runner, not this state machine,
/// controls GPU admission, source authority, or proof status.
enum CityMetalProofUIError: String, Error {
    case invalidReport, invalidRenderShape, invalidPixelDigest, invalidCounts, invalidControls, invalidPNG, appNotActive, exportFailed
}

struct CityMetalProofMetrics: Equatable {
    let terrainDraws,movingTrafficDraws,streetOpaqueDraws,streetGlowDraws:Int
    let coveredPixels,distinctColors,nonTerrainPixels:Int
    let negativeChecks:[String]
    let elapsedSeconds:Double
    var totalDraws:Int {terrainDraws+movingTrafficDraws+streetOpaqueDraws+streetGlowDraws}
}

/// The exact raw BGRA readback has linear byte-address order B,G,R,A but
/// sRGB RGB values; PNG needs R,G,B,A. Do NOT premultiply or composite raw
/// pixels into the export. Transparent RGB and alpha remain exact, including
/// nonzero hidden RGB. The preview may composite transparency on screen.
/// Stored (uncompressed) DEFLATE blocks are intentional: no third-party
/// dependencies, bounded single-frame diagnostic cost, deterministic bytes.
enum CityMetalProofPNG {
    private static let table:[UInt32]=(0..<256).map{n in var x=UInt32(n);for _ in 0..<8{x=(x&1==1) ? (x>>1)^0xedb88320:x>>1};return x}
    private static func be(_ v:UInt32,_ out:inout Data){out.append(UInt8(v>>24));out.append(UInt8(truncatingIfNeeded:v>>16));out.append(UInt8(truncatingIfNeeded:v>>8));out.append(UInt8(truncatingIfNeeded:v))}
    private static func chunk(_ name:String,_ data:Data,_ out:inout Data){
        let type=Data(name.utf8);be(UInt32(data.count),&out);out.append(type);out.append(data)
        var crc:UInt32=0xffffffff
        for b in type {crc=(crc>>8)^table[Int((crc^UInt32(b))&255)]}
        for b in data {crc=(crc>>8)^table[Int((crc^UInt32(b))&255)]}
        be(crc^0xffffffff,&out)
    }
    static func encode(bgra:Data,width:Int,height:Int)throws->Data {
        guard (1...2048).contains(width),(1...2048).contains(height),bgra.count==width*height*4 else{throw CityMetalProofUIError.invalidRenderShape}
        let row=width*4+1
        var scan=[UInt8](repeating:0,count:row*height)
        bgra.withUnsafeBytes{ (p:UnsafeRawBufferPointer) in
            for y in 0..<height {for x in 0..<width {
                let a=(y*width+x)*4,b=y*row+1+x*4
                scan[b]=p[a+2];scan[b+1]=p[a+1];scan[b+2]=p[a];scan[b+3]=p[a+3]
            }}
        }
        var z=Data([0x78,0x01]);z.reserveCapacity(scan.count+((scan.count+65534)/65535)*5+6)
        var a:UInt32=1,b:UInt32=0
        for n in scan {a=(a+UInt32(n))%65521;b=(b+a)%65521}
        for start in stride(from:0,to:scan.count,by:65535){
            let stop=min(start+65535,scan.count),n=UInt16(stop-start),inv = ~n
            z.append(stop==scan.count ? 1:0) // BFINAL, BTYPE=00, already byte-aligned
            z.append(UInt8(truncatingIfNeeded:n));z.append(UInt8(n>>8));z.append(UInt8(truncatingIfNeeded:inv));z.append(UInt8(inv>>8))
            z.append(contentsOf:scan[start..<stop])
        }
        be((b<<16)|a,&z)
        var header=Data();be(UInt32(width),&header);be(UInt32(height),&header);header.append(contentsOf:[8,6,0,0,0])
        var result=Data([137,80,78,71,13,10,26,10]);result.reserveCapacity(z.count+70)
        chunk("IHDR",header,&result);chunk("sRGB",Data([0]),&result);chunk("IDAT",z,&result);chunk("IEND",Data(),&result)
        return result
    }
}

/// Immutable, admitted output for one successful, actual runner result.
/// Keeping report and PNG only avoids retaining another raw-frame allocation
/// between attempts. Caller must supply the actual runner value, not a local
/// screenshot or an arbitrary JSON document as a source of proof authority.
struct CityMetalProofCapture {
    static let expectedWidth=CityX31ProofPolicy.width,expectedHeight=CityX31ProofPolicy.height
    static let controls=CityX31ProofPolicy.requiredNegativeChecks
    let report,png:Data
    let width,height:Int
    let pixelSHA256:String
    let metrics:CityMetalProofMetrics
    let gpuName,iosVersion:String
    private struct Header:Decodable {
        struct Counts:Decodable{let terrain,movingTraffic,streetOpaque,streetGlow:Int}
        struct Device:Decodable{let gpuName,iosVersion,idiom,appleGPUFamily:String}
        let schema,status,fixtureSHA256,fixtureArchiveSHA256,perspectiveSHA256,pixelSHA256,qualifiedSource,qualifiedSourceTree,pixelEncoding:String
        let width,height,coveredPixels,distinctColors,nonTerrainPixels:Int
        let elapsedSeconds:Double
        let counts:Counts,device:Device
        let actualGPUReadback,presentationVerified,fpsMeasured:Bool
        let negativeChecks:[String]
    }
    private static func sha(_ s:String)->Bool {s.utf8.count==64 && s.utf8.allSatisfy{(48...57).contains($0)||(97...102).contains($0)}}
    init(report text:String,bgra input:Data,width:Int,height:Int,pixelSHA256:String,metrics m:CityMetalProofMetrics)throws {
        guard width==Self.expectedWidth,height==Self.expectedHeight,input.count==width*height*4 else{throw CityMetalProofUIError.invalidRenderShape}
        let report=Data(text.utf8)
        guard report.count>0,report.count<=256*1024,let h=try? JSONDecoder().decode(Header.self,from:report),
              h.schema=="city-x31-device-metal-proof-v1",h.status=="passed",h.fixtureSHA256==CityX31ProofPolicy.fixtureSHA256,h.fixtureArchiveSHA256==CityX31ProofPolicy.archiveSHA256,
              h.perspectiveSHA256==CityX31ProofPolicy.sourceSHA256,h.qualifiedSource==CityX31ProofPolicy.sourceRevision,h.qualifiedSourceTree==CityX31ProofPolicy.sourceTree,
              h.pixelEncoding=="BGRA8Unorm_srgb raw unmodified bytes",
              h.width==width,h.height==height,h.actualGPUReadback,!h.presentationVerified,!h.fpsMeasured,
              h.device.idiom=="phone",h.device.appleGPUFamily=="apple4-or-newer",!h.device.gpuName.isEmpty,h.device.gpuName.utf8.count<=128,
              !h.device.iosVersion.isEmpty,h.device.iosVersion.utf8.count<=32 else{throw CityMetalProofUIError.invalidReport}
        let pixels=width*height
        guard [m.terrainDraws,m.movingTrafficDraws,m.streetOpaqueDraws,m.streetGlowDraws]==CityX31ProofPolicy.drawCounts,
              h.counts.terrain==m.terrainDraws,h.counts.movingTraffic==m.movingTrafficDraws,h.counts.streetOpaque==m.streetOpaqueDraws,h.counts.streetGlow==m.streetGlowDraws,
              m.coveredPixels>1000,m.coveredPixels<=pixels,m.distinctColors>100,m.distinctColors<=pixels,m.nonTerrainPixels>20,m.nonTerrainPixels<=pixels,
              h.coveredPixels==m.coveredPixels,h.distinctColors==m.distinctColors,h.nonTerrainPixels==m.nonTerrainPixels,
              m.elapsedSeconds.isFinite,m.elapsedSeconds>=0,h.elapsedSeconds==m.elapsedSeconds else{throw CityMetalProofUIError.invalidCounts}
        guard m.negativeChecks==Self.controls,h.negativeChecks==m.negativeChecks else{throw CityMetalProofUIError.invalidControls}
        // Force private zero-based snapshot; don't trust caller bytesNoCopy
        // storage or a caller-declared digest as the pixel payload.
        guard Self.sha(pixelSHA256),h.pixelSHA256==pixelSHA256 else{throw CityMetalProofUIError.invalidPixelDigest}
        let bgra=input.withUnsafeBytes{Data($0)}
        guard CityArchiveDigest.hex(bgra)==pixelSHA256 else{throw CityMetalProofUIError.invalidPixelDigest}
        guard let actual=try? CityX31ProofPolicy.metrics(bgra,width:width,height:height),actual.covered==m.coveredPixels,actual.colors==m.distinctColors else{throw CityMetalProofUIError.invalidCounts}
        let png=try CityMetalProofPNG.encode(bgra:bgra,width:width,height:height)
        self.report=report;self.png=png;self.width=width;self.height=height;self.pixelSHA256=pixelSHA256;metrics=m;gpuName=h.device.gpuName;iosVersion=h.device.iosVersion
    }
}

struct CityMetalProofFailure:Equatable {
    let attempt:Int
    let phase,code:String
    let completedPhases:[String]
    let elapsedSeconds:Double?
    // Only the runner's finite, static phase/code labels. Never archive arbitrary
    // NSError localized descriptions, paths, contents from the device or user.
    static func safe(_ s:String,fallback:String)->String {
        guard !s.isEmpty,s.utf8.count<=80,s.utf8.allSatisfy({(48...57).contains($0)||(65...90).contains($0)||(97...122).contains($0)||[32,45,95,46].contains($0)})else{return fallback}
        return s
    }
    init(attempt:Int,phase:String,code:String,completedPhases:[String]=[],elapsedSeconds:Double?=nil){
        self.attempt=attempt;self.phase=Self.safe(phase,fallback:"unknown");self.code=Self.safe(code,fallback:"runnerFailed")
        self.completedPhases=Array(completedPhases.prefix(32)).map{Self.safe($0,fallback:"unavailable")}
        self.elapsedSeconds=elapsedSeconds.flatMap{$0.isFinite && $0>=0 ? $0:nil}
    }
    func json()throws->Data{
        var report:[String:Any]=["schema":"city-x31-device-metal-proof-ui-failure-v1","status":"failed","attempt":attempt,"phase":phase,"code":code,"completedPhases":completedPhases,"actualGPUReadbackVerified":false,"presentationVerified":false,"fpsMeasured":false]
        if let elapsedSeconds{report["elapsedSeconds"]=elapsedSeconds}
        return try JSONSerialization.data(withJSONObject:report,options:[.sortedKeys,.prettyPrinted])
    }
}

/// Pure attempt lifecycle. The last verified capture is never overwritten by
/// an invalid or stale attempt, and is clearly marked as previous after failure.
struct CityMetalProofState {
    enum Status:Equatable {case idle,running(Int,String),passed(Int),failed(CityMetalProofFailure)}
    struct Saved {let attempt:Int;let capture:CityMetalProofCapture}
    private(set) var status:Status = .idle
    private(set) var previous:Saved?
    private var ordinal=0
    var isRunning:Bool{if case .running=status{return true};return false}
    var failure:CityMetalProofFailure?{if case .failed(let f)=status{return f};return nil}
    mutating func begin()->Int?{guard !isRunning,ordinal<Int.max else{return nil};ordinal+=1;status = .running(ordinal,"Preparing proof");return ordinal}
    func accepts(_ n:Int)->Bool{if case .running(let id,_)=status{return id==n};return false}
    mutating func progress(_ n:Int,_ phase:String){guard accepts(n)else{return};status = .running(n,CityMetalProofFailure.safe(phase,fallback:"Working"))}
    @discardableResult mutating func complete(_ n:Int,_ capture:CityMetalProofCapture)->Bool{guard accepts(n)else{return false};previous = .init(attempt:n,capture:capture);status = .passed(n);return true}
    @discardableResult mutating func fail(_ n:Int,phase:String,code:String,completedPhases:[String]=[],elapsedSeconds:Double?=nil)->Bool{guard accepts(n)else{return false};status = .failed(.init(attempt:n,phase:phase,code:code,completedPhases:completedPhases,elapsedSeconds:elapsedSeconds));return true}
}

/// Explicit user-selected share only. Unique local temp directory and fixed
/// filenames, no background file sync, uploads, or device-specific identifiers.
struct CityMetalProofSharePackage:Identifiable {
    let id=UUID()
    let directory:URL
    let files:[URL]
    private init(directory:URL,files:[URL]){self.directory=directory;self.files=files}
    static func verified(_ saved:CityMetalProofState.Saved,under root:URL=FileManager.default.temporaryDirectory)throws->Self {
        try make(under:root,attempt:saved.attempt,files:[("report.json",saved.capture.report),("frame.png",saved.capture.png)])
    }
    static func failed(_ failure:CityMetalProofFailure,under root:URL=FileManager.default.temporaryDirectory)throws->Self {
        try make(under:root,attempt:failure.attempt,files:[("failure.json",failure.json())])
    }
    private static func make(under root:URL,attempt:Int,files:[(String,Data)])throws->Self {
        let folder=root.appendingPathComponent("highway-city-proof-share-"+UUID().uuidString,isDirectory:true),fm=FileManager.default
        do{
            try fm.createDirectory(at:folder,withIntermediateDirectories:false)
            do {var urls=[URL]();for (suffix,data) in files{let u=folder.appendingPathComponent("Highway-City-Proof-attempt-\(attempt)-\(suffix)");try data.write(to:u,options:.atomic);urls.append(u)};return Self(directory:folder,files:urls)}
            catch {try? fm.removeItem(at:folder);throw error}
        }catch{throw CityMetalProofUIError.exportFailed}
    }
    func discard(){try? FileManager.default.removeItem(at:directory)}
}
