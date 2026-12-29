import Foundation

private struct Trace: Decodable {
    let steps: [Step]
    struct Step: Decodable {
        let x,z,reach: Double
        let tick,width,height: Int
        let eye:[Double], planes:[[Double]], bins:[[[UInt32]]]
        var input:CityTerrainVisualInput { .init(x:x,z:z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:tick) }
    }
}
private struct Camera: Decodable { let columns:[Double], planes:[[Double]] }
private enum Mismatch: Error { case evidence, stagedRows, templateOrMaterial, origins }
@main struct DrawPlanChecks {
    struct Batch: Encodable {
        let bin, vertexOffset, indexOffset, count, vertices: Int
        let origins:[[UInt32]]
    }
    static func main() {
        do { try run() } catch {
            FileHandle.standardError.write(Data(("CONTEXT_NATIVE_STAGING_FAIL " + String(describing:error) + "\n").utf8))
            exit(1)
        }
    }
    private static func run() throws {
        guard CommandLine.arguments.count == 6 else { throw Mismatch.evidence }
        let source = try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[3]))
        guard CityArchiveDigest.hex(source)=="48706aad2dc5173322eb88cd4b081704e75027a0f9abf53820671a1435ee2f14" else { throw Mismatch.evidence }
        let mesh = try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:CommandLine.arguments[1]),cityAssetsRoot:URL(fileURLWithPath:CommandLine.arguments[2]))
        let trace = try JSONDecoder().decode(Trace.self,from:source)
        let cameras = try JSONDecoder().decode([Camera].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[5])))
        guard cameras.count == trace.steps.count else { throw Mismatch.evidence }
        for c in cameras {
            guard c.columns.count == 16 else { throw Mismatch.evidence }
            var matrix = (0..<4).map { i in SIMD4<Double>(Array(c.columns[i*4..<(i+1)*4])) }
            let exact = try CityTerrainContextClip.pack(matrix,planes:c.planes)
            guard (0..<16).allSatisfy({exact[$0/4][$0%4] == Float(c.columns[$0])}) else {throw Mismatch.evidence}
            matrix[3].x += 1
            do { _ = try CityTerrainContextClip.pack(matrix,planes:c.planes); throw Mismatch.evidence }
            catch CityTerrainContextDrawError.unsupported {}
        }
        var frames = [[Batch]](), rows = 0, draws = 0
        for s in trace.steps {
            let plan = try CityTerrainContextDrawPlan(mesh.selection.select(s.input),mesh:mesh)
            guard plan.batches.map({$0.bin})==s.bins.indices.filter({!s.bins[$0].isEmpty}) else {throw Mismatch.stagedRows}
            var frame = [Batch]()
            for batch in plan.batches {
                guard batch.templateIndex==batch.bin%4 && batch.outer==(batch.bin>=4) else {throw Mismatch.templateOrMaterial}
                let words = batch.origins.map{[$0.x.bitPattern,$0.y.bitPattern]}
                guard words==s.bins[batch.bin].map({Array($0.suffix(2))}) else {throw Mismatch.origins}
                let t=batch.templateIndex
                guard batch.vertexOffset == [0,48,5340,7704][t], batch.indexOffset == [0,12,4812,6684][t], batch.indexCount == [6,2400,936,426][t],batch.vertexCount == [4,441,197,112][t] else {throw Mismatch.templateOrMaterial}
                frame.append(.init(bin:batch.bin,vertexOffset:batch.vertexOffset,indexOffset:batch.indexOffset,count:batch.indexCount,vertices:batch.vertexCount,origins:words))
                rows += words.count; draws += 1
            }
            frames.append(frame)
        }
        let data = try JSONEncoder().encode(frames)
        try data.write(to:URL(fileURLWithPath:CommandLine.arguments[4]),options:.withoutOverwriting)
        print("CONTEXT_NATIVE_STAGING_OK frames=\(frames.count) nonemptyBatches=\(draws) instances=\(rows)")
    }
}
