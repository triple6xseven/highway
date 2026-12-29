"""Split the exact existing Metal terrain renderer into original inner/outer
render-order groups for X34; same instance, cache, buffers and shader state.
The original legacy composed draw retains the complete original loop.
"""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
SOURCE=HERE.parent/'terrain/visual-context-draw/CityTerrainContextMetal.swift'
PIN='86c9e93c6165ba4d6cbc58eaa305fc5d3fb0da67c517ca467afedaec66c5695c'
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('exact terrain draw seam drift: '+a[:120])
    return s.replace(a,b)
def main():
    if len(sys.argv)!=2:raise ValueError('fresh disposable Swift output required')
    out=Path(sys.argv[1])
    if out.exists() or out.resolve()==SOURCE.resolve():raise ValueError('refuse overwrite')
    data=SOURCE.read_bytes()
    if hashlib.sha256(data).hexdigest()!=PIN:raise ValueError('tracked X33 renderer changed')
    s=data.decode()
    s=replace(s,'    private let depthState: MTLDepthStencilState\n','''    private let depthState: MTLDepthStencilState
    private var pendingUpload:MTLCommandBuffer?
    struct MaterialTextures {
        let device:MTLDevice,rough,tide:MTLTexture
        let uploadCommand:MTLCommandBuffer?
        fileprivate init(device:MTLDevice,rough:MTLTexture,tide:MTLTexture,uploadCommand:MTLCommandBuffer?){self.device=device;self.rough=rough;self.tide=tide;self.uploadCommand=uploadCommand}
    }
    /// Exact existing authenticated immutable textures (including the same
    /// rough/tide mip upload), not a new upload or arbitrary resource set.
    func materialTextures()throws->MaterialTextures {
        guard let rough=tex["rough"],let tide=tex["tideMap"] else{throw CityTerrainContextDrawError.gpu}
        return .init(device:device,rough:rough,tide:tide,uploadCommand:pendingUpload)
    }
    private func requireUploadReady()throws {
        if let command=pendingUpload {
            guard command.status == .completed,command.error==nil else{throw CityTerrainContextDrawError.gpu}
            pendingUpload=nil
        }
    }
''')
    s=replace(s,'init(queue: MTLCommandQueue, library: MTLLibrary, mesh: CityTerrainVisualResource) throws {',
      'init(queue: MTLCommandQueue, library: MTLLibrary, mesh: CityTerrainVisualResource, uploadCommand:MTLCommandBuffer?=nil) throws {')
    s=replace(s,'let upload = queue.makeCommandBuffer(), let blit = upload.makeBlitCommandEncoder()',
      'let upload = uploadCommand ?? queue.makeCommandBuffer(),upload.commandQueue===queue,upload.status == .notEnqueued, let blit = upload.makeBlitCommandEncoder()')
    s=replace(s,'        blit.endEncoding(); upload.commit(); upload.waitUntilCompleted() // Once, at admission. Never on a frame.\n        guard upload.status == .completed else { throw CityTerrainContextDrawError.gpu }',
      '        blit.endEncoding()\n        if uploadCommand != nil {pendingUpload=upload} else {\n            upload.commit();upload.waitUntilCompleted() // Legacy standalone admission only.\n            guard upload.status == .completed,upload.error==nil else{throw CityTerrainContextDrawError.gpu}\n        }')
    s=replace(s,'        guard selectionCache.isCurrentSelection(receipt) else { throw CityTerrainContextDrawError.stale }',
      '        try requireUploadReady()\n        guard selectionCache.isCurrentSelection(receipt) else { throw CityTerrainContextDrawError.stale }')
    s=replace(s,'        try prepared.plan.validate(cache:selectionCache)',
      '        try requireUploadReady()\n        try prepared.plan.validate(cache:selectionCache)')
    s=replace(s,'    private func draw(_ prepared:Prepared,encoder e:MTLRenderCommandEncoder)->Int {','''    /// X34 original distinct source render orders 1 and 2. One prepared
    /// receipt/attachment pair and one immutable GPU resource owner reused.
    /// The caller still owns one common encoder and current Stage scope.
    func encodeComposedLane(_ prepared:Prepared,outer:Bool,encoder:MTLRenderCommandEncoder,color:MTLTexture,depth:MTLTexture)throws->Int {
        try validateComposed(prepared,color:color,depth:depth)
        guard encoder.device === device else{throw CityTerrainContextDrawError.gpu}
        return draw(prepared,encoder:encoder,outer:outer)
    }
    private func draw(_ prepared:Prepared,encoder e:MTLRenderCommandEncoder,outer:Bool?=nil)->Int {''')
    s=replace(s,'        for batch in plan.staged.batches {','        var count=0\n        for batch in plan.staged.batches where outer.map({$0==batch.outer}) ?? true {\n            count+=1')
    s=replace(s,'        return plan.staged.batches.count','        return count')
    out.write_text(s)
    print(out.name,hashlib.sha256(out.read_bytes()).hexdigest())
if __name__=='__main__':main()
