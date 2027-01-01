import Foundation
import CryptoKit
import simd

// Deliberately separate schema: no mutation to the v1 replay loader, no
// implicit promotion/fallback and no duplicate actual vertex/shader layout.
private func canyonFullSHA(_ data: Data) -> String {
    SHA256.hash(data:data).map { String(format:"%02x",$0) }.joined()
}

private struct CanyonFullManifest: Decodable {
    struct Route: Decodable {
        let id: String
        let index, layout, direction: Int
        let length, halfWidth, sectionsMetres: Double
        let lapTranslation: [Double]
    }
    struct Binary: Decodable {
        let filename, magic, byteOrder, sha256: String
        let headerBytes, byteLength: Int
    }
    struct Layouts: Decodable { let windowIndexStride, haloWindowPointStride: Int }
    struct PriorQualified: Decodable {
        let manifestSHA256, binarySHA256: String
        let uniqueSections, bodyTriangles, binaryBytes: Int
    }
    struct Placement: Decodable {
        let uniqueSections, sourceSectionMetres: Int
        let nearestCycle, translation: String
        let rangeMetres, bodyGuardMetres, windowPadMetres, maximumBodyAABBReachFromCenter, halfLapMetres, arithmeticSafetyMetres: Double
        let provenUnique: Bool
    }
    struct Bounds: Decodable {
        let min, max: [Float]
        func value() throws -> CanyonBounds {
            guard min.count == 3, max.count == 3 else { throw CanyonSceneryError.invalid("bound dimensions") }
            let b = CanyonBounds(min: SIMD3(min[0],min[1],min[2]), max: SIMD3(max[0],max[1],max[2]))
            guard b.valid else { throw CanyonSceneryError.invalid("bound values") }
            return b
        }
    }
    struct Body: Decodable { let vertices, indices, windows: CanyonPackedSpan; let bounds: Bounds }
    struct Halos: Decodable { let points, windows: CanyonPackedSpan; let bounds: Bounds }
    struct Section: Decodable {
        let index, first, end: Int
        let center: [Double]
        let maxBodyAABBReachFromCenter: Double
        let body: Body; let halos: Halos
    }
    struct Layer: Decodable { let layer: Int; let vertices: CanyonPackedSpan; let sourceClipDepthGL: Double }
    struct Skyline: Decodable {
        let columns, rowsPerColumn, sourceIndexCount, indexCount: Int
        let indices: CanyonPackedSpan
        let layers: [Layer]
    }
    struct Totals: Decodable {
        let uniqueSections, bodyVertices, bodyIndices, bodyTriangles, haloPoints: Int
        let windowBytes, packedBodyVertexBytes, bodyIndexBytes, packedHaloBytes, skylineVertices, skylineTriangles, binaryBytes: Int
    }
    let schemaVersion: Int
    let sourceRevision, sourceTree, threeRevision: String
    let route: Route; let binary: Binary; let layouts: Layouts; let priorQualified: PriorQualified; let placement: Placement
    let sections: [Section]; let skyline: Skyline; let totals: Totals
}

