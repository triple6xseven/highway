import Foundation

/// Separate opt-in receiver policy. Existing CityGroundContact remains an
/// unchanged source-domain envelope, not permission to shadow a flying car.
enum CityGroundAmbientReceiver {
    static func make(x:Double,z:Double,altitude:Double,azimuth:Double,
                     floor:Double,gx:Double,gz:Double,isTerrain:Bool,airborne:Bool)->CityGroundContact.Uniform {
        guard !airborne else{return .disabled}
        return CityGroundContact.make(x:x,z:z,altitude:altitude,azimuth:azimuth,
                                      floor:floor,gx:gx,gz:gz,isTerrain:isTerrain)
    }
    // Reference of the shader's original transfer and inverse. Negative
    // authored diffuse excursions are preserved rather than made brighter.
    // The disabled/zero influence path returns the exact input bit pattern.
    static func srgbToLinear(_ x:Float)->Float {
        x <= 0.04045 ? x * 0.0773993808 : pow(x * 0.9478672986 + 0.0521327014,2.4)
    }
    static func linearToSRGB(_ x:Float)->Float {
        x <= 0.0031308 ? x / 0.0773993808 : (pow(x,1.0/2.4) - 0.0521327014) / 0.9478672986
    }
    static func channel(_ authored:Float,visibility:Float)->Float {
        guard visibility<1,visibility>=0,authored>0 else{return authored}
        return min(authored,linearToSRGB(srgbToLinear(authored)*visibility))
    }
    static func diffuse(_ authored:SIMD3<Float>,visibility:Float)->SIMD3<Float> {
        guard visibility<1,visibility>=0 else{return authored}
        return .init(channel(authored.x,visibility:visibility),channel(authored.y,visibility:visibility),channel(authored.z,visibility:visibility))
    }
}
