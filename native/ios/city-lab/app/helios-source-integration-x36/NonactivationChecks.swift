import Foundation
private enum Fault:Error{case mismatch}
@main struct NonactivationChecks{
    @MainActor static func main()throws{
        let a=CommandLine.arguments;guard a.count==4 else{throw Fault.mismatch}
        let old4=try CityTileArchive.load(from:URL(fileURLWithPath:a[1]))
        let old6=try CityTileArchive.load(from:URL(fileURLWithPath:a[2]),scope:.qualifiedWest)
        let new13=try CityTileArchive.load(from:URL(fileURLWithPath:a[3]),scope:.qualifiedHeliosX36)
        let first=try CityVehicleSession(archive:old4,referenceTrig:.node24LinuxX64)
        let second=try CityVehicleSession(archive:old6,referenceTrig:.node24LinuxX64)
        guard first.tileIDs==CityTileGrid.scopeIDs && second.tileIDs==CityTileGrid.scopeIDs else{throw Fault.mismatch}
        do{_=try CityVehicleSession(archive:new13,referenceTrig:.node24LinuxX64);throw Fault.mismatch}
        catch CityTileError.unsupportedSource {}
        print("X36_EXPLICIT_NO_ACTIVATION: old four/six still open, data-only 13 cannot enter actual session")
    }
}
