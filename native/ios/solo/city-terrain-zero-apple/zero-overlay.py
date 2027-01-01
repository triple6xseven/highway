#!/usr/bin/env python3
"""Private exact Build57 owner overlay, no production flags or source changes."""
from pathlib import Path
import hashlib,sys
def sha(x):return hashlib.sha256(x).hexdigest()
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def owner(raw):
 assert sha(raw)=='81586fbf952162059170d0a3d7b13e5d7a9aac3b006df1334dd9141d1c2f2914'
 s=raw.decode()
 a='    private let pipelines: [MTLRenderPipelineState]'
 s=once(s,a,a+'''
    #if HIGHWAY_CITY_STAGE_METAL_TEST
    private let zeroPipelines:[MTLRenderPipelineState]?
    private let zeroProbePipelines:[MTLRenderPipelineState]?
    private var zeroEnabled=false
    struct ZeroEvidence {
        let bin,vertices,indices,instances:Int
        let origins:[SIMD2<Float>]
        let eligible,selected:Bool
    }
    private(set) var zeroEvidence=[ZeroEvidence]()
    var zeroAvailable:Bool {zeroPipelines != nil && zeroProbePipelines != nil}
    func enableZeroForTest(_ enabled:Bool){zeroEnabled=enabled;zeroEvidence.removeAll(keepingCapacity:true)}
    #endif''')
 a='        pipelines = states'
 s=once(s,a,a+'''
        #if HIGHWAY_CITY_STAGE_METAL_TEST
        if let z=library.makeFunction(name:"cityTerrainContextZeroVertex"),
           let probeStock=library.makeFunction(name:"cityTerrainZeroProbeStock"),
           let probeZero=library.makeFunction(name:"cityTerrainZeroProbeCandidate"),
           let pf=library.makeFunction(name:"cityTerrainZeroProbeFragment"),
           CityTerrainZeroCertificate.supportsManifest(CityTerrainVisualResource.manifestSHA256) {
            var specialized=[MTLRenderPipelineState]()
            for outer in [false,true] {
                var value=outer
                let constants=MTLFunctionConstantValues()
                constants.setConstantValue(&value,type:.bool,index:0)
                let desc=MTLRenderPipelineDescriptor()
                desc.vertexFunction=z
                desc.fragmentFunction=try library.makeFunction(name:"cityTerrainContextFragment",constantValues:constants)
                desc.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
                desc.depthAttachmentPixelFormat = .depth32Float
                specialized.append(try d.makeRenderPipelineState(descriptor:desc))
            }
            zeroPipelines=specialized
            var probe=[MTLRenderPipelineState]()
            for vf in [probeStock,probeZero] {
                let desc=MTLRenderPipelineDescriptor()
                desc.vertexFunction=vf;desc.fragmentFunction=pf
                desc.inputPrimitiveTopology = .point
                for i in 0..<4{desc.colorAttachments[i].pixelFormat = .rgba32Uint}
                probe.append(try d.makeRenderPipelineState(descriptor:desc))
            }
            zeroProbePipelines=probe
        }else{zeroPipelines=nil;zeroProbePipelines=nil}
        #endif''')
 a='        let n=draw(input:p.input,clip:p.clip,material:p.material.vectors,staged:p.terrain,encoder:encoder,outer:outer)'
 s=once(s,a,'''        #if HIGHWAY_CITY_STAGE_METAL_TEST
        let n=draw(input:p.input,clip:p.clip,material:p.material.vectors,staged:p.terrain,encoder:encoder,outer:outer,zeroTest:true)
        #else
'''+a+'''
        #endif''')
 a='staged:CityTerrainContextDrawPlan,encoder e:MTLRenderCommandEncoder,outer:Bool?)->Int'
 s=once(s,a,'staged:CityTerrainContextDrawPlan,encoder e:MTLRenderCommandEncoder,outer:Bool?,zeroTest:Bool=false)->Int')
 a='            e.setRenderPipelineState(pipelines[batch.outer ? 1 : 0])'
 s=once(s,a,'''            var pipeline=pipelines[batch.outer ? 1 : 0]
            #if HIGHWAY_CITY_STAGE_METAL_TEST
            if zeroTest {
                // Old/OFF paths never pay the certificate evaluation cost.
                let selected=zeroEnabled && zeroAvailable && CityTerrainZeroCertificate.supportsBatch(batch.origins)
                if selected,let zeroPipelines{pipeline=zeroPipelines[batch.outer ? 1 : 0]}
                zeroEvidence.append(.init(bin:batch.bin,vertices:batch.vertexCount,indices:batch.indexCount,instances:batch.origins.count,origins:batch.origins,eligible:selected,selected:selected))
            }
            #endif
            e.setRenderPipelineState(pipeline)''')
 assert s.endswith('}\n')
 s=s[:-2]+'''
    #if HIGHWAY_CITY_STAGE_METAL_TEST
    /// Diagnostic-only raster point grid. Each real indexed template source
    /// vertex and instance emits the actual vertex-stage outputs as integer
    /// bit patterns to unique pixels. It never writes shared scene targets.
    func encodeZeroProbeForTest(_ p:CityAsterionScenePacket,bin:Int,candidate:Bool,
        command:MTLCommandBuffer,targets:[MTLTexture],current:()->Bool)throws->Int {
        try requireUploadReady()
        guard current(),let psos=zeroProbePipelines,command.device===device,
              let b=p.terrain.batches.first(where:{$0.bin==bin}),b.origins.count>0,
              targets.count==4,let first=targets.first else{throw CityTerrainContextDrawError.stale}
        let n=b.vertexCount*b.origins.count,w=first.width,h=first.height
        guard w==256,h>0,h.nonzeroBitCount==1,w*h>=n,
              targets.allSatisfy({$0.device===device && $0.width==w && $0.height==h && $0.pixelFormat == .rgba32Uint && $0.usage.contains(.renderTarget)})
        else{throw CityTerrainContextDrawError.unsupported}
        let pass=MTLRenderPassDescriptor()
        for i in targets.indices {
            pass.colorAttachments[i].texture=targets[i];pass.colorAttachments[i].loadAction = .clear
            pass.colorAttachments[i].clearColor=MTLClearColorMake(0,0,0,0)
            pass.colorAttachments[i].storeAction = .store
        }
        guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw CityTerrainContextDrawError.gpu}
        e.setRenderPipelineState(psos[candidate ? 1:0])
        e.setViewport(.init(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
        e.setScissorRect(.init(x:0,y:0,width:w,height:h));e.setCullMode(.none)
        e.setVertexBuffer(vertex,offset:b.vertexOffset,index:0)
        p.clip.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:1)}
        b.origins.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:2)}
        var grid=SIMD4<UInt32>(UInt32(b.vertexCount),UInt32(w),UInt32(h),0)
        e.setVertexBytes(&grid,length:16,index:3)
        e.setVertexTexture(tex["bendField"],index:0);e.setVertexTexture(tex["gardens"],index:1);e.setVertexTexture(tex["heightField"],index:2)
        e.drawPrimitives(type:.point,vertexStart:0,vertexCount:b.vertexCount,instanceCount:b.origins.count)
        e.endEncoding()
        guard current() else{throw CityTerrainContextDrawError.stale}
        return n
    }
    #endif
}
'''
 return s.encode()
