#!/usr/bin/env python3
"""Exact original Canyon owner patch in disposable graph, never activate product."""
import hashlib,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
PINS={
 'CanyonFullRibbon.swift':'3f612daf5f70fca12ab5b095b82908d716dfccfe3d532bb60600c1aeeffde3d7',
 'CanyonFullSceneryData.swift':'5c047a6c19c259dc28c5499d9a9ae8706a2bfa6ec8ec2a5d261d0b1b24f2107f',
 'CanyonFullSceneryMetal.swift':'9f2afa505dce5da90dbd747c22737a3633a840cbc7ca23290a6879e89ca93e06',
 'GroundedFullSceneProjection.swift':'87ed5d2b5fb07e8d331c63247a058f2eeed8b8e807f9be2c90f586a5152f0a8d'}
def change(s,a,b):
 if s.count(a)!=1:raise ValueError('owner drift '+a[:120])
 return s.replace(a,b,1)
def ribbon(s):
 s=change(s,'static func build(profile: NativeRoadProfile) throws -> CanyonFullRibbonData {','''static func build(profile: NativeRoadProfile,wideCoverage:CanyonWideRoadCoverage?=nil) throws -> CanyonFullRibbonData {
        let radius=wideCoverage?.radiusLaps ?? 1
        let minStation=Double(wideCoverage?.firstStation ?? -2400),maxStation=Double(wideCoverage?.lastStation ?? 4800)
        let rowLimit=wideCoverage?.rows ?? Self.rowCount
        let sectionLimit=wideCoverage?.sections ?? Self.sectionCount
        let vertexLimit=wideCoverage?.vertices ?? Self.vertexCount,indexLimit=wideCoverage?.indices ?? Self.indexCount
        let dashLimit=wideCoverage?.dashQuads ?? 1542''')
 s=change(s,'        let lap=last.position-first.position','''        let lap=last.position-first.position
        if let wideCoverage {
            guard Double(-lap.z)==CanyonWideRoadCoverage.lapZ,
                  source.allSatisfy({$0.position.z>=lap.z && $0.position.z<=0}),
                  try CanyonWideRoadCoverage.make(wideCoverage.optics)==wideCoverage else {
                throw CanyonSceneryError.invalid("wide ribbon source interval or proof")
            }
        }''')
 s=change(s,'rows.reserveCapacity(Self.rowCount)','rows.reserveCapacity(rowLimit)')
 s=change(s,'for cycle in -1...1 {\n            for i in 0..<(source.count-(cycle<1 ? 1:0)) {','for cycle in (-radius)...radius {\n            for i in 0..<(source.count-(cycle<radius ? 1:0)) {')
 s=change(s,'guard rows.count==Self.rowCount, rows[0].s==Self.firstStation, rows.last?.s==Self.lastStation else {','guard rows.count==rowLimit, rows[0].s==minStation, rows.last?.s==maxStation else {')
 s=change(s,'data.vertices.reserveCapacity(Self.vertexCount); data.indices.reserveCapacity(Self.indexCount)','data.vertices.reserveCapacity(vertexLimit); data.indices.reserveCapacity(indexLimit)')
 s=change(s,'count:Self.sectionCount)','count:sectionLimit)')
 s=change(s,'guard data.vertices.count==Self.vertexCount,data.indices.count==Self.indexCount,dashQuads==1542 else {','guard data.vertices.count==vertexLimit,data.indices.count==indexLimit,dashQuads==dashLimit else {')
 s=change(s,'sections.reserveCapacity(Self.sectionCount)','sections.reserveCapacity(sectionLimit)')
 s=change(s,'firstStation:Self.firstStation+Double(s)*120','firstStation:minStation+Double(s)*120')
 s=change(s,'sections.count==Self.sectionCount','sections.count==sectionLimit')
 s=change(s,'init(device: MTLDevice, profile: NativeRoadProfile) throws {\n        let data=try CanyonFullRibbonData.build(profile:profile)','''init(device: MTLDevice, profile: NativeRoadProfile,wideCoverage:CanyonWideRoadCoverage?=nil) throws {
        let data=try CanyonFullRibbonData.build(profile:profile,wideCoverage:wideCoverage)''')
 return s
