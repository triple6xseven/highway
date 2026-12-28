import Foundation
import Metal
import simd

// Explicit float4 layout matches NativeShaders.metal. Buffers are immutable
// after setup, including all car indices and ribbon markings.
struct NativeVertex {
    var position: SIMD4<Float>
    var normal: SIMD4<Float>
    var color: SIMD4<Float>

    init(_ p: SIMD3<Float>, _ color: SIMD4<Float>) {
        position = NativeRendererMath.vector4(p, 1)
        normal = .zero
        self.color = color
    }
    var xyz: SIMD3<Float> { SIMD3(position.x, position.y, position.z) }
}

enum NativeRendererError: LocalizedError {
    case unavailable(String), invalidRoute, invalidVehicle, missingVehicle(String), allocation(String)

    var errorDescription: String? {
        switch self {
        case .unavailable(let description): return "Metal unavailable: \(description)"
        case .invalidRoute: return "The reference route geometry is invalid."
        case .invalidVehicle: return "The native vehicle reference is invalid or incompatible."
        case .missingVehicle(let name): return "\(name).json is missing from this native prototype."
        case .allocation(let label): return "Metal could not allocate \(label)."
        }
    }
}

struct NativeMesh {
    private let vertices: MTLBuffer
    private let indices: MTLBuffer
    let indexCount: Int

    init(device: MTLDevice, label: String, data: NativeMeshData) throws {
        guard !data.vertices.isEmpty, !data.indices.isEmpty,
              data.vertices.count <= 200_000, data.indices.count <= 600_000,
              data.indices.count % 3 == 0 else { throw NativeRendererError.allocation(label) }
        let v = data.vertices.withUnsafeBufferPointer { ptr -> MTLBuffer? in
            guard let base = ptr.baseAddress else { return nil }
            return device.makeBuffer(bytes: base,
                                     length: ptr.count * MemoryLayout<NativeVertex>.stride,
                                     options: .storageModeShared)
        }
        let i = data.indices.withUnsafeBufferPointer { ptr -> MTLBuffer? in
            guard let base = ptr.baseAddress else { return nil }
            return device.makeBuffer(bytes: base, length: ptr.count * MemoryLayout<UInt32>.stride,
                                     options: .storageModeShared)
        }
        guard let v, let i else { throw NativeRendererError.allocation(label) }
        v.label = "\(label) vertices"; i.label = "\(label) indices"
        vertices = v; indices = i; indexCount = data.indices.count
    }

    func draw(_ encoder: MTLRenderCommandEncoder) {
        encoder.setVertexBuffer(vertices, offset: 0, index: 0)
        encoder.drawIndexedPrimitives(type: .triangle, indexCount: indexCount,
                                      indexType: .uint32, indexBuffer: indices, indexBufferOffset: 0)
    }
}

struct NativeMeshData {
    var vertices: [NativeVertex] = []
    var indices: [UInt32] = []

    // Accumulate area-weighted normals once at load, never once per frame.
    // The exported mesh has CCW winding and distinct mirrored tyre islands.
    mutating func finishNormals() {
        for i in stride(from: 0, to: indices.count, by: 3) {
            let a = Int(indices[i]), b = Int(indices[i+1]), c = Int(indices[i+2])
            let normal = simd_cross(vertices[b].xyz - vertices[a].xyz,
                                    vertices[c].xyz - vertices[a].xyz)
            let value = NativeRendererMath.vector4(normal)
            vertices[a].normal += value; vertices[b].normal += value; vertices[c].normal += value
        }
        for i in vertices.indices {
            let n = vertices[i].normal
            let unit = NativeRendererMath.unit(SIMD3(n.x, n.y, n.z), fallback: SIMD3(0, 1, 0))
            vertices[i].normal = NativeRendererMath.vector4(unit)
        }
    }

    mutating func quad(_ a: SIMD3<Float>, _ b: SIMD3<Float>, _ c: SIMD3<Float>,
                       _ d: SIMD3<Float>, color: SIMD4<Float>) {
        let first = UInt32(vertices.count)
        vertices.append(NativeVertex(a, color)); vertices.append(NativeVertex(b, color))
        vertices.append(NativeVertex(c, color)); vertices.append(NativeVertex(d, color))
        indices.append(contentsOf: [first, first+1, first+2, first+1, first+3, first+2])
    }
}

struct NativeRoadProfile {
    struct Station {
        let s: Double
        let position: SIMD3<Float>
        let heading: Float
        let bank: Float

