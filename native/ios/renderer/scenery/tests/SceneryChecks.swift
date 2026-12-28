// macOS host acceptance (no command buffer or drawable required):
// swiftc -O -swift-version 5 native/ios/core/SliceAsset.swift \
//     native/ios/renderer/NativeRendererMath.swift native/ios/renderer/MetalGeometry.swift \
//     native/ios/renderer/scenery/CanyonSceneryData.swift \
//     native/ios/renderer/scenery/CanyonScenery.swift \
//     native/ios/renderer/scenery/tests/SceneryChecks.swift -o /tmp/canyon-checks
// /tmp/canyon-checks native/ios/renderer/scenery native/ios/core/Fixtures/Slice.json \
//     native/ios/core/Fixtures/ZxcSlice.json
import Foundation
import simd

@main
struct SceneryChecks {
    static func require(_ value: @autoclosure ()->Bool, _ label: String) { precondition(value(),label) }
    static func reject(_ action: () throws -> Void) {
        do { try action(); preconditionFailure("accepted incompatible scenery input") }
        catch { }
    }

    // Independent corner clip oracle: no plane extraction or positive-corner
    // test; evaluate all 8 corners together in actual Metal clip coordinates.
    static func cornerVisible(_ local: CanyonBounds, _ t: SIMD3<Float>, _ camera: NativeRendererMath.Camera) -> Bool {
        let b = local.translated(t,pad:0.035)
        let dx = max(0,b.min.x-camera.eye.x,camera.eye.x-b.max.x)
        let dy = max(0,b.min.y-camera.eye.y,camera.eye.y-b.max.y)
        let dz = max(0,b.min.z-camera.eye.z,camera.eye.z-b.max.z)
        guard dx*dx+dy*dy+dz*dz <= CanyonFrustum.radius*CanyonFrustum.radius else { return false }
        var allOutside = 0b111111
        for i in 0..<8 {
            let p = SIMD4((i&1)==0 ? b.min.x:b.max.x,(i&2)==0 ? b.min.y:b.max.y,(i&4)==0 ? b.min.z:b.max.z,1)
            let c = camera.viewProjection*p
            var bits = 0
            if c.x+c.w < 0 { bits |= 1 }
            if c.w-c.x < 0 { bits |= 2 }
            if c.y+c.w < 0 { bits |= 4 }
            if c.w-c.y < 0 { bits |= 8 }
            if c.z < 0 { bits |= 16 }
            if c.w-c.z < 0 { bits |= 32 }
            allOutside &= bits
        }
        return allOutside == 0
    }

    static func alteredAsset(_ bytes: Data, edit: (inout [String:Any])->Void) throws -> SliceAsset {
        var json = try JSONSerialization.jsonObject(with:bytes) as! [String:Any]
        edit(&json)
        return try SliceAsset.decode(data:JSONSerialization.data(withJSONObject:json))
    }

