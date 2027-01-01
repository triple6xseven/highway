import Foundation

/// One renderer-owned bounded CPU staging area for the exact existing Metal
/// inline instance ABI. No map cache, row visibility/order, frame authority,
/// resource upload, command or presentation. The caller retains existing
/// current checks. Metal setVertexBytes copies the supplied prefix inline.
@MainActor final class CitySkylineInlineWords {
    static let maxRows=128
    static let maxBytes=4096
    private var words=[SIMD4<Float>](repeating:.zero,count:maxRows*2)
    init(){precondition(MemoryLayout<SIMD4<Float>>.stride==16)}
    /// A valid range of original current source rows only. Borrowed bytes
    /// exist solely for the synchronous callback; do not retain its pointer.
    /// A shorter subsequent packet writes and emits only its exact prefix.
    func withBatch<T>(_ source:[CitySkylineInstance],_ range:Range<Int>,_ emit:(UnsafeRawBufferPointer)throws->T)throws->T {
        guard range.lowerBound>=0,range.upperBound<=source.count,!range.isEmpty,range.count<=Self.maxRows else{throw CitySkylineError.invalidQuery}
        return try words.withUnsafeMutableBufferPointer{buffer in
            var j=0
            for i in range {
                let row=source[i]
                buffer[j]=row.scale;buffer[j+1]=row.center;j+=2
            }
            let length=j*MemoryLayout<SIMD4<Float>>.stride
            precondition(length<=Self.maxBytes)
            return try emit(UnsafeRawBufferPointer(start:buffer.baseAddress!,count:length))
        }
    }
}
