import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure(what)}}
private struct Material:Decodable{
    struct Row:Decodable {let x,z,base,heading,wet:Double;let eye,sprung,masks:[Double];let raw:[[Float]],sky:[Float]}
    let source:[Row],gridCount,affected,wetCausticViews:Int
    let cap,upperBound:Double
}
private struct OriginalView:Decodable{
    let id:Int,x,z,boom:Double;let h:Int;let eye,glClip:[Double];let detail:[[Double]]
}
@main private struct SourceViewChecks {
    static func main()throws{
        let a=CommandLine.arguments;try require(a.count==4,"proof dir composed assets dir world JSON")
        let root=URL(fileURLWithPath:a[1]),assets=URL(fileURLWithPath:a[2]),materialData=try Data(contentsOf:root.appendingPathComponent("source-material.json")),viewsData=try Data(contentsOf:root.appendingPathComponent("views.ndjson"))
        try require(CityHeliosFacadeSupplement.digest(materialData)=="199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6","material source fixture")
        try require(CityHeliosFacadeSupplement.digest(viewsData)=="3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a","original X36 view fixture")
        let material=try JSONDecoder().decode(Material.self,from:materialData),views=try viewsData.split(separator:10).map{try JSONDecoder().decode(OriginalView.self,from:Data($0))}
        let resource=try CityTerrainVisualResource.load(contextRoot:assets.appendingPathComponent("CityTerrainVisualContextV1"),cityAssetsRoot:assets.appendingPathComponent("CityPracticeAssets"))
        let world=try CityAdvancedChaseWorld.load(terrain:resource,obstacleBytes:Data(contentsOf:URL(fileURLWithPath:a[3])))
        let original=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("base")),pack=try CityHeliosFacadeSupplement.load(base:original,supplementRoot:root.appendingPathComponent("supplement"))
        try require(material.gridCount==20800&&material.affected==1228&&material.wetCausticViews==32&&material.upperBound<Double(CityHeliosControlledSourceView.sourceWetBound),"continuous source envelope")
        try require(views.count==832&&material.source.count==views.count,"same source view counts")
        var count=0,sourceRanges=0,admittedRanges=0,wetRefused=0,overEnvelope=0,caustic=0,legacy=0,dryNew=0,oldSix=0,negative=0,words=0,exactWord=0,maxWord=Float(0),maxCamera=0.0,rowsAt190=0
        for (n,pair) in zip(views,material.source).enumerated(){
            let (f,m)=pair
            try require(f.x==m.x&&f.z==m.z&&f.eye==m.eye&&m.masks.allSatisfy{$0==0},"source fixture correspondence")
            let view=try CityHeliosControlledSourceView.sample(world:world,x:f.x,z:f.z,bearing:m.heading,tick:n)
            try require(view.scopeID==f.id,"native geographic owner")
            let c=view.camera,w=c.view
            for (p,q) in zip([w.eye.x,w.eye.y,w.eye.z,c.boom]+w.clip.flatMap{[$0.x,$0.y,$0.z,$0.w]},f.eye+[f.boom]+f.glClip){
                let error=abs(p-q);maxCamera=max(maxCamera,error);try require(error<2e-8,"actual source camera parity \(n) \(p) \(q)")
            }
            try require(abs((try world.baseHeight(x:f.x,z:f.z))-m.base)<1e-12,"actual source base")
            try require(view.palette==m.sky,"exact Float32 source palette \(n)")
            let actual=view.words.map{[$0.x,$0.y,$0.z,$0.w]}
            for (i,pair) in zip(actual,m.raw).enumerated(){for (p,q) in zip(pair.0,pair.1){
                let err=abs(p-q);maxWord=max(maxWord,err);words+=1;if p.bitPattern==q.bitPattern{exactWord+=1}
                // Source Three quaternion expansion can produce small signed
                // zero/epsilon residuals in the two lamp direction words.
                try require(p==q || (i==6 && err<1e-6),"stock source material \(n): row \(i) \(p) vs \(q)")
            }}
            let structural=try CityHeliosFacadeHostPlan(pack:pack,input:c.terrainInput,clip:w.clip)
            try require(structural.rows.count==f.detail.count,"native-camera tile count")
            for (r,expected) in zip(structural.rows,f.detail){
                let got=[Double(r.mesh.id),Double(r.start),Double(r.count),Double(r.omitted),r.inner ? 1:0,r.offsetX,r.offsetZ]
                try require(got==expected,"native CAMERA exact source draw range \(n)")
            };sourceRanges+=structural.rows.count
            let expectedWet=m.raw[12][2]
            if [169,170,171,187,188,189].contains(f.id){oldSix+=1}
            if f.id==190{rowsAt190+=1}
            if expectedWet>CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged{
                wetRefused+=1
                if expectedWet>0.15{caustic+=1;try require(view.status == .causticUnqualified,"caustic refusal")}
                else{overEnvelope+=1;try require(view.status == .overEnvelope,"historic max refusal")}
                do{_=try view.boundedPlan(pack);throw Failure("wet material prepared")}catch CityHeliosSourceViewError.unsupportedMaterial{negative+=1}
            }else{
                let b=try view.boundedPlan(pack);try require(b.rows==structural.rows,"bounded structural plan")
                admittedRanges+=b.rows.count
                if [170,171,188,189].contains(f.id){
                    legacy+=1;try require(view.status == .oldFourTileTypeChecked,"unchanged old typed lane")
                    let u=try CityStockTerrainUniforms.clearHeliosFourTileChase(actual,sourceX:f.x,sourceZ:f.z)
                    let old=try CityBuildingsDrawPlan(pack:original,input:c.terrainInput,glClipColumns:w.clip,material:u)
                    try require(old.rows.map(\.id)==b.rows.map{$0.mesh.id} && old.rows.map(\.runs)==b.rows.map(\.runs),"existing eligible old owner comparison")
                }else{dryNew+=1;try require(view.status == .belowHistoricalEnvelope,"bounded new candidate lane")
                    do{_=try CityStockTerrainUniforms.clearHeliosFourTileChase(actual,sourceX:f.x,sourceZ:f.z);throw Failure("legacy stock material widened")}
                    catch CityStockTerrainError.unsupported{negative+=1}
                }
            };count+=1
        }
        try require(count==832&&sourceRanges==9350&&wetRefused==40&&caustic==32&&overEnvelope==8&&legacy==256&&dryNew==536&&oldSix==384&&rowsAt190==64,"exact aggregate counts")
        for t in [152,153,172,132,191]{
            let x=Double(t%18*120-1020),z=Double(t/18*120-1020)
            do{_=try CityHeliosControlledSourceView.sample(world:world,x:x,z:z,bearing:0);throw Failure("excluded tile admitted")}catch CityHeliosSourceViewError.scope{negative+=1}
        }
        for lane in [CityHeliosControlledSourceView.Lane.nightWeather,.highQuality,.nonReduced,.otherVehicle]{
            do{_=try CityHeliosControlledSourceView.sample(world:world,x:0,z:127,bearing:0,lane:lane);throw Failure("noncanonical material lane")}catch CityHeliosSourceViewError.mode{negative+=1}
        }
        for p in [[240.0,0.0],[0,240],[Double.nan,0],[0,Double.infinity],[2160,127]]{
            do{_=try CityHeliosControlledSourceView.sample(world:world,x:p[0],z:p[1],bearing:0);throw Failure("invalid region admitted")}catch CityHeliosSourceViewError.scope{negative+=1}
        }
        for h in [Double.nan,Double.infinity,8.0]{
            do{_=try CityHeliosControlledSourceView.sample(world:world,x:0,z:127,bearing:h);throw Failure("invalid heading admitted")}catch CityHeliosSourceViewError.mode{negative+=1}
        }
        print("X37_SOURCE_CAM_MAT views=\(count) cameraMax=\(maxCamera) words=\(words) bitExact=\(exactWord) materialMaxDiff=\(maxWord) sourceRanges=\(sourceRanges) boundedRanges=\(admittedRanges) oldSix=\(oldSix) legacy=\(legacy) dryNew=\(dryNew) overEnvelope=\(overEnvelope) caustic=\(caustic) rejects=\(negative)")
    }
}
