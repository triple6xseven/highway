import Foundation
@main enum HighwayFullSceneHostChecks {
    typealias D=HighwayFullSceneFixtureDriver
    struct Compare {
        var numeric=0,maxAbsolute=0.0,maxPath="",uniforms=0,bitExact=0
        mutating func scalar(_ a:Double,_ b:Double,_ p:String)throws{let d=abs(a-b),limit=max(2e-5,abs(b)*2e-7);guard a.isFinite,b.isFinite,d<=limit else{throw D.Failure(description:"\(p) native \(a) vs source \(b), delta \(d), limit \(limit)")};numeric+=1;if d>maxAbsolute{maxAbsolute=d;maxPath=p}}
        mutating func array(_ a:[Double],_ b:[Double],_ p:String)throws{try D.require(a.count==b.count,p+" shape");for (i,v) in zip(a,b).enumerated(){try scalar(v.0,v.1,p+"[\(i)]")}}
        mutating func floats(_ a:[Float]?,_ b:[Float]?,_ p:String)throws{try D.require((a==nil)==(b==nil),p+" optional");if let a,let b{try D.require(a.count==b.count,p+" count");for (i,v) in zip(a,b).enumerated(){try scalar(Double(v.0),Double(v.1),p+"[\(i)]");if v.0.bitPattern==v.1.bitPattern{bitExact+=1}}}}
        mutating func uniform(_ a:NativeHighwayFullVisualFrame.Value,_ b:NativeHighwayFullVisualFrame.Value,_ p:String)throws{switch (a,b){case (.number(let x),.number(let y)):try scalar(x,y,p);case (.vector(let x),.vector(let y)):try array(x,y,p);default:try D.require(a==b,p+" typed identity \(a) vs \(b)")};uniforms+=1}
    }
    static func main()throws {
        let a=CommandLine.arguments,root=URL(fileURLWithPath:a[1]),stock=URL(fileURLWithPath:a[2]),camera=URL(fileURLWithPath:a[3]),tape=URL(fileURLWithPath:a[4]),plaza=URL(fileURLWithPath:a[5]);var c=Compare(),frames=0,roadWords=0,npcs=0,hidden=0,active=Set<String>();let I:[Double]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
        let desc=try Data(contentsOf:plaza),shell=try Data(contentsOf:stock.appendingPathComponent("data/eb96fa8630d0899131b116bbf49363eab1f24f532a3f4648f946607f39755378.bin")),wheel=try Data(contentsOf:stock.appendingPathComponent("data/e93fe5294141ddfd5897f3c0577561f9d06b7a940619a35523168e7b72ffb3ae.bin"))
        try D.run(sceneRoot:root,stockRoot:stock,cameraFile:camera,source:tape,plazaFile:plaza,sha256:{ $0==shell ? a[6]:$0==wheel ? a[7]:$0==desc ? a[8]:"" }){domain,p,e in
            try domain.validateForEncoding(p.visual);try c.scalar(p.visual.station,e.station,e.id+" station");try c.scalar(p.visual.atmosphere.sea,e.atmosphere.sea,e.id+" sea");try c.scalar(p.visual.atmosphere.magic,e.atmosphere.magic,e.id+" magic");try c.scalar(p.dream,e.dream,e.id+" dream");try c.array(p.camera.projection,e.camera.projection,e.id+" projection");try c.array(p.camera.viewInverse,e.camera.viewInverse,e.id+" view");try c.array(p.fogColor,e.fog.color,e.id+" fog color");try c.scalar(p.fogFar,e.fog.far,e.id+" fog far");try D.require(p.stock.heroVisible==e.stock.heroVisible && p.stock.near==e.stock.near && p.stock.supported==e.stock.supported,e.id+" actual source stock state")
            let raw=try Data(contentsOf:root.appendingPathComponent(e.roadBlob.path));try D.require(raw.count==67480,e.id+" road byte bounds");let road:[Float]=raw.withUnsafeBytes{b in stride(from:0,to:b.count,by:4).map{Float(bitPattern:UInt32(littleEndian:b.loadUnaligned(fromByteOffset:$0,as:UInt32.self)))}};try c.floats(p.visual.road,road,e.id+" original road");roadWords+=road.count
            try D.require(Set(p.visual.batches.keys)==Set(e.packets.map(\.id)),e.id+" exact pool identities")
            for b in e.packets{let m=p.visual.batches[b.id]!;try D.require(m.count==b.count,e.id+" \(b.id) count \(m.count) vs \(b.count)");for (name,x,y) in [("matrix",m.matrix,b.matrix),("opacity",m.opacity,b.opacity),("livery",m.livery,b.livery),("board",m.board,b.board),("atlas",m.atlas,b.atlas),("instanceColor",m.instanceColor,b.instanceColor)]{try c.floats(x,y,e.id+" \(b.id) \(name)")};if m.count>0{try D.require(b.world==I,e.id+" actual original mesh root");active.insert(b.id);let u=try p.sourceMaterialInputs(for:b.id);for (key,v) in u{guard let x=b.uniforms[key]else{throw D.Failure(description:e.id+" \(b.id) missing source uniform \(key)")};try c.uniform(v,x,e.id+" \(b.id) uniform \(key)")}}}
            npcs+=p.visual.visibleTraffic;if !p.stock.heroVisible{hidden+=1};frames+=1
        }
        try D.require(frames==54 && active.count==35 && npcs>0 && hidden>0,"actual full native source scene packet scope")
        print("FREE_RIDE_ACTUAL_NATIVE_COMPLETE_SCENE_INPUTS_PASS",frames,"actual source road words",roadWords,"numeric",c.numeric,"bitExact",c.bitExact,"material uniform receipts",c.uniforms,"max",c.maxAbsolute,"path",c.maxPath,"sourceNPCDraws",npcs,"activePools",active.count,"damageHiddenFrames",hidden,"actualStage=false Metal=false productActivation=false")
    }
}
