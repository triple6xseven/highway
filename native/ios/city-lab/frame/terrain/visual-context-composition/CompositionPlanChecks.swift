import Foundation

private enum Failure:Error {case evidence, wrongRows, wrongPacking, acceptedStale, acceptedInvalid}
private struct Source:Decodable {
    let steps:[Step]
    struct Step:Decodable {
        let x,z,reach:Double
        let tick,width,height:Int
        let eye:[Double],planes:[[Double]],bins:[[[UInt32]]],clipColumns:[Double]
        var input:CityTerrainVisualInput {.init(x:x,z:z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:tick)}
        var clip:[SIMD4<Double>] {(0..<4).map {i in SIMD4<Double>(Array(clipColumns[i*4..<(i+1)*4]))}}
        var material:[SIMD4<Float>] {
            var m = [SIMD4<Float>](repeating:.zero,count:16)
            m[0] = .init(Float(eye[0]),Float(eye[1]),Float(eye[2]),0)
            m[13] = .init(Float(reach),900,0.3,0)
            return m
        }
    }
}

@main enum CompositionPlanChecks {
    @MainActor static func main() {
        do {try run()} catch {
            FileHandle.standardError.write(Data(("CONTEXT_COMPOSITION_FAIL "+String(describing:error)+"\n").utf8))
            exit(1)
        }
    }
    @MainActor private static func run()throws {
        let a=CommandLine.arguments
        guard a.count==4 else {throw Failure.evidence}
        let source=try Data(contentsOf:URL(fileURLWithPath:a[3]))
        guard CityArchiveDigest.hex(source)=="d9a47cc8fe5ca00a1f236ecf8ad9a9bf9fed1028de023f5de9d8a4f53c2e7358" else {throw Failure.evidence}
        let mesh=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[1]),cityAssetsRoot:URL(fileURLWithPath:a[2]))
        let frames=try JSONDecoder().decode(Source.self,from:source).steps
        let cache=CityTerrainVisualSelectionCache(mesh.selection),other=CityTerrainVisualSelectionCache(mesh.selection)
        guard var run=cache.begin(),let foreignRun=other.begin() else {throw Failure.evidence}
        var old:CityTerrainContextFramePlan?, rows=0, draws=0, staleRejected=0, invalidRejected=0
        func stale(_ f:()throws->Void)throws {
            do {try f();throw Failure.acceptedStale}
            catch CityTerrainContextDrawError.stale {staleRejected+=1}
        }
        func invalid(_ f:()throws->Void)throws {
            do {try f();throw Failure.acceptedInvalid}
            catch CityTerrainContextDrawError.unsupported {invalidRejected+=1}
        }
        for step in frames {
            guard step.clipColumns.count==16,
                  let receipt=try cache.select(step.input,run:run),
                  let foreign=try other.select(step.input,run:foreignRun)
            else {throw Failure.evidence}
            if let p=old, p.receipt.input != step.input {
                try stale {try p.validate(cache:cache)}
                try stale {_=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:p.receipt,mesh:mesh,glClipColumns:step.clip,materialVectors:step.material)}
            }
            try stale {_=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:foreign,mesh:mesh,glClipColumns:step.clip,materialVectors:step.material)}
            let p=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:receipt,mesh:mesh,glClipColumns:step.clip,materialVectors:step.material)
            try p.validate(cache:cache)
            try stale {try p.validate(cache:other)}
            guard p.staged.batches.map({$0.bin})==step.bins.indices.filter({!step.bins[$0].isEmpty}) else {throw Failure.wrongRows}
            for b in p.staged.batches {
                guard b.origins.map({[$0.x.bitPattern,$0.y.bitPattern]})==step.bins[b.bin].map({Array($0.suffix(2))}) else {throw Failure.wrongRows}
                let template=mesh.templates[b.bin%4]
                guard b.vertexOffset==template.vertexOffsetBytes,b.indexOffset==template.indexOffsetBytes,b.indexCount==template.indexCount,
                      b.outer==(b.bin>=4) else {throw Failure.wrongRows}
                rows+=b.origins.count;draws+=1
            }
            guard p.materialVectors==step.material,
                  p.packedClip.map({[$0.x,$0.y,$0.z,$0.w]}).flatMap({$0})==step.clipColumns.map(Float.init)
            else {throw Failure.wrongPacking}
            var wrong=step.material
            wrong[0].x+=0.125
            try invalid {_=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:receipt,mesh:mesh,glClipColumns:step.clip,materialVectors:wrong)}
            wrong=step.material;wrong[13].x+=0.25
            try invalid {_=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:receipt,mesh:mesh,glClipColumns:step.clip,materialVectors:wrong)}
            wrong=step.material;wrong[7].y = .nan
            try invalid {_=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:receipt,mesh:mesh,glClipColumns:step.clip,materialVectors:wrong)}
            wrong=Array(step.material.dropLast())
            try invalid {_=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:receipt,mesh:mesh,glClipColumns:step.clip,materialVectors:wrong)}
            var clip=step.clip;clip[3].x+=1
            try invalid {_=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:receipt,mesh:mesh,glClipColumns:clip,materialVectors:step.material)}
            // Wrong inputs must never retire or replace the current receipt.
            try p.validate(cache:cache)
            old=p
        }
        guard let p=old,let next=cache.cut(run),let last=frames.last else {throw Failure.evidence}
        run=next
        try stale {try p.validate(cache:cache)}
        guard let same=try cache.select(last.input,run:run) else {throw Failure.evidence}
        try stale {_=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:p.receipt,mesh:mesh,glClipColumns:last.clip,materialVectors:last.material)}
        let renewed=try CityTerrainContextFramePlan.prepare(cache:cache,receipt:same,mesh:mesh,glClipColumns:last.clip,materialVectors:last.material)
        try renewed.validate(cache:cache)
        guard renewed.receipt.input==p.receipt.input,renewed.receipt.bins==p.receipt.bins,
              cache.retire(run) else {throw Failure.evidence}
        try stale {try renewed.validate(cache:cache)}
        guard rows==5765,draws==779,frames.count==151,staleRejected==605,invalidRejected==755 else {throw Failure.evidence}
        print("CONTEXT_COMPOSITION_CPU_OK frames=\(frames.count) batches=\(draws) instances=\(rows) staleRejected=\(staleRejected) invalidRejected=\(invalidRejected)")
    }
}
