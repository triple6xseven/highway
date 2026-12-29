from pathlib import Path
from hashlib import sha256
import sys
src=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=src.read_bytes()
if sha256(raw).hexdigest()!='82a5c8ded0ed611d221276cfbd64b9aa930975e2e3d89d34d082f86fc5ad45a4':
    raise ValueError('unreviewed X37 palette source')
with out.open('xb') as f:
    f.write(raw+b'''
// Actual native X43 structural source math; not a typed material permit.
extension CityHeliosControlledSourceView {
    static func x43SourcePaletteWords(x:Double,z:Double)throws->[Float] {
        try CityHeliosExpandedPalette.sample(x:x,z:z).words
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func x41PaletteWordsForHost(x:Double,z:Double)throws->[Float] {
        try x43SourcePaletteWords(x:x,z:z)
    }
    #endif
}
''')
