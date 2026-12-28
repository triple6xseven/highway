import Foundation

/// Negative control: the previous frame is structurally valid but still
/// supplies an intact-only matrix for a site hidden by the original source.
/// No changes to the old frame owner are necessary to demonstrate the gap.
@main struct LegacyHitControl {
    struct Oracle:Decodable {
        struct Case:Decodable {
            struct Site:Decodable {let id:Int}
            let name:String;let x,z:Double;let tick:UInt64
            let candidates:[Int];let expected:[Site]
        }
        let cases:[Case]
    }
    @MainActor static func main()throws {
        let args=CommandLine.arguments
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1]))
        let shape=try Data(contentsOf:URL(fileURLWithPath:args[2]))
        let catalog=try Data(contentsOf:URL(fileURLWithPath:args[3]))
        let fixture=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[4])))
        let source=fixture.cases.first{$0.name=="hit-1.8001"}!
        let binder=try CityFrameBinding(archive:archive,placementWitness:shape)
        let lease=binder.worldCache.begin(),window=try binder.worldCache.admit(CityTileGrid.scopeIDs,lease:lease)!
        let generation=try binder.installVisualDescriptor(catalog)
        let pose=CityFramePose(tick:source.tick,x:source.x,y:0,z:source.z,heading:0)
        let physical=try binder.frame(window:window,generation:generation,pose:pose,visibleProjectedPixels:[:])!
        let visible=Dictionary(uniqueKeysWithValues:physical.physicalPalms.filter{source.candidates.contains($0.id.sourceID)}.map{($0.id,100.0)})
        let oldFrame=try binder.frame(window:window,generation:generation,pose:pose,visibleProjectedPixels:visible)!
        let drawn=oldFrame.visiblePalms.map{$0.id.sourceID}.sorted(),expected=source.expected.map(\.id).sorted()
        guard drawn==expected else {
            FileHandle.standardError.write(Data("CITY_REPLAY_LEGACY_RED intact-only frame still draws hidden source ID 6567: old=\(drawn.count) source=\(expected.count)\n".utf8))
            exit(17)
        }
        print("CITY_REPLAY_LEGACY_RED_NOT_REPRODUCED")
    }
}