// Only a validated full-scene camera/station pair is accepted by the draw
// path. This value does not carry any physics authority or trigger a clock.
struct CanyonFullSceneView {
    let camera: NativeRendererMath.Camera
    let station: Double
    let drawableHeight: Int
    fileprivate let center: SIMD3<Double>
    fileprivate let cycleBits: UInt64
    fileprivate init(camera: NativeRendererMath.Camera,station: Double,drawableHeight: Int,center: SIMD3<Double>,cycleBits: UInt64) {
        self.camera=camera;self.station=station;self.drawableHeight=drawableHeight;self.center=center;self.cycleBits=cycleBits
    }
    // Twenty values {−1,0,+1} fit in one 40-bit payload; no frame array.
    func cycle(section: Int) -> Int {
        precondition((0..<20).contains(section))
        return Int((cycleBits>>UInt64(section*2))&3)-1
    }
}
struct CanyonFullSceneryData {
    static let sourceRevision = "2bb35b1ea71b80acae63d5effbf8e616adc08274"
    static let manifestSHA = "bb9dc9caf2d1c0a3d2162087b43455f09cd311ce2a090f0949e74440127a5995"
    static let payloadSHA = "855827d88c2023507861e1e057604262b964932662d3e819b04f54cbe2e12177"
    static let payloadBytes = 4_902_740
    static let range: Float = 335
    struct Body {
        let section: Int
        let center: SIMD3<Double>
        let maximumReach: Double
        let vertices, indices: CanyonPackedSpan
        let window: CanyonBodyWindow
    }
    struct SkylineLayer {
        let layer: Int
        let vertices: CanyonPackedSpan
        let depth: Float
    }
    let bodies: [Body]
    let skylineLayers: [SkylineLayer]
    let skylineIndices: CanyonPackedSpan
    let lap: SIMD3<Double>
    private let period: Double
    private let routeSamples: [RouteSample]

    // Exported centreline samples are rounded to six decimal places by the
    // source capture. Hash the six signed micro-units per row in little endian
    // rather than JSON spelling/last-ULP differences across decoders.
    private static func exactSampleDigest(_ rows: [RouteSample]) -> String {
        var canonical = Data()
        canonical.reserveCapacity(rows.count*48)
        for row in rows {
            for lane in [row.s,row.x,row.y,row.z,row.heading,row.bank] {
                var word = Int64((lane*1_000_000).rounded()).littleEndian
                withUnsafeBytes(of:&word) { canonical.append(contentsOf:$0) }
            }
        }
        return canyonFullSHA(canonical)
    }

