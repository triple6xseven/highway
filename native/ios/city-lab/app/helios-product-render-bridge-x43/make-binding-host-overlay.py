from pathlib import Path
from hashlib import sha256
import sys
src=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=src.read_bytes()
if sha256(raw).hexdigest()!='b654582ea251729252bc15f2fd6e950eea506528cf4b4a6fa2663992dc401b91':
    raise ValueError('unreviewed X42 actual binder')
with out.open('xb') as f:f.write(raw+b'''
#if canImport(Metal)
import Metal
import QuartzCore
#endif
extension CityHeliosProductBindingX42 {
    func x43OpenRenderSource(run:CityStageRun,resources:CityHeliosRenderResourcesX43)throws->Bool{
        try session.x43OpenRenderSource(run:run,resources:resources)
    }
    func x43PrepareRenderSource(run:CityStageRun,width:Int,height:Int)throws->CityHeliosRenderReceiptX43?{
        try session.x43PrepareRenderSource(run:run,width:width,height:height)
    }
    func x43CurrentRenderSource(_ receipt:CityHeliosRenderReceiptX43)->Bool{session.x43CurrentRenderSource(receipt)}
    func x43RequireRenderFrame(_ receipt:CityHeliosRenderReceiptX43)throws{try session.x43RequireRenderFrame(receipt)}
    #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)
    func x43SubmitRenderFrame(_ receipt:CityHeliosRenderReceiptX43,joined:CityStageAdvancedQualificationFrame?,layer:CAMetalLayer,depth:MTLTexture,
        completion:@escaping @Sendable (CityStageCommandCompletion)->Void,presented:(@Sendable (CityStageDrawablePresentation)->Void)?=nil)throws->CityPracticeStage.AdvancedMetalSubmission?{
        try session.x43SubmitRenderFrame(receipt,joined:joined,layer:layer,depth:depth,completion:completion,presented:presented)
    }
    #endif
}
''')
