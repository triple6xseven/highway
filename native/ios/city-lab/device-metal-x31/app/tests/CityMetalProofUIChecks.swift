import Foundation

/// Fixtures here are explicitly synthetic presentation-boundary tests.
/// They never invoke the GPU runner or create a device proof report in UI.
@main struct CityMetalProofUIChecks {
    static func main()throws {
        let output=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),p=CityX31ProofPolicy.self,w=p.width,h=p.height
        var raw=Data(count:w*h*4)
        raw.withUnsafeMutableBytes{(r:UnsafeMutableRawBufferPointer) in
            for i in 0..<w*h {
                r[4*i]=UInt8((i*3+9)%251);r[4*i+1]=UInt8((i*7+27)%251);r[4*i+2]=UInt8((i*11+59)%251)
                r[4*i+3]=i%13==0 ? 0 : i%5==0 ? 77:255
            }
        }
        let hash=CityArchiveDigest.hex(raw),pixel=try p.metrics(raw,width:w,height:h),controls=p.requiredNegativeChecks
        let metrics=CityMetalProofMetrics(terrainDraws:3,movingTrafficDraws:2,streetOpaqueDraws:15,streetGlowDraws:1,
            coveredPixels:pixel.covered,distinctColors:pixel.colors,nonTerrainPixels:501,negativeChecks:controls,elapsedSeconds:1.234567890123)
        let metadata:[String:Any]=["schema":"city-x31-device-metal-proof-v1","status":"passed","fixtureSHA256":p.fixtureSHA256,
            "fixtureArchiveSHA256":p.archiveSHA256,"perspectiveSHA256":p.sourceSHA256,"qualifiedSource":p.sourceRevision,"qualifiedSourceTree":p.sourceTree,
            "pixelEncoding":"BGRA8Unorm_srgb raw unmodified bytes","pixelSHA256":hash,"width":w,"height":h,
            "counts":["terrain":3,"movingTraffic":2,"streetOpaque":15,"streetGlow":1],"device":["gpuName":"Apple fixture GPU","iosVersion":"18.7.9","idiom":"phone","appleGPUFamily":"apple4-or-newer"],
            "coveredPixels":pixel.covered,"distinctColors":pixel.colors,"nonTerrainPixels":501,"elapsedSeconds":metrics.elapsedSeconds,
            "negativeChecks":controls,"actualGPUReadback":true,"presentationVerified":false,"fpsMeasured":false]
        func json(_ data:[String:Any])throws->String {String(data:try JSONSerialization.data(withJSONObject:data,options:[.sortedKeys,.prettyPrinted]),encoding:.utf8)!}
        let report=try json(metadata)
        func capture(_ text:String,_ bytes:Data,_ digest:String,_ m:CityMetalProofMetrics,width:Int=w,height:Int=h)throws->CityMetalProofCapture {
            try .init(report:text,bgra:bytes,width:width,height:height,pixelSHA256:digest,metrics:m)
        }
        let good=try capture(report,raw,hash,metrics)
        precondition(good.report==Data(report.utf8) && good.pixelSHA256==hash && good.metrics==metrics && good.metrics.totalDraws==21)
        let duplicate=try capture(report,raw,hash,metrics);precondition(duplicate.png==good.png)
        try raw.write(to:output.appendingPathComponent("source.bgra"));try good.png.write(to:output.appendingPathComponent("proof.png"))
        let tiny=Data([3,2,1,0,9,8,7,128,255,1,2,255,17,99,77,2]);try tiny.write(to:output.appendingPathComponent("tiny.bgra"));try CityMetalProofPNG.encode(bgra:tiny,width:2,height:2).write(to:output.appendingPathComponent("tiny.png"))
        var negatives=0
        func reject(_ action:()throws->Void){do{try action();fatalError("negative admitted")}catch{negatives+=1}}
        for (key,bad) in [("schema","wrong" as Any),("status","failed"),("fixtureSHA256",p.archiveSHA256),("fixtureArchiveSHA256",p.fixtureSHA256),("perspectiveSHA256",p.fixtureSHA256),("qualifiedSource","foreign"),("qualifiedSourceTree","foreign"),("pixelEncoding","unknown"),("pixelSHA256",String(repeating:"a",count:64)),("width",w-1),("height",h+1),("actualGPUReadback",false),("presentationVerified",true),("fpsMeasured",true),("coveredPixels",1000),("distinctColors",2),("nonTerrainPixels",0),("elapsedSeconds",metrics.elapsedSeconds+0.1),("negativeChecks",Array(controls.dropLast())),("counts",["terrain":3,"movingTraffic":0,"streetOpaque":15,"streetGlow":1])]{
            var m=metadata;m[key]=bad;let text=try json(m);reject{_=try capture(text,raw,hash,metrics)}
        }
        var other=metadata;other["device"]=["gpuName":"Simulator GPU","iosVersion":"18.7.9","idiom":"pad","appleGPUFamily":"apple4-or-newer"];let otherText=try json(other);reject{_=try capture(otherText,raw,hash,metrics)}
        reject{_=try capture("not JSON",raw,hash,metrics)};reject{_=try capture(report,raw.dropLast(),hash,metrics)};reject{_=try capture(report,raw,hash,metrics,width:0)}
        var corrupted=raw;corrupted[0]^=1;reject{_=try capture(report,corrupted,hash,metrics)}
        let wrong=CityMetalProofMetrics(terrainDraws:3,movingTrafficDraws:2,streetOpaqueDraws:15,streetGlowDraws:1,coveredPixels:pixel.covered-1,distinctColors:pixel.colors,nonTerrainPixels:501,negativeChecks:controls,elapsedSeconds:metrics.elapsedSeconds)
        var deceit=metadata;deceit["coveredPixels"]=wrong.coveredPixels;let deceitText=try json(deceit);reject{_=try capture(deceitText,raw,hash,wrong)}
        var swapped=metadata;swapped["negativeChecks"]=controls.reversed().map{$0};let swappedText=try json(swapped);reject{_=try capture(swappedText,raw,hash,metrics)}
        reject{_=try CityMetalProofPNG.encode(bgra:tiny,width:0,height:2)};reject{_=try CityMetalProofPNG.encode(bgra:tiny,width:2,height:2049)};reject{_=try CityMetalProofPNG.encode(bgra:tiny,width:1,height:2)}
        let heap=UnsafeMutableRawPointer.allocate(byteCount:raw.count,alignment:8);defer{heap.deallocate()};raw.withUnsafeBytes{heap.copyMemory(from:$0.baseAddress!,byteCount:raw.count)}
        let alias=Data(bytesNoCopy:heap,count:raw.count,deallocator:.none),snapshot=try capture(report,alias,hash,metrics);heap.storeBytes(of:UInt8(255),as:UInt8.self);precondition(snapshot.png==good.png)
        // Retry/staleness: success from an old token cannot overwrite a
        // current failed/working/newer valid result or advance the UI.
        var s=CityMetalProofState();precondition(s.status == .idle && s.previous==nil)
        let n=s.begin()!;precondition(n==1 && s.isRunning && s.begin()==nil && s.accepts(n));s.progress(n,"Actual fixture phase");precondition(s.status == .running(n,"Actual fixture phase"));s.progress(99,"stale");precondition(s.status == .running(n,"Actual fixture phase"))
        precondition(s.complete(n,good) && s.status == .passed(1) && !s.isRunning)
        let n2=s.begin()!;precondition(n2==2 && s.previous?.attempt==1);precondition(!s.complete(n,good) && !s.fail(n,phase:"foreign",code:"stale"))
        precondition(s.fail(n2,phase:"/private/secret",code:"invalid\nprivate",completedPhases:["loadFixture","/private/secret"],elapsedSeconds:.nan))
        guard let failure=s.failure,let preserved=s.previous else{fatalError("missing previous")}
        precondition(failure.phase=="unknown" && failure.code=="runnerFailed" && failure.elapsedSeconds==nil && preserved.attempt==1 && preserved.capture.png==good.png)
        let failureData=try failure.json(),failureText=String(data:failureData,encoding:.utf8)!;precondition(!failureText.contains("private") && !failureText.contains("elapsedSeconds") && failureText.contains("loadFixture") && failureText.contains("unavailable"))
        precondition(!s.complete(n2,good) && s.status == .failed(failure));let n3=s.begin()!;precondition(n3==3 && s.status == .running(3,"Preparing proof"));precondition(s.complete(n3,good) && s.previous?.attempt==3)
        let validPackage=try CityMetalProofSharePackage.verified(preserved,under:output),failurePackage=try CityMetalProofSharePackage.failed(failure,under:output)
        precondition(validPackage.directory != failurePackage.directory && validPackage.files.count==2 && failurePackage.files.count==1)
        precondition(validPackage.files[0].lastPathComponent=="Highway-City-Proof-attempt-1-report.json" && validPackage.files[1].lastPathComponent=="Highway-City-Proof-attempt-1-frame.png" && failurePackage.files[0].lastPathComponent=="Highway-City-Proof-attempt-2-failure.json")
        let vr=try Data(contentsOf:validPackage.files[0]),vp=try Data(contentsOf:validPackage.files[1]),vf=try Data(contentsOf:failurePackage.files[0]);precondition(vr==good.report && vp==good.png && vf==failureData)
        validPackage.discard();precondition(!FileManager.default.fileExists(atPath:validPackage.directory.path) && FileManager.default.fileExists(atPath:failurePackage.files[0].path));failurePackage.discard();precondition(!FileManager.default.fileExists(atPath:failurePackage.directory.path) && FileManager.default.fileExists(atPath:output.appendingPathComponent("source.bgra").path))
        reject{_=try CityMetalProofSharePackage.verified(preserved,under:output.appendingPathComponent("source.bgra"))}
        precondition(negatives>=30)
        print("X31 presentation-only host PASS: \(negatives) validation/export negatives, stale/failed/new retry isolation, exact report copy, deterministic PNG \(good.png.count) bytes, source \(raw.count) BGRA bytes. No GPU or app launch.")
    }
}
