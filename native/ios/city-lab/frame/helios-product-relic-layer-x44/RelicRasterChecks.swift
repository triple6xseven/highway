import Foundation

struct RelicRasterFixtureX44:Decodable {
    struct Frame:Decodable {
        let id,kind:String,sourceIndex,order:Int?,reduced:Bool,x,z,time:Double,prototype:Bool,found:[Int]?,left:Int?,eye,view,projection:[Double],planes:[[Double]],relic:RelicSourceRowsX44.Relic,covered,negative,calls,triangles:Int,sha256:String
        func read(run:UUID=UUID(),continuity:UUID=UUID(),presentation:UInt64=1,huntRevision:UInt64=1)throws->CityRelicSessionReadX44 {
            let state=try CityRelicReadStateX44(x:x,z:z,time:time,prototype:prototype,reduced:reduced,hunt:.init(found:found,left:left)),v=try CityRelicViewX44(lane:sourceIndex==nil ? .sourceControl:.stockChase,eye:eye,projection:projection,view:view,planes:planes,width:896,height:414)
            return .init(run:run,continuity:continuity,presentation:presentation,sessionRevision:1,huntRevision:huntRevision,state:state,view:v)
        }
    }
    let schema:Int,sourceRevision,sourceTree:String,width,height:Int,orientation,rawSHA256,gzipSHA256:String,cases:[Frame]
    static let sourceSHA="3b69f70012cc8e01a0049d217e71bbb08feefe570233f5daae497674a17e79b3",rawSHA="96d6ffddb6e9dd890871d0e72f8ef7778921a875b463f542bd98ad67de778dfd"
    static func load(_ manifest:URL,_ raster:URL)throws->(Self,Data){
        let data=try Data(contentsOf:manifest),raw=try Data(contentsOf:raster)
        guard data.count==25548,CityArchiveDigest.hex(data)==sourceSHA,raw.count==26707968,CityArchiveDigest.hex(raw)==rawSHA else{throw CityRelicLayerErrorX44.source}
        let s=try JSONDecoder().decode(Self.self,from:data)
        guard s.schema==1,s.sourceRevision==CityTileGrid.sourceRevision,s.sourceTree==CityTileGrid.sourceTree,s.width==896,s.height==414,s.orientation=="RGBA8_sRGB_lowerLeft",s.rawSHA256==rawSHA,s.cases.count==18 else{throw CityRelicLayerErrorX44.source}
        return (s,raw)
    }
}
@main struct RelicRasterChecksX44 {
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        let mesh=try CityRelicMeshX44(CityHeliosRailRelicAssets.load(from:URL(fileURLWithPath:a[1]))),(fixture,pixels)=try RelicRasterFixtureX44.load(URL(fileURLWithPath:a[2]),URL(fileURLWithPath:a[3]))
        let source=RelicFixtureReadSourceX44(),authority=CityRelicSessionReadAuthorityX44(source:source),n=fixture.width*fixture.height*4
        var rows=0,covered=0,negative=0,zero=0
        for (i,c) in fixture.cases.enumerated(){
            source.current=try c.read(presentation:UInt64(i+1));let signed=try authority.signCurrent(),p=try CityRelicDrawPlanX44(mesh:mesh,authority:authority,signed:signed),raw=pixels.subdata(in:i*n..<(i+1)*n)
            guard p.selection.rows.map(\.id)==c.relic.ids,p.selection.matrixBytes==Data(base64Encoded:c.relic.matrix),p.columns.count==c.relic.count*4,
                  CityArchiveDigest.hex(raw)==c.sha256,c.triangles==c.relic.count*212,c.calls==(c.relic.count>0 ? 1:0) else{throw CityRelicLayerErrorX44.source}
            if c.sourceIndex != nil {guard (c.order != nil && c.order!>=0)==(!p.selection.rows.isEmpty)else{throw CityRelicLayerErrorX44.source}}
            var hit=0
            for k in stride(from:3,to:raw.count,by:4){let a=raw[k];guard a==0||a==255 else{throw CityRelicLayerErrorX44.source};if a==255{hit+=1}else{guard raw[k-1]==0&&raw[k-2]==0&&raw[k-3]==0 else{throw CityRelicLayerErrorX44.source}}}
            guard hit==c.covered else{throw CityRelicLayerErrorX44.source};if hit==0{zero+=1};covered+=hit;negative+=c.negative;rows+=p.selection.rows.count
            print("X44_RELIC_SOURCE_RASTER \(c.id) rows=\(p.selection.rows.count) actualGLcoverage=\(hit) negative=\(c.negative)")
        }
        guard rows==17,covered==6944,zero==7,negative==1616 else{throw CityRelicLayerErrorX44.source}
        print("X44_RELIC_RASTER_HOST 18/18 sealed actual original WebGL layer records, 17 exact instance matrices, 6944 original covered pixels, 7 empty rasters, exact source pickup visibility; no GPU claim")
        #if canImport(Metal)
        if a.count==5 {try AppleRelicRasterChecksX44.run(mesh:mesh,fixture:fixture,pixels:pixels,library:URL(fileURLWithPath:a[4]))}
        #endif
    }
}
