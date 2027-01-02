import Foundation

/// Same existing read-only R4 source visual packet, not another renderer or
/// physics owner. All draw-specific values come from the current committed
/// snapshot + actual native Chase/stock/horizon owners, never source fixture.
struct NativeHighwayFullVisualFrame {
    enum Fault:Error{case mismatchedFrame,unsupportedResource}
    enum Value:Equatable,Decodable {
        case number(Double),vector([Double]),texture(String),none,bool(Bool)
        private struct Texture:Decodable{let texture:String}
        init(from decoder:Decoder)throws{let c=try decoder.singleValueContainer();if c.decodeNil(){self = .none}else if let b=try? c.decode(Bool.self){self = .bool(b)}else if let n=try? c.decode(Double.self){self = .number(n)}else if let v=try? c.decode([Double].self){self = .vector(v)}else{self = .texture(try c.decode(Texture.self).texture)}}
    }
    struct Textures {
        static let rough="texture-23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3",letters="texture-ba34a9efb01165a84edfde8e441f8ee1a67e4558116b0a40eceb275ae564a366"
        let plaza:String
        init(plaza:String)throws{guard plaza.hasPrefix("texture-"),SoloHighwaySceneryCatalog.isDigest(String(plaza.dropFirst(8)))else{throw Fault.unsupportedResource};self.plaza=plaza}
    }
    let visual:NativeHighwayVisualDomain.Packet,camera:NativeOriginalHighwayChase.Pose,stock:NativeHighwayStockVisual.Pose,horizon:NativeHighwayHorizonVisual,road:NativeHighwayWideRoadFrame
    let uniforms:[Float],fogColor:[Double],fogNear,fogFar,dream,brake,damageOpacity:Double,stockPaint,stockRim,glyphs:[Double],plateLength:Int
    let width,height:Int,textures:Textures
    static let sourceStockPaintHex=0xc2cbd8
    static func color(_ hex:Int)->[Double]{func x(_ n:Int)->Double{let c=Double(n&255)/255;return c<0.04045 ? c*0.0773993808:pow(c*0.9478672986+0.0521327014,2.4)};return [x(hex>>16),x(hex>>8),x(hex)]}
    init(snapshot p:HighwayFreeRideSourceRide.Snapshot,visual:NativeHighwayVisualDomain.Packet,camera c:NativeOriginalHighwayChase.Pose,stock:NativeHighwayStockVisual.Pose,width:Int,height:Int,dream:Double,textures:Textures)throws {
        guard visual.tick==p.ground.tick,visual.station==p.ground.motion.s,visual.presentation.flow==c.flow,visual.presentation.aspect==Double(width)/Double(height),!visual.presentation.eco,!visual.presentation.reduced else{throw Fault.mismatchedFrame}
        self.visual=visual;camera=c;self.stock=stock;self.width=width;self.height=height;self.dream=dream;self.textures=textures
        road=try .init(snapshot:p,visual:visual,view:c,stock:stock,width:width,height:height,dream:dream);horizon=try .init(snapshot:p,visual:visual,view:c)
        var u=try horizon.fillingHorizon(in:road.words);u[16+4*5+2]=Float(road.quality[1]*0.78);u[16+4*8+2]=Float(visual.station.truncatingRemainder(dividingBy:92));u[16+4*8+3]=186;uniforms=u
        let wet=visual.atmosphere.sea,magic=visual.atmosphere.magic,a=Self.color(0xf478a3),b=Self.color(0x263679),g=Self.color(0x063452)
        let mixed=zip(a,b).map{$0.0+($0.1-$0.0)*wet};fogColor=zip(mixed,g).map{$0.0+($0.1-$0.0)*magic};fogNear=45;fogFar=road.quality[1]*(0.98-0.19*wet)
        brake=p.ground.assists.brake;damageOpacity=stock.heroVisible ? 1:0;stockPaint=Self.color(Self.sourceStockPaintHex);stockRim=[1,1,1];glyphs=[8,9,7,8,23,1,25,0];plateLength=7
        guard uniforms.count==76,uniforms.allSatisfy(\.isFinite),(0...1).contains(brake),(0...1).contains(damageOpacity) else{throw Fault.mismatchedFrame}
    }
    /// Portable verification of the material inputs that are consumed by
    /// active source draws. Inactive original pools retain their old uniforms
    /// and do not receive a draw or an arbitrary current material receipt.
    func sourceMaterialInputs(for id:String)throws->[String:Value] {
        guard let batch=visual.batches[id],batch.count>0 else{throw Fault.mismatchedFrame}
        let v=visual.presentation,s=visual.station,wet=visual.atmosphere.sea,magic=visual.atmosphere.magic,range=road.quality[1],h3=Array(road.horizonColor.prefix(3)),scroll=s.truncatingRemainder(dividingBy:960),nitro=road.atmos[3]
        let fog:[String:Value]=["fogColor":.vector(fogColor),"fogNear":.number(fogNear),"fogFar":.number(fogFar)]
        if ["coast.palm","coast.lamp","coast.gate","coast.bridge","coast.marker","coast.manta","district.palm","district.portal","plaza.building"].contains(id){return fog}
        if id=="coast.chevron"{return ["clock":.number(v.clock)]}
        if id=="coast.motes"{return ["resolution":.vector([Double(width),Double(height)]),"clock":.number(v.clock),"distanceM":.number(scroll)]}
        if id.hasPrefix("district."){return ["detail":.number(v.detail),"rough":.texture(Textures.rough),"horizonColor":.vector(h3),"submerged":.number(wet),"nitro":.number(nitro),"clock":.number(v.clock),"roadRange":.number(range)]}
        if id.hasPrefix("ramp."){return ["clock":.number(v.clock.truncatingRemainder(dividingBy:512)),"depthMix":.number(wet)]}
        if id=="prism.collectible"{return ["dream":.number(dream)]}
        if id=="viaduct.sign"{return ["magic":.number(magic),"horizonColor":.vector(h3),"haze":.number(range),"letters":.texture(Textures.letters)]}
        if id.hasPrefix("viaduct."){return ["clock":.number(v.clock),"magic":.number(magic),"submerged":.number(wet),"horizonColor":.vector(h3),"boost":.number(nitro),"calm":.number(0),"haze":.number(range)]}
        if id.hasPrefix("abbey."){return ["detail":.number(v.detail),"rough":.texture(Textures.rough),"horizonColor":.vector(h3),"clock":.number(v.clock),"strength":.number(magic),"range":.number(range*0.78)]}
        if id.hasPrefix("fauna."){return ["clock":.number(v.clock),"depthMix":.number(max(0,wet-magic))]}
        if id=="wraith.dust"{return ["clock":.number(v.clock),"resolution":.vector([Double(width),Double(height)]),"strength":.number(magic),"station":.number(s.truncatingRemainder(dividingBy:92))]}
        if id.hasPrefix("wraith."){return ["clock":.number(v.clock),"strength":.number(magic),"farLimit":.number(186)]}
        if id=="npc.shadow"{return [:]}
        if id.hasPrefix("npc.shape"){var r=fog;r.merge(["rimColor":.vector(Self.color(0xa6b6bf)),"stripe":.number(0),"coverage":.vector([0,1]),"passRoad":.number(0),"abyss":.number(0),"tideTime":.number(0),"submerged":.number(wet),"distanceM":.number(scroll),"detail":.number(v.detail),"clock":.number(v.clock)]){_,new in new};return r}
        if id=="plaza.display"{return ["maps":.texture(textures.plaza)]}
        throw Fault.unsupportedResource
    }
}
