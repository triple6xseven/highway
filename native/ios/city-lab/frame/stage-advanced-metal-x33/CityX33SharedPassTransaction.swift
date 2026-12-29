import Foundation

/// The two original transparent lanes share renderOrder zero and are sorted
/// by the actual source projected bounding-sphere center, not by draw type.
enum CityX33TransparentOrder: Equatable {case glowThenOptics, opticsThenGlow}
enum CityX33SharedPassFailure: Error, Equatable {case stale,invalidCount}
struct CityX33SharedPassCounts: Equatable {
    let terrain,movingTraffic,streetOpaque,playerOpaque,sky,streetGlow,playerOptics:Int
}

/// Only a successful private encoding, never a submission/presentation receipt.
@MainActor enum CityX33SharedPassTransaction {
    static func encode<E>(current: () -> Bool, preflight: () throws -> Void,
                          transparentOrder: CityX33TransparentOrder,
                          open: () throws -> E, close: (E) -> Void,
                          terrain: (E) throws -> Int, movingTraffic: (E) throws -> Int,
                          streetOpaque: (E) throws -> Int, playerOpaque: (E) throws -> Int,
                          sky: (E) throws -> Int, streetGlow: (E) throws -> Int,
                          playerOptics: (E) throws -> Int)throws->CityX33SharedPassCounts {
        func check() throws {
            guard current() else{throw CityX33SharedPassFailure.stale}
        }
        try check();try preflight();try check()
        let encoder=try open()
        defer{close(encoder)}
        func draw(_ operation:(E)throws->Int,exact:Int?=nil)throws->Int {
            try check()
            let n=try operation(encoder)
            guard n>=0,exact.map({n==$0}) ?? true else{throw CityX33SharedPassFailure.invalidCount}
            try check();return n
        }
        // Scoped original renderOrder: car body -2, tires -1, streets
        // and moving cars 0, terrain inner/dissolve 1/2, sky 90.
        // Sky writes color only where opaque depth permits far-plane fill.
        let p=try draw(playerOpaque,exact:5),s=try draw(streetOpaque),m=try draw(movingTraffic),t=try draw(terrain),k=try draw(sky,exact:1)
        let g:Int,o:Int
        switch transparentOrder {
        case .glowThenOptics: g=try draw(streetGlow);o=try draw(playerOptics,exact:1)
        case .opticsThenGlow: o=try draw(playerOptics,exact:1);g=try draw(streetGlow)
        }
        return .init(terrain:t,movingTraffic:m,streetOpaque:s,playerOpaque:p,sky:k,streetGlow:g,playerOptics:o)
    }
}
