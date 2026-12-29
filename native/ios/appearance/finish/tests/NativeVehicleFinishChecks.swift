import Foundation
@main enum NativeVehicleFinishChecks {
    enum Failure:Error {case bad(String)}
    static func check(_ yes:Bool,_ what:String)throws {if !yes{throw Failure.bad(what)}}
    struct Oracle:Decodable {
        struct Row:Decodable {let v,paint,rim:Int;let coat:UInt32?;let stripe:Bool;let paintRGB,rimRGB:UInt32;let paintBits,rimBits:[UInt32]}
        struct Color:Decodable {let color:UInt32;let nearest:Int;let bits:[UInt32]}
        struct Swatch:Decodable {let name:String;let rgb:UInt32}
        let rows:[Row];let colors:[Color];let palette,wheels:[Swatch]
    }
    static func main()throws {
        let q=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        func bits(_ c:SIMD4<Float>)->[UInt32]{[c.x.bitPattern,c.y.bitPattern,c.z.bitPattern,c.w.bitPattern]}
        try check(q.rows.count==33 && q.colors.count==4352,"oracle dimensions")
        try check(q.palette.count==7 && q.wheels.count==4 && zip(q.palette,NativeVehicleFinish.paints).allSatisfy{$0.name==$1.name && $0.rgb==$1.rgb} && zip(q.wheels,NativeVehicleFinish.rims).allSatisfy{$0.name==$1.name && $0.rgb==$1.rgb},"stable swatches")
        for r in q.rows {
            let f=try NativeVehicleFinish.stock(vehicleID:r.v),u=try f.preparedColors()
            try check(f.paint==r.paint && f.rim==r.rim && f.coat==r.coat && f.stripe==r.stripe && f.paintRGB==r.paintRGB && f.rimRGB==r.rimRGB,"stock identity")
            try check(bits(u.paint)==r.paintBits && bits(u.rim)==r.rimBits,"stock uniform")
            let custom=try f.custom(0xa14aff),paint=try custom.selectingPaint(5),wheel=try custom.selectingRim(3)
            try check(paint.coat==nil && paint.rim==custom.rim && wheel.coat==custom.coat,"independent swatch action")
            try check(try wheel.reset(vehicleID:r.v)==f,"factory reset")
            try check(try JSONDecoder().decode(NativeVehicleFinish.self,from:JSONEncoder().encode(custom))==custom,"finish wire roundtrip")
        }
        for c in q.colors {try check(try NativeVehicleFinish.nearestPaint(c.color)==c.nearest && bits(NativeVehicleFinish.linear(c.color))==c.bits,"exact nearest/linear")}
        for bad in ["","#123","0x123456","#0000000","#ＡＢＣＤＥＦ","#12G456","123456\n"] {
            do{_=try NativeVehicleFinish.parseHex(bad);throw Failure.bad("invalid hex accepted")}catch NativeVehicleFinish.Failure.invalidCoat{}
        }
        try check(try NativeVehicleFinish.parseHex("#a14Aff")==0xa14aff,"valid hex")
        do{_=try NativeVehicleFinish.linear(0x1000000);throw Failure.bad("invalid RGB silently truncated")}catch NativeVehicleFinish.Failure.invalidCoat{}
        do{_=try NativeVehicleFinish.stock(vehicleID:31).togglingStripe().preparedColors();throw Failure.bad("unsupported stripe silenced")}catch NativeVehicleFinish.Failure.unsupportedStripe{}
        for value in ["{\"paint\":7,\"rim\":0,\"stripe\":false}","{\"paint\":1,\"rim\":4,\"stripe\":false}","{\"paint\":1,\"rim\":0,\"coat\":16777216,\"stripe\":false}"] {
            do{_=try JSONDecoder().decode(NativeVehicleFinish.self,from:Data(value.utf8));throw Failure.bad("invalid persisted finish accepted")}catch is NativeVehicleFinish.Failure{}
        }
        print("NATIVE_FINISH_PASS stock=33 exactRGB=4352 palette=7 rims=4 factoryReset=33 invalidHex=7 invalidSaved=3 stripeRefused=1 (host value contract only)")
    }
}
