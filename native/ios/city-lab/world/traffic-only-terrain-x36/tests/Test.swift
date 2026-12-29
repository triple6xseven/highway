import Foundation

@main struct TestTrafficOnlyTerrain {
    static func expectFailure(_ expected:CityTileError,_ action:()throws->Void) {
        do{try action();fatalError("accepted corrupt terrain")}
        catch let e as CityTileError{precondition(e==expected,"wrong error: \(e)")}
        catch{fatalError("unexpected error: \(error)")}
    }
    static func main()throws {
        let args=CommandLine.arguments
        precondition(args.count==3)
        let url=URL(fileURLWithPath:args[1]),bytes=try Data(contentsOf:url)
        let t0=DispatchTime.now().uptimeNanoseconds
        let terrain=try CityTrafficOnlyTerrain.load(from:url)
        let admissionMS=Double(DispatchTime.now().uptimeNanoseconds-t0)/1e6
        let probes=try Data(contentsOf:URL(fileURLWithPath:args[2]))
        precondition(probes.count>0 && probes.count%24==0)
        let t1=DispatchTime.now().uptimeNanoseconds
        let count=try probes.withUnsafeBytes{(raw:UnsafeRawBufferPointer)throws->Int in
            for offset in stride(from:0,to:raw.count,by:24) {
                func d(_ i:Int)->Double{Double(bitPattern:UInt64(littleEndian:raw.loadUnaligned(fromByteOffset:offset+8*i,as:UInt64.self)))}
                let result=try terrain.baseElevation(x:d(0),z:d(1))
                precondition(result.bitPattern==d(2).bitPattern,"oracle mismatch at \(d(0)) \(d(1)) \(result) vs \(d(2))")
            }
            return raw.count/24
        }
        let queryMS=Double(DispatchTime.now().uptimeNanoseconds-t1)/1e6
        expectFailure(.invalidPayload){_=try CityTrafficOnlyTerrain(data:Data(bytes.dropLast()))}
        var oversized=bytes;oversized.append(0)
        expectFailure(.invalidPayload){_=try CityTrafficOnlyTerrain(data:oversized)}
        for offset in [0,8,32,72,112,144,1584,bytes.count-1] {
            var bad=bytes;bad[offset]^=1
            expectFailure(.unsupportedSource){_=try CityTrafficOnlyTerrain(data:bad)}
        }
        for pair in [(Double.nan,0),(0,Double.infinity),(10_000_001,0),(0,-10_000_001)] {
            expectFailure(.invalidCoordinate){_=try terrain.baseElevation(x:pair.0,z:pair.1)}
        }
        // Verify retained immutable source against external bytesNoCopy mutation.
        let p=UnsafeMutableRawPointer.allocate(byteCount:bytes.count,alignment:8)
        defer{p.deallocate()}
        bytes.copyBytes(to:p.assumingMemoryBound(to:UInt8.self),count:bytes.count)
        let borrowed=Data(bytesNoCopy:p,count:bytes.count,deallocator:.none)
        let retained=try CityTrafficOnlyTerrain(data:borrowed)
        let before=try retained.baseElevation(x:-600,z:660)
        precondition(before != 0)
        p.initializeMemory(as:UInt8.self,repeating:0,count:bytes.count)
        let after=try retained.baseElevation(x:-600,z:660)
        precondition(before.bitPattern==after.bitPattern)
        // Bounded reader also rejects trailing bytes from an actual file.
        let tmpURL=FileManager.default.temporaryDirectory.appendingPathComponent("x36-terrain-\(UUID().uuidString).bin")
        defer{try? FileManager.default.removeItem(at:tmpURL)}
        try oversized.write(to:tmpURL)
        expectFailure(.invalidPayload){_=try CityTrafficOnlyTerrain.load(from:tmpURL)}
        print("CITY_TRAFFIC_TERRAIN_SWIFT probes=\(count) exactBits=\(count) admissionMS=\(admissionMS) queryMS=\(queryMS) negative=15 retainedCopy=true retainedBytes=\(CityTrafficOnlyTerrain.byteCount)")
    }
}
