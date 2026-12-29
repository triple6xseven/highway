import Foundation
@main @MainActor enum X30HostChecks {
    static func main() throws {
        let binding=X30EvidenceBinding(sourceOwner:UUID(),sourceEpoch:UUID(),view:UUID(),appearance:UUID(),target:UUID(),tick:9)
        let counts:[X30EvidenceLayer:Int]=[.terrain:8,.movingTraffic:2,.streetOpaque:14,.streetGlow:4]
        let sequence = X30EvidenceLayer.allCases.map { X30EvidenceEvent(binding:binding,phase:.prepared($0)) }
            + [.init(binding:binding,phase:.beganClearPass)]
            + X30EvidenceLayer.allCases.map { X30EvidenceEvent(binding:binding,phase:.encoded($0,counts[$0]!)) }
            + [.init(binding:binding,phase:.endedPass)]
        // Observe the REAL shared-pass closure seam's actual execution order,
        // compared against the independent expected events above.
        let encoder=UUID()
        var observed:[X30EvidenceEvent]=[]
        func draw(_ layer:X30EvidenceLayer,_ actual:UUID)throws->Int {
            precondition(encoder==actual)
            observed.append(.init(binding:binding,phase:.encoded(layer,counts[layer]!)))
            return counts[layer]!
        }
        let receipt=try CityX30SharedPassTransaction.encode(current:{true},preflight:{
            for layer in X30EvidenceLayer.allCases {observed.append(.init(binding:binding,phase:.prepared(layer)))}
        },open:{observed.append(.init(binding:binding,phase:.beganClearPass));return encoder},
        close:{actual in precondition(actual==encoder);observed.append(.init(binding:binding,phase:.endedPass))},
        terrain:{try draw(.terrain,$0)},movingTraffic:{try draw(.movingTraffic,$0)},
        streetOpaque:{try draw(.streetOpaque,$0)},streetGlow:{try draw(.streetGlow,$0)})
        try X30EvidenceOracle.verify(observed,binding:binding,expectedCounts:counts)
        precondition(receipt == .init(terrain:8,movingTraffic:2,streetOpaque:14,streetGlow:4))
        var negatives=0
        func reject(_ trace:[X30EvidenceEvent], _ expected:X30EvidenceFault)throws {
            do {
                try X30EvidenceOracle.verify(trace,binding:binding,expectedCounts:counts)
                fatalError("mutant survived")
            } catch let fault as X30EvidenceFault {
                precondition(fault==expected)
                negatives+=1
            }
        }
        var variant=sequence;variant.swapAt(6,7)
        try reject(variant,.traceMismatch)
        variant=sequence;variant.insert(sequence[4],at:8)
        try reject(variant,.traceMismatch)
        variant=sequence;variant.remove(at:8)
        try reject(variant,.traceMismatch)
        variant=sequence;variant[6] = .init(binding:binding,phase:.encoded(.movingTraffic,3))
        try reject(variant,.traceMismatch)
        variant=sequence;variant.swapAt(0,5)
        try reject(variant,.traceMismatch)
        for i in 0..<5 {
            let old=X30EvidenceBinding(sourceOwner:i==0 ? UUID():binding.sourceOwner,sourceEpoch:i==1 ? UUID():binding.sourceEpoch,
                view:i==2 ? UUID():binding.view,appearance:i==3 ? UUID():binding.appearance,
                target:i==4 ? UUID():binding.target,tick:binding.tick)
            // Preserve exact same tick across foreign/cut/return-look tests.
            variant=sequence;variant[6] = .init(binding:old,phase:variant[6].phase)
            try reject(variant,i==4 ? .targetMismatch:.frameMismatch)
        }
        // A portable reference rasterizer of axis-aligned probe quads, not
        // a Metal simulation claim. Separate explicit sample values above
        // must agree with the independent per-pixel rectangle/depth walk.
        enum Control {case good, reversedOpaque,clearAll,clearDepth,writeGlow}
        func reference(_ control:Control)->Data {
            let n=X30Probe.size
            var image=Data(repeating:0,count:n*n*4),z=Array(repeating:Float(1),count:n*n)
            let order:[X30EvidenceLayer] = control == .reversedOpaque
                ? [.terrain,.streetOpaque,.movingTraffic,.streetGlow]:X30EvidenceLayer.allCases
            for layer in order {
                if layer == .streetOpaque && (control == .clearAll || control == .clearDepth) {
                    z=Array(repeating:1,count:n*n)
                    if control == .clearAll {image=Data(repeating:0,count:n*n*4)}
                }
                for d in X30Probe.draws where d.layer==layer {
                    for y in d.y..<d.y+d.h {for x in d.x..<d.x+d.w {
                        let j=y*n+x,i=j*4
                        guard d.z<=z[j] else {continue}
                        let color=[UInt8(d.rgba.z*255),UInt8(d.rgba.y*255),UInt8(d.rgba.x*255),UInt8(d.rgba.w*255)]
                        if layer == .streetGlow {
                            for k in 0..<3 {image[i+k]=UInt8(min(255,Int(image[i+k])+Int(color[k])))}
                            if control == .writeGlow {z[j]=d.z}
                        } else {
                            for k in 0..<4 {image[i+k]=color[k]};z[j]=d.z
                        }
                    }}
                }
            }
            return image
        }
        let pixels=reference(.good)
        try X30Probe.verifyPixels(pixels,rowBytes:X30Probe.size*4)
        for control in [Control.reversedOpaque,.clearAll,.clearDepth,.writeGlow] {
            do {
                try X30Probe.verifyPixels(reference(control),rowBytes:X30Probe.size*4)
                fatalError("reference rectangle control survived")
            } catch X30EvidenceFault.imageMismatch {negatives+=1}
        }
        for(x,y,_) in X30Probe.samples {
            var changed=pixels;changed[(y*X30Probe.size+x)*4]^=1
            do { try X30Probe.verifyPixels(changed,rowBytes:X30Probe.size*4); fatalError("image mutant survived") }
            catch X30EvidenceFault.imageMismatch { negatives+=1 }
        }
        print("X30_QA_HOST_ORACLE_PASS negatives=\(negatives), actual shared-pass closure seam + synthetic evidence and sample sheet; no GPU")
    }
}