        func point(offset: Float, lift: Float) -> SIMD3<Float> {
            position + SIMD3(offset * cos(heading), offset * tan(bank) + lift, offset * sin(heading))
        }
    }
    let stations: [Station]
    let halfWidth: Float

    init(_ route: SliceRoute) throws {
        guard (2...4096).contains(route.samples.count), route.halfWidth.isFinite,
              (1...30).contains(route.halfWidth) else { throw NativeRendererError.invalidRoute }
        var converted: [Station] = []
        converted.reserveCapacity(route.samples.count)
        var last = -Double.infinity
        for row in route.samples {
            guard row.s.isFinite, row.s - last >= 0.01,
                  [row.x, row.y, row.z].allSatisfy({ $0.isFinite && abs($0) < 100_000 }),
                  row.heading.isFinite, abs(row.heading) < 16,
                  row.bank.isFinite, abs(row.bank) < 1 else { throw NativeRendererError.invalidRoute }
            converted.append(Station(s: row.s, position: SIMD3(Float(row.x), Float(row.y), Float(row.z)),
                                     heading: Float(row.heading), bank: Float(row.bank)))
            last = row.s
        }
        guard let first = converted.first, let end = converted.last,
              end.s - first.s >= 1, end.s - first.s <= 20_000 else { throw NativeRendererError.invalidRoute }
        stations = converted; halfWidth = Float(route.halfWidth)
    }

    // Binary lookup of the recorded road profile, using only two immutable
    // neighbouring samples. The frame's x/y/z/s/yaw are never integrated.
    func attitude(at s: Double) -> NativeRendererMath.RoadAttitude {
        var lo = 0, hi = stations.count - 1
        while hi - lo > 1 {
            let mid = (lo + hi) / 2
            if stations[mid].s <= s { lo = mid } else { hi = mid }
        }
        let a = stations[lo], b = stations[hi]
        let fraction = Float(max(0, min(1, (s - a.s) / (b.s - a.s))))
        let diff = b.heading - a.heading
        let heading = a.heading + fraction * atan2(sin(diff), cos(diff))
        let before = stations[max(0, lo - 1)], after = stations[min(stations.count - 1, hi + 1)]
        let leftGrade = (b.position.y - before.position.y) / Float(b.s - before.s)
        let rightGrade = (after.position.y - a.position.y) / Float(after.s - a.s)
        return NativeRendererMath.RoadAttitude(heading: heading,
                                               grade: leftGrade + fraction * (rightGrade - leftGrade),
                                               bank: a.bank + fraction * (b.bank - a.bank))
    }

    // The canyon source is a periodic, translated 2.4 km extension. Keep a
    // short preceding piece under the launch camera by translating the real
    // end samples, rather than inventing a drivable starting slab.
    private func renderStations() -> [Station] {
        guard let first = stations.first, let last = stations.last,
              last.s - first.s > 40,
              abs(sin(last.heading - first.heading)) < 0.001,
              cos(last.heading - first.heading) > 0.999,
              abs(last.bank - first.bank) < 0.001 else { return stations }
        let shift = first.position - last.position
        let distance = last.s - first.s
        let tail = stations.dropLast().reversed().prefix(while: { last.s - $0.s <= 24 }).reversed().map {
            Station(s: $0.s-distance, position: $0.position+shift, heading: $0.heading, bank: $0.bank)
        }
        return tail + stations
    }

