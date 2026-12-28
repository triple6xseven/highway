import Foundation
import Metal

/// Actual two-adapter offscreen Metal acceptance. Not a CPU raster fallback.
@main struct CompositeMetalChecks {
    static let size=512
    @MainActor static func render(_ owner:NativeCityCompositeMetal,_ fixture:CompositeFixture,device:MTLDevice,queue:MTLCommandQueue,
                                  plan:CityVisualReplayPlan,uniform:CityStockTerrainUniforms,order:NativeCityCompositeMetal.Order = .terrainThenPalms,
                                  accepted:Bool=true)throws->(Data,NativeCityCompositeMetal.Receipt?) {
        func texture(_ format:MTLPixelFormat)->MTLTexture? {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:size,height:size,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget
            return device.makeTexture(descriptor:d)
        }
        let row=(size*4+255)/256*256
        guard let color=texture(.bgra8Unorm_srgb),let depth=texture(.depth32Float),let target=device.makeBuffer(length:row*size,options:.storageModeShared),let command=queue.makeCommandBuffer()else{throw CityStockTerrainError.gpu}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
        guard let encoder=command.makeRenderCommandEncoder(descriptor:pass)else{throw CityStockTerrainError.gpu}
        let receipt=try owner.encode(encoder,replay:fixture.replay,plan:plan,sourceUniform:uniform,width:size,height:size,order:order)
        encoder.endEncoding()
        try CompositeFixture.require((receipt != nil)==accepted,"actual GPU command admission")
        if let receipt {
            try CompositeFixture.require(receipt.geometryBytes==145696 && receipt.terrain.textureBaseBytes==5430080 && receipt.physicalPalmIDs==plan.physicalPalms.map{$0.id.sourceID},"actual source packed composite draw/physical receipts")
        }
        guard let blit=command.makeBlitCommandEncoder()else{throw CityStockTerrainError.gpu}
        blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:size,height:size,depth:1),to:target,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*size)
        blit.endEncoding();command.commit();command.waitUntilCompleted()
        try CompositeFixture.require(command.status == .completed,"actual composite Metal command failed: \(String(describing:command.error))")
        return (Data(bytes:target.contents(),count:row*size),receipt)
    }
    static func covered(_ image:Data)->Int {
        var n=0;for y in 1..<(size-1){for x in 1..<(size-1){if image[(y*size+x)*4+3]==255{n+=1}}};return n
    }
    static func differences(_ a:Data,_ b:Data,threshold:Int=1)->Int {
        var n=0;for i in stride(from:0,to:a.count,by:4){if (0..<4).contains(where:{abs(Int(a[i+$0])-Int(b[i+$0]))>=threshold}){n+=1}};return n
    }
    @MainActor static func main()throws {
        let args=CommandLine.arguments
        try CompositeFixture.require(args.count==11,"fixture / source oracle / actual terrain and Palm metallibs")
        let f=try CompositeFixture(args:args),dry=try f.uniform("dry"),wet=try f.uniform("wet"),mist=try f.uniform("mist"),orb=try f.sourceCase("orbital")
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw CityStockTerrainError.gpu}
        let g=try device.makeLibrary(URL:URL(fileURLWithPath:args[9])),p=try device.makeLibrary(URL:URL(fileURLWithPath:args[10]))
        let full=try f.makePlan(orb),owner=try CompositeFixture.need(NativeCityCompositeMetal(device:device,queue:queue,groundLibrary:g,palmLibrary:p,textures:f.textures,replay:f.replay,plan:full,sourceUniform:dry,width:size,height:size),"actual shared geometry/texture owner")
        let groundOnly=try f.makePlan(orb,culled:true)
        let (ground,gReceipt)=try render(owner,f,device:device,queue:queue,plan:groundOnly,uniform:dry)
        let (both,receipt)=try render(owner,f,device:device,queue:queue,plan:full,uniform:dry)
        let (reverse,rReceipt)=try render(owner,f,device:device,queue:queue,plan:full,uniform:dry,order:.palmsThenTerrain)
        try CompositeFixture.require(gReceipt?.palms.siteIDs.isEmpty==true && gReceipt?.terrain.patchIDs.count==16 && gReceipt?.physicalPalmIDs.count==12 && receipt?.palms.siteIDs.sorted()==orb.expected.map(\.id).sorted() && rReceipt?.identity==receipt?.identity,"authored source visible/culled draw receipts")
        let interior=(size-2)*(size-2),palmPixels=differences(both,ground,threshold:2),depthDifference=differences(both,reverse)
        try CompositeFixture.require(covered(ground)==interior && covered(both)==interior && covered(reverse)==interior,"actual four-owner ground and composite have no interior seam holes")
        try CompositeFixture.require(palmPixels>100,"actual authored palms visible over ground, no proxy/blank draw")
        // Geometry may share a depth tie at a subpixel root/terrain seam;
        // at most four 512x512 pixels may differ. An absent shared depth
        // attachment/order-dependent overdraw fails by the visible Palma area.
        try CompositeFixture.require(depthDifference<=4,"same opaque ground/Palm depth must be draw-order independent; pixels=\(depthDifference)")
        let (wetImage,_)=try render(owner,f,device:device,queue:queue,plan:full,uniform:wet)
        let (mistImage,_)=try render(owner,f,device:device,queue:queue,plan:full,uniform:mist)
        try CompositeFixture.require(differences(both,wetImage,threshold:2)>100 && differences(both,mistImage,threshold:2)>100,"actual stock wet/mist source material response in combined scene")
        let seamLeft=try f.makePlan(f.sourceCase("seam-left")),seamRight=try f.makePlan(f.sourceCase("seam-right"))
        let (sl,_)=try render(owner,f,device:device,queue:queue,plan:seamLeft,uniform:dry)
        let (sr,_)=try render(owner,f,device:device,queue:queue,plan:seamRight,uniform:dry)
        try CompositeFixture.require(covered(sl)==interior && covered(sr)==interior && differences(sl,sr)<=4,"actual same fixed camera at both source owner seams")
        let hidden=try f.makePlan(f.sourceCase("hit-3")),(hid,hReceipt)=try render(owner,f,device:device,queue:queue,plan:hidden,uniform:dry)
        try CompositeFixture.require(hReceipt?.palms.siteIDs.count==11 && hReceipt?.physicalPalmIDs.count==12 && differences(both,hid,threshold:2)>10,"original hit hides real Palm without deleting physical ID/terrain")
        let wrapped=try f.makePlan(f.sourceCase("wrapped-positive")),(wrap,wReceipt)=try render(owner,f,device:device,queue:queue,plan:wrapped,uniform:dry)
        try CompositeFixture.require(covered(wrap)==interior && wReceipt?.terrain.patchIDs==receipt?.terrain.patchIDs && wReceipt?.palms.siteIDs.sorted()==receipt?.palms.siteIDs.sorted(),"same actual mesh draw set at periodic image")
        // Do not demand identical wrapped material RGB: original rough wet
        // noise uses 160m texture periods, not all divide the torus extent.
        let left=try f.makePlan(f.sourceCase("left-owners")),(stale,_)=try render(owner,f,device:device,queue:queue,plan:full,uniform:dry,accepted:false)
        try CompositeFixture.require(covered(stale)==0 && stale.allSatisfy{$0==0},"stale replay issues no GPU commands at all")
        let (leftImage,leftReceipt)=try render(owner,f,device:device,queue:queue,plan:left,uniform:dry)
        try CompositeFixture.require(leftReceipt?.terrain.patchIDs.count==8 && leftReceipt?.physicalPalmIDs.count==6 && abs(covered(leftImage)-interior/2)<size*4,"actual only admitted owner half, not synthesized neighbour")
        let again=try f.makePlan(orb),(againImage,againReceipt)=try render(owner,f,device:device,queue:queue,plan:again,uniform:dry)
        try CompositeFixture.require(againReceipt?.identity==receipt?.identity && differences(both,againImage)<=4,"same immutable geometry/material under tile reentry")
        try f.renewLease();_=try f.makePlan(orb)
        let (retired,_)=try render(owner,f,device:device,queue:queue,plan:again,uniform:dry,accepted:false)
        try CompositeFixture.require(retired.allSatisfy{$0==0},"retired replay lease cannot submit actual draw")
        print("CITY_ACTUAL_COMPOSITE_METAL_PASS sourcePalms=12 groundPatches=16 physicalPalmIDs=12 meshBytes=145696 sharedTextureBaseBytes=5430080 coveredInterior=\(interior) palmChangedPixels=\(palmPixels) sameDepthOrderDifference=\(depthDifference) staleDraw=0; original stock partial fixed replay, not live City or iPhone FPS")
    }
}
