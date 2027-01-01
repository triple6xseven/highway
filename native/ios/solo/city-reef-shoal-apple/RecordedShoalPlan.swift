import Foundation

enum ShoalProbeError:Error {case message(String)}
func need(_ yes:Bool,_ what:String)throws{if !yes{throw ShoalProbeError.message(what)}}
func nonnil<T>(_ x:T?,_ what:String)throws->T{guard let x else{throw ShoalProbeError.message(what)};return x}

struct ShoalCapsule:Decodable {
    static let sha="9e97a45e410869daa9474f75c7772257bfcb559d1ff9116fc1ef5c06b18f4445"
    struct SourceFrame:Decodable {
        struct Range:Decodable{let start,count:Int}
        struct Order:Decodable {let name:String,order,count,variant:Int,z:Double,sphere:[Double]}
        struct Hist:Decodable{let scatter,lastTime,dt:Double,inner:Bool}
        let sourceIndex:Int,real:Bool,route,label,sequence:String?,tick:Int?,count:Int,eco,outer:Bool
        let x,z,time,depth,nitro,airY,flow:Double
        let group:[Double],ids:[[Int]],matrix,cameraRaw,uniform:Data,ranges:[Range],history:Hist,order:[Order]
        let eye:[Double],view,projection,clip:[[Double]]
        var sequenceKey:String{real ? route!:sequence!}
        func input()throws->CityReefShoalInput{
            try need(cameraRaw.count==384,"exact source camera raw 48 Double words")
            let m=cameraRaw.withUnsafeBytes{q in (0..<48).map{Double(bitPattern:UInt64(littleEndian:q.loadUnaligned(fromByteOffset:$0*8,as:UInt64.self)))}}
            func mat(_ start:Int)->[SIMD4<Double>]{(0..<4).map{let a=start+$0*4;return .init(m[a],m[a+1],m[a+2],m[a+3])}}
            let a=mat(0),b=mat(16),c=mat(32)
            try need(a.map{[$0.x,$0.y,$0.z,$0.w]}==view&&b.map{[$0.x,$0.y,$0.z,$0.w]}==projection&&c.map{[$0.x,$0.y,$0.z,$0.w]}==clip,"authenticated raw signed camera words")
            return .init(x:x,z:z,time:time,depth:depth,nitro:nitro,airY:airY,flow:flow,eco:eco,view:a,projection:b,clip:c)
        }
    }
    struct Sample:Decodable {
        struct Marker:Decodable{let left,width:Int,nearDepth,farDepth:Float}
        struct SourceOrder:Decodable{let layer:String,order,count,objectID,materialID,materialVariant:Int,z:Double,cachedSphereCenter:[Double]?}
        let sourceIndex,width,height,count,glScanPixels,glPrefixColorDiff,glPrefixDepthDiff:Int
        let key,control:String,route:String?,tick:Int?,real,expectTail:Bool
        let originalMatrix,originalUniform:Data
        let marker:Marker
        let originalRank5Order:[SourceOrder]
    }
    let schema:Int,originalSourceRevision,sourceTree,sourceCommit,sourceFixtureSHA,sourceActionSHA,sourcePriorStageSHA,sourceOrderSHA,sourceNativeSHA,assetSHA,vertexSHA,fragmentSHA:String
    let scanSHAs:[String],frames:[SourceFrame],samples:[Sample]
    static func decode(_ b:Data)throws->Self{
        try need(CityArchiveDigest.hex(b)==sha,"exact compact original source history")
        let x=try JSONDecoder().decode(Self.self,from:b)
        try need(x.schema==1&&x.originalSourceRevision=="9c9b6057e748332cb172de3b7a96a4158debb9c6"&&x.sourceTree=="b6ee798ba74c022ec92094864d083bbe56fb7cd1"&&x.sourceCommit=="0758bfa","exact pinned source")
        try need(x.sourceFixtureSHA=="03d11535fe61c84a5551d76f9ef96b39d6ab6064057533a3f3e99115a087b8eb"&&x.sourceNativeSHA=="524dbc6c073ebc92cdf570f006eb6bdbaddfff2e4d8e279fcfb9005110610a2a"&&x.assetSHA==CityReefShoalPack.sourceSHA&&x.frames.count==34&&x.samples.count==8,"exact component and compact source prefixes")
        try need(x.samples.map(\.count)==[0,0,0,65,65,52,65,120]&&x.samples.map(\.real)==[true,true,true,true,true,true,false,false],"exact dormant/actual>4KiB/visible source controls")
        return x
    }
}
/// Standalone source-history fixture. This is not a CityAsterionSourceFrame,
/// not an actual Stage, no product/presentation permit. Execute actual
/// frozen source selector over every selected precursor in original order.
struct RecordedShoalPlan {
    let sample:ShoalCapsule.Sample
    let nativeRows:Data
    let uniform:CityReefShoalUniform?
    let exactMatrixWords,nearZeroWords:Int
    let nearZeroResidual:Double
    var nativeUniformBytes:Data{if let u=uniform{return withUnsafeBytes(of:u){Data($0)}};return Data()}
    @MainActor static func prepare(_ cap:ShoalCapsule,_ pack:CityReefShoalPack)throws->[Self]{
        let selected=Dictionary(uniqueKeysWithValues:cap.samples.map{($0.sourceIndex,$0)})
        var selector=try CityReefShoalSelector(pack),seq="",plans=[Self](),previousIndex = -1
        for f in cap.frames{
            try need(f.sourceIndex>previousIndex,"chronological compact source indices");previousIndex=f.sourceIndex
            if seq != f.sequenceKey{selector=try CityReefShoalSelector(pack);seq=f.sequenceKey}
            let i=try f.input(),r=try selector.prepare(i)
            try need(r.outer==f.outer&&r.count==f.count&&[r.group.x,r.group.y,r.group.z]==f.group,"exact source active group")
            let hist=r.history,ref=f.history
            try need(hist.scatter==ref.scatter&&hist.lastTime==ref.lastTime&&hist.dt==ref.dt&&hist.inner==ref.inner,"exact original source recurrence")
            try need(selector.idsForHost(r)?.map{[$0.n,$0.i,$0.slot]}==f.ids,"exact original source identities")
            if let range=r.range{try need(f.ranges.count==1&&f.ranges[0].start==range.start&&f.ranges[0].count==range.count,"exact original range")}else{try need(f.ranges.isEmpty,"hidden original range")}
            if let a=r.order{
                try need(f.order.count==1&&a.rank==f.order[0].order&&a.count==f.order[0].count&&a.variant==f.order[0].variant&&a.clipZ==f.order[0].z,"exact local source sort")
                let p=a.sphere,q=f.order[0].sphere
                try need([p.center.x,p.center.y,p.center.z,p.radius]==q,"exact cached source sphere")
            }else{try need(f.order.isEmpty,"hidden local source sort")}
            let native=try selector.withActiveBytes(r){Data($0)} ?? Data()
            try need(native.count==f.matrix.count&&native.count==r.count*64,"exact bounded native/source length")
            var exact=0,near=0,maxDelta=0.0
            for k in 0..<native.count/4{
                let a=native.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:k*4,as:UInt32.self))},b=f.matrix.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:k*4,as:UInt32.self))}
                if a==b{exact+=1}else{
                    let p=Double(Float(bitPattern:a)),q=Double(Float(bitPattern:b))
                    try need(k%16==9&&abs(p)<1e-15&&abs(q)<1e-15&&abs(p-q)<1e-15,"non-cancellation source difference")
                    near+=1;maxDelta=max(maxDelta,abs(p-q))
                }
            }
            let u=r.count>0 ? try CityReefShoalUniform.source(i):nil
            if let u{try need(withUnsafeBytes(of:u){Data($0)}==f.uniform,"exact original uniform bytes")}
            else{try need(f.uniform.isEmpty,"hidden source no uniform")}
            if let s=selected[f.sourceIndex]{
                try need(s.real==f.real&&s.route==f.route&&s.tick==f.tick&&s.count==f.count&&s.originalMatrix==f.matrix&&s.originalUniform==f.uniform,"exact selected authentic source record")
                try need(s.width==986&&s.height==455&&s.marker.left>=0&&s.marker.left+s.marker.width<=s.width&&s.marker.nearDepth==0.5&&s.marker.farDepth>0.999,"fixed actual extent and explicit synthetic controls")
                if s.real{
                    let q=s.originalRank5Order
                    for a in q{try need(a.order == -5 && a.materialVariant==2,"recorded original rank−5 ties")}
                    for (a,b) in zip(q,q.dropFirst()){try need(a.z>b.z || a.z==b.z&&a.objectID<b.objectID,"actual original reverse-depth/object tie order")}
                    let shoal=q.filter{$0.layer=="shoal"}
                    try need(shoal.count==(r.count>0 ? 1:0),"original rank−5 shoal presence")
                    if let key=shoal.first,let a=r.order{
                        try need(key.count==r.count&&key.z==a.clipZ&&key.cachedSphereCenter==[a.sphere.center.x,a.sphere.center.y,a.sphere.center.z],"actual source rank−5 local clip/sphere matches independent renderer")
                    }
                }else{try need(s.originalRank5Order.isEmpty,"controlled source is not prior Stage order")}
                plans.append(.init(sample:s,nativeRows:native,uniform:u,exactMatrixWords:exact,nearZeroWords:near,nearZeroResidual:maxDelta))
            }
        }
        try need(plans.map{$0.sample.sourceIndex}==cap.samples.map(\.sourceIndex),"all compact original source samples in order")
        return plans
    }
}
