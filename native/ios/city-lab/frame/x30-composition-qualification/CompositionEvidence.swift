import Foundation

/// Test-only independent observer. Never pass these tokens into production
/// admission or treat a receipt as source authority, GPU completion or display.
enum X30EvidenceFault: Error, Equatable {
    case traceMismatch, frameMismatch, targetMismatch, countMismatch, imageMismatch
}
struct X30EvidenceBinding: Equatable {
    let sourceOwner, sourceEpoch, view, appearance, target: UUID
    let tick: Int
}
enum X30EvidenceLayer: Int, CaseIterable {
    case terrain, movingTraffic, streetOpaque, streetGlow
}
struct X30EvidenceEvent: Equatable {
    enum Phase: Equatable {
        case prepared(X30EvidenceLayer)
        case beganClearPass
        case encoded(X30EvidenceLayer,Int)
        case endedPass
    }
    let binding: X30EvidenceBinding
    let phase: Phase
}
enum X30EvidenceOracle {
    /// Pass a trace of ACTUAL component calls here when testing the production
    /// coordinator. The host fixture below tests this oracle, not the coordinator.
    static func verify(_ observed:[X30EvidenceEvent], binding:X30EvidenceBinding,
                       expectedCounts:[X30EvidenceLayer:Int]) throws {
        guard expectedCounts.count == 4,
              expectedCounts.values.allSatisfy({ $0 >= 0 }) else { throw X30EvidenceFault.countMismatch }
        for row in observed {
            guard row.binding.target == binding.target else { throw X30EvidenceFault.targetMismatch }
            guard row.binding == binding else { throw X30EvidenceFault.frameMismatch }
        }
        let order = X30EvidenceLayer.allCases
        let expected = order.map { X30EvidenceEvent(binding:binding,phase:.prepared($0)) }
            + [X30EvidenceEvent(binding:binding,phase:.beganClearPass)]
            + order.map { X30EvidenceEvent(binding:binding,phase:.encoded($0,expectedCounts[$0]!)) }
            + [X30EvidenceEvent(binding:binding,phase:.endedPass)]
        guard observed == expected else { throw X30EvidenceFault.traceMismatch }
    }
}

/// Controlled clip-space quads used by the *real* Metal-capability probe.
/// The two reference sheets differ in the depth/temporal contract, not image
/// aesthetics. No original City pixels or source geometry are inferred.
struct X30ProbeDraw {
    let layer: X30EvidenceLayer
    // Integer raster cells, origin top-left. Boundaries lie on pixel edges.
    let x,y,w,h: Int
    let z: Float
    let rgba: SIMD4<Float>
}
enum X30Probe {
    static let size = 64
    static let draws:[X30ProbeDraw] = [
        .init(layer:.terrain,x:4,y:4,w:56,h:56,z:0.6,rgba:SIMD4(1,0,0,1)),
        .init(layer:.movingTraffic,x:8,y:8,w:32,h:32,z:0.2,rgba:SIMD4(0,1,0,1)),
        // Equal-depth overlap changes output if traffic/street order is wrong.
        .init(layer:.streetOpaque,x:24,y:16,w:30,h:30,z:0.2,rgba:SIMD4(0,0,1,1)),
        // This explicitly hidden opaque prop catches depth-loss overdraw.
        .init(layer:.streetOpaque,x:10,y:14,w:12,h:12,z:0.8,rgba:SIMD4(1,1,0,1)),
        // Additive blue across foreground/behind terrain. Depth write disabled:
        // a second glow further away must remain visible where it is in front
        // of the opaque terrain rather than be hidden by the first glow.
        .init(layer:.streetGlow,x:4,y:42,w:28,h:14,z:0.1,rgba:SIMD4(0,0,1,0)),
        .init(layer:.streetGlow,x:4,y:42,w:28,h:14,z:0.4,rgba:SIMD4(0,1,0,0)),
        .init(layer:.streetGlow,x:8,y:8,w:6,h:6,z:0.7,rgba:SIMD4(1,0,1,0))
    ]
    /// Independent, explicit expected BGRA bytes for stable probes well inside
    /// each rectangle. Endpoint 0/1 colors avoid transfer-function tolerance.
    static let samples:[(Int,Int,SIMD4<UInt8>)] = [
        (1,1,.init(0,0,0,0)),           // clear border
        (56,56,.init(0,0,255,255)),     // terrain survives later layers
        (14,20,.init(0,255,0,255)),     // occluded yellow street not visible
        (30,24,.init(255,0,0,255)),     // equal-depth street wins over traffic
        (48,40,.init(255,0,0,255)),     // street without traffic
        (12,10,.init(0,255,0,255)),     // occluded glow not visible
        (12,49,.init(255,255,255,255)), // both glows, additive, no depth write
        (30,44,.init(255,0,0,255))      // nearer blue glow and blocked farther green
    ]
    static func verifyPixels(_ pixels:Data,rowBytes:Int) throws {
        guard rowBytes >= 4*size, pixels.count == rowBytes*size else { throw X30EvidenceFault.imageMismatch }
        for (x,y,want) in samples {
            let at=y*rowBytes+x*4
            guard SIMD4(pixels[at],pixels[at+1],pixels[at+2],pixels[at+3]) == want else {
                throw X30EvidenceFault.imageMismatch
            }
        }
    }
}