def data(s):
 # Reuse the full original stock check. Exact wider matrix built only
 # from the validated stock view + immutable optics/road coverage.
 return change(s,'    func skylineCenter(frame: CanyonFullSceneView,layer: Int) -> SIMD3<Float> {','''    func prepareWide(stockCamera:NativeRendererMath.Camera,station:Double,coverage:CanyonWideRoadCoverage)throws->CanyonFullSceneView {
        let plan=coverage.optics
        let view=try prepare(camera:stockCamera,station:station,drawableHeight:plan.height)
        guard stockCamera.halfTan.x==coverage.aspect*stockCamera.halfTan.y else{throw CanyonSceneryError.invalid("wide view extent or proof")}
        let halfTan=coverage.captureHalfTan
        let axes=stockCamera.axes,eye=stockCamera.eye
        let projection=NativeRendererMath.projection(halfTan:halfTan,near:0.1,far:720)
        let actual=NativeRendererMath.Camera(viewProjection:projection*NativeRendererMath.view(eye:eye,axes:axes),
                                            eye:eye,axes:axes,halfTan:halfTan)
        // The radial scenery bound and exact all-20 nearest-cycle proof are
        // independent of aperture. Reuse its validated placements; expanded
        // frustum is consumed by the original body/ribbon selectors.
        return CanyonFullSceneView(camera:actual,station:station,drawableHeight:plan.height,center:view.center,cycleBits:view.cycleBits)
    }
    func skylineCenter(frame: CanyonFullSceneView,layer: Int) -> SIMD3<Float> {''')
def metal(s):
 return change(s,'    private func uniforms(frame: CanyonFullSceneView) -> CanyonSceneryUniforms {','''    func prepareWide(stockCamera:NativeRendererMath.Camera,station:Double,coverage:CanyonWideRoadCoverage)throws->CanyonFullSceneView {
        try data.prepareWide(stockCamera:stockCamera,station:station,coverage:coverage)
    }
    private func uniforms(frame: CanyonFullSceneView) -> CanyonSceneryUniforms {''')
def asset(s):
 s=change(s,'    private let ribbon: CanyonFullRibbonMetal','    private let ribbon: CanyonFullRibbonMetal\n    private let wideCoverage:CanyonWideRoadCoverage?')
 s=change(s,'depthPixelFormat: MTLPixelFormat,sampleCount: Int,asset: SliceAsset) throws {','depthPixelFormat: MTLPixelFormat,sampleCount: Int,asset: SliceAsset,wideCoverage:CanyonWideRoadCoverage?=nil) throws {')
 s=change(s,'let fullRoad=try CanyonFullRibbonMetal(device:device,profile:roadProfile)\n        scenery=source;ribbon=fullRoad','let fullRoad=try CanyonFullRibbonMetal(device:device,profile:roadProfile,wideCoverage:wideCoverage)\n        scenery=source;ribbon=fullRoad;self.wideCoverage=wideCoverage')
 s=change(s,'''    fileprivate func prepare(camera: NativeRendererMath.Camera,station: Double,drawableHeight: Int) throws -> CanyonFullSceneView {
        try scenery.prepare(camera:camera,station:station,drawableHeight:drawableHeight)
    }''','''    fileprivate func prepare(camera: NativeRendererMath.Camera,station: Double,drawableWidth:Int,drawableHeight: Int) throws -> CanyonFullSceneView {
        if let wideCoverage {
            guard drawableWidth==wideCoverage.optics.width,drawableHeight==wideCoverage.optics.height else {
                throw CanyonSceneryError.invalid("wide capture extent changed")
            }
            return try scenery.prepareWide(stockCamera:camera,station:station,coverage:wideCoverage)
        }
        return try scenery.prepare(camera:camera,station:station,drawableHeight:drawableHeight)
    }''')
 return change(s,'let sceneView=try asset.prepare(camera:camera,station:p.s,drawableHeight:drawableHeight)','let sceneView=try asset.prepare(camera:camera,station:p.s,drawableWidth:drawableWidth,drawableHeight:drawableHeight)')
def overlay(files):
 final=dict(files)
 for name,fn in [('CanyonFullRibbon.swift',ribbon),('CanyonFullSceneryData.swift',data),('CanyonFullSceneryMetal.swift',metal),('GroundedFullSceneProjection.swift',asset)]:
  b=files[name]
  if hashlib.sha256(b).hexdigest()!=PINS[name]:raise ValueError('wrong source '+name)
  final[name]=fn(b.decode()).encode()
 for name,p in [('CanyonWideRoadCoverage.swift',HERE/'CanyonWideRoadCoverage.swift'),('NativeWideLensPlan.swift',HERE.parent/'wide-lens'/'NativeWideLensPlan.swift')]:
  if name in final:raise ValueError('competing wide owner')
  final[name]=p.read_bytes()
 return final
def transform(source,out):
 files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and p.suffix=='.swift' and not p.is_symlink()}
 final=overlay(files);out.mkdir()
 for n,data in final.items():(out/n).write_bytes(data)
if __name__=='__main__':
 source,out=map(Path,sys.argv[1:]);transform(source,out)
 print('ASHLEY_WIDE_CANYON_OVERLAY_PASS exactOwners=4 stockGuardPreserved=true currentProductChanged=false')