def scene(raw):
 assert sha(raw)=='b350343717c461cb8a7e2e758a4de38149b46e3e8a15156d8fab18936558266d'
 a='    func setIntactDamageComparison(_ value:Bool){facade.setIntactComparison(value)}\n'
 return once(raw.decode(),a,a+'''    func enableZeroTerrainForTest(_ enabled:Bool){terrain.enableZeroForTest(enabled)}
    var zeroTerrainAvailableForTest:Bool{terrain.zeroAvailable}
    var zeroTerrainEvidenceForTest:[CityTerrainContextMetal.ZeroEvidence]{terrain.zeroEvidence}
    func encodeZeroTerrainProbeForTest(_ p:CityAsterionScenePacket,bin:Int,candidate:Bool,command:MTLCommandBuffer,targets:[MTLTexture],current:()->Bool)throws->Int {
        try terrain.encodeZeroProbeForTest(p,bin:bin,candidate:candidate,command:command,targets:targets,current:current)
    }
''').encode()
def main():
 graph,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=False)
 for n,b in [('CityTerrainContextMetal.swift',owner((graph/'CityTerrainContextMetal.swift').read_bytes())),('CityAsterionSceneMetal.swift',scene((graph/'CityAsterionSceneMetal.swift').read_bytes()))]:
  (out/n).write_bytes(b);print(n,sha(b))
if __name__=='__main__':main()
