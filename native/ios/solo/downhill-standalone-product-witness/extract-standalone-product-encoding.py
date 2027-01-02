"""Extract exact existing live draw/constructor fragment, no product changes."""
from pathlib import Path
import hashlib,sys,json
source,out=map(Path,sys.argv[1:]);s=source.read_text();p=Path(__file__).parent
assert hashlib.sha256(source.read_bytes()).hexdigest()=='568fc9a31a0e10bf2722a337b5b18f23cbe01827b70fc1da0ee6ae3f69537f7a'
# First restricted renderer owner only; the fallback conditional implementation
# is unrelated. All extracted regions have one exact anchor in this domain.
s=s[:s.index('\n#else\n')]
def section(a,b):
 assert s.count(a)==1,(a,s.count(a));i=s.index(a);j=s.index(b,i);return s[i:j]
u=section('private struct NativeSceneUniforms {','// The recorded presentation remains')
live=section('private struct NativeRestrictedLiveScene {','private enum NativeSceneResources {')
receipt=section('private struct NativeLiveFrameReceipt {','@MainActor\nfinal class NativeRenderer:')
# Extract all real pipeline/depth creation and real one-route/one-stock asset
# constructors. Attachment formats are supplied by bound offscreen target only.
pipeline=section('        func makePipeline(vertex: String, fragment: String, label: String)','        let presentation: NativeVehiclePresentation')
setup=section('            guard resource == .zxcMobile, binding.vehicleID == resource.rawValue,','            presentation = vehicle.presentation')
heading=section('            // The full capability has verified this exact source route.','        }\n        carShadow = presentation.shadow')
shadow=section('        carShadow = presentation.shadow\n','        super.init()')
start='                #if HIGHWAY_NATIVE_SAFFRON_ROUTE\n                if frame.practiceRoute == .saffron {'
end='            }\n            guard let receipt = outcome else {'
body=section(start,end)
assert body.count('try live.vehicle.drawGhostOpaque(')==14 and body.count('try live.vehicle.drawGhostOptical(')==14
no_ghost='\n'.join(l for l in body.split('\n') if 'try live.vehicle.drawGhost' not in l)
assert len(body.splitlines())-len(no_ghost.splitlines())==28
assert body.count('try live.vehicle.drawOpaque(')==14 and body.count('try live.vehicle.drawOptical(')==14
no_car='\n'.join(l for l in body.split('\n') if 'try live.vehicle.drawOpaque(' not in l and 'try live.vehicle.drawOptical(' not in l)
assert len(body.splitlines())-len(no_car.splitlines())==28
head='''import Foundation
import Metal
import simd
// Generated acceptance-only wrapper. Actual source regions remain byte exact.
'''
# No live app, MTKView/currentDrawable/present/queue replacement. Real
# product closure is called inside scope of exact actual projection.
wrapper='''@MainActor final class ActualProductDownhillEncoding {
    enum Control:String {case all,withoutGhost,withoutCar}
    private struct Surface {let colorPixelFormat:MTLPixelFormat = .bgra8Unorm_srgb;let depthStencilPixelFormat:MTLPixelFormat = .depth32Float;let sampleCount:Int}
    private let live:NativeRestrictedLiveScene
    private let skyPipeline,scenePipeline:MTLRenderPipelineState
    private let skyDepth,sceneDepth:MTLDepthStencilState
    private let carShadow:SIMD4<Float>,carShadowReach:Float,sunlight:SIMD3<Float>
    var projection:GroundedFullSceneProjection{live.projection}
    var vehicle:ZxcLiveVehicleMetal{live.vehicle}
    init(binding:ZxcSportTouchBinding,asset:SliceAsset,device:MTLDevice,queue:MTLCommandQueue,library:MTLLibrary,sampleCount:Int)throws {
        let view=Surface(sampleCount:sampleCount),resource=NativeVehicleResource.zxcMobile
        let sourceHeading:Float
        let originalCamera=NativeOriginalDrivingCamera.chase,reducedCameraMotion=false
'''+pipeline+setup+'''        let presentation=vehicle.presentation
        live = .init(projection:projection,vehicle:vehicle)
'''+heading+shadow+'''    }
    func encode(_ encoder:MTLRenderCommandEncoder,frame:GroundedFullSceneFrame,control:Control)throws {
        switch control{case .all:_=try actual(encoder,frame:frame)
        case .withoutGhost:_=try noGhost(encoder,frame:frame)
        case .withoutCar:_=try noCar(encoder,frame:frame)}
    }
'''
for name,sourcebody in [('actual',body),('noGhost',no_ghost),('noCar',no_car)]:
 wrapper+=f'    private func {name}(_ encoder:MTLRenderCommandEncoder,frame:GroundedFullSceneFrame)throws->NativeLiveFrameReceipt {{\n'+sourcebody+'    }\n'
out.write_text(head+u+live+receipt+wrapper+'}\n')
print(json.dumps({'productRendererSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'actualFullDrawSHA256':hashlib.sha256(body.encode()).hexdigest(),'exactSetupSHA256':hashlib.sha256(setup.encode()).hexdigest(),'exactPipelineSHA256':hashlib.sha256(pipeline.encode()).hexdigest(),'exactHeadingSHA256':hashlib.sha256(heading.encode()).hexdigest(),'exactUniformsSHA256':hashlib.sha256(u.encode()).hexdigest(),'offscreenControlsRemoveOnly':{'ghost':28,'stockCar':28},'generatedSHA256':hashlib.sha256(out.read_bytes()).hexdigest()},sort_keys=True))
