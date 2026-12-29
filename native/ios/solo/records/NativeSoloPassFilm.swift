import Foundation

/// Exact current local HWG1 *visual* tape validation. No scores originate
/// here. A finish receipt is supplied by the timed driving owner and row
/// metadata matches the existing PB. Unknown tags or wrong layouts refuse.
/// Playback/renderer and capture adapter are a separate existing app seam.
enum NativeSoloPassFilm {
    static let maxBytes = 32 + 16 * 4001

    static func localize(_ data: Data, board: NativePassBoardKey, row: NativePassFinish,
                         weather: NativeSoloWeather) throws -> Data {
        guard !board.previous, data.count >= 64, data.count <= maxBytes else { throw NativeSoloRecordError.invalid }
        var copy = Data(data)
        let mark = copy[24], layout = copy[25]
        let route = NativeSoloRecordCatalog.route(board.index)!
        // Fail closed on old and rebuilt tapes; only an untagged original
        // shared layout may be promoted to its equivalent local mark.
        guard (mark == 0x4c || mark == 0x47) && Int(layout) == board.layout ||
                mark == 0 && layout == 0 && route.shared && board.layout == 1
        else { throw NativeSoloRecordError.invalid }
        copy[24] = 0x4c; copy[25] = UInt8(board.layout)
        try validate(copy,board:board,row:row,weather:weather)
        return copy
    }

    static func validate(_ data: Data, board: NativePassBoardKey, row: NativePassFinish,
                         weather: NativeSoloWeather) throws {
        guard !board.previous else { throw NativeSoloRecordError.archive }
        try row.validate(board.division)
        let len = data.count
        guard len >= 64, len <= maxBytes, (len-32)%16 == 0 else { throw NativeSoloRecordError.invalid }
        // Data may be an unowned slice, always use the slice-relative index.
        try data.withUnsafeBytes { b in
            func u(_ i: Int) -> Int { Int(b[i]) }
            func word(_ i: Int) -> Int { u(i)*256+u(i+1) }
            func signed(_ i: Int) -> Int { Int(Int16(bitPattern:UInt16(word(i)))) }
            func dword(_ i: Int) -> Int { word(i)*65536+word(i+2) }
            func cm(_ i: Int) -> Double { Double(Int(Int8(bitPattern:b[i]))*65536 + word(i+1))*0.01 }
            let kind = board.mode == .standalone ? (board.direction == .downhill ? 9 : 10) : (board.direction == .downhill ? 11 : 12)
            let preset: [NativeSoloHandling] = [.sport,.pro,.adrenaline,.downhill]
            let car = u(6), handling = u(7), duration = dword(8), step = word(16), w = u(18)
            guard dword(0) == 0x48574731, u(4) == kind, u(5) == board.index,
                  NativeSoloRecordCatalog.cars.indices.contains(car), NativeSoloRecordCatalog.cars[car] == row.car,
                  preset.indices.contains(handling), preset[handling] == row.handling,
                  duration == row.time, dword(12) == row.drift,
                  [50,100,200,400,800].contains(step), (len-32)/16 == 1+(duration+step-1)/step,
                  NativeSoloWeather.allCases.indices.contains(w), NativeSoloWeather.allCases[w] == weather,
                  u(19) == NativeSoloRecordCatalog.tapeCourseVersion, u(20) == NativeSoloRecordCatalog.physicsVersion,
                  u(21) == NativeSoloRecordCatalog.scoringVersion, u(22) == NativeSoloRecordCatalog.profilesVersion,
                  u(23) == NativeSoloRecordCatalog.conditionsVersion,
                  u(24) == 0x4c, u(25) == board.layout else { throw NativeSoloRecordError.invalid }
            let tag = dword(26)
            // Accept the exact source's known optical tags only.
            let tagged = tag == 0x41585331 || tag == 0x41585231
            guard (tag == 0 && word(30) == 0) || ([0x41585331,0x41585231,0x52454331].contains(tag) && word(30) == 0x4654)
            else { throw NativeSoloRecordError.invalid }
            let length = Double(NativeSoloRecordCatalog.courseLength)
            let isEclipse = board.index == 15 && board.layout == 3
            let limit = Double(step)*0.19+2.5
            var previous = 0.0, previousLane = 0, previousSplit = false
            for i in stride(from:32,to:len,by:16) {
                let a = cm(i), x = cm(i+3), f = u(i+9)
                if tagged {
                    guard f&3 != 2, f&12 != 8, f&3 == 0 || u(i+13) != 128, f&12 == 0 || u(i+12) != 128
                    else { throw NativeSoloRecordError.invalid }
                }
                guard word(i+10) <= 18000, abs(signed(i+6)) <= 30000, a >= 0, a <= length,
                      i != 32 || a == 0, i != len-16 || a == length,
                      i == 32 || abs(a-previous) <= limit else { throw NativeSoloRecordError.invalid }
                if isEclipse {
                    let s = board.direction == .uphill ? length-a : a
                    let c = corridor(s: s,x: x)
                    guard x >= c.min-0.035 && x <= c.max+0.035,
                          !(c.split && previousSplit && c.lane != previousLane && u(i+15)&128 == 0)
                    else { throw NativeSoloRecordError.invalid }
                    previousLane = c.lane; previousSplit = c.split
                } else if abs(x)>18 { throw NativeSoloRecordError.invalid }
                previous = a
            }
        }
    }

    /// Original two Eclipse Cathedral layout-3 forks; physical station and
    /// direction are authoritative, never use a generic 74.5 m width.
    static func corridor(s: Double, x: Double) -> (min: Double,max: Double,lane: Int,split: Bool) {
        let q = s-2400*floor(s/2400), startHalf = 14.0/3
        var half = startHalf, spread = 0.0
        func ease(_ t: Double)->Double { t*t*t*(10+t*(-15+6*t)) }
        for f: [Double] in [[80,200,460,760,1020,1120],[1220,1360,1620,1900,2160,2280]] {
            let w=f[0], split=f[1], full=f[2], merge=f[3], join=f[4], narrow=f[5]
            if q<w || q>=narrow { continue }
            if q<split { half += (9.5-startHalf)*ease((q-w)/(split-w)) }
            else if q>=join { half += (9.5-startHalf)*ease((narrow-q)/(narrow-join)) }
            else {
                half = 9.5
                spread = q<full ? 46*ease((q-split)/(full-split)) : q<=merge ? 46 : 46*ease((join-q)/(join-merge))
            }
            break
        }
        if spread == 0 { return (-3*half,3*half,0,false) }
        let divider = half+spread*0.5
        let lane = x < -divider ? -1 : x > divider ? 1 : 0
        let center = Double(lane)*(2*half+spread)
        return (center-half,center+half,lane,true)
    }
}
