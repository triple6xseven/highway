import Foundation
// Pure data parser preflight only. Exact original scalar constants; no Stage/permit.
enum CityTileGrid { static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6",sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1";static let world:Double=2160,half:Double=1080;static func wrap(_ x: Double) -> Double { x - world * floor((x + half) / world) }}
enum CityStockTerrainUniforms {static let maximumClearHeliosFourTileSubmerged:Float=0.122}
enum CityDry134SceneGate {
    enum Failure:Error,Equatable {case coordinate,pressureWall,material,receipt,pine,source}
    static func requirePosition(x:Double,z:Double)throws {
        guard x.isFinite,z.isFinite,(-1080..<1080).contains(x),(-1080..<1080).contains(z) else{throw Failure.coordinate}
        let a=abs(CityTileGrid.wrap(x))-352+32,b=abs(CityTileGrid.wrap(z+840))-550+32
        let distance=hypot(max(a,0),max(b,0))+min(max(a,b),0)-32
        guard distance.isFinite,abs(distance)>=182 else{throw Failure.pressureWall}
    }
    static func requirePalette(_ p:[Float],rawDepth:Double?)throws {
        guard p.count==16,p.allSatisfy({$0.isFinite&&(0...1).contains($0)}),rawDepth==0,p[13]==0,
              (0...CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged).contains(p[12]) else{throw Failure.material}
    }
}

/// The exact genuine camera route evidence is required for this PRIVATE
/// scene source certificate, not a blanket 223/241 free roam grant. No fake
/// zero on other cameras or unqualified owner families. Use exact original
/// source predicate + current Stage receipt + captured original coverage.
struct CityDry134CameraLedger {
    static let sourceSHA="f7cf6766c80ea7da1f6fe601c96694fb0b9dffd28fef85981cad81bf566d5fcc"
    static let coverageSHA="9ba9b6273b91d53b5044a1e6e2ce018cb83d8c5fce1df798cc77e355ef9b665d"
    static let pineSHA="8c31ce188f4658e27eddc7a13fa529c2129175f656865d39e1ce3949c7c41efc"
    private struct Camera:Decodable{let x,z:Double;let eye:[Double],planes,clip:[[Double]];let owner,tick,width,height:Int;let palette:[Float];let air,sourceOnly:Bool}
    struct FacadeWitness:Decodable{let tick,owner:Int;let rows,missing:[[Int]]}
    private struct Coverage:Decodable {
        let sourceRevision,sourceTree,sourceCameraSHA,sourceFacadeReceiptSHA,actualPineSourceGeometrySHA:String
        let stats:[String:Int];let missingAfterConservativePack:[Int],selectedRows:[FacadeWitness]
    }
    private struct Pine:Decodable{let tick:Int;let ids:[Int]}
    private let cameras:[Camera],pine:[Int:[Int]]
    let facadeWitness:[Int:FacadeWitness]
    private init(cameras:[Camera],pine:[Int:[Int]],facadeWitness:[Int:FacadeWitness]){self.cameras=cameras;self.pine=pine;self.facadeWitness=facadeWitness}
    static func load(camera:Data,coverage:Data,pineRows:Data)throws->Self {
        guard CityArchiveDigest.hex(camera)==sourceSHA,CityArchiveDigest.hex(coverage)==coverageSHA,CityArchiveDigest.hex(pineRows)==pineSHA else{throw CityDry134SceneGate.Failure.receipt}
        let d=JSONDecoder(),c=try d.decode([Camera].self,from:camera),a=try d.decode(Coverage.self,from:coverage),p=try d.decode([Pine].self,from:pineRows)
        guard c.count==6890,c.indices.allSatisfy({c[$0].tick==$0&&c[$0].sourceOnly&&c[$0].width==986&&c[$0].height==455 && !c[$0].air}),
              a.sourceRevision==CityTileGrid.sourceRevision,a.sourceTree==CityTileGrid.sourceTree,a.sourceCameraSHA==sourceSHA,
              a.sourceFacadeReceiptSHA=="d2dfc27a6be1abeb3c46eecf28ad4a3ac41342e315102b37135d5237330b1d45",a.actualPineSourceGeometrySHA==CityDry134PineSource.geometrySHA,
              a.stats["frames"]==6890,a.stats["paletteExact"]==110240,a.stats["extensionKeepRows"]==0,a.stats["extensionKeepMotes"]==0,a.stats["extensionKeepAura"]==0,a.stats["allKeepRows"]==0,a.stats["airVisible"]==0,a.missingAfterConservativePack.isEmpty,
              p.map(\.tick)==Array(4056...6889),p.reduce(0,{$0+$1.ids.count})==93317,p.allSatisfy({!$0.ids.isEmpty&&$0.ids.count<=42}),a.selectedRows.count==6 else{throw CityDry134SceneGate.Failure.receipt}
        for f in c{try CityDry134SceneGate.requirePosition(x:f.x,z:f.z);try CityDry134SceneGate.requirePalette(f.palette,rawDepth:0)}
        return .init(cameras:c,pine:Dictionary(uniqueKeysWithValues:p.map{($0.tick,$0.ids)}),facadeWitness:Dictionary(uniqueKeysWithValues:a.selectedRows.map{($0.tick,$0)}))
    }

}
@main enum ReceiptPreflight {static func main()throws {let e=URL(fileURLWithPath:CommandLine.arguments[1]);func read(_ n:String)throws->Data{try Data(contentsOf:e.appendingPathComponent(n))};let a=try CityDry134CameraLedger.load(camera:read("actual-camera.json"),coverage:read("DrySouthActualCameraCoverage.generated.json"),pineRows:read("DrySouthActualPineSelections.generated.json"));print("DRY134_REAL_SWIFT_LEDGER_LOAD_PASS",a.facadeWitness.count,a.facadeWitness.values.reduce(0,{$0+$1.missing.count}),"noStage=true noGPU=true")}}
