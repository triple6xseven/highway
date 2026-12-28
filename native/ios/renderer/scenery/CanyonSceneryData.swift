import Foundation
import CryptoKit
import simd

// This single source-backed prototype does not accept replacement scenery or
// paths from a manifest. Both bundled resources are pinned independently.
enum CanyonSceneryError: LocalizedError {
    case invalid(String)
    var errorDescription: String? {
        switch self { case .invalid(let field): return "Native Canyon scenery is unavailable: \(field)." }
    }
}

struct CanyonPackedSpan: Decodable, Equatable {
    let offset, byteLength, count, stride: Int
    let sha256: String

    func validatedEnd(stride expectedStride: Int, maximumCount: Int, limit: Int) throws -> Int {
        // Bound before multiplication/addition, even if a future manifest is bad.
        guard offset >= 16, offset % 4 == 0, offset <= limit,
              stride == expectedStride, stride > 0, count > 0, count <= maximumCount,
              count <= (limit-offset)/stride, byteLength == count*stride else {
            throw CanyonSceneryError.invalid("packed descriptor extent")
        }
        return offset + byteLength
    }
}

struct CanyonBounds {
    let min, max: SIMD3<Float>
    var valid: Bool {
        min.x.isFinite && min.y.isFinite && min.z.isFinite &&
        max.x.isFinite && max.y.isFinite && max.z.isFinite &&
        min.x <= max.x && min.y <= max.y && min.z <= max.z
    }
    func union(_ b: CanyonBounds) -> CanyonBounds {
        CanyonBounds(min: simd_min(min,b.min), max: simd_max(max,b.max))
    }
    func contains(_ point: SIMD3<Float>) -> Bool {
        point.x >= min.x && point.x <= max.x && point.y >= min.y && point.y <= max.y && point.z >= min.z && point.z <= max.z
    }
    func translated(_ offset: SIMD3<Float>, pad: Float) -> CanyonBounds {
        CanyonBounds(min: min+offset-SIMD3(repeating: pad), max: max+offset+SIMD3(repeating: pad))
    }
}

// A world AABB can be excluded only if entirely outside one clip plane or
// outside the shader's radial visibility. This retains source .035 m margin
// plus 1 mm Float32 cancellation guard at the 2.4-km translated lap seam.
struct CanyonFrustum {
    static let pad: Float = 0.036
    static let radius: Float = 335.1
    let eye: SIMD3<Float>
    private let left, right, bottom, top, near, far: SIMD4<Float>

    init(camera: NativeRendererMath.Camera) {
        eye = camera.eye
        let c = camera.viewProjection.columns
        let x = SIMD4(c.0.x,c.1.x,c.2.x,c.3.x)
        let y = SIMD4(c.0.y,c.1.y,c.2.y,c.3.y)
        let z = SIMD4(c.0.z,c.1.z,c.2.z,c.3.z)
        let w = SIMD4(c.0.w,c.1.w,c.2.w,c.3.w)
        left = w+x; right = w-x; bottom = w+y; top = w-y
        // Metal clip z lies in [0,w]. The web GL near plane was z+w.
        near = z; far = w-z
    }

    private func intersects(_ b: CanyonBounds, _ plane: SIMD4<Float>) -> Bool {
        let p = SIMD4(plane.x >= 0 ? b.max.x : b.min.x,
                      plane.y >= 0 ? b.max.y : b.min.y,
                      plane.z >= 0 ? b.max.z : b.min.z, 1)
        return simd_dot(plane,p) >= 0
    }

    func visible(_ local: CanyonBounds, translation: SIMD3<Float>) -> Bool {
        let b = local.translated(translation, pad: Self.pad)
        let delta = simd_max(SIMD3<Float>.zero,simd_max(b.min-eye,eye-b.max))
        guard simd_length_squared(delta) <= Self.radius*Self.radius else { return false }
        return intersects(b,left) && intersects(b,right) && intersects(b,bottom) && intersects(b,top) && intersects(b,near) && intersects(b,far)
    }
}

struct CanyonBodyWindow {
    static let indexStride = 192
    static let groupStride = 8
    let bounds, coarse: [CanyonBounds]
    let envelope: CanyonBounds
    let indexCount: Int

    init(bounds: [CanyonBounds], indexCount: Int) throws {
        guard indexCount > 0, indexCount <= 100_000, indexCount % 3 == 0, !bounds.isEmpty,
              bounds.count == (indexCount+Self.indexStride-1)/Self.indexStride,
              bounds.allSatisfy({ $0.valid }) else { throw CanyonSceneryError.invalid("body windows") }
        self.bounds = bounds; self.indexCount = indexCount
        var groups: [CanyonBounds] = []
        groups.reserveCapacity((bounds.count+Self.groupStride-1)/Self.groupStride)
        var all = bounds[0]
        for start in stride(from: 0, to: bounds.count, by: Self.groupStride) {
            var group = bounds[start]
            for i in start+1..<Swift.min(bounds.count,start+Self.groupStride) { group = group.union(bounds[i]) }
            groups.append(group); all = all.union(group)
        }
        coarse = groups; envelope = all
    }

