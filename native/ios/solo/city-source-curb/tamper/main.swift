import Foundation
do {
    try CitySourceCurb.qualify()
    fatalError("tampered flag table accepted")
} catch let e as CityTileError {
    guard e == .unsupportedSource else { fatalError("wrong failure") }
}
do {
    _=try CitySourceCurb.curbHeight(x:0,z:0,admittedOwnerID:171)
    fatalError("query through corrupt source accepted")
} catch let e as CityTileError {
    guard e == .unsupportedSource else { fatalError("wrong failure") }
}
print("Tampered source flag byte: qualify + query refused.")