    func buildMesh(includePreviewRoadside: Bool = true) -> NativeMeshData {
        let rows = renderStations(), w = halfWidth
        var data = NativeMeshData()
        // Linear colour. w is a stable material selector: 0 car, 1 asphalt,
        // 2 inlay (emission), 3 stone/shoulder. All strips share one draw.
        let asphalt = SIMD4<Float>(0.065, 0.055, 0.081, 1)
        let shoulder = SIMD4<Float>(0.115, 0.082, 0.118, 3)
        let cliff = SIMD4<Float>(0.042, 0.023, 0.072, 3)
        let rail = SIMD4<Float>(0.12, 0.068, 0.11, 3)
        let railCap = SIMD4<Float>(0.24, 0.135, 0.17, 3)
        let lavender = SIMD4<Float>(0.50, 0.36, 0.43, 2)
        let amber = SIMD4<Float>(0.8, 0.47, 0.15, 2)
        let cyan = SIMD4<Float>(0.19, 0.73, 0.77, 2)
        let rose = SIMD4<Float>(0.74, 0.18, 0.42, 2)

        func strip(_ a: Float, _ b: Float, _ ay: Float, _ by: Float,
                   _ colorA: SIMD4<Float>, _ colorB: SIMD4<Float>) {
            let base = UInt32(data.vertices.count)
            for i in rows.indices {
                data.vertices.append(NativeVertex(rows[i].point(offset: a, lift: ay), colorA))
                data.vertices.append(NativeVertex(rows[i].point(offset: b, lift: by), colorB))
                if i > 0 {
                    let k = base+UInt32((i-1)*2)
                    data.indices.append(contentsOf: [k,k+1,k+2,k+1,k+3,k+2])
                }
            }
        }
        strip(-w, w, 0, 0, asphalt, asphalt)
        if includePreviewRoadside {
            strip(-w-0.8, -w, -0.035, 0, shoulder, shoulder)
            strip(w, w+0.8, 0, -0.035, shoulder, shoulder)
            // Preserve the original Kaido comparison scene; ZXC uses
            // the authored scenery instead of these preview-only strips.
            strip(-w-6, -w-0.8, -2.0, -0.035, cliff, shoulder)
            strip(w+0.8, w+6, -0.035, -2.0, shoulder, cliff)
            for (side, glow) in [(-Float(1), cyan), (Float(1), rose)] {
                let inside = side*(w+0.40), outside = side*(w+0.62)
                strip(inside, inside, -0.015, 0.42, rail, railCap)
                strip(inside, outside, 0.42, 0.42, railCap, railCap)
                strip(outside, outside, 0.42, -0.015, railCap, rail)
                let edge = side*(w-0.22)
                strip(edge-0.045, edge+0.045, 0.014, 0.014, lavender, lavender)
                strip(min(inside, outside)+0.045, max(inside, outside)-0.045, 0.43, 0.43, glow, glow)
            }
        } else {
        // Inside-edge paint and the driving ribbon belong to the road,
        // not to the sourced solid environment.
            for side in [-Float(1), Float(1)] {
                let edge = side*(w-0.22)
                strip(edge-0.045, edge+0.045, 0.014, 0.014, lavender, lavender)
            }
        }
        // Generate the centre dashes at exact stations. A partial dash is
        // clipped to each source segment; no coarse sample-based on/off pops.
        for i in 1..<rows.count {
            let a = rows[i-1], b = rows[i]
            let first = Int(floor(a.s / 14)), last = Int(floor(b.s / 14))
            for dash in first...last {
                let begin = max(a.s, Double(dash)*14), end = min(b.s, Double(dash)*14+6)
                if end-begin < 0.001 { continue }
                let low = Float((begin-a.s)/(b.s-a.s)), high = Float((end-a.s)/(b.s-a.s))
                let l0 = a.point(offset: -0.072, lift: 0.018), l1 = b.point(offset: -0.072, lift: 0.018)
                let r0 = a.point(offset: 0.072, lift: 0.018), r1 = b.point(offset: 0.072, lift: 0.018)
                data.quad(l0+(l1-l0)*low, r0+(r1-r0)*low,
                          l0+(l1-l0)*high, r0+(r1-r0)*high, color: amber)
            }
        }
        data.finishNormals()
        return data
    }
}

// Only these two explicitly exported source registry IDs are supported.
// A decoded identifier can never turn into a path, proxy or fallback car.
enum NativeVehicleResource: Int, CaseIterable {
    case kaido = 1
    case zxcMobile = 31

    static let sourceRevision = "2bb35b1ea71b80acae63d5effbf8e616adc08274"
    var filename: String {
        switch self {
        case .kaido: return "Kaido"
        case .zxcMobile: return "ZxcMobile"
        }
    }

    static func reference(for asset: SliceAsset) throws -> NativeVehicleResource {
        guard asset.sourceRevision == sourceRevision,
              asset.route.id == "canyon", asset.route.direction == 1, asset.route.layout == 1,
              let resource = Self(rawValue: asset.vehicle.id) else {
            throw NativeRendererError.invalidVehicle
        }
        return resource
    }
}

struct NativeVehiclePresentation {
    let min: SIMD3<Float>
    let max: SIMD3<Float>
    // Centre in shader space (right, forward), then inverse scale relative
    // to the original Kaido shadow. No mesh/physics ground offset is introduced.
    let shadow: SIMD4<Float>
    let shadowReach: Float