    static func decode(manifest: Data,binary: Data,asset: SliceAsset) throws -> CanyonFullSceneryData {
        guard manifest.startIndex==0,binary.startIndex==0,!manifest.isEmpty,manifest.count<=64*1024,
              canyonFullSHA(manifest)==manifestSHA,binary.count==payloadBytes,canyonFullSHA(binary)==payloadSHA else {
            throw CanyonSceneryError.invalid("full v2 resource hash or size")
        }
        let m=try JSONDecoder().decode(CanyonFullManifest.self,from:manifest), route=asset.route
        guard m.schemaVersion==2,m.sourceRevision==sourceRevision,asset.sourceRevision==sourceRevision,
              m.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf",m.threeRevision=="187",
              m.binary.filename=="CanyonFullScenery.bin",m.binary.magic=="HWCANYN2",m.binary.byteOrder=="little-endian",
              m.binary.headerBytes==16,m.binary.byteLength==payloadBytes,m.binary.sha256==payloadSHA,
              m.priorQualified.manifestSHA256==CanyonSceneryData.manifestSHA,
              m.priorQualified.binarySHA256==CanyonSceneryData.payloadSHA,m.priorQualified.uniqueSections==15,
              m.priorQualified.bodyTriangles==124_597,m.priorQualified.binaryBytes==CanyonSceneryData.payloadBytes,
              m.route.id=="canyon",m.route.index==0,m.route.layout==1,m.route.direction==1,m.route.length==2400,
              m.route.halfWidth==6.4,m.route.sectionsMetres==120,m.route.lapTranslation.count==3,
              abs(m.route.lapTranslation[0]-67.41869679390788)<1e-9,
              abs(m.route.lapTranslation[1]+139.20000000000002)<1e-9,
              abs(m.route.lapTranslation[2]+1605.7059679560136)<1e-9,
              route.id==m.route.id,route.index==m.route.index,route.layout==m.route.layout,
              route.direction==m.route.direction,route.length==m.route.length,route.halfWidth==m.route.halfWidth,
              route.samples.count==1201, exactSampleDigest(route.samples)=="bce965f3b4ab23e1fc52c2cdd76bc290c09f78c820e3d5c285bea9d86e5af144",
              m.layouts.windowIndexStride==CanyonBodyWindow.indexStride,m.layouts.haloWindowPointStride==8 else {
            throw CanyonSceneryError.invalid("full v2 source or route contract")
        }
        let p=m.placement
        guard p.uniqueSections==20,p.sourceSectionMetres==120,p.rangeMetres==335,p.bodyGuardMetres==335.1,
              p.windowPadMetres==0.036,p.arithmeticSafetyMetres==1,p.provenUnique,
              Float(p.bodyGuardMetres)==CanyonFrustum.radius,Float(p.windowPadMetres)==CanyonFrustum.pad,
              p.nearestCycle=="floor(dot(eye-worldCenter,lapTranslation)/dot(lapTranslation,lapTranslation)+0.5)",
              m.sections.map(\.index)==Array(0..<20),m.skyline.columns==288,m.skyline.rowsPerColumn==5,
              m.skyline.sourceIndexCount==13_824,m.skyline.indexCount==6912,m.skyline.layers.map(\.layer)==[0,1,2],
              m.skyline.indices.count==6912 else {
            throw CanyonSceneryError.invalid("full v2 section or placement contract")
        }
        // The descriptor list follows the pinned source packing order. Still
        // reject overlapping/unaligned ranges, non-zero pad and invalid hashes
        // (including currently unrendered halo records) before upload.
        var spans: [(CanyonPackedSpan, Int, Int)] = []
        for s in m.sections {
            spans.append((s.body.vertices,24,65_536)); spans.append((s.body.indices,2,100_000))
            spans.append((s.body.windows,24,600)); spans.append((s.halos.points,28,4096)); spans.append((s.halos.windows,24,512))
        }
        spans.append((m.skyline.indices,2,6912))
        spans.append(contentsOf:m.skyline.layers.map { ($0.vertices,24,1445) })
        var end = 16
        for (span,stride,max) in spans {
            let nextEnd = try span.validatedEnd(stride:stride,maximumCount:max,limit:binary.count)
            guard span.offset >= end, binary[end..<span.offset].allSatisfy({$0==0}),
                  canyonFullSHA(binary[span.offset..<nextEnd]) == span.sha256 else {
                throw CanyonSceneryError.invalid("descriptor ordering, padding or hash")
            }
            end = nextEnd
        }
        guard end == binary.count else { throw CanyonSceneryError.invalid("unaccounted payload bytes") }
        let lap = SIMD3<Double>(m.route.lapTranslation[0],m.route.lapTranslation[1],m.route.lapTranslation[2])
        let halfLap=simd_length(lap)/2
        guard abs(halfLap-m.placement.halfLapMetres)<1e-8 else { throw CanyonSceneryError.invalid("full lap length") }
        return try binary.withUnsafeBytes { (bytes: UnsafeRawBufferPointer) in
            func u16(_ i: Int) -> Int { Int(bytes[i]) | (Int(bytes[i+1])<<8) }
            func u32(_ i: Int) -> UInt32 {
                UInt32(bytes[i]) | UInt32(bytes[i+1])<<8 | UInt32(bytes[i+2])<<16 | UInt32(bytes[i+3])<<24
            }
            func f32(_ i: Int) -> Float { Float(bitPattern:u32(i)) }
            func v3(_ i: Int) -> SIMD3<Float> { SIMD3(f32(i),f32(i+4),f32(i+8)) }
            func windows(_ span: CanyonPackedSpan) throws -> [CanyonBounds] {
                try (0..<span.count).map { i in
                    let p = span.offset+i*24
                    let b = CanyonBounds(min:v3(p),max:v3(p+12))
                    guard b.valid else { throw CanyonSceneryError.invalid("non-finite window") }
                    return b
                }
            }
            guard Array(bytes[0..<8]) == Array("HWCANYN2".utf8), u32(8) == 2,
                  Int(u32(12)) == binary.count else { throw CanyonSceneryError.invalid("payload header") }
            var bodies: [Body] = []
            bodies.reserveCapacity(20)
            var maximumReach: Double = 0
            var vertexTotal = 0, indexTotal = 0, haloTotal = 0, windowBytes = 0, skyVertexTotal = 0
            for i in m.sections.indices {
                let s = m.sections[i], body = s.body
                guard s.first == s.index*120, s.end == s.first+120, body.indices.count%3 == 0,
                      s.halos.windows.count == (s.halos.points.count+7)/8 else { throw CanyonSceneryError.invalid("section descriptors") }
                let sourceBounds = try body.bounds.value(), haloBounds = try s.halos.bounds.value()
                guard s.center.count==3, s.center.allSatisfy({$0.isFinite && abs($0)<10_000}) else {
                    throw CanyonSceneryError.invalid("full section centre")
                }
                let center=SIMD3<Double>(s.center[0],s.center[1],s.center[2]), sample=route.samples[s.index*60+30]
                let referenceCenter=SIMD3<Double>(sample.x,sample.y,sample.z)
                guard simd_length(center-referenceCenter)<0.000002 else {
                    throw CanyonSceneryError.invalid("full section centre source coordinate")
                }
                let low=SIMD3<Double>(Double(sourceBounds.min.x),Double(sourceBounds.min.y),Double(sourceBounds.min.z))
                let high=SIMD3<Double>(Double(sourceBounds.max.x),Double(sourceBounds.max.y),Double(sourceBounds.max.z))
                let dl=center-low,dh=center-high
                let reach=simd_length(SIMD3(Swift.max(abs(dl.x),abs(dh.x)),Swift.max(abs(dl.y),abs(dh.y)),Swift.max(abs(dl.z),abs(dh.z))))
                guard abs(reach-s.maxBodyAABBReachFromCenter)<1e-8,
                      reach+Double(CanyonFrustum.radius)+m.placement.arithmeticSafetyMetres<halfLap else {
                    throw CanyonSceneryError.invalid("full nearest-cycle body uniqueness")
                }
                maximumReach=Swift.max(reach,maximumReach)
                let b = try windows(body.windows), h = try windows(s.halos.windows)
                let window = try CanyonBodyWindow(bounds:b,indexCount:body.indices.count)
                // Validate every packed vertex and referenced corner while
                // CPU bytes are present; no vertex/color expansion is retained.
                for j in 0..<body.vertices.count {
                    let p = body.vertices.offset+j*24, c = v3(p+12)
                    guard sourceBounds.contains(v3(p)), c.x.isFinite, c.y.isFinite, c.z.isFinite else {
                        throw CanyonSceneryError.invalid("body vertex")
                    }
                }
                for j in 0..<body.indices.count {
                    let vertex = u16(body.indices.offset+j*2)
                    guard vertex < body.vertices.count,
                          b[j/CanyonBodyWindow.indexStride].contains(v3(body.vertices.offset+vertex*24)) else {
                        throw CanyonSceneryError.invalid("body index or window")
                    }
                }
                for j in 0..<s.halos.points.count {
                    let p = s.halos.points.offset+j*28, v = v3(p), c = v3(p+16), extent = f32(p+12)
                    guard haloBounds.contains(v), h[j/8].contains(v), extent.isFinite && extent >= 0,
                          c.x.isFinite && c.y.isFinite && c.z.isFinite else { throw CanyonSceneryError.invalid("halo record") }
                }
                bodies.append(Body(section:s.index,center:center,maximumReach:reach,
                                   vertices:body.vertices,indices:body.indices,window:window))
                vertexTotal += body.vertices.count; indexTotal += body.indices.count; haloTotal += s.halos.points.count
                windowBytes += body.windows.byteLength+s.halos.windows.byteLength
            }
            var layers: [SkylineLayer] = []
            for layer in m.skyline.layers {
                let expectedDepth = 0.999994-Double(layer.layer)*0.000002
                guard layer.vertices.count == 1445, abs(layer.sourceClipDepthGL-expectedDepth)<1e-12 else {
                    throw CanyonSceneryError.invalid("skyline layer geometry/depth")
                }
                for j in 0..<layer.vertices.count {
                    let p = layer.vertices.offset+j*24
                    for lane in 0..<6 where !f32(p+lane*4).isFinite { throw CanyonSceneryError.invalid("skyline vertex") }
                }
                layers.append(SkylineLayer(layer:layer.layer,vertices:layer.vertices,depth:Float((1+expectedDepth)/2)))
                skyVertexTotal += layer.vertices.count
            }
            for j in 0..<m.skyline.indices.count where u16(m.skyline.indices.offset+j*2)>=1445 {
                throw CanyonSceneryError.invalid("skyline index")
            }
            let t = m.totals
            guard vertexTotal == 149_547, indexTotal == 519_168, haloTotal == 2969,
                  windowBytes == 74_232, skyVertexTotal == 4335,
                  abs(maximumReach-m.placement.maximumBodyAABBReachFromCenter)<1e-8,
                  t.uniqueSections == bodies.count, bodies.count==20,
                  t.bodyVertices == vertexTotal, t.bodyIndices == indexTotal, t.bodyTriangles == indexTotal/3,
                  t.haloPoints == haloTotal, t.windowBytes == windowBytes, t.packedBodyVertexBytes == vertexTotal*24,
                  t.bodyIndexBytes == indexTotal*2, t.packedHaloBytes == haloTotal*28,
                  t.skylineVertices == skyVertexTotal, t.skylineTriangles == m.skyline.indexCount*layers.count/3,
                  t.binaryBytes == binary.count else { throw CanyonSceneryError.invalid("geometry totals") }
            return CanyonFullSceneryData(bodies:bodies,skylineLayers:layers,skylineIndices:m.skyline.indices,lap:lap,period:simd_length_squared(lap),routeSamples:route.samples)
        }
    }

