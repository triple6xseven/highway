import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Failure(what)}}
private struct Witness:Decodable {
    let id:Int,x,z:Double,h:Int,eye,glClip:[Double],detail:[[Double]]
    func input(tick:Int)throws->(CityTerrainVisualInput,[SIMD4<Double>]){
        let c=stride(from:0,to:16,by:4).map{SIMD4(glClip[$0],glClip[$0+1],glClip[$0+2],glClip[$0+3])}
        func row(_ n:Int)->SIMD4<Double>{SIMD4(c[0][n],c[1][n],c[2][n],c[3][n])}
        let a=row(0),b=row(1),d=row(2),w=row(3),p=[w-a,w+a,w+b,w-b,w-d,w+d]
        let planes=p.map{q->[Double] in let l=(q.x*q.x+q.y*q.y+q.z*q.z).squareRoot();return (0..<4).map{q[$0]/l}}
        return (.init(x:x,z:z,eye:eye,planes:planes,reach:305.76,width:896,height:414,tick:tick),c)
    }
}
@main private struct HeliosChecks{
 static func main()throws{
    let args=CommandLine.arguments;try require(args.count==2,"proof directory")
    let root=URL(fileURLWithPath:args[1]),baseRoot=root.appendingPathComponent("base"),supRoot=root.appendingPathComponent("supplement")
    let base=try CityBuildingsVisualPack.load(root:baseRoot),pack=try CityHeliosFacadeSupplement.load(base:base,supplementRoot:supRoot)
    try require(pack.base.geometry==base.geometry && pack.base.manifest.geometrySHA256==CityBuildingsVisualPack.geometrySHA256 &&
                pack.base.stores==base.stores && pack.base.passes==base.passes && pack.base.sourceVertex==base.sourceVertex && pack.base.sourceFragment==base.sourceFragment,"base immutable source material and bytes")
    try require(pack.ranges.count==108 && Set(pack.ranges.map(\.id)).count==108,"108 distinct geometry lanes")
    let oldRanges=pack.ranges.filter{$0.lane == .base},newRanges=pack.ranges.filter{$0.lane == .extra}
    try require(oldRanges.count==100 && newRanges.map(\.id)==Array(77...84),"exact lane identities")
    for r in oldRanges {let t=base.manifest.rows[r.id];try require(t.packed&&r.vertexOffset==t.vertexOffset&&r.indexOffset==t.indexOffset&&r.vertices==t.vertices&&r.indices==t.indices,"unchanged old lane")}
    try require(pack.ranges.reduce(0,{$0+$1.vertices})==210500 && pack.ranges.reduce(0,{$0+$1.indices})==548358,"all 108 source geometry")
    let raw=try Data(contentsOf:root.appendingPathComponent("views.ndjson"))
    try require(CityHeliosFacadeSupplement.digest(raw)=="3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a","pinned source witness")
    let frames=try raw.split(separator:10).map{try JSONDecoder().decode(Witness.self,from:Data($0))}
    var total=0,extraRows=0,missingFrames=0,omitted=0,covered=Set<Int>(),firstOutside:Witness?
    for (n,f) in frames.enumerated(){
        let (input,clip)=try f.input(tick:n)
        let plan=try CityHeliosFacadeHostPlan(pack:pack,input:input,clip:clip)
        try require(plan.rows.count==f.detail.count,"source view tile count \(n)")
        for (r,original) in zip(plan.rows,f.detail){
            let actual:[Double]=[Double(r.mesh.id),Double(r.start),Double(r.count),Double(r.omitted),r.inner ? 1:0,r.offsetX,r.offsetZ]
            try require(actual==original,"direct original ordered draw equality \(n) \(actual) vs \(original)")
            try require(r.runs.allSatisfy{$0.lowerBound>=r.start && $0.upperBound<=r.start+r.count && $0.count%3==0},"static run containment")
            covered.insert(r.mesh.id);total+=1;omitted+=r.omitted;if r.mesh.lane == .extra{extraRows+=1}
        }
        if plan.rows.contains(where:{$0.mesh.lane == .extra}){missingFrames+=1}
        if input.z<0 && firstOutside==nil{firstOutside=f}
    }
    try require(frames.count==832&&total==9350&&extraRows==117&&missingFrames==45&&covered.count==95&&omitted==120024,"exact source witness counts")
    var rejects=0
    func reject(_ expected:CityHeliosFacadeError,_ f:()throws->Void)throws{
        do{try f();throw Failure("invalid data admitted: \(expected)")}
        catch let e as CityHeliosFacadeError{try require(e==expected,"incorrect rejected cause \(e) vs \(expected)");rejects+=1}
    }
    try reject(.missingTile(0)){_=try pack.selection(id:0,indices:0..<3)}
    try reject(.missingTile(-1)){_=try pack.selection(id:-1,indices:0..<3)}
    try reject(.layout){_=try pack.selection(id:77,indices:1..<3)}
    try reject(.layout){_=try pack.selection(id:77,indices:0..<1000000)}
    let (i,c)=try frames[0].input(tick:0)
    func moved(x:Double,z:Double,eye:[Double]?=nil,reach:Double=305.76,width:Int=896,planes:[[Double]]?=nil)->CityTerrainVisualInput{
        .init(x:x,z:z,eye:eye ?? i.eye,planes:planes ?? i.planes,reach:reach,width:width,height:414,tick:0)
    }
    for tile in [152,153,172,132,191] {
        let x=Double(tile%18*120-1020),z=Double(tile/18*120-1020)
        try reject(.view){_=try CityHeliosFacadeHostPlan(pack:pack,input:moved(x:x,z:z,eye:[x,0,z]),clip:c)}
    }
    try reject(.view){_=try CityHeliosFacadeHostPlan(pack:pack,input:moved(x:i.x,z:i.z,reach:464),clip:c)}
    try reject(.view){_=try CityHeliosFacadeHostPlan(pack:pack,input:moved(x:i.x,z:i.z,width:414),clip:c)}
    try reject(.view){_=try CityHeliosFacadeHostPlan(pack:pack,input:moved(x:i.x,z:i.z,eye:[i.x+7,2,i.z]),clip:c)}
    var wrongPlanes=i.planes;wrongPlanes[0][3]+=1
    try reject(.view){_=try CityHeliosFacadeHostPlan(pack:pack,input:moved(x:i.x,z:i.z,planes:wrongPlanes),clip:c)}
    // The existing source material/plan still refuses an expanded player; a
    // valid numerical fixture is only used to prove the old gate, not to draw.
    var values=[[Float]](repeating:[0,0,0,0],count:16)
    values[7]=[0.64,10.6,0,0];values[13]=[305.76,660.04,0,0];values[14]=[0,0,0,38]
    let valid=try CityStockTerrainUniforms.clearHeliosFourTileChase(values,sourceX:0,sourceZ:127)
    let (o,oc)=try firstOutside!.input(tick:1)
    do{_=try CityStockTerrainUniforms.clearHeliosFourTileChase(values,sourceX:o.x,sourceZ:o.z);throw Failure("legacy material unexpectedly widened")}
    catch CityStockTerrainError.unsupported{rejects+=1}
    do{_=try CityBuildingsDrawPlan(pack:base,input:o,glClipColumns:oc,material:valid);throw Failure("legacy draw plan unexpectedly widened")}
    catch CityBuildingsVisualError.unsupported{rejects+=1}
    // Corruption/missing data and symlink intake, exercising actual loader.
    let f=FileManager.default,t=root.appendingPathComponent("mutated")
    try f.createDirectory(at:t,withIntermediateDirectories:false)
    defer{try? f.removeItem(at:t)}
    let receipt="SupplementReceipt.v1.json",asset="ExtraFacades.native.bin"
    try f.copyItem(at:supRoot.appendingPathComponent(receipt),to:t.appendingPathComponent(receipt))
    try reject(.layout){_=try CityHeliosFacadeSupplement.load(base:base,supplementRoot:t)}
    let assetURL=t.appendingPathComponent(asset)
    var d=pack.extra;d[0] ^= 1;try d.write(to:assetURL)
    try reject(.source){_=try CityHeliosFacadeSupplement.load(base:base,supplementRoot:t)}
    try pack.extra.dropLast().write(to:assetURL)
    try reject(.layout){_=try CityHeliosFacadeSupplement.load(base:base,supplementRoot:t)}
    try f.removeItem(at:assetURL)
    try f.createSymbolicLink(at:assetURL,withDestinationURL:supRoot.appendingPathComponent(asset))
    try reject(.layout){_=try CityHeliosFacadeSupplement.load(base:base,supplementRoot:t)}
    try f.removeItem(at:assetURL);try pack.extra.write(to:assetURL)
    let receiptURL=t.appendingPathComponent(receipt);var modified=try Data(contentsOf:receiptURL);modified[0] ^= 1;try modified.write(to:receiptURL)
    try reject(.source){_=try CityHeliosFacadeSupplement.load(base:base,supplementRoot:t)}
    let onDisk=try Data(contentsOf:baseRoot.appendingPathComponent("BuildingTiles.native.bin"))
    try require(onDisk==base.geometry && CityHeliosFacadeSupplement.digest(onDisk)==CityBuildingsVisualPack.geometrySHA256,"original geometry untouched")
    print("X36_HELIOS_HOST 108 meshes, \(frames.count) original views, \(total) ordered ranges, \(extraRows) supplemented ranges in \(missingFrames) views, \(omitted) explicitly omitted indices, \(rejects) rejects")
 }
}