    // Same contiguous original-index prefix/suffix trimming as draw-window.js.
    // Invisible middle groups stay submitted; no transient indices, sorting,
    // transformed meshes or heap allocation in the frame path.
    func visibleIndices(in f: CanyonFrustum, translation t: SIMD3<Float>) -> Range<Int>? {
        guard f.visible(envelope,translation:t) else { return nil }
        var first = 0, last = bounds.count-1
        while first <= last && !f.visible(bounds[first],translation:t) {
            let group = first/Self.groupStride
            if !f.visible(coarse[group],translation:t) { first = Swift.min(bounds.count,(group+1)*Self.groupStride) }
            else { first += 1 }
        }
        guard first <= last else { return nil }
        while last > first && !f.visible(bounds[last],translation:t) {
            let group = last/Self.groupStride, start = group*Self.groupStride
            if start > first && !f.visible(coarse[group],translation:t) { last = start-1 }
            else { last -= 1 }
        }
        return first*Self.indexStride..<Swift.min(indexCount,(last+1)*Self.indexStride)
    }
}

private struct CanyonManifest: Decodable {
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
    struct Placement: Decodable { let section, cycle: Int }
    struct Coverage: Decodable {
        let driveIntervalMetres: [Double]
        let originalBodyRangeMetres, bodyGuardMetres: Double
        let placements: [Placement]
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
    struct Section: Decodable { let index, first, end: Int; let body: Body; let halos: Halos }
    struct Layer: Decodable { let layer: Int; let vertices: CanyonPackedSpan; let sourceClipDepthGL: Double }
    struct Skyline: Decodable {
        let columns, rowsPerColumn, sourceIndexCount, indexCount: Int
        let indices: CanyonPackedSpan
        let layers: [Layer]
    }
    struct Totals: Decodable {
        let uniqueSections, sectionPlacements, bodyVertices, bodyIndices, bodyTriangles, haloPoints: Int
        let windowBytes, packedBodyVertexBytes, bodyIndexBytes, packedHaloBytes, skylineVertices, skylineTriangles, binaryBytes: Int
    }
    let schemaVersion: Int
    let sourceRevision, sourceTree, threeRevision: String
    let route: Route; let binary: Binary; let layouts: Layouts; let coverage: Coverage
    let sections: [Section]; let skyline: Skyline; let totals: Totals
}

private func canyonSHA(_ data: Data) -> String {
    SHA256.hash(data:data).map { String(format:"%02x",$0) }.joined()
}

struct CanyonSceneryData {
    static let sourceRevision = "2bb35b1ea71b80acae63d5effbf8e616adc08274"
    static let manifestSHA = "68c075f2c79731f528944e39305dd5719b9ad100c8354d50ff1b42f0c2aa5985"
    static let payloadSHA = "d6fb8e7172e780795bb43165fc738319b932ce77a5fea9ffb0d94077856d7587"
    static let payloadBytes = 3_563_984
    static let range: Float = 335
    struct Body {
        let section, cycle: Int
        let translation: SIMD3<Float>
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
    private let routeSamples: [RouteSample]

    static func localResource(name: String, suffix: String, maximum: Int) throws -> Data {
        guard let url = Bundle.main.url(forResource:name,withExtension:suffix), url.isFileURL,
              let size = try url.resourceValues(forKeys:[.fileSizeKey]).fileSize,
              size > 0, size <= maximum else { throw CanyonSceneryError.invalid("missing or oversized \(name).\(suffix)") }
        return try Data(contentsOf:url,options:.mappedIfSafe)
    }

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
        return canyonSHA(canonical)
    }

