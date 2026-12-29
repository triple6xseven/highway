import Foundation

@main struct TestHeliosContactHalo {
    static func rejects(_ expected:CityTileError,_ body:()throws->Void) {
        do{try body();fatalError("unsafe contact halo accepted")}
        catch let e as CityTileError{precondition(e==expected,"unexpected refusal \(e)")}
        catch{fatalError("\(error)")}
    }
    static func main()throws{
        let args=CommandLine.arguments;precondition(args.count==3)
        let url=URL(fileURLWithPath:args[1]),bytes=try Data(contentsOf:url),halo=try CityHeliosContactHalo.load(from:url)
        let probes=try Data(contentsOf:URL(fileURLWithPath:args[2]));precondition(probes.count>0 && probes.count%48==0)
        let n=try probes.withUnsafeBytes{(r:UnsafeRawBufferPointer)throws->Int in
            for o in stride(from:0,to:r.count,by:48){
                func d(_ i:Int)->Double{Double(bitPattern:UInt64(littleEndian:r.loadUnaligned(fromByteOffset:o+8*i,as:UInt64.self)))}
                let h=try halo.baseElevation(centerX:d(0),centerZ:d(1),x:d(2),z:d(3))
                let c=try halo.curbHeight(centerX:d(0),centerZ:d(1),x:d(2),z:d(3))
                precondition(h.bitPattern==d(4).bitPattern && c.bitPattern==d(5).bitPattern,"exact source query mismatch")
            }
            return r.count/48
        }
        // Start itself remains in the physical archive, not context halo.
        let unavailable:[(Double,Double,Double,Double)]=[
            (-236,-180,-236,-180),(-241,-180,-242,-180),(-236,-180,-246,-180),
            (-236,-180,-250,-180),(-236,-180,-244,-190),(-239,-239,-244,-241),
            (-116,-60,-115,-60),(119,-60,121,-60),(125,1,122,1),
            (236,180,236,180),(236,121,244,119)
        ]
        for q in unavailable {
            rejects(.unavailableTile){_=try halo.baseElevation(centerX:q.0,centerZ:q.1,x:q.2,z:q.3)}
            rejects(.unavailableTile){_=try halo.curbHeight(centerX:q.0,centerZ:q.1,x:q.2,z:q.3)}
        }
        rejects(.invalidCoordinate){_=try halo.baseElevation(centerX:.nan,centerZ:0,x:0,z:0)}
        rejects(.invalidCoordinate){_=try halo.curbHeight(centerX:0,centerZ:0,x:.infinity,z:0)}
        rejects(.invalidPayload){_=try CityHeliosContactHalo(data:Data(bytes.dropLast()))}
        var oversized=bytes;oversized.append(0)
        rejects(.invalidPayload){_=try CityHeliosContactHalo(data:oversized)}
        for i in [0,8,32,72,112,120,bytes.count-1]{
            var b=bytes;b[i]^=1
            rejects(.unsupportedSource){_=try CityHeliosContactHalo(data:b)}
        }
        print("X38_HALO_SWIFT exactHeightAndCurb=\(n) forbiddenOrCorrupt=33 payloadBytes=\(bytes.count)")
    }
}