    // Source nearest translated lap. Compute in Double with authored
    // original midpoint/lap, exactly Math.round ties toward +Infinity.
    // Validated chase eye/station bounds limit cycles to -1,0,+1. Decline
    // an invalid internal request rather than construct an arbitrary index.
    func nearestCycle(body: Body,eye: SIMD3<Float>) -> Int? {
        let v=SIMD3<Double>(Double(eye.x),Double(eye.y),Double(eye.z))
        guard v.x.isFinite,v.y.isFinite,v.z.isFinite,abs(v.x)<10_000,abs(v.y)<10_000,abs(v.z)<10_000 else { return nil }
        let q=simd_dot(v-body.center,lap)/period, rounded=floor(q+0.5)
        guard rounded.isFinite,(-1.0...1.0).contains(rounded) else { return nil }
        return Int(rounded)
    }
    func translation(cycle: Int) -> SIMD3<Float> {
        precondition((-1...1).contains(cycle))
        let v=lap*Double(cycle)
        return SIMD3(Float(v.x),Float(v.y),Float(v.z))
    }
    func selection(body: Body,frustum: CanyonFrustum) -> (cycle: Int,translation: SIMD3<Float>,range: Range<Int>)? {
        guard let cycle=nearestCycle(body:body,eye:frustum.eye) else { return nil }
        let t=translation(cycle:cycle)
        guard let range=body.window.visibleIndices(in:frustum,translation:t) else { return nil }
        return (cycle,t,range)
    }
    func selection(body: Body,frustum: CanyonFrustum,frame: CanyonFullSceneView) -> (translation: SIMD3<Float>,range: Range<Int>)? {
        let t=translation(cycle:frame.cycle(section:body.section))
        guard let range=body.window.visibleIndices(in:frustum,translation:t) else { return nil }
        return (t,range)
    }
    private func centerline(station s: Double) -> SIMD3<Double> {
        // Presentation-only background anchor from the already-qualified 2m
        // reference route. No interpolation of live physical pose/state.
        var lo=0, hi=routeSamples.count-1
        while hi-lo>1 { let mid=(lo+hi)/2;if routeSamples[mid].s<=s {lo=mid}else{hi=mid} }
        let a=routeSamples[lo], b=routeSamples[hi], f=(s-a.s)/(b.s-a.s)
        return SIMD3(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,a.z+(b.z-a.z)*f)
    }
    static let scopeStations = 0.0...2400.0
    func prepare(camera: NativeRendererMath.Camera,station: Double,drawableHeight: Int) throws -> CanyonFullSceneView {
        func valid3(_ v: SIMD3<Float>) -> Bool { v.x.isFinite&&v.y.isFinite&&v.z.isFinite }
        func valid4(_ v: SIMD4<Float>) -> Bool { v.x.isFinite&&v.y.isFinite&&v.z.isFinite&&v.w.isFinite }
        let c=camera.viewProjection.columns, aspect=camera.halfTan.x/camera.halfTan.y
        // Only the admitted 68-degree chase and 0..2400m route are qualified
        // with the companion three-lap ribbon. The 20m absolute eye envelope
        // is conservative for grounded lateral<=6.4m plus chase mount; for
        // a different camera/route refuse explicitly rather than crop art.
        guard Self.scopeStations.contains(station),drawableHeight>0,drawableHeight<=16_384,
              valid3(camera.eye),valid3(camera.axes.right),valid3(camera.axes.up),valid3(camera.axes.forward),
              valid4(c.0),valid4(c.1),valid4(c.2),valid4(c.3),
              abs(camera.halfTan.y-tan(Float(34*Double.pi/180)))<0.00001,
              (0.4...2.4).contains(aspect) else { throw CanyonSceneryError.invalid("full v2 unqualified view") }
        let center=centerline(station:station), eye=SIMD3(Double(camera.eye.x),Double(camera.eye.y),Double(camera.eye.z))
        guard simd_length(eye-center)<=20 else { throw CanyonSceneryError.invalid("full v2 camera outside route corridor") }
        let axes=camera.axes
        // Check the actual projection and fixed camera depth contract, not
        // merely its claimed aspect. The valid caller uses the same native
        // matrix constructors, so this is a deterministic exact comparison.
        let expected=NativeRendererMath.projection(halfTan:camera.halfTan,near:0.1,far:720) * NativeRendererMath.view(eye:camera.eye,axes:axes)
        let e=expected.columns
        guard c.0==e.0,c.1==e.1,c.2==e.2,c.3==e.3,
              abs(simd_length_squared(axes.right)-1)<0.0001,abs(simd_length_squared(axes.up)-1)<0.0001,
              abs(simd_length_squared(axes.forward)-1)<0.0001,simd_length(simd_cross(axes.right,axes.forward)-axes.up)<0.0001 else {
            throw CanyonSceneryError.invalid("full v2 camera matrix or axes")
        }
        // Precompute each exact nearest cycle once into 40 bits, before any
        // encoder changes. The draw path does not redo or allocate geometry.
        var cycleBits: UInt64=0
        for body in bodies {
            guard let cycle=nearestCycle(body:body,eye:camera.eye) else { throw CanyonSceneryError.invalid("full v2 cycle out of scope") }
            cycleBits |= UInt64(cycle+1)<<UInt64(body.section*2)
        }
        return CanyonFullSceneView(camera:camera,station:station,drawableHeight:drawableHeight,center:center,cycleBits:cycleBits)
    }
    func skylineCenter(frame: CanyonFullSceneView,layer: Int) -> SIMD3<Float> {
        let c=frame.center
        return SIMD3(Float(c.x+sin(frame.station*0.00095)*Double(layer)*7),Float(c.y),Float(c.z))
    }
}
