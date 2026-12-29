import Foundation
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fail(what)}}
private struct Original:Decodable {
    struct Camera:Decodable{let permitted:Bool;let eye,glClip:[Double];let planes:[[Double]]}
    struct State:Decodable{let x,z:Double}
    struct Row:Decodable{let tick,warp:Int;let phase:String;let actionIndex:Int?;let supported:Bool;let state:State?;let camera:Camera?;let width,height:Int?}
    struct Trace:Decodable{let name:String;let rows:[Row]};let traces:[Trace]
}
private struct Material:Decodable {
    struct Row:Decodable{let allowed,blocked:Bool;let raw:[[Float]]?}
    struct Trace:Decodable{let name:String;let rows:[Row]};let traces:[Trace]
}
private struct Witness:Decodable {
    struct Row:Decodable {
        struct Tile:Decodable{let id,start,count:Int;let inner:Bool;let offset:[Double]}
        let trace,phase:String;let tick,warp:Int;let actionIndex:Int?;let rows:[Tile]
    };let rows:[Row]
}
private struct Population:Decodable {
    struct Row:Decodable {let trace,phase:String;let tick,warp:Int;let actionIndex:Int?;let ordered:[[String]]};let rows:[Row]
}
@main private struct BuildingChecks {
    static func main()throws {
        let a=CommandLine.arguments,d=JSONDecoder();try require(a.count==6,"root, advanced source, material oracle, actual source selection, actual original population")
        func bytes(_ i:Int)throws->Data{try Data(contentsOf:URL(fileURLWithPath:a[i]))}
        let pack=try CityBuildingsVisualPack.load(root:URL(fileURLWithPath:a[1])),source=try d.decode(Original.self,from:bytes(2)),material=try d.decode(Material.self,from:bytes(3)),witness=try d.decode(Witness.self,from:bytes(4)),population=try d.decode(Population.self,from:bytes(5))
        try require(source.traces.map(\.name)==material.traces.map(\.name),"source/material trace identity")
        var cursor=0,pop=0,rows=0,drawCalls=0,omitted=0,totalIndices=0,unique=Set<Int>(),firstPlan:CityBuildingsDrawPlan?,maxDraws=0
        for (t,m) in zip(source.traces,material.traces){for (s,v) in zip(t.rows,m.rows){guard s.supported,s.camera?.permitted==true else{continue};let o=population.rows[pop];pop+=1;guard v.allowed else{continue}
            let w=witness.rows[cursor];try require(w.trace==t.name&&w.tick==s.tick&&w.warp==s.warp&&w.phase==s.phase&&w.actionIndex==s.actionIndex,"actual source identity")
            try require(o.trace==w.trace&&o.tick==w.tick&&o.warp==w.warp&&o.phase==w.phase&&o.actionIndex==w.actionIndex,"independent RenderList identity")
            let c=s.camera!,input=CityTerrainVisualInput(x:s.state!.x,z:s.state!.z,eye:c.eye,planes:c.planes,reach:305.76,width:s.width!,height:s.height!,tick:s.tick),clip=stride(from:0,to:16,by:4).map{SIMD4(c.glClip[$0],c.glClip[$0+1],c.glClip[$0+2],c.glClip[$0+3])},uniform=try CityStockTerrainUniforms.clearHeliosFourTileChase(v.raw!,sourceX:s.state!.x,sourceZ:s.state!.z)
            let plan=try CityBuildingsDrawPlan(pack:pack,input:input,glClipColumns:clip,material:uniform)
            try require(plan.rows.count==w.rows.count,"source tile count \(cursor)")
            for (p,r) in zip(plan.rows,w.rows){try require(p.id==r.id&&p.inner==r.inner&&p.start==r.start&&p.count==r.count&&p.offsetX==r.offset[0]&&p.offsetZ==r.offset[2],"exact original tile/window/material \(cursor) \(p.id) vs \(r.id)");try require(p.runs.allSatisfy{$0.lowerBound>=p.start&&$0.upperBound<=p.start+p.count&&$0.count%3==0},"static range containment");unique.insert(p.id);rows+=1;totalIndices+=p.count;omitted+=p.omitted}
            let order=o.ordered.compactMap{entry -> Int? in guard entry[0].hasPrefix("building.tile.") else{return nil};return Int(entry[0].split(separator:".").last!)}
            try require(plan.ordered.map(\.id)==order,"original Three opaque tile sort \(cursor) \(plan.ordered.map(\.id)) expected \(order)")
            if firstPlan==nil{firstPlan=plan;try require(plan.rows.count==13&&plan.drawCalls>0,"original Orbital visible architecture")};drawCalls+=plan.drawCalls;maxDraws=max(maxDraws,plan.drawCalls);cursor+=1
        }}
        try require(cursor==2702&&witness.rows.count==2702&&pop==3080&&rows==26097&&unique.count==41&&omitted>0,"exact source coverage")
        let first=firstPlan!,i=first.input,clip=first.clip.map{SIMD4<Double>($0)}
        var negative=0
        func reject(_ body:()throws->Void)throws{do{try body();throw Fail("foreign input admitted")}catch is CityBuildingsVisualError{negative+=1}}
        try reject{_=try CityBuildingsDrawPlan(pack:pack,input:i,glClipColumns:[],material:first.uniform)}
        var wrong=clip;wrong[0].x+=0.1;try reject{_=try CityBuildingsDrawPlan(pack:pack,input:i,glClipColumns:wrong,material:first.uniform)}
        let foreign=CityTerrainVisualInput(x:900,z:i.z,eye:i.eye,planes:i.planes,reach:i.reach,width:i.width,height:i.height,tick:i.tick);try reject{_=try CityBuildingsDrawPlan(pack:pack,input:foreign,glClipColumns:clip,material:first.uniform)}
        let temp=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString);try FileManager.default.createDirectory(at:temp,withIntermediateDirectories:true);defer{try? FileManager.default.removeItem(at:temp)}
        let root=URL(fileURLWithPath:a[1]);for f in ["buildings.v1.json","BuildingTiles.native.bin","stores.rgba8","passes.rgba8","facade.vertex.glsl","facade.fragment.glsl"]{try FileManager.default.copyItem(at:root.appendingPathComponent(f),to:temp.appendingPathComponent(f))}
        let path=temp.appendingPathComponent("BuildingTiles.native.bin");var data=try Data(contentsOf:path);data[123]^=1;try data.write(to:path);try reject{_=try CityBuildingsVisualPack.load(root:temp)}
        try require(negative==4,"negative controls")
        print("X34 actual buildings PASS views=\(cursor) sourceTiles=\(rows) unique=\(unique.count) indices=\(totalIndices) omittedDynamicIndices=\(omitted) staticDrawCalls=\(drawCalls) maxCalls=\(maxDraws) initial=\(first.drawCalls) initialOmitted=\(first.omittedIndices) negative=\(negative); CPU only")
    }
}