    static func check(asset: SliceAsset, raw: Data, manifest: Data, binary: Data) throws {
        let reference = try CanyonSceneryData.decode(manifest:manifest,binary:binary,asset:asset)
        require(reference.bodies.count == 15 && reference.skylineLayers.count == 3,"source section and ridge count")
        require(reference.bodies.map(\.section) == Array(0...13)+[19],"exact section identities")
        require(reference.bodies.last!.cycle == -1 && reference.bodies.last!.translation.z>1605,"translated preceding section")
        require(reference.bodies.reduce(0){$0+$1.indices.count} == 373_791,"source face receipt")
        require(reference.bodies.reduce(0){$0+$1.vertices.count} == 107_714,"source vertex receipt")
        require(reference.skylineIndices.count == 6912,"shared ridge indices")
        require(reference.skylineLayers.map(\.depth) == [Float(0.999997),Float(0.999996),Float(0.999995)],"Metal depth pins")
        require(reference.skylineCenter(station:0,layer:0) == .zero,"launch skyline centre")
        let middle = asset.route.samples[350], center = reference.skylineCenter(station:middle.s,layer:2)
        require(abs(center.x-Float(middle.x+sin(middle.s*0.00095)*14))<0.0001 && center.y == Float(middle.y) && center.z == Float(middle.z),"source ridge parallax")

        let road = try NativeRoadProfile(asset.route)
        var frames = 0, peak = 0, peakDraws = 0, previousVisible = false, partialTail = false
        var cornerChecks = 0, anyReduction = false, indicesSubmitted = 0
        for (frameNo,row) in asset.frames.enumerated() {
            let position = SIMD3<Float>(Float(row.x),Float(row.y),Float(row.z))
            let axes = NativeRendererMath.vehicleAxes(yaw:Float(row.yaw),road:road.attitude(at:row.s))
            for aspect in [Float(896)/414,Float(414)/896,2.4] {
                let camera = NativeRendererMath.chase(position:position,vehicle:axes,aspect:aspect)
                let frustum = CanyonFrustum(camera:camera)
                var faces = 0, draws = 0
                for body in reference.bodies {
                    let window = body.window
                    let trimmed = window.visibleIndices(in:frustum,translation:body.translation)
                    // Full linear leaf scan validates both coarse skips and
                    // first/last trimming, including invisible middle spans.
                    var first: Int?, last: Int?
                    for i in window.bounds.indices {
                        if frustum.visible(window.bounds[i],translation:body.translation) {
                            first = first ?? i; last = i
                        }
                    }
                    if let first, let last {
                        let expected = first*192..<min(window.indexCount,(last+1)*192)
                        require(trimmed == expected,"exact contiguous native index selection")
                    } else { require(trimmed == nil,"invisible section excluded") }
                    if let trimmed {
                        require(trimmed.lowerBound%3 == 0 && trimmed.count%3 == 0 && trimmed.upperBound<=body.indices.count,"bounded original triangles")
                        require((body.indices.offset+trimmed.lowerBound*2)%4 == 0,"Metal local index byte alignment")
                        if body.cycle == -1 { previousVisible=true }
                        if trimmed.upperBound == window.indexCount && window.indexCount%192 != 0 { partialTail=true }
                        anyReduction = anyReduction || trimmed.count<body.indices.count
                        faces+=trimmed.count/3; draws+=1
                    }
                    // Independent 8-corner control on every 30th real pose, all
                    // sections and all three camera apertures. The corner
                    // oracle uses the slightly smaller original .035m guard,
                    // so the native .036m guard must never lose a window.
                    if frameNo % 30 == 0 {
                        for i in window.bounds.indices {
                            let b = window.bounds[i]
                            if cornerVisible(b,body.translation,camera) {
                                require(frustum.visible(b,translation:body.translation),"corner oracle visibility contained")
                                require(trimmed?.contains(i*192) == true,"no lost corner-visible window")
                            }
                            cornerChecks+=1
                        }
                    }
                }
                require(faces>0 && faces<124_597 && draws<=15,"nonempty bounded native surroundings")
                peak=max(peak,faces); peakDraws=max(peakDraws,draws); frames+=1; indicesSubmitted+=faces*3
            }
        }
        require(previousVisible && partialTail && anyReduction,"translated launch section, short final block and actual trimming all exercised")
        print("Canyon vehicle=\(asset.vehicle.id) projections=\(frames) windowsCornerChecked=\(cornerChecks) peakBodyTriangles=\(peak) peakBodyDraws=\(peakDraws) totalIndices=\(indicesSubmitted)")

        var altered = binary
        altered[altered.count-1] ^= 1
        reject { _ = try CanyonSceneryData.decode(manifest:manifest,binary:altered,asset:asset) }
        reject { _ = try CanyonSceneryData.decode(manifest:manifest,binary:Data(binary.dropLast()),asset:asset) }
        var alteredManifest = manifest; alteredManifest.append(32)
        reject { _ = try CanyonSceneryData.decode(manifest:alteredManifest,binary:binary,asset:asset) }
        let wrongRevision = try alteredAsset(raw){$0["sourceRevision"] = String(repeating:"a",count:40)}
        reject { _ = try CanyonSceneryData.decode(manifest:manifest,binary:binary,asset:wrongRevision) }
        let wrongRouteSamples = try alteredAsset(raw){ j in
            var r=j["route"] as! [String:Any], samples=r["samples"] as! [[String:Any]]
            samples[15]["x"]=(samples[15]["x"] as! Double)+0.01; r["samples"]=samples; j["route"]=r
        }
        reject { _ = try CanyonSceneryData.decode(manifest:manifest,binary:binary,asset:wrongRouteSamples) }
        let wrongScope = try alteredAsset(raw){ j in
            var f=j["frames"] as! [[String:Any]]; f[f.count-1]["s"]=1100.1; j["frames"]=f
        }
        reject { _ = try CanyonSceneryData.decode(manifest:manifest,binary:binary,asset:wrongScope) }
    }

    static func main() throws {
        let args=CommandLine.arguments
        require(args.count==4,"scenery folder and two explicit replay files")
        require(MemoryLayout<CanyonSceneryUniforms>.stride == 128,"Swift/Metal uniform stride")
        let root=URL(fileURLWithPath:args[1],isDirectory:true)
        let m=try Data(contentsOf:root.appendingPathComponent("CanyonScenery.json")), b=try Data(contentsOf:root.appendingPathComponent("CanyonScenery.bin"))
        require(b.count==3_563_984,"immutable packed byte size")
        let impossible=CanyonPackedSpan(offset:Int.max,byteLength:24,count:Int.max,stride:24,sha256:"")
        reject { _ = try impossible.validatedEnd(stride:24,maximumCount:65536,limit:b.count) }
        reject { _ = try CanyonPackedSpan(offset:16,byteLength:48,count:2,stride:24,sha256:"").validatedEnd(stride:2,maximumCount:65536,limit:b.count) }
        reject { _ = try CanyonBodyWindow(bounds:[],indexCount:Int.max) }
        for path in args.dropFirst(2) {
            let raw=try Data(contentsOf:URL(fileURLWithPath:path)), asset=try SliceAsset.decode(data:raw)
            try check(asset:asset,raw:raw,manifest:m,binary:b)
        }
        print("NATIVE_CANYON_HOST_CHECKS_PASS")
    }
}
