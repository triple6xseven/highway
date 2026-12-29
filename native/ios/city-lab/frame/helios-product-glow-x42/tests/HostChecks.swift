import Foundation
private struct Row:Decodable {
    let eye:[Double],reach:Double,ids:[UInt16]
    let view:[Double]?,projection:[Double]?,resolution:[Int]?
}
private struct Witness:Decodable {let schema:Int,pin,tree,packSHA256:String;let views,controls:[Row]}
@main private struct HostChecks{
    static func fail(_ action:()throws->Void)throws {
        do{try action();fatalError("accepted corrupt glow input")}catch is CityBuildingGlowError{}
    }
    @MainActor static func main()throws{
        let args=CommandLine.arguments;precondition(args.count==3 || args.count==4)
        let root=URL(fileURLWithPath:args[1],isDirectory:true)
        let pack=try CityBuildingGlowPack.load(root:root)
        let raw=try Data(contentsOf:URL(fileURLWithPath:args[2]))
        precondition(CityArchiveDigest.hex(raw)=="59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93")
        let m=try JSONDecoder().decode(Witness.self,from:raw)
        precondition(m.schema==1&&m.pin==CityBuildingGlowPack.sourceRevision&&m.tree==CityBuildingGlowPack.sourceTree&&m.packSHA256==CityBuildingGlowPack.payloadSHA)
        let selector=CityBuildingGlowSelector(pack:pack)
        let projected:Data?=args.count==4 ? try Data(contentsOf:URL(fileURLWithPath:args[3])):nil
        if let projected{precondition(projected.count==110186*32)}
        var total=0,all=Set<UInt16>(),offset=0,clipError:Float=0,shadeError:Float=0,sizeError:Float=0,hidden=0,shown=0,offscreenBoundary=0
        for (i,r) in m.views.enumerated(){
            let eye=SIMD3(r.eye[0],r.eye[1],r.eye[2])
            let s=try selector.select(eye:eye,reach:r.reach)
            precondition(s.ids==r.ids,"ordered source ids differ at \(i)")
            precondition(s.belongs(to:pack))
            total+=s.ids.count;all.formUnion(s.ids)
            let u=try CityBuildingGlowUniforms(eye:eye,reach:r.reach,view:r.view!,glProjection:r.projection!,resolution:.init(r.resolution![0],r.resolution![1]))
            precondition(u.words.count==10)
            if let projected{
                try projected.withUnsafeBytes{(raw:UnsafeRawBufferPointer)throws in
                    for id in s.ids{
                        let value=GlowProjectionChecks.project(try pack.point(at:Int(id)),u)
                        func f(_ k:Int)->Float{Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:offset+4*k,as:UInt32.self)))}
                        let sourceClip=SIMD4(f(0),f(1),f(2),f(3)),sourceShadeSize=SIMD4(f(4),f(5),f(6),f(7))
                        let inactive=sourceClip==SIMD4<Float>(3,3,3,1)
                        if inactive != (value.clip==SIMD4<Float>(3,3,3,1)){
                            // Smoothstep rounds to zero at the far fade
                            // boundary on some implementations. This is
                            // only observationally equivalent when the
                            // other point center is provably outside GL's
                            // clip volume. Never forgive an on-screen
                            // activity or alpha/depth difference.
                            let other=inactive ? value.clip:sourceClip
                            let shade=inactive ? value.shadeSize:sourceShadeSize
                            let outside=other.w<=0 || abs(other.x)>other.w || abs(other.y)>other.w || abs(other.z)>other.w
                            if outside&&max(shade.x,max(shade.y,shade.z))<=0.0000002 {
                                offscreenBoundary+=1;offset+=32;continue
                            }
                            let report="source discard mismatch view=\(i) id=\(id) source=\(sourceClip) color=\(sourceShadeSize) native=\(value.clip) nativeColor=\(value.shadeSize)"
                            FileHandle.standardError.write(Data((report+"\n").utf8))
                            fatalError("visible source discard mismatch")
                        }
                        if inactive{hidden+=1}else{shown+=1}
                        for j in 0..<4{
                            clipError=max(clipError,abs(value.clip[j]-sourceClip[j]))
                        }
                        for j in 0..<3{shadeError=max(shadeError,abs(value.shadeSize[j]-sourceShadeSize[j]))}
                        sizeError=max(sizeError,abs(value.shadeSize.w-sourceShadeSize.w))
                        offset+=32
                    }
                }
            }
        }
        if projected != nil{
            precondition(offset==110186*32&&shown>0&&hidden>0)
            let report="X42_GLOW_GLES_CPU clipError=\(clipError) shadeError=\(shadeError) sizeError=\(sizeError) hidden=\(hidden) shown=\(shown) offscreenBoundary=\(offscreenBoundary)"
            FileHandle.standardError.write(Data((report+"\n").utf8))
            precondition(clipError<0.0003&&shadeError<0.000003&&sizeError<0.00008,"source projection tolerance exceeded")
        }
        let updates=selector.updates
        for r in m.controls{
            let s=try selector.select(eye:.init(r.eye[0],r.eye[1],r.eye[2]),reach:r.reach);precondition(s.ids==r.ids,"source control hysteresis/wrap differs")
        }
        precondition(m.views.count==1202&&total==110186&&all.count==143)
        let b=try Data(contentsOf:root.appendingPathComponent("BuildingGlow.native.bin")),manifest=try Data(contentsOf:root.appendingPathComponent("BuildingGlowManifest.v1.json"))
        for offset in [0,8,24,44,b.count-1]{
            var bad=b;bad[offset]^=1
            try fail{_=try CityBuildingGlowPack(manifest:manifest,bytes:bad)}
        }
        var bad=manifest;bad[7]^=1
        try fail{_=try CityBuildingGlowPack(manifest:bad,bytes:b)}
        try fail{_=try CityBuildingGlowPack(manifest:manifest,bytes:Data(b.dropLast()))}
        try fail{_=try pack.point(at:-1)};try fail{_=try pack.point(at:3943)}
        for e in [SIMD3<Double>(.nan,0,0),.init(0,.infinity,0),.init(10_000_001,0,0)]{
            try fail{_=try selector.select(eye:e,reach:305.76)}
        }
        for r in [-1,0,2161,.infinity] {try fail{_=try selector.select(eye:.zero,reach:r)}}
        let p=UnsafeMutableRawPointer.allocate(byteCount:b.count,alignment:8)
        defer{p.deallocate()}
        b.copyBytes(to:p.assumingMemoryBound(to:UInt8.self),count:b.count)
        let alias=Data(bytesNoCopy:p,count:b.count,deallocator:.none),independent=try CityBuildingGlowPack(manifest:manifest,bytes:alias)
        let first=try independent.point(at:0)
        p.initializeMemory(as:UInt8.self,repeating:0,count:b.count)
        let same=try independent.point(at:0);precondition(same==first)
        let finalSelection=try selector.select(eye:.zero,reach:305.76)
        precondition(!finalSelection.belongs(to:independent))
        print("X42_GLOW_HOST_GREEN views=1202 ordered=\(total) unique=\(all.count) trimUpdates=\(updates) controls=\(m.controls.count) negatives=16")
    }
}
