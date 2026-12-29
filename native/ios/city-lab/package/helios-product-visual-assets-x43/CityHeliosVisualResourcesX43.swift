import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

/// Separate visual-only source resource owner. Does not mint physics, stage,
/// GPU render/lease authorization, or app activation. Load exactly once at
/// composition prepare, never for individual frames.
struct CityHeliosVisualResourcesX43 {
    enum Failure:Error,Equatable {case layout,source(String)}
    static let rootName="CityHeliosVisualAssetsX43"
    static let receiptName="VisualManifest.v1.json"
    static let receiptBytes=1469
    static let receiptSHA="2db85d0d9f81308ba9fa8bf9ce22fe6d096561815094d4c42e9e29d5920b8e32"
    private static let rows:[(String,String,Int,String)]=[
        ("AssetPack.v1.json","landmark-only-mesh-and-registry",61462,CityHeliosRailRelicAssets.sourceSHA),
        ("BuildingGlow.native.bin","visual-only-building-points",78884,CityBuildingGlowPack.payloadSHA),
        ("BuildingGlowManifest.v1.json","visual-only-glow-receipt",1559,CityBuildingGlowPack.manifestSHA),
        ("Debris.native.bin","visual-only-traffic-fragments",113272,"38a0f021b18be3689392db7e8ca2535fc89dc7be237d6dc64a02d5468817e1d2"),
        ("THREE-LICENSE.txt","third-party-notice",1081,"8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc")]
    private struct Row:Decodable{let path,role,sha256:String;let bytes:Int}
    private struct Manifest:Decodable{let schema,payloadBytes:Int;let kind,reviewedBase,sourceRevision,sourceTree,legacyFolder:String;let activation:Bool;let files:[Row]}
    let glow:CityBuildingGlowPack
    let landmarks:CityHeliosRailRelicAssets
    // Existing X42 debris archive is the only semantic decoder for this
    // sealed source byte value. No alternate raw geometry path.
    let trafficDebrisBytes:Data
    private init(glow:CityBuildingGlowPack,landmarks:CityHeliosRailRelicAssets,trafficDebrisBytes:Data){
        self.glow=glow;self.landmarks=landmarks;self.trafficDebrisBytes=trafficDebrisBytes
    }
    static func locate(in bundle:Bundle)throws->Self{
        guard let root=bundle.resourceURL else{throw Failure.layout}
        return try load(root:root.appendingPathComponent(rootName,isDirectory:true))
    }
    static func load(root:URL)throws->Self{
        let r=root.standardizedFileURL
        guard r.isFileURL,r.lastPathComponent==rootName,r.resolvingSymlinksInPath()==r else{throw Failure.layout}
        let fd=open(r.path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC)
        guard fd>=0 else{throw Failure.layout};defer{_=close(fd)}
        let dupfd=dup(fd);guard dupfd>=0 else{throw Failure.layout}
        guard let dir=fdopendir(dupfd) else{_=close(dupfd);throw Failure.layout}
        defer{_=closedir(dir)}
        var missing=Set(rows.map{$0.0}+[receiptName])
        while true{
            errno=0
            guard let item=readdir(dir) else{guard errno==0,missing.isEmpty else{throw Failure.layout};break}
            guard let name=withUnsafeBytes(of:&item.pointee.d_name,{String(validatingCString:$0.baseAddress!.assumingMemoryBound(to:CChar.self))}) else{throw Failure.layout}
            if name=="." || name==".."{continue}
            guard missing.remove(name) != nil else{throw Failure.layout}
        }
        let receipt=try read(fd,receiptName,receiptBytes,receiptSHA)
        let m=try JSONDecoder().decode(Manifest.self,from:receipt)
        guard m.schema==1,m.kind=="helios-original-visual-extension-x43",!m.activation,
            m.reviewedBase=="30e784efd9a676519fb8994695ed15dfe292a144",m.sourceRevision==CityTileGrid.sourceRevision,
            m.sourceTree==CityTileGrid.sourceTree,m.legacyFolder=="CityHeliosProductAssetsV1",m.payloadBytes==256258,
            m.files.count==rows.count else{throw Failure.layout}
        for (row,w) in zip(m.files,rows){guard row.path==w.0,row.role==w.1,row.bytes==w.2,row.sha256==w.3 else{throw Failure.layout}}
        let data=try rows.map{try read(fd,$0.0,$0.2,$0.3)}
        let landmarks=try CityHeliosRailRelicAssets(data:data[0])
        let glow=try CityBuildingGlowPack(manifest:data[2],bytes:data[1])
        return Self(glow:glow,landmarks:landmarks,trafficDebrisBytes:data[3])
    }
    private static func read(_ dir:Int32,_ name:String,_ count:Int,_ digest:String)throws->Data{
        let f=openat(dir,name,O_RDONLY|O_NOFOLLOW|O_NONBLOCK|O_CLOEXEC)
        guard f>=0 else{throw Failure.source(name)};defer{_=close(f)}
        var st=stat()
        guard fstat(f,&st)==0,st.st_mode&mode_t(S_IFMT)==mode_t(S_IFREG),st.st_size==count else{throw Failure.source(name)}
        var data=Data(count:count)
        try data.withUnsafeMutableBytes{raw in
            var pos=0
            while pos<count {
                #if canImport(Darwin)
                let n=Darwin.read(f,raw.baseAddress!.advanced(by:pos),count-pos)
                #else
                let n=Glibc.read(f,raw.baseAddress!.advanced(by:pos),count-pos)
                #endif
                if n<0 && errno==EINTR{continue}
                guard n>0 else{throw Failure.source(name)}
                pos+=n
            }
        }
        var extra:UInt8=0
        #if canImport(Darwin)
        let end=Darwin.read(f,&extra,1)
        #else
        let end=Glibc.read(f,&extra,1)
        #endif
        guard end==0,CityArchiveDigest.hex(data)==digest else{throw Failure.source(name)}
        return data
    }
}