    init(mesh: NativeMeshData, resource: NativeVehicleResource) throws {
        var low = SIMD3<Float>(repeating: .infinity), high = SIMD3<Float>(repeating: -.infinity)
        for vertex in mesh.vertices {
            let p = vertex.xyz
            low = SIMD3(Swift.min(low.x,p.x), Swift.min(low.y,p.y), Swift.min(low.z,p.z))
            high = SIMD3(Swift.max(high.x,p.x), Swift.max(high.y,p.y), Swift.max(high.z,p.z))
        }
        try self.init(minimum: low, maximum: high, resource: resource)
    }

    init(minimum low: SIMD3<Float>, maximum high: SIMD3<Float>, resource: NativeVehicleResource) throws {
        let size = high-low
        guard size.x >= 0.1, size.y >= 0.1, size.z >= 0.1,
              size.x.isFinite, size.y.isFinite, size.z.isFinite else {
            throw NativeRendererError.invalidVehicle
        }
        min = low; max = high
        if resource == .kaido {
            // Preserve the exact original Kaido contact cue.
            shadow = SIMD4(0, 0, 1, 1)
            shadowReach = 3.2
        } else {
            // Exact exported Kaido width = 2.228m, length = 4.593m. Map the
            // same artistic footprint to the selected model's measured AABB.
            let center = (low+high)*0.5
            shadow = SIMD4(center.x, -center.z, 2.228/size.x, 4.593/size.z)
            shadowReach = 3.2*Swift.max(size.x/2.228, size.z/4.593) + simd_length(SIMD2(center.x,center.z))
        }
    }
}

struct NativeLoadedVehicle {
    let mesh: NativeMesh
    let presentation: NativeVehiclePresentation
}

private struct NativeVehicleMeshAsset: Decodable {
    let schemaVersion: Int
    let sourceRevision: String
    let vehicleId: Int
    let vertices: [[Float]]
    let indices: [UInt32]
}

func loadVehicleMesh(device: MTLDevice, revision: String, resource: NativeVehicleResource) throws -> NativeLoadedVehicle {
    guard let url = Bundle.main.url(forResource: resource.filename, withExtension: "json") else {
        throw NativeRendererError.missingVehicle(resource.filename)
    }
    guard let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
          size > 0, size <= 8_000_000 else { throw NativeRendererError.invalidVehicle }
    let bytes = try Data(contentsOf: url, options: .mappedIfSafe)
    let data = try decodeVehicleMesh(bytes, revision: revision, vehicleID: resource.rawValue)
    let presentation = try NativeVehiclePresentation(mesh: data, resource: resource)
    let mesh = try NativeMesh(device: device, label: "\(resource.filename) reference exterior", data: data)
    return NativeLoadedVehicle(mesh: mesh, presentation: presentation)
}

func decodeVehicleMesh(_ bytes: Data, revision: String, vehicleID: Int) throws -> NativeMeshData {
    guard revision == NativeVehicleResource.sourceRevision,
          NativeVehicleResource(rawValue: vehicleID) != nil,
          !bytes.isEmpty, bytes.count <= 8_000_000 else { throw NativeRendererError.invalidVehicle }
    let asset = try JSONDecoder().decode(NativeVehicleMeshAsset.self, from: bytes)
    guard asset.schemaVersion == 1, asset.sourceRevision == revision, asset.vehicleId == vehicleID,
          !asset.vertices.isEmpty, asset.vertices.count <= 200_000,
          !asset.indices.isEmpty, asset.indices.count <= 600_000, asset.indices.count % 3 == 0,
          asset.indices.allSatisfy({ Int($0) < asset.vertices.count }) else {
        throw NativeRendererError.invalidVehicle
    }
    var mesh = NativeMeshData()
    mesh.vertices.reserveCapacity(asset.vertices.count)
    for row in asset.vertices {
        guard row.count == 6, row.allSatisfy({ $0.isFinite }),
              abs(row[0]) <= 20, abs(row[1]) <= 20, abs(row[2]) <= 20,
              row[3...5].allSatisfy({ (0...1).contains($0) }) else { throw NativeRendererError.invalidVehicle }
        mesh.vertices.append(NativeVertex(SIMD3(row[0], row[1], row[2]), SIMD4(row[3], row[4], row[5], 0)))
    }
    mesh.indices = asset.indices
    mesh.finishNormals()
    return mesh
}
