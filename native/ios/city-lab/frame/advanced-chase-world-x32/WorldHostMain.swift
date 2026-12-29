import Foundation
@main enum WorldHostMain {
    @MainActor static func main() {
        do{
            let a=CommandLine.arguments
            guard a.count==5 || a.count==9 else{throw CityAdvancedChaseWorldError.invalidWorld}
            let terrain=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[1]),cityAssetsRoot:URL(fileURLWithPath:a[2]))
            let pack=try Data(contentsOf:URL(fileURLWithPath:a[3])),oracle=try Data(contentsOf:URL(fileURLWithPath:a[4]))
            let world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:pack)
            try WorldChecks.run(world:world,terrain:terrain,pack:pack,oracle:oracle)
            if a.count==9 {
                let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[5])),scope:.qualifiedWest)
                let registry=try CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:a[6])))
                try ActualCameraChecks.run(world:world,terrain:terrain,archive:archive,registry:registry,
                     raw:Data(contentsOf:URL(fileURLWithPath:a[7])),source:Data(contentsOf:URL(fileURLWithPath:a[8])))
            }
        }catch{FileHandle.standardError.write(Data(("X32_ADVANCED_WORLD_FAIL "+String(describing:error)+"\n").utf8));exit(1)}
    }
}
