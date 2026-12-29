#if canImport(Metal)
import Metal

/// Upload once during authenticated asset admission. No render submission, bundled release, or implied frame authority.
struct CityStreetAdvertMetal {
    let texture: MTLTexture
    let sampler: MTLSamplerState
    init(device: MTLDevice, atlas: CityStreetAdvertAtlas) throws {
        let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm, width: 512, height: 1024, mipmapped: true)
        d.usage = .shaderRead; d.storageMode = .shared
        guard let t = device.makeTexture(descriptor: d), t.mipmapLevelCount == atlas.levels.count else { throw CityStreetAtlasError.missingDeviceResource }
        for i in atlas.levels.indices {
            try atlas.withMip(i) { l, bytes in
                t.replace(region: MTLRegionMake2D(0,0,l.width,l.height), mipmapLevel: i, withBytes: bytes.baseAddress!, bytesPerRow:l.width*4)
            }
        }
        let s = MTLSamplerDescriptor(); s.sAddressMode = .clampToEdge; s.tAddressMode = .clampToEdge
        s.normalizedCoordinates = true; s.minFilter = .linear; s.magFilter = .linear; s.mipFilter = .linear; s.maxAnisotropy = 2
        guard let state = device.makeSamplerState(descriptor: s) else { throw CityStreetAtlasError.missingDeviceResource }
        texture = t; sampler = state
    }
}
#endif
