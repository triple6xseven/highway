"""Extract exact existing live draw/constructor fragment, no product changes."""
from pathlib import Path
import hashlib,sys,json
source,out=map(Path,sys.argv[1:]);s=source.read_text();p=Path(__file__).parent
assert hashlib.sha256(source.read_bytes()).hexdigest()==json.loads((p/'ROSTER-pins.json').read_text())['nativeRenderer']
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
assert 'try projection.installOriginalCamera(originalCamera,reduced:reducedCameraMotion)' in setup
heading=section('            // The full capability has verified this exact source route.','        }\n        carShadow = presentation.shadow')
shadow=section('        carShadow = presentation.shadow\n','        super.init()')
start='                #if HIGHWAY_NATIVE_SAFFRON_ROUTE\n                if frame.practiceRoute == .saffron {'
end='            }\n            guard let receipt = outcome else {'
body=section(start,end)
assert body.count('try live.vehicle.drawOpaque(')==2 and body.count('try live.vehicle.drawOptical(')==2 and body.count('try live.vehicle.draw(encoder, frame: frame)')==1
# Omission controls only for actual GPU evidence. Full path byte identical.
no_car='\n'.join(l for l in body.split('\n') if 'try live.vehicle.draw' not in l)
no_env='\n'.join(l for l in body.split('\n') if 'try live.projection.draw' not in l and 'encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)' not in l)
assert len(body.splitlines())-len(no_car.splitlines())==5
assert len(body.splitlines())-len(no_env.splitlines())==8
head='''import Foundation
import Metal
import simd
// Generated acceptance-only wrapper. Actual source regions remain byte exact.
'''
# No live app, MTKView/currentDrawable/present/queue replacement. Real
# product closure is called inside scope of exact actual projection.
wrapper='''@MainActor final class ActualProductDownhillEncoding {
    enum Control:String {case all,withoutCar,withoutEnvironment}
    private struct Surface {let colorPixelFormat:MTLPixelFormat = .bgra8Unorm_srgb;let depthStencilPixelFormat:MTLPixelFormat = .depth32Float;let sampleCount=1}
    private let live:NativeRestrictedLiveScene
    private let skyPipeline,scenePipeline:MTLRenderPipelineState
    private let skyDepth,sceneDepth:MTLDepthStencilState
    private let carShadow:SIMD4<Float>,carShadowReach:Float,sunlight:SIMD3<Float>
    var projection:GroundedFullSceneProjection{live.projection}
    var vehicle:ZxcLiveVehicleMetal{live.vehicle}
    init(binding:ZxcSportTouchBinding,asset:SliceAsset,device:MTLDevice,queue:MTLCommandQueue,library:MTLLibrary,
         originalCamera:NativeOriginalDrivingCamera = .chase,reducedCameraMotion:Bool=false)throws {
        let view=Surface(),resource=NativeVehicleResource.zxcMobile
        let sourceHeading:Float
'''+pipeline+setup+'''        let presentation=vehicle.presentation
        live = .init(projection:projection,vehicle:vehicle)
'''+heading+shadow+'''    }
    func encode(_ encoder:MTLRenderCommandEncoder,frame:GroundedFullSceneFrame,control:Control)throws {
        switch control{case .all:_=try actual(encoder,frame:frame)
        case .withoutCar:_=try noCar(encoder,frame:frame)
        case .withoutEnvironment:_=try noEnvironment(encoder,frame:frame)}
    }
'''
for name,sourcebody in [('actual',body),('noCar',no_car),('noEnvironment',no_env)]:
 wrapper+=f'    private func {name}(_ encoder:MTLRenderCommandEncoder,frame:GroundedFullSceneFrame)throws->NativeLiveFrameReceipt {{\n'+sourcebody+'    }\n'
out.write_text(head+u+live+receipt+wrapper+'}\n')
print(json.dumps({'productRendererSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'actualFullDrawSHA256':hashlib.sha256(body.encode()).hexdigest(),'exactSetupSHA256':hashlib.sha256(setup.encode()).hexdigest(),'exactPipelineSHA256':hashlib.sha256(pipeline.encode()).hexdigest(),'exactHeadingSHA256':hashlib.sha256(heading.encode()).hexdigest(),'exactUniformsSHA256':hashlib.sha256(u.encode()).hexdigest(),'offscreenControlsRemoveOnly':{'car':5,'environment':8},'generatedSHA256':hashlib.sha256(out.read_bytes()).hexdigest()},sort_keys=True))
