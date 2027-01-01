// GENERATED from pinned curbs.js, trails.js, climbs.js, grid.js; do not hand-edit.
import Foundation
enum CitySourceCurbData {
    static let sourceRevision = "9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree = "b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let flagsSHA256 = "2eda7762f4eeff8a7b93b56174284ec8e08c2203852c5081c618f054d09fba57"
    static let edge:Double = 49.57
    static let face:Double = 49.38
    static let lip:Double = 48.55
    static let back:Double = 45.04
    static let end:Double = 47
    static let rise:Double = 0.224
    static let low:Double = 0.032
    // Bit 0 paved; bit 1 trail; bit 2 positive gate; bit 3 negative gate.
    // 18x18 row-major, from canonical -1020 centre to +1020. Flags are
    // immutable numeric source policy, not admission of a physical tile.
    static let flags:[UInt8] = [
        1,1,1,1,3,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,3,1,1,1,1,1,1,1,9,1,1,1,1,1,
        1,1,1,1,3,1,1,1,1,9,1,1,1,1,1,1,1,1,
        1,1,1,1,3,1,1,1,1,1,1,1,1,1,1,9,1,1,
        1,1,1,9,3,9,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,3,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,5,1,
        1,9,1,1,9,1,1,1,1,9,1,1,1,1,1,1,1,1,
        0,0,0,0,0,0,1,1,1,5,1,1,1,1,1,1,1,1,
        2,0,0,0,0,0,1,1,1,1,3,1,1,1,1,1,9,1,
        2,0,0,0,0,0,1,1,5,1,3,1,1,1,1,1,1,1,
        2,0,4,4,0,0,1,1,1,1,3,1,1,1,1,1,1,1,
        2,0,0,0,0,0,1,1,1,1,1,1,5,5,1,1,1,5,
        2,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,
        2,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,
    ]
}
