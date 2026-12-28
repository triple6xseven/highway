import Foundation

@main
enum PalmMaterialHostChecks {
    struct Failure:Error {let message:String}
    static func require(_ yes:Bool,_ why:String)throws{if !yes{throw Failure(message:why)}}
    static func reject(_ reason:String,_ action:()throws->Void)throws {
        do{try action()}catch{return};throw Failure(message:"accepted invalid "+reason)
    }
    static func main()throws {
        let a=CommandLine.arguments;try require(a.count==2,"source raster fixture")
        let fixture=try JSONDecoder().decode(PalmMaterialFixture.self,from:Data(contentsOf:URL(fileURLWithPath:a[1])))
        let batch=try fixture.check()
        let m=batch.models[0]
        try require(MemoryLayout<NativePalmInstanceMatrix>.stride==64,"GPU float4x4 stride")
        try require(MemoryLayout<NativePalmMaterialParameters>.stride==48,"three float4s, no padding surprise")
        try require(batch.siteIDs==[6567,6605] && batch.instanceConstantBytes==128,"same real City IDs and matrix bytes")
        // A 48-site fixture proves only bounded capacity and legal layout,
        // not selection/ownership: actual test batch above uses real IDs.
        let maxBatch=try NativePalmDrawBatch((0..<48).map{.init(siteID:$0,matrix:m)})
        try require(maxBatch.instanceConstantBytes==3072,"Metal inline constant boundary")
        let empty=try NativePalmDrawBatch([])
        try require(empty.count==0 && empty.instanceConstantBytes==0,"empty draw receipt")
        var rejected=0
        try reject("49 sites"){_=try NativePalmDrawBatch((0..<49).map{.init(siteID:$0,matrix:m)})};rejected+=1
        try reject("duplicate physical site ID"){_=try NativePalmDrawBatch([.init(siteID:1,matrix:m),.init(siteID:1,matrix:m)])};rejected+=1
        try reject("negative physical site ID"){_=try NativePalmDrawBatch([.init(siteID:-1,matrix:m)])};rejected+=1
        let bad=NativePalmInstanceMatrix(right:SIMD4(.nan,0,0,0),up:m.up,back:m.back,translation:m.translation)
        try reject("nonfinite instance"){_=try NativePalmDrawBatch([.init(siteID:1,matrix:bad)])};rejected+=1
        let huge=NativePalmInstanceMatrix(right:m.right,up:m.up,back:m.back,translation:SIMD4(Float.greatestFiniteMagnitude,0,0,1))
        try reject("oversized instance"){_=try NativePalmDrawBatch([.init(siteID:1,matrix:huge)])};rejected+=1
        let perspective=NativePalmInstanceMatrix(right:SIMD4(1,0,0,1),up:m.up,back:m.back,translation:m.translation)
        try reject("non-affine instance"){_=try NativePalmDrawBatch([.init(siteID:1,matrix:perspective)])};rejected+=1
        // At original age 1.8/16 zero-scale geometry is valid, and does
        // not delete or mutate the world-owned site.
        let collapsed=NativePalmInstanceMatrix(right:.zero,up:.zero,back:.zero,translation:m.translation)
        let zero=try NativePalmDrawBatch([.init(siteID:6567,matrix:collapsed)])
        try require(zero.siteIDs==[6567] && zero.count==1,"source zero-scale presentation, identity preserved")
        func params(eye: SIMD3<Float> = .zero,reach: Float = 380,haze: SIMD3<Float> = .zero,height: Int = 320,wet: Float = 0)throws {
            _=try NativePalmMaterialParameters(eye:eye,reach:reach,hazeDisplay:haze,framebufferHeight:height,submerged:wet,abyss:0,stormDensity:0)
        }
        try reject("invalid eye"){try params(eye:SIMD3(0,.infinity,0))};rejected+=1
        try reject("zero reach"){try params(reach:0)};rejected+=1
        try reject("invalid display RGB"){try params(haze:SIMD3(-0.2,0,0))};rejected+=1
        try reject("invalid framebuffer height"){try params(height:0)};rejected+=1
        try reject("invalid wet fraction"){try params(wet:1.1)};rejected+=1
        let stock=fixture.frames[0],wet=fixture.frames[2]
        let stockColor=Dictionary(uniqueKeysWithValues:stock.samples.map{($0.y*fixture.width+$0.x,$0.rgba)})
        let wetColor=Dictionary(uniqueKeysWithValues:wet.samples.map{($0.y*fixture.width+$0.x,$0.rgba)})
        try require(stockColor==wetColor,"source dry factor zero must disable PC leaf contribution")
        try require(fixture.frames[4].stableHiddenSamples>0 && fixture.frames[5].visiblePixels==0,"source dither and fully hidden control")
        print("NATIVE_PALM_DRAW_HOST_PASS actualSourceSites=2 sourceFrames=6 stableSiteIDs=\(batch.siteIDs) maxConstantBytes=3072 negativeControls=\(rejected); no Metal execution")
    }
}
