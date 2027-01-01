import Foundation
private enum Fail:Error {case check(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Fail.check(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T{guard let x=x else{throw Fail.check(what)};return x}
private typealias P=CityReefSourceOrderPlan
private struct Frame:Decodable {
    let route:String,tick,owner,width,height,entries:Int,x,z,reach,fov:Double
    let palette:[Float],material:[[Float]],eye:[Double],view,projection,clip,planes:[[Double]],metalClip:[[Float]]
    let sourceOnly:Bool
    let boundaryVisible:Bool?,boundaryDistance:Double?,boundaryOrigin:[Double]?,boundaryUniform:[[Float]]?
    var key:String{route+":"+String(tick)}
}
private struct Sky:Decodable{
    let label:String,tick,scope,width,height:Int,eye:[Double],uniform:[[Float]],projection,modelView:[Float]
}
private struct OrderReceipt:Decodable{
    struct Material:Decodable {
        let layer,objectType:String;let order,side,blend,src,dst,materialID,objectID,depthFunc:Int
        let transparent,depthWrite,depthTest,forceSinglePass:Bool
    }
    struct Meta:Decodable {
        let route:String,streetOpaqueM:[Int],gardenM,rayM:Int,trafficOpaqueM:[Int],materialFacts:[Material],controlledFlow,groupOrder,cachedFirst,cachedReused:Int
    }
    struct Item:Decodable {
        let layer:String,group,order,objectID,materialID,materialVariant,count:Int
        let z:Double?,cachedSphereCenter:[Double]?
    }
    struct Row:Decodable {
        let route:String,tick,owner:Int,depth:Double,wall,shoal,tide,controlled,sourceCamera,actualLiveSortProvenance:Bool
        let opaque,transparent:[Item]
        var key:String{route+":"+String(tick)}
    }
    let sourceRevision,sourceTree:String,overlap,rows:Int,materialFacts:[Meta],sortVariants:[String],frames:[Row]
}
private struct WraithFrame:Decodable {
    let route:String,tick,owner,width,height:Int,x,z:Double
    let palette:[Float],material:[[Float]],eye:[Double],view,projection,clip,planes:[[Double]]
    let sourceOnly,wraithVisible:Bool
    let wraithCommittedSeconds,wraithRawDepth,wraithStation,wraithTide:Double
    let wraithDust:Int,wraithNear,wraithFar:[UInt32],wraithOrigin:[Double]?,wraithUniformWords:[UInt32]?
    var key:String{route+":"+String(tick)}
}
private struct WhaleWitness:Decodable {
    struct Row:Decodable {
        let label:String,tick:Int,x,z,time,depth:Double,sceneVisible,actualStagePacket:Bool,group:[Double],count:Int,words:[UInt32]
        var key:String{label+":"+String(tick)}
    }
    let routeMatched:Int,samples:[Row]
}
private func words(_ v:[Float])->[UInt32]{v.map(\.bitPattern)}
private func f32(_ a:[[Double]])->[UInt32]{a.flatMap{$0.map{Float($0).bitPattern}}}
private func same(_ a:[[Float]],_ b:[[Float]])->Bool{words(a.flatMap{$0})==words(b.flatMap{$0})}
private func sourceLayer(_ label:String)->P.Layer? {
    if label.hasPrefix("garden."){return .garden}
    switch label {
    case "sky":return .sky
    case "air":return .baseAir
    case "wraith.near":return .wraithNear
    case "wraith.far":return .wraithFar
    case "wraith.dust":return .wraithDust
    case "whale":return .whale
    case "shoal":return .shoal
    case "gliders":return .gliders
    case "plankton":return .plankton
    case "shafts":return .shafts
    case "wall":return .pressureWall
    default:return nil
    }
}
@main enum SourceOrderReceiptChecks {
 static func main()throws {
    let a=CommandLine.arguments;try need(a.count==7,"pinned actual base Stage, boundary Stage, actual sky packets, source order controls, whale source witness, wraith actual Stage. File SHA verification by caller.")
    func read<T:Decodable>(_ i:Int,_ t:T.Type)throws->T{try JSONDecoder().decode(t,from:Data(contentsOf:URL(fileURLWithPath:a[i])))}
    let bases=try read(1,[Frame].self),walls=try read(2,[Frame].self),skies=try read(3,[Sky].self),source=try read(4,OrderReceipt.self),whales=try read(5,WhaleWitness.self),wraiths=try read(6,[WraithFrame].self)
    try need(bases.count==46&&walls.count==62&&skies.count==35&&source.rows==62&&source.overlap==46&&source.frames.count==62&&whales.routeMatched==46&&wraiths.count==61,"actual source receipt counts")
    try need(source.sourceRevision=="9c9b6057e748332cb172de3b7a96a4158debb9c6"&&source.sourceTree=="b6ee798ba74c022ec92094864d083bbe56fb7cd1","exact original source")
    let base=Dictionary(uniqueKeysWithValues:bases.map{($0.key,$0)}),sky=Dictionary(uniqueKeysWithValues:skies.map{($0.label,$0)}),
        visual=Dictionary(uniqueKeysWithValues:source.frames.map{($0.key,$0)}),
        whaleRows=Dictionary(uniqueKeysWithValues:whales.samples.filter(\.actualStagePacket).map{($0.key,$0)}),wraithRows=Dictionary(uniqueKeysWithValues:wraiths.map{($0.key,$0)})
    try need(base.count==46&&sky.count==35&&visual.count==62&&whaleRows.count==46&&wraithRows.count==61,"unique actual source frame identities")
    let tide=try P.TideSeal.verify(id:"tideMap",digest:P.TideSeal.sha,width:192,height:192,byteCount:147456,format:"rgba8-linear",wrap:"repeat",mag:"linear",min:"linear-mipmap-linear",mipmaps:true)
    try need(tide.requiredOwnerAllocations==1&&tide.mipLevels==8&&Set(tide.consumers).count==tide.consumers.count&&Set(tide.consumers)==Set([.terrainInner,.terrainOuter,.sky,.parked,.pressureWall,.garden,.gliders]),"single authenticated terrain tide owner")
    var overlap=0,positive=0,skyVerified=0,skyWordMatches=0,skyWords=0,knownEmptyPairs=0,unknownCore=0,wallVisible=0,wallWords=0,dryWall=0,deepHidden=0,shoalVisible=0,faunaEligible=0,tideVisible=0,whaleFrames=0,whaleInstances=0,whaleWords=0,whaleExact=0,whaleTiny=0,whaleMaxTiny=0.0,variants=Set<String>(),sortRows=0,sourceControlledGarden=0,sourceControlledGlider=0,sourceControlledWhale=0,sourceControlledShoal=0,wraithOverlap=0,wraithVisibleOverlap=0,wraithMatrixWords=0,wraithUniformWords=0,wraithUnknownVisible=0
    var prevRoute="",previousTick=0,sourceTime=0.0
    for f in walls {
        if f.route != prevRoute{prevRoute=f.route;previousTick=0;sourceTime=0}
        try need(f.tick>=previousTick,"ordered actual route packet");for _ in previousTick..<f.tick{sourceTime+=1.0/120.0};previousTick=f.tick
        let q=try nonnil(visual[f.key],"actual source order row "+f.key)
        try need(f.sourceOnly&&f.width==986&&f.height==455&&f.reach==305.76&&f.palette.count==16&&f.material.count==16&&f.material.allSatisfy{$0.count==4}&&f.clip.count==4&&f.clip.allSatisfy{$0.count==4}&&q.controlled&&q.sourceCamera && !q.actualLiveSortProvenance&&q.owner==f.owner,"exact source shape and no live sort claim")
        try need(Float(q.depth).bitPattern==f.palette[13].bitPattern&&f.material[12][3].bitPattern==f.palette[13].bitPattern&&Float(sourceTime*0.31).bitPattern==f.material[12][1].bitPattern,"actual Double depth/Float shader word/tide clock")
        if let old=base[f.key] {
            overlap+=1
            try need(old.owner==f.owner&&old.x==f.x&&old.z==f.z&&old.eye==f.eye&&old.view==f.view&&old.projection==f.projection&&old.clip==f.clip&&old.planes==f.planes&&old.entries==f.entries&&words(old.palette)==words(f.palette)&&same(old.material,f.material)&&same(old.metalClip,f.metalClip),"independent exact Stage receipts match "+f.key)
        }
        let visible=try nonnil(f.boundaryVisible,"actual wall receipt"),distance=try nonnil(f.boundaryDistance,"actual source wall distance")
        try need(visible==q.wall&&visible==(abs(distance)<182),"actual wall source visibility independent of depth")
        if visible {
            let origin=try nonnil(f.boundaryOrigin,"actual wall origin"),actual=try nonnil(f.boundaryUniform,"actual wall uniform")
            try need(origin.count==3&&origin[1]==0&&actual.count==6,"actual wall uniform shape")
            var expected=f.clip.map{$0.map(Float.init)};expected.append([f.material[0][0],f.material[0][1],f.material[0][2],f.material[12][1]]);expected.append([Float(origin[0]),0,Float(origin[2]),0])
            try need(same(expected,actual),"same actual GL clip, eye, tide, origin every wall word "+f.key)
            wallWords+=24;wallVisible+=1;if q.depth==0{dryWall+=1}
        }else{try need(f.boundaryUniform==nil&&f.boundaryOrigin==nil,"hidden wall never encodes stale origin");if q.depth==1{deepHidden+=1}}
        var knownSky:Bool?,knownPalm:Int?,knownParked:Int?
        if f.palette[13]>0 {
            positive+=1
            if let s=sky[f.key] {
                try need(base[f.key] != nil&&s.scope==91&&s.tick==f.tick&&s.width==f.width&&s.height==f.height&&s.eye==f.eye&&s.uniform.count==8&&s.projection.count==16&&s.modelView.count==16,"actual typed sky receipt identity")
                let m=f.material,expected=[m[0],m[1],m[2],m[3],m[12],[m[13][2],0,0,0],m[10],m[11]]
                try need(same(expected,s.uniform)&&words(s.projection)==f32(f.projection),"exact actual shared source material+projection")
                let v=f.view.map{SIMD4<Double>($0)},e=SIMD4(f.eye[0],f.eye[1],f.eye[2],1.0),mv=v[0]*e.x+v[1]*e.y+v[2]*e.z+v[3]*e.w
                let model=[v[0],v[1],v[2],mv].flatMap{[$0.x,$0.y,$0.z,$0.w].map(Float.init)}
                let expectedWords=words(expected.flatMap{$0}+f.projection.flatMap{$0.map(Float.init)}+model),actualWords=words(s.uniform.flatMap{$0}+s.projection+s.modelView)
                // Compare exact numeric values independent of signed-zero
                // serialization, report bit matches separately. Actual
                // original typed sky proof already serialized exact packet.
                try need(model==s.modelView,"exact numeric same model-view")
                skyWords+=actualWords.count;skyWordMatches+=zip(expectedWords,actualWords).filter{$0==$1}.count
                // All 35 actual native p13 packet reads in the independently
                // pinned downstream Stage harness explicitly proved the
                // palm/parked selection is empty on ONLY these exact views.
                knownSky=true;knownPalm=0;knownParked=0;skyVerified+=1;knownEmptyPairs+=1
            }else{unknownCore+=1}
        }
        // Root's independent exact source whale sampler: compare original
        // witness for the 46 same actual frames, and original source
        // constructor controlled count at all 62 actual camera positions.
        let whale=try CityReefWhaleSource.sample(x:f.x,z:f.z,tideTime:sourceTime*0.31,depth:q.depth)
        let actualWhales=q.transparent.first(where:{$0.layer=="whale"})?.count ?? 0
        try need(whale.instances==actualWhales&&whale.shoalVisible==q.shoal,"actual source whale selected count + group gate "+f.key)
        if let w=whaleRows[f.key] {
            try need(w.x==f.x&&w.z==f.z&&w.time==sourceTime*0.31&&w.depth==q.depth&&w.sceneVisible==whale.shoalVisible&&w.group==whale.groupTranslation&&w.count==whale.instances&&w.words.count==whale.words.count,"same original qualified whale source fixture")
            for (a,b) in zip(w.words,whale.words){
                whaleWords+=1
                if a==b{whaleExact+=1}else{let x=Double(Float(bitPattern:a)),y=Double(Float(bitPattern:b));let delta=abs(x-y);try need(abs(x)<1e-15&&abs(y)<1e-15&&delta<1e-15,"root established only tiny near-zero libm residues");whaleTiny+=1;whaleMaxTiny=max(whaleMaxTiny,delta)}
            }
        }
        if whale.instances>0{whaleFrames+=1;whaleInstances+=whale.instances}
        var currentWraith:P.WraithFacts?
        if let w=wraithRows[f.key] {
            wraithOverlap+=1
            try need(w.sourceOnly&&w.owner==f.owner&&w.width==f.width&&w.height==f.height&&w.x==f.x&&w.z==f.z&&w.eye==f.eye&&w.view==f.view&&w.projection==f.projection&&w.clip==f.clip&&w.planes==f.planes&&same(w.material,f.material)&&words(w.palette)==words(f.palette),"actual independently qualified wraith receipt equals same source camera/frame")
            try need(Float(w.wraithRawDepth).bitPattern==f.palette[13].bitPattern&&w.wraithVisible==q.shoal&&w.wraithCommittedSeconds==sourceTime&&w.wraithTide==sourceTime*0.31&&w.wraithNear.count%16==0&&w.wraithFar.count%16==0,"actual wraith source depth/time/near/far")
            let near=w.wraithNear.count/16,far=w.wraithFar.count/16,dust=w.wraithDust
            try need(near==(q.transparent.first(where:{$0.layer=="wraith.near"})?.count ?? 0)&&far==(q.transparent.first(where:{$0.layer=="wraith.far"})?.count ?? 0)&&dust==(q.transparent.first(where:{$0.layer=="wraith.dust"})?.count ?? 0),"current typed wraith counts vs actual original controlled source")
            if w.wraithVisible {
                wraithVisibleOverlap+=1
                let origin=try nonnil(w.wraithOrigin,"actual source wraith group origin"),uniform=try nonnil(w.wraithUniformWords,"actual 176-byte source wraith uniform")
                try need(origin.count==3&&origin[1]==0&&uniform.count==44&&dust==87,"actual visible source packet shape")
                let view=f.view.map{SIMD4<Double>($0)},o=SIMD4(origin[0],origin[1],origin[2],1.0)
                func mul(_ b:SIMD4<Double>)->[Float]{let r=view[0]*b.x+view[1]*b.y+view[2]*b.z+view[3]*b.w;return [Float(r.x),Float(r.y),Float(r.z),Float(r.w)]}
                let mv=mul(.init(1,0,0,0))+mul(.init(0,1,0,0))+mul(.init(0,0,1,0))+mul(o)
                let pr=f.projection.flatMap{$0.map(Float.init)}
                let extra:[Float]=[Float(f.eye[0]),Float(f.eye[1]),Float(f.eye[2]),Float(w.wraithTide),Float(origin[0]),Float(origin[1]),Float(origin[2]),Float(w.wraithRawDepth),139,Float(w.wraithStation),Float(f.width),Float(f.height)]
                let expected=mv+pr+extra
                try need(words(expected)==uniform,"actual wraith same source view/clock/strength 44 uniform words")
                wraithUniformWords+=uniform.count
            }else{try need(near==0&&far==0&&dust==0&&w.wraithOrigin==nil&&w.wraithUniformWords==nil,"hidden source wraith never reuses draw")}
            wraithMatrixWords+=w.wraithNear.count+w.wraithFar.count
            currentWraith = .init(near:near,far:far,dust:dust)
        }else if q.shoal{wraithUnknownVisible+=1}
        let plan=try P.make(.init(rawDepth:q.depth,shaderDepth:f.palette[13],wet:f.palette[12],width:f.width,height:f.height,terrainOrigins:f.entries,actualWallDistance:distance,actualWallVisible:visible,actualWallDraws:visible ? 1:0,skyPacket:knownSky,palmInstances:knownPalm,parkedInstances:knownParked,whaleInstances:whale.instances,eco:true,reduced:true,tide:tide,wraith:currentWraith))
        try need(!plan.canEncode && !plan.canPresent && !plan.productAvailable && !plan.createsCommand && !plan.createsEncoder && !plan.createsTexture&&plan.preservesExistingDryProduct&&plan.requiresOneExistingSharedPass&&plan.terrainOriginCount==f.entries,"source-only ownership invariant")
        try need(plan.shoalVisible==q.shoal&&plan.tideVisible==q.tide&&plan.wallVisible==q.wall,"original Double gates")
        try need(plan.evidence[.shafts] == .absentByOriginalGate(.stockEcoShafts)&&plan.evidence[.pressureWall] == .sourcePacket(.draws,visible ? 1:0),"exact actual wall and Eco shaft evidence")
        if plan.shoalVisible{shoalVisible+=1;if let w=currentWraith{try need(plan.evidence[.wraithFar] == .sourcePacket(.instances,w.far)&&plan.evidence[.wraithNear] == .sourcePacket(.instances,w.near)&&plan.evidence[.wraithDust] == .sourcePacket(.points,87),"current exact source wraith source packet")}else{try need(plan.evidence[.wraithFar] == .pending(.missingWraithOwner)&&plan.evidence[.wraithDust] == .requiredOriginalPoints(87),"active original wraith/dust never silently disappear")}}
        if plan.tideVisible{tideVisible+=1;try need(plan.evidence[.garden] == .pending(.missingOriginalReefOwner)&&plan.evidence[.gliders] == .pending(.missingOriginalReefOwner)&&plan.evidence[.plankton] == .requiredOriginalPoints(118),"active original tide required")}
        if plan.faunaEligible{faunaEligible+=1;try need(plan.evidence[.shoal] == .pending(.missingSmallShoalOwner),"actual unresolved original fish owner")}
        if knownSky != nil {try need(plan.evidence[.sky] == .sourcePacket(.draws,1)&&plan.evidence[.palms] == .sourcePacket(.instances,0)&&plan.evidence[.parked] == .sourcePacket(.instances,0),"known actual current source only")}
        else if plan.shaderDepth>0{try need(plan.evidence[.sky] == .pending(.missingCurrentPacket)&&plan.evidence[.palms] == .pending(.missingCurrentPacket)&&plan.evidence[.parked] == .pending(.missingCurrentPacket),"no captured current packet must remain unknown")}
        else{try need(plan.evidence[.sky] == .existingDryPolicyOnly&&plan.evidence[.palms] == .existingDryPolicyOnly&&plan.evidence[.parked] == .existingDryPolicyOnly,"unchanged dry policy")}

        // Original controlled sparse-source render-list keys are never live
        // authority, but they prove the sort relation and different
        // same-order variants at genuine source camera coordinates.
        let tie=q.transparent.filter{$0.order == -5},keys=try tie.map{o -> P.ControlledSortKey in
            .init(layer:try nonnil(sourceLayer(o.layer),"original negative−5 family"),groupOrder:o.group,renderOrder:o.order,objectID:o.objectID,clipZ:try nonnil(o.z,"original controlled cached clipZ"))
        }
        let checked=try P.checkControlledMinusFive(keys);try need(checked==keys.map(\.layer),"original Three reverse-painter order exact")
        if keys.count>1{sortRows+=1;variants.insert(tie.map(\.layer).joined(separator:"→"))}
        try need(q.opaque.last?.layer=="sky"&&q.opaque.allSatisfy{$0.group==0}&&q.transparent.allSatisfy{$0.group==0}&&q.transparent.map(\.order)==q.transparent.map(\.order).sorted(),"actual source group order")
        let garden=q.opaque.filter{$0.layer.hasPrefix("garden.")}
        if !garden.isEmpty{
            sourceControlledGarden+=1
            try need(garden.allSatisfy{$0.materialVariant==2}&&Set(garden.map(\.materialID)).count==1,"original same garden material/variant group")
            for j in 1..<garden.count{let a=garden[j-1],b=garden[j];let za=try nonnil(a.z,"garden clip key"),zb=try nonnil(b.z,"garden clip key");try need(za<zb||za==zb&&a.objectID<b.objectID,"actual original opaque ascending clipZ/ID")}
        }
        if q.opaque.contains(where:{$0.layer=="gliders"}){sourceControlledGlider+=1}
        if q.transparent.contains(where:{$0.layer=="whale"}){sourceControlledWhale+=1}
        if q.transparent.contains(where:{$0.layer=="shoal"}){sourceControlledShoal+=1}
        let flattened=plan.opaque.flatMap(\.members)
        try need(flattened.firstIndex(of:.streetOpaque)!<flattened.firstIndex(of:.garden)!&&flattened.firstIndex(of:.garden)!<flattened.firstIndex(of:.gliders)!&&flattened.firstIndex(of:.gliders)!<flattened.firstIndex(of:.movingTraffic)!&&flattened.last == .sky,"original new opaque anchored into existing sequence")
        try need(plan.transparent.map(\.originalRenderOrder)==[-5,-4,-2,0,8,12]&&plan.transparent[0].requirement == .originalTransparentCachedKeys&&plan.transparent[3].requirement == .existingTransparentClipKeys,"existing dry transparent order and original reef rank")
    }
    try need(overlap==46&&positive==41&&skyVerified==35&&knownEmptyPairs==35&&unknownCore==6&&wallVisible==48&&wallWords==1152&&dryWall==11&&deepHidden==4&&shoalVisible==36&&faunaEligible==26&&tideVisible==32&&variants.count==3&&Set(source.sortVariants)==variants&&wraithOverlap==37&&wraithVisibleOverlap==21&&wraithUnknownVisible==15&&wraithUniformWords==924,"exact captured source counts, newly missing packets correctly unqualified")
    try need(whaleWords>0&&whaleExact+whaleTiny==whaleWords&&skyWordMatches==skyWords&&skyWords==2240,"exact known source numeric packet comparisons")
    // Material facts from actual original constructor, not inferred shaders.
    var policyChecks=0,cachedFirst=0,cachedReused=0
    for route in source.materialFacts {
        cachedFirst+=route.cachedFirst;cachedReused+=route.cachedReused
        try need(route.groupOrder==0&&route.controlledFlow==0&&route.streetOpaqueM.max()!<route.gardenM&&route.gardenM<route.rayM&&route.rayM<route.trafficOpaqueM.min()!,"original opaque material anchor order")
        for f in route.materialFacts where f.layer != "air" {
            let layer=try nonnil(sourceLayer(f.layer),"original typed source layer "+f.layer),p=P.originalPolicy(layer)
            try need(f.depthTest&&f.depthFunc==3&&p.lessEqualDepthTest&&f.depthWrite==(p.depth == .write)&&f.forceSinglePass==p.forceSinglePass,"original source depth/state "+f.layer)
            switch p.blend {
            case .opaque:try need(!f.transparent&&f.blend==1,"original opaque")
            case .normalStraightAlpha:try need(f.transparent&&f.blend==1,"original straight alpha")
            case .additiveStraightAlpha:try need(f.transparent&&f.blend==2,"original additive")
            case .oneOneMinusSrcAlpha:try need(f.transparent&&f.blend==5&&f.src==201&&f.dst==205,"original wraith custom")
            case .existing:throw Fail.check("unexpected unmapped reef material")
            }
            switch p.cull{
            case .front:try need(f.side==1,"original sky back side")
            case .none:try need(f.side==2,"original double side")
            case .points:try need(f.objectType=="Points","original point primitive")
            case .existing:throw Fail.check("unexpected reef cull")
            }
            policyChecks+=1
        }
    }

    var denied=0
    func reject(_ body:()throws->Void)throws {
        do{try body()}catch let e as P.Failure{_ = e;denied+=1;return};throw Fail.check("unexpected source-only malformed acceptance")
    }
    func facts(_ depth:Double=0.5,shader:Float?=nil,wet:Float=1,width:Int=986,origins:Int=38,d:Double=110,visible:Bool?=nil,draws:Int?=nil,sky:Bool?=nil,palm:Int?=nil,parked:Int?=nil,whale:Int?=nil,eco:Bool=true,reduced:Bool=true,wraith:P.WraithFacts?=nil)->P.Facts {
        let vis=visible ?? (abs(d)<182)
        return .init(rawDepth:depth,shaderDepth:shader ?? Float(depth),wet:wet,width:width,height:455,terrainOrigins:origins,actualWallDistance:d,actualWallVisible:vis,actualWallDraws:draws ?? (vis ? 1:0),skyPacket:sky,palmInstances:palm,parkedInstances:parked,whaleInstances:whale,eco:eco,reduced:reduced,tide:tide,wraith:wraith)
    }
    for f in [facts(.nan),facts(1.1),facts(0.5,shader:0.6),facts(0.5,wet:0.3),facts(width:1),facts(origins:362),facts(d:.infinity),facts(d:190,visible:true),facts(draws:0),facts(sky:false),facts(palm:32),facts(parked:-1),facts(whale:7),facts(0,sky:true),facts(0,palm:0),facts(0,parked:0),facts(0.001,whale:1),facts(eco:false),facts(reduced:false),facts(wraith:.init(near:13,far:0,dust:87)),facts(wraith:.init(near:6,far:7,dust:87)),facts(wraith:.init(near:1,far:1,dust:0)),facts(0,wraith:.init(near:1,far:0,dust:0))]{try reject{_=try P.make(f)}}
    for (id,hash,w,h,n,fmt,wrap,mag,min,mip) in [("wrong",P.TideSeal.sha,192,192,147456,"rgba8-linear","repeat","linear","linear-mipmap-linear",true),("tideMap","bad",192,192,147456,"rgba8-linear","repeat","linear","linear-mipmap-linear",true),("tideMap",P.TideSeal.sha,191,192,147456,"rgba8-linear","repeat","linear","linear-mipmap-linear",true),("tideMap",P.TideSeal.sha,192,192,147455,"rgba8-linear","repeat","linear","linear-mipmap-linear",true),("tideMap",P.TideSeal.sha,192,192,147456,"rgba8-srgb","repeat","linear","linear-mipmap-linear",true),("tideMap",P.TideSeal.sha,192,192,147456,"rgba8-linear","clamp","linear","linear-mipmap-linear",true),("tideMap",P.TideSeal.sha,192,192,147456,"rgba8-linear","repeat","linear","linear-mipmap-linear",false)] {try reject{_=try P.TideSeal.verify(id:id,digest:hash,width:w,height:h,byteCount:n,format:fmt,wrap:wrap,mag:mag,min:min,mipmaps:mip)}}
    let k=P.ControlledSortKey(layer:.wraithFar,groupOrder:0,renderOrder:-5,objectID:1,clipZ:0),sameId=P.ControlledSortKey(layer:.whale,groupOrder:0,renderOrder:-5,objectID:1,clipZ:1)
    for ks in [[k,k],[k,sameId],[P.ControlledSortKey(layer:.wraithNear,groupOrder:0,renderOrder:-5,objectID:1,clipZ:0)],[.init(layer:.whale,groupOrder:1,renderOrder:-5,objectID:2,clipZ:0)],[.init(layer:.whale,groupOrder:0,renderOrder:-4,objectID:2,clipZ:0)],[.init(layer:.whale,groupOrder:0,renderOrder:-5,objectID:2,clipZ:.nan)]]{try reject{_=try P.checkControlledMinusFive(ks)}}
    let tie=try P.checkControlledMinusFive([.init(layer:.whale,groupOrder:0,renderOrder:-5,objectID:2,clipZ:0),k])
    try need(tie==[.wraithFar,.whale],"original source creation ID tie break, diagnostic only")
    for threshold in [0.002,0.003]{
        let a=threshold.nextDown,b=threshold.nextUp;try need(Float(a)==Float(b),"same shader Float still distinct source threshold")
        let lo=try P.make(facts(a)),hi=try P.make(facts(b))
        if threshold==0.002{try need(!lo.shoalVisible&&hi.shoalVisible,"original Double shoal threshold")}
        else{try need(!lo.tideVisible&&hi.tideVisible,"original Double tide threshold")}
    }
    let fa=0.05/0.88-1e-12,fb=0.05/0.88+1e-12
    try need(Float(fa)==Float(fb),"same shader Float at fauna gate")
    let fl=try P.make(facts(fa)),fh=try P.make(facts(fb));try need(!fl.faunaEligible&&fh.faunaEligible,"original Double fauna threshold")
    let unresolved=try P.make(facts(0.8,whale:0))
    try need(unresolved.evidence[.parked] == .pending(.missingCurrentPacket)&&unresolved.evidence[.palms] == .pending(.missingCurrentPacket)&&unresolved.evidence[.sky] == .pending(.missingCurrentPacket)&&unresolved.missingCurrentSortKeyLayers==[.wraithFar,.shoal],"unknown arbitrary route not exact empty")
    let dry=try P.make(facts(0,d:181.999));try need(dry.wallVisible&&dry.evidence[.pressureWall] == .sourcePacket(.draws,1)&&dry.evidence[.sky] == .existingDryPolicyOnly,"dry visible independent wall")
    let boundary=try P.make(facts(0,d:182));try need(!boundary.wallVisible&&boundary.evidence[.pressureWall] == .sourcePacket(.draws,0),"exact original pressure edge")
    print("REEF_COMPOSITION_WRAITH_CAPTURED_SOURCE_PASS overlap=\(wraithOverlap) visible=\(wraithVisibleOverlap) remainingVisibleUnknown=\(wraithUnknownVisible) sourceMatrixWords=\(wraithMatrixWords) exactUniformWords=\(wraithUniformWords) liveSort=false actualMetal=false product=false")
    print("REEF_COMPOSITION_CAPTURED_SOURCE_PASS frames=62 exactOverlap=\(overlap) skyKnown=\(skyVerified) skyWords=\(skyWordMatches)/\(skyWords) actualCoreEmptyPairs=\(knownEmptyPairs) missingCoreRemainPending=\(unknownCore) wallVisible=\(wallVisible) wallWords=\(wallWords) dryWall=\(dryWall) deepHiddenWall=\(deepHidden) shoal=\(shoalVisible) fauna=\(faunaEligible) tide=\(tideVisible)")
    print("REEF_COMPOSITION_SOURCE_ORDER_PASS controlledSameOrderRows=\(sortRows) sourceSortVariants=\(variants.sorted()) materialStateChecks=\(policyChecks) controlledCachedFirst=\(cachedFirst) controlledCachedReused=\(cachedReused) whaleInstances=\(whaleInstances) whaleFrames=\(whaleFrames) whaleExact=\(whaleExact)/\(whaleWords) whaleNearZero=\(whaleTiny) whaleMaxTiny=\(whaleMaxTiny) controlledGardenFrames=\(sourceControlledGarden) controlledGliderFrames=\(sourceControlledGlider) controlledWhaleFrames=\(sourceControlledWhale) controlledShoalFrames=\(sourceControlledShoal) malformedDenied=\(denied) liveSort=false actualMetal=false product=false")
 }
}