    static func decode(manifest: Data, binary: Data, asset: SliceAsset) throws -> CanyonSceneryData {
        guard manifest.startIndex == 0, binary.startIndex == 0, !manifest.isEmpty, manifest.count <= 64*1024,
              canyonSHA(manifest) == manifestSHA,
              binary.count == payloadBytes, canyonSHA(binary) == payloadSHA else {
            throw CanyonSceneryError.invalid("resource hash or size")
        }
        let m = try JSONDecoder().decode(CanyonManifest.self,from:manifest)
        let route = asset.route
        guard m.schemaVersion == 1, m.sourceRevision == sourceRevision, asset.sourceRevision == sourceRevision,
              m.sourceTree == "bdbde5d7dbbece7035d350a02891de8e59e17daf", m.threeRevision == "187",
              m.binary.filename == "CanyonScenery.bin", m.binary.magic == "HWCANYN1",
              m.binary.byteOrder == "little-endian", m.binary.headerBytes == 16,
              m.binary.byteLength == payloadBytes, m.binary.sha256 == payloadSHA,
              m.route.id == "canyon", m.route.index == 0, m.route.layout == 1, m.route.direction == 1,
              m.route.length == 2400, m.route.halfWidth == 6.4, m.route.sectionsMetres == 120,
              m.route.lapTranslation.count == 3, m.route.lapTranslation.allSatisfy({$0.isFinite && abs($0) < 10_000}),
              route.id == m.route.id, route.index == m.route.index, route.layout == m.route.layout,
              route.direction == m.route.direction, route.length == m.route.length, route.halfWidth == m.route.halfWidth,
              route.samples.count == 1201, asset.frames.allSatisfy({(0.0...1100.0).contains($0.s)}),
              exactSampleDigest(route.samples) == "bce965f3b4ab23e1fc52c2cdd76bc290c09f78c820e3d5c285bea9d86e5af144",
              m.coverage.driveIntervalMetres == [0,1100], m.coverage.originalBodyRangeMetres == Double(range),
              m.coverage.bodyGuardMetres == 335.1,
              m.layouts.windowIndexStride == CanyonBodyWindow.indexStride, m.layouts.haloWindowPointStride == 8 else {
            throw CanyonSceneryError.invalid("source route or prototype scope")
        }
        let expected = Array(0...13)+[19]
        guard m.sections.map(\.index) == expected, m.coverage.placements.map(\.section) == expected,
              m.coverage.placements.map(\.cycle) == Array(repeating:0,count:14)+[-1],
              m.skyline.columns == 288, m.skyline.rowsPerColumn == 5,
              m.skyline.sourceIndexCount == 13_824, m.skyline.indexCount == 6912,
              m.skyline.layers.map(\.layer) == [0,1,2], m.skyline.indices.count == 6912 else {
            throw CanyonSceneryError.invalid("section or skyline identity")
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
                  canyonSHA(binary.subdata(in:span.offset..<nextEnd)) == span.sha256 else {
                throw CanyonSceneryError.invalid("descriptor ordering, padding or hash")
            }
            end = nextEnd
        }
        guard end == binary.count else { throw CanyonSceneryError.invalid("unaccounted payload bytes") }
        let lap = SIMD3(Float(m.route.lapTranslation[0]),Float(m.route.lapTranslation[1]),Float(m.route.lapTranslation[2]))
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
            guard Array(bytes[0..<8]) == Array("HWCANYN1".utf8), u32(8) == 1,
                  Int(u32(12)) == binary.count else { throw CanyonSceneryError.invalid("payload header") }
            var bodies: [Body] = []
            var vertexTotal = 0, indexTotal = 0, haloTotal = 0, windowBytes = 0, skyVertexTotal = 0
            for i in m.sections.indices {
                let s = m.sections[i], placement = m.coverage.placements[i], body = s.body
                guard s.first == s.index*120, s.end == s.first+120, body.indices.count%3 == 0,
                      s.halos.windows.count == (s.halos.points.count+7)/8 else { throw CanyonSceneryError.invalid("section descriptors") }
                let sourceBounds = try body.bounds.value(), haloBounds = try s.halos.bounds.value()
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
                bodies.append(Body(section:s.index,cycle:placement.cycle,translation:lap*Float(placement.cycle),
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
            guard vertexTotal == 107_714, indexTotal == 373_791, haloTotal == 2139,
                  windowBytes == 53_472, skyVertexTotal == 4335,
                  t.uniqueSections == bodies.count, t.sectionPlacements == bodies.count,
                  t.bodyVertices == vertexTotal, t.bodyIndices == indexTotal, t.bodyTriangles == indexTotal/3,
                  t.haloPoints == haloTotal, t.windowBytes == windowBytes, t.packedBodyVertexBytes == vertexTotal*24,
                  t.bodyIndexBytes == indexTotal*2, t.packedHaloBytes == haloTotal*28,
                  t.skylineVertices == skyVertexTotal, t.skylineTriangles == m.skyline.indexCount*layers.count/3,
                  t.binaryBytes == binary.count else { throw CanyonSceneryError.invalid("geometry totals") }
            return CanyonSceneryData(bodies:bodies,skylineLayers:layers,skylineIndices:m.skyline.indices,routeSamples:route.samples)
        }
    }

    // Source pass sky tracks current centreline, not the lateral player or
    // camera. Invert the standalone route's frame rotation before placing it.
    func skylineCenter(station s: Double, layer: Int) -> SIMD3<Float> {
        let clamped = s.isFinite ? Swift.max(0,Swift.min(2400,s)) : 0
        var lo = 0, hi = routeSamples.count-1
        while hi-lo>1 {
            let mid = (lo+hi)/2
            if routeSamples[mid].s<=clamped { lo=mid } else { hi=mid }
        }
        let a=routeSamples[lo], b=routeSamples[hi], f=(clamped-a.s)/(b.s-a.s)
        return SIMD3(Float(a.x+(b.x-a.x)*f+sin(clamped*0.00095)*Double(layer)*7),
                     Float(a.y+(b.y-a.y)*f), Float(a.z+(b.z-a.z)*f))
    }
}
