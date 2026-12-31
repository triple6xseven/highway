"""Correct the actual same-bundle City first-draw contract; no new mode."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE='0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed'
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('first-frame seam drift: '+a[:120])
 return s.replace(a,b,1)
def transform(files):
 if len(files)!=314 or digest(files)!=BASE:raise ValueError('exact Build49 graph required')
 out=dict(files)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 # All color consumers agree on the same contract. Keep private depth,
 # exact source/queue/geometry, sample count, format, mip and extent gates.
 for n in ('CityStageAdvancedMetalResources.swift','CityAdvancedSkyMetal.swift','CityAdvancedPalmMetal.swift','CitySkylineMetal.swift'):
  patch(n,[('color.storageMode == .private,depth.storageMode == .private','CityDrawableAttachmentPolicy.color(color),depth.storageMode == .private'),('color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget)','depth.usage.contains(.renderTarget)')])
 for n in ('CityStreetDrawMetal.swift','CityTerrainContextMetal.swift','CityBuildingsVisualMetal.swift','NativeCityVehicleDraw.swift'):
  s=out[n].decode();count=s.count('color.usage.contains(.renderTarget)')
  assert count==({'CityStreetDrawMetal.swift':1,'CityTerrainContextMetal.swift':2,'CityBuildingsVisualMetal.swift':2,'NativeCityVehicleDraw.swift':1}[n]),n
  out[n]=s.replace('color.usage.contains(.renderTarget)','CityDrawableAttachmentPolicy.renderTarget(color)').encode()
 patch('CityAsterionSceneMetal.swift',[
 ('color.storageMode == .private,depth.storageMode == .private','CityDrawableAttachmentPolicy.color(color),depth.storageMode == .private')])
 patch('CityPracticeStage.swift',[
 ('depth.width==w,depth.height==h,depth.mipmapLevelCount==1,depth.usage.contains(.renderTarget)else{throw CityStageError.incompatibleDrawView}', '''depth.width==w,depth.height==h,depth.mipmapLevelCount==1,depth.usage.contains(.renderTarget),layer.framebufferOnly else{throw CityDrawableContractFailure(description:"City layer/depth: expected \\(w)x\\(h), layer \\(layer.drawableSize), depth \\(CityDrawableAttachmentPolicy.facts(depth))")}'''),
 ('color.sampleCount==1,color.storageMode == .private,color.width==w,color.height==h,color.mipmapLevelCount==1,\n              color.usage.contains(.renderTarget),x33CurrentView(frame,source:source)else{throw CityStageError.incompatibleDrawView}', '''color.sampleCount==1,color.width==w,color.height==h,color.mipmapLevelCount==1,
              color.isFramebufferOnly,CityDrawableAttachmentPolicy.color(color),x33CurrentView(frame,source:source)else{throw CityDrawableContractFailure(description:"City drawable: expected \\(w)x\\(h), \\(CityDrawableAttachmentPolicy.facts(color)), layer=\\(drawable.layer===layer), device=\\(color.device===d), current=\\(x33CurrentView(frame,source:source))")}'''),
 ('layer.drawableSize.width==CGFloat(frame.camera.width),layer.drawableSize.height==CGFloat(frame.camera.height)else{throw CityStageError.incompatibleDrawView}', '''layer.drawableSize.width==CGFloat(frame.camera.width),layer.drawableSize.height==CGFloat(frame.camera.height)else{throw CityDrawableContractFailure(description:"City drawable replaced during encode: layer=\\(drawable.layer===active.drawableLayer) texture=\\(drawable.texture===color) size=\\(active.drawableLayer?.drawableSize ?? .zero)")}''')])
 patch('CityPracticeStageAdapter.swift',[
 ('guard let root=bundle.resourceURL,let url=bundle.url(forResource:"CityLandmarks",withExtension:"metallib") else{throw Failure.unavailableResources}\n            let assets=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityLandmarks/AssetPack.v1.json")))\n            let lib=try device.makeLibrary(URL:url)', '''guard let root=bundle.resourceURL else{throw Failure.unavailableResources}
            let files=try CityLandmarkBundlePaths.resolve(root:root)
            let assets=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:files.source))
            let lib=try device.makeLibrary(URL:files.library)''')])
 patch('CityPracticeStageAdapter.swift',[
 ('catch{startStatus("First frame: "+String(String(describing:error).prefix(100)));observeStageFailure()}','catch{startStatus("First frame: "+String(String(describing:error).prefix(240)));observeStageFailure()}')])
 patch('CityAsterionProductController.swift',[
 ('let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")))','let landmarkFiles=try CityLandmarkBundlePaths.resolve(root:root)\n        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:landmarkFiles.source))'),
 ('landmarkLibrary:library("Landmarks")','landmarkLibrary:device.makeLibrary(URL:landmarkFiles.library)'),
 ('guard drawable.layer===layer,drawable.texture.width==depth.width,drawable.texture.height==depth.height,\n                      let cmd=queue.makeCommandBuffer()else{throw CityHeliosRenderFailureX43.drawableUnavailable}', '''let color=drawable.texture
                guard drawable.layer===layer,color.device===queue.device,layer.framebufferOnly,color.isFramebufferOnly,
                      CityDrawableAttachmentPolicy.color(color),color.width==depth.width,color.height==depth.height else{throw CityDrawableContractFailure(description:"Expanded City drawable: \\(CityDrawableAttachmentPolicy.facts(color)), expected \\(depth.width)x\\(depth.height)")}
                guard let cmd=queue.makeCommandBuffer()else{throw CityHeliosRenderFailureX43.encoderUnavailable}'''),
 ('command:cmd,color:drawable.texture,depth:depth,current:current','command:cmd,color:color,depth:depth,current:current'),
 ('String(String(describing:error).prefix(65)));diagnostics.issue(.stageUnavailable)','String(String(describing:error).prefix(240)));diagnostics.issue(.stageUnavailable)'),
 ('"ticks":session?.readout.snapshot.ticks ?? 0]','"ticks":session?.readout.snapshot.ticks ?? 0,"cityStartup":["status":notice,"firstFrameDisplayed":proof.canDrive,"committedTick":session?.readout.snapshot.ticks ?? 0]]')])
 # Concatenate the pure policy and Metal binding into an existing compiled
 # source so the exact product inventory and Mac regression selection stay
 # intact; no duplicate implementation or new Swift module.
 n='CityStageAdvancedMetalResources.swift'
 out[n]=(HERE/'CityDrawableAttachmentPolicy.swift').read_bytes()+b'\n'+out[n]
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);assert not b.exists()
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_FIRST_FRAME_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' originalDepthAndGeometry=true')
