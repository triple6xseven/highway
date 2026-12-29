import Foundation

/// A scoped original-source population ordering. It intentionally excludes
/// original landmarks/rail/pines and block glow until their separate source
/// contracts land; do not present this as exact full City pixel parity.
enum CityX34OpaqueLayer:CaseIterable {
    case playerOpaque,parked,buildingsNear,palms,streetOpaque,movingTraffic,terrainInner,buildingsFade,terrainOuter,skyline,sky
}
struct CityX34SharedPassCounts:Equatable {
    let opaque:[Int]
    let streetGlow,playerOptics:Int
}

/// Existing authored opaque groups differ in original renderOrder, so the
/// two terrain batches cannot be kept contiguous around detailed facade fade.
/// One private encoder, all preflight before open, and source current before
/// and after all draws. Counts are not driver or presentation evidence.
@MainActor enum CityX34SharedPassTransaction {
    static func encode<E>(current:()->Bool,preflight:()throws->Void,
        transparentOrder:CityX33TransparentOrder,open:()throws->E,close:(E)->Void,
        opaque:(CityX34OpaqueLayer,E)throws->Int,streetGlow:(E)throws->Int,playerOptics:(E)throws->Int)throws->CityX34SharedPassCounts {
        func check()throws {guard current() else{throw CityX33SharedPassFailure.stale}}
        try check();try preflight();try check()
        let encoder=try open()
        defer{close(encoder)}
        func draw(_ op:()throws->Int,exact:Int?=nil)throws->Int {
            try check();let n=try op()
            guard n>=0,exact.map({$0==n}) ?? true else{throw CityX33SharedPassFailure.invalidCount}
            try check();return n
        }
        // Actual source high-level group order: player body -2 / tyres -1;
        // parked and detailed near, palms, props and moving traffic order0
        // sorted by the original material creation order; ground inner and
        // faded facades order1; ground outer2; skyline3; sky90.
        var counts:[Int]=[];counts.reserveCapacity(CityX34OpaqueLayer.allCases.count)
        for layer in CityX34OpaqueLayer.allCases {
            let exact:Int?=layer == .playerOpaque ? 5:(layer == .sky ? 1:nil)
            counts.append(try draw({try opaque(layer,encoder)},exact:exact))
        }
        let g:Int,o:Int
        switch transparentOrder {
        case .glowThenOptics:
            g=try draw({try streetGlow(encoder)});o=try draw({try playerOptics(encoder)},exact:1)
        case .opticsThenGlow:
            o=try draw({try playerOptics(encoder)},exact:1);g=try draw({try streetGlow(encoder)})
        }
        return .init(opaque:counts,streetGlow:g,playerOptics:o)
    }
}
