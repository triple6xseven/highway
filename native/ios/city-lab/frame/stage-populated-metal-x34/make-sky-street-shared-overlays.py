"""X34 source-exact sky and street sharing adapters, no extra texture owner."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
FRAME=HERE.parent
PINS={'advanced-sky-draw-x33/CityAdvancedSkyMetal.swift':'334e5e8d4d152c4b11387dcf8edf290136a19235c79b27586535c3c006dccbff',
      'street-draw-x30/CityStreetDrawMetal.swift':'dd9356e0f7424c2e47d8a415d897e007d60e518404a2e38829a177ec7791dc43'}
def source(name):
    b=(FRAME/name).read_bytes()
    if hashlib.sha256(b).hexdigest()!=PINS[name]:raise ValueError('tracked X33 source changed')
    return b.decode()
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('exact seam drift: '+a[:120])
    return s.replace(a,b)
def main():
    if len(sys.argv)!=2:raise ValueError('fresh disposable overlay directory')
    out=Path(sys.argv[1]);out.mkdir()
    sky=source('advanced-sky-draw-x33/CityAdvancedSkyMetal.swift')
    sky=replace(sky,'uploadCommand:MTLCommandBuffer)throws {','uploadCommand:MTLCommandBuffer,sharedTextures:CityTerrainContextMetal.MaterialTextures?=nil)throws {')
    sky=replace(sky,'        rough=try texture("rough",512,512);tide=try texture("tideMap",192,192)','''        if let sharedTextures {
            guard sharedTextures.device===device,sharedTextures.uploadCommand===uploadCommand,
                  sharedTextures.rough.device===device,sharedTextures.tide.device===device,
                  sharedTextures.rough.pixelFormat == .rgba8Unorm,sharedTextures.tide.pixelFormat == .rgba8Unorm,
                  sharedTextures.rough.width==512,sharedTextures.rough.height==512,sharedTextures.rough.mipmapLevelCount==10,
                  sharedTextures.tide.width==192,sharedTextures.tide.height==192,sharedTextures.tide.mipmapLevelCount==8,
                  sharedTextures.rough.usage.contains(.shaderRead),sharedTextures.tide.usage.contains(.shaderRead)
            else{throw CityAdvancedSkyError.invalidSource}
            rough=sharedTextures.rough;tide=sharedTextures.tide
        }else{rough=try texture("rough",512,512);tide=try texture("tideMap",192,192)}''')
    sky=replace(sky,'        guard let blit=uploadCommand.makeBlitCommandEncoder() else{throw CityAdvancedSkyError.allocation}\n        blit.generateMipmaps(for:rough);blit.generateMipmaps(for:tide);blit.endEncoding()','''        // X34 uses the terrain owner's exact textures and its same pending
        // Stage upload. Never generate existing mips a second time.
        if sharedTextures==nil {
            guard let blit=uploadCommand.makeBlitCommandEncoder() else{throw CityAdvancedSkyError.allocation}
            blit.generateMipmaps(for:rough);blit.generateMipmaps(for:tide);blit.endEncoding()
        }''')
    street=source('street-draw-x30/CityStreetDrawMetal.swift')
    street=replace(street,'    init(device d:MTLDevice,library:MTLLibrary,mesh:CityStreetMeshPack,atlas:CityStreetAdvertAtlas)throws {','''    /// Read-only authenticated texture/sampler owned by this exact renderer.
    /// Other facades can reuse this object without another atlas allocation.
    var sharedAdvertMetal:CityStreetAdvertMetal {texture}
    init(device d:MTLDevice,library:MTLLibrary,mesh:CityStreetMeshPack,atlas:CityStreetAdvertAtlas)throws {''')
    for name,value in [('CityAdvancedSkyMetal.swift',sky),('CityStreetDrawMetal.swift',street)]:
        path=out/name;path.write_text(value);print(name,hashlib.sha256(path.read_bytes()).hexdigest())
if __name__=='__main__':main()
