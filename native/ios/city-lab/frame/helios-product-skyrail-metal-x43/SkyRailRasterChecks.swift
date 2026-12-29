import Foundation

struct SkyRailFixtureX43:Decodable {
    struct Rail:Decodable {let count:Int,matrixSHA256,matrix,color:String}
    struct Frame:Decodable {
        let id:String,sourceIndex,controlIndex,order:Int?,x,z,trafficClock,reach:Double
        let rail:Rail,planes:[[Double]],eye,view,projection:[Double],material:[[Float]],covered,negative,calls,triangles:Int,sha256:String
        func plan(_ pack:CityHeliosRailRelicAssets,lane:CitySkyRailDrawPlanX43.Lane? = nil,material override:[[Float]]?=nil,planes planeOverride:[[Double]]?=nil,camera:[Double]?=nil,width:Int=896)throws->CitySkyRailDrawPlanX43{
            let e=camera ?? eye;guard e.count==3 else{throw CitySkyRailDrawErrorX43.view}
            return try .init(mesh:CitySkyRailDrawPlanX43.Mesh(pack),x:x,z:z,trafficClock:trafficClock,reach:reach,eye:SIMD3(e[0],e[1],e[2]),glProjection:projection,view:view,planes:planeOverride ?? planes,material:override ?? material,width:width,height:414,lane:lane ?? (controlIndex == nil ? .stockDryClearReduced : .referenceCameraControl))
        }
    }
    let schema:Int,sourceRevision,sourceTree:String,width,height:Int,orientation,rawSHA256,gzipSHA256:String,cases:[Frame]
    static let sourceSHA="0264955291a505d4d1db94216a11a1de490db840562178d503fb7183201ff960"
    static let rawSHA="3b06649f0d4f645b8f1eee1068b76f2fcc7286aeb39044e8d79f7b0d7e693105"
    static func load(_ manifest:URL,_ raster:URL)throws->(Self,Data){
        let data=try Data(contentsOf:manifest),raw=try Data(contentsOf:raster)
        guard data.count==27151,CityArchiveDigest.hex(data)==sourceSHA,raw.count==17805312,CityArchiveDigest.hex(raw)==rawSHA else{throw CitySkyRailDrawErrorX43.source}
        let s=try JSONDecoder().decode(Self.self,from:data)
        guard s.schema==1,s.sourceRevision==CityTileGrid.sourceRevision,s.sourceTree==CityTileGrid.sourceTree,s.width==896,s.height==414,s.orientation=="RGBA8_sRGB_lowerLeft",s.rawSHA256==rawSHA,s.cases.count==12 else{throw CitySkyRailDrawErrorX43.source}
        return (s,raw)
    }
}
private func require(_ yes:Bool,_ what:String)throws {if !yes{print("X43_FAIL",what);throw CitySkyRailDrawErrorX43.source}}
private func refused(_ label:String,_ error:CitySkyRailDrawErrorX43,_ f:()throws->Void)throws{
    do{try f();throw CitySkyRailDrawErrorX43.source}catch let actual as CitySkyRailDrawErrorX43{try require(actual==error,label)}
}
@main struct SkyRailRasterChecksX43 {
    @MainActor static func main()throws {
        let args=CommandLine.arguments
        let assets=try CityHeliosRailRelicAssets.load(from:URL(fileURLWithPath:args[1])),(fixture,pixels)=try SkyRailFixtureX43.load(URL(fileURLWithPath:args[2]),URL(fileURLWithPath:args[3]))
        try CitySkyRailDrawPlanX43.validateMesh(assets)
        var total=0,rows=0,vertical=Set<Int>(),empty=0,activeEmpty=0,negative=0
        for (i,s) in fixture.cases.enumerated(){
            let p:CitySkyRailDrawPlanX43;do{p=try s.plan(assets)}catch{print("X43_PLAN_CASE_FAIL",s.id,error);throw error};let range=i*896*414*4..<(i+1)*896*414*4,raw=pixels.subdata(in:range)
            try require(CityArchiveDigest.hex(raw)==s.sha256,"source raster case \(s.id)")
            try require(p.rows.count==s.rail.count,p.rows.isEmpty ? "zero selection": "source selection count")
            try require(CityHeliosSkyRailSelection.matrixBytes(p.rows)==Data(base64Encoded:s.rail.matrix)&&CityHeliosSkyRailSelection.colorBytes(p.rows)==Data(base64Encoded:s.rail.color),"exact original matrix/colors \(s.id)")
            try require(p.drawCalls==s.calls&&p.indexCount==s.triangles*3&&p.instanceBytes==s.rail.count*80&&p.columns.count==s.rail.count*5,"exact original draw count \(s.id)")
            for (j,r) in p.rows.enumerated(){
                let c=p.columns[j*5+4];try require(c==SIMD4(r.color.x,r.color.y,r.color.z,0),"linear color, no second sRGB decode")
                if assets.lines[r.line].vertical{vertical.insert(r.line)}
                for k in 0..<4{let a=p.columns[j*5+k],b=Array(r.matrix[k*4..<(k+1)*4]);try require([a.x,a.y,a.z,a.w]==b,"instance packet order")}
            }
            var hit=0
            for j in stride(from:3,to:raw.count,by:4){let a=raw[j];try require(a==0||a==255,"source alpha");if a==255{hit+=1}else{try require(raw[j-1]==0&&raw[j-2]==0&&raw[j-3]==0,"source empty pixel")}}
            try require(hit==s.covered,"source coverage")
            if s.rail.count==0{empty+=1;try require(hit==0,"inactive")};if s.rail.count>0&&hit==0{activeEmpty+=1};total+=hit;rows+=p.rows.count;negative+=s.negative
            // The recipe records the observed source ordering for actual
            // source views; synthetic controls carry no product order.
            if s.sourceIndex != nil {try require((s.order != nil && s.order!>=0)==(!p.rows.isEmpty),"source facade ordering")}
        }
        try require(total==23092&&rows==44&&vertical==Set([1,3])&&empty==2&&activeEmpty==2&&negative==75,"entire calibrated source population")
        for (n,want) in [(0,[]),(1,[0..<1]),(48,[0..<48]),(49,[0..<48,48..<49]),(72,[0..<48,48..<72])]{let got=try CitySkyRailDrawPlanX43.batches(n);try require(got==want,"bounded frame bytes \(n)")}
        try refused("over original 72 budget",.scope){_=try CitySkyRailDrawPlanX43.batches(73)}
        try refused("negative budget",.scope){_=try CitySkyRailDrawPlanX43.batches(-1)}
        let s=fixture.cases[0]
        try refused("synthetic camera cannot enter actual lane",.scope){_=try fixture.cases[6].plan(assets,lane:.stockDryClearReduced)}
        try refused("actual camera cannot enter control lane",.scope){_=try s.plan(assets,lane:.referenceCameraControl)}
        try refused("PC/non-stock lane",.scope){_=try s.plan(assets,lane:.other)}
        try refused("changed dimensions",.scope){_=try s.plan(assets,width:895)}
        try refused("wrong eye",.view){_=try s.plan(assets,camera:[s.eye[0]+1,s.eye[1],s.eye[2]])}
        var bad=s.planes;bad[0][3]+=1;try refused("wrong source frustum",.view){_=try s.plan(assets,planes:bad)}
        for (i,j,value):(Int,Int,Float) in [(12,3,0.01),(10,2,0.4),(11,0,0.2),(13,3,1),(13,0,306),(1,0,2),(2,0,.nan),(0,0,0)]{
            var m=s.material;m[i][j]=value;try refused("changed material \(i)/\(j)",.material){_=try s.plan(assets,material:m)}
        }
        print("X43_SKYRAIL_HOST \(fixture.cases.count)/12 actual original WebGL layer records, \(rows) exact native instances, \(total) source pixels, 2 empty selections, 2 fully dissolved active views, vertical lines 1+3; 16 negative plan controls, no GPU claim")
        #if canImport(Metal)
        if args.count==5 {try AppleSkyRailRasterChecksX43.run(assets:assets,fixture:fixture,pixels:pixels,library:URL(fileURLWithPath:args[4]))}
        #endif
    }
}
