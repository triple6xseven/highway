#if canImport(CoreGraphics) && canImport(CoreText)
import Foundation
import CoreGraphics
import CoreText

/// One 512x512 texture per selected **revision**, not one per mesh or one per frame.
/// The gameplay owner decides when to swap or retire it, after real presentation.
/// Returned texels are straight-alpha sRGB, exactly the input contract of VinylProjection.metal.
@MainActor enum NativeVinylAtlas {
    static func paint(_ rgb:Int,_ g:CGContext) {
        g.setFillColor(red:CGFloat(rgb>>16)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:1)
    }
    static func darkInk(_ rgb:Int) -> Bool {
        Double(rgb>>16)*0.2126 + Double((rgb>>8)&255)*0.7152 + Double(rgb&255)*0.0722 < 115
    }
    static func drawType(_ text:String,_ g:CGContext,_ rgb:Int) {
        guard !text.isEmpty else { return }
        let font = CTFontCreateWithName("Arial-BoldItalicMT" as CFString,60,nil)
        let attrs:[NSAttributedString.Key:Any] = [
            .init(rawValue:kCTFontAttributeName as String):font,
            .init(rawValue:kCTForegroundColorFromContextAttributeName as String):true
        ]
        let line = CTLineCreateWithAttributedString(NSAttributedString(string:text,attributes:attrs) as CFAttributedString)
        let width = CGFloat(CTLineGetTypographicBounds(line,nil,nil,nil))
        let scale = 100 / max(1,width)
        g.saveGState(); defer { g.restoreGState() }
        paint(rgb,g)
        g.scaleBy(x:scale,y:min(1,max(0.12,scale)))
        // Canvas2D's center alignment and middle baseline in authoring (top-down) coordinates.
        g.translateBy(x:-width/2,y:3 + (CTFontGetAscent(font)-CTFontGetDescent(font))/2)
        g.scaleBy(x:1,y:-1)
        g.textMatrix = .identity; g.textPosition = .zero
        CTLineDraw(line,g)
    }
    // Detect how Quartz logical Y maps into the supplied bitmap backing once. This is a
    // coordinate convention, independent of any livery or comparison fixture.
    private static let rowZeroNeedsFlip:Bool? = {
        guard let space=CGColorSpace(name:CGColorSpace.sRGB),
              let g=CGContext(data:nil,width:2,height:2,bitsPerComponent:8,bytesPerRow:8,space:space,
                              bitmapInfo:CGBitmapInfo.byteOrder32Big.rawValue | CGImageAlphaInfo.premultipliedLast.rawValue),
              let p=g.data?.assumingMemoryBound(to:UInt8.self) else{return nil}
        g.clear(CGRect(x:0,y:0,width:2,height:2)); g.setShouldAntialias(false)
        g.setFillColor(red:1,green:0,blue:0,alpha:1);g.fill(CGRect(x:0,y:0,width:1,height:1));g.flush()
        if p[3]==255 && p[11]==0{return false}
        if p[3]==0 && p[11]==255{return true}
        return nil
    }()
    private static func render(_ layers:[VinylLayer]) throws -> CGContext {
        guard layers.count <= NativeVinyl.maxLayers,
              let space = CGColorSpace(name:CGColorSpace.sRGB),
              let g = CGContext(data:nil,width:512,height:512,bitsPerComponent:8,bytesPerRow:2048,space:space,
                                bitmapInfo:CGBitmapInfo.byteOrder32Big.rawValue | CGImageAlphaInfo.premultipliedLast.rawValue)
        else { throw VinylFault.limit }
        guard let flip=rowZeroNeedsFlip else{throw VinylFault.io}
        g.clear(CGRect(x:0,y:0,width:512,height:512))
        if flip {g.translateBy(x:0,y:512);g.scaleBy(x:1,y:-1)}
        // Storage row 0 is the first atlas row sampled at V=0. Do not flip the texture on upload.
        for layer in layers {
            for p in NativeVinyl.placements(layer) {
                g.saveGState()
                g.clip(to:CGRect(x:p.clipX,y:p.clipY,width:p.clipWidth,height:p.clipHeight))
                g.translateBy(x:p.tx,y:p.ty); g.rotate(by:p.rotation); g.scaleBy(x:p.sx,y:p.sy)
                mark(layer.motif,layer.rgb,layer.label,g)
                g.restoreGState()
            }
        }
        g.flush()
        return g
    }
    static func pixels(_ layers:[VinylLayer]) throws -> Data {
        let g = try render(layers)
        guard let storage = g.data else { throw VinylFault.io }
        let p = storage.assumingMemoryBound(to:UInt8.self)
        for i in stride(from:0,to:512*512*4,by:4) where p[i+3] != 255 && p[i+3] != 0 {
            let a = Int(p[i+3])
            for c in 0..<3 { p[i+c] = UInt8(min(255,(Int(p[i+c])*255 + a/2)/a)) }
        }
        return Data(bytes:p,count:512*512*4)
    }
    static func image(_ layers:[VinylLayer]) throws -> CGImage {
        guard let image = try render(layers).makeImage() else { throw VinylFault.io }
        return image
    }
}
#endif
