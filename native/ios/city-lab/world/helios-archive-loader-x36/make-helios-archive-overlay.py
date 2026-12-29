"""Generate an explicit source-locked 13-tile data-only City archive reader.

Existing v1/v2 limits, digests, membership/geometry/seams, and 4-resident
cache ownership remain unchanged. No Stage/session/UI or app activation.
"""
import hashlib,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'CityTileArchive.swift'
PIN='8cda0701b02435c65443c50b19e4dfb7a16374d24d8a76e671c92d11474cddb0'
SCOPE='[133,134,135,136,151,154,169,170,171,187,188,189,190]'
DIGEST='deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('exact source seam drift: '+a[:120])
    return s.replace(a,b,1)
def generated():
    if sha(OLD)!=PIN:raise ValueError('exact existing archive source drift')
    s=OLD.read_text()
    s=replace(s,'    static let qualifiedWestIDs = [169,170,171,187,188,189]',f'    static let qualifiedWestIDs = [169,170,171,187,188,189]\n    static let qualifiedHeliosX36IDs = {SCOPE}')
    s=replace(s,'''/// Historical schema1 remains the default. Schema2 is independently
/// source-locked at runtime and explicitly scoped to the six real western
/// tiles; no caller-provided digest or auto-detection is accepted.
enum CityPhysicalArchiveScope:Equatable {
    case legacyFour,qualifiedWest
    fileprivate var ids:[Int]{self == .legacyFour ? CityTileGrid.scopeIDs:CityTileGrid.qualifiedWestIDs}
    fileprivate var schema:Int{self == .legacyFour ? 1:2}
    fileprivate var staticCount:Int{self == .legacyFour ? 38:45}
    fileprivate var streetCount:Int{self == .legacyFour ? 159:236}
}''','''/// Historical schema1 remains the default. Schema2 remains locked to six
/// western tiles. Schema3 is an explicit new data-only capability; its
/// source pin, bounded bytes and exact records are fixed, not inferred.
enum CityPhysicalArchiveScope:Equatable {
    case legacyFour,qualifiedWest,qualifiedHeliosX36
    fileprivate var ids:[Int] {
        switch self{case .legacyFour:return CityTileGrid.scopeIDs;case .qualifiedWest:return CityTileGrid.qualifiedWestIDs;case .qualifiedHeliosX36:return CityTileGrid.qualifiedHeliosX36IDs}
    }
    fileprivate var schema:Int {
        switch self{case .legacyFour:return 1;case .qualifiedWest:return 2;case .qualifiedHeliosX36:return 3}
    }
    fileprivate var staticCount:Int {
        switch self{case .legacyFour:return 38;case .qualifiedWest:return 45;case .qualifiedHeliosX36:return 67}
    }
    fileprivate var streetCount:Int {
        switch self{case .legacyFour:return 159;case .qualifiedWest:return 236;case .qualifiedHeliosX36:return 508}
    }
    fileprivate var payloadLimit:Int {self == .qualifiedHeliosX36 ? 277524:CityTileArchive.maxPayloadBytes}
}''')
    s=replace(s,'while bytes.count<=maxPayloadBytes {\n            let count=min(32*1024,maxPayloadBytes+1-bytes.count)', 'while bytes.count<=scope.payloadLimit {\n            let count=min(32*1024,scope.payloadLimit+1-bytes.count)')
    s=replace(s,'guard bytes.count<=maxPayloadBytes else{throw CityTileError.invalidPayload}','guard bytes.count<=scope.payloadLimit else{throw CityTileError.invalidPayload}')
    s=replace(s,'guard !data.isEmpty,data.count<=Self.maxPayloadBytes else {throw CityTileError.invalidPayload}','guard !data.isEmpty,data.count<=scope.payloadLimit else {throw CityTileError.invalidPayload}')
    s=replace(s,'        let wire:Wire\n        do {wire=try JSONDecoder().decode(Wire.self,from:data)}',f'''        if scope == .qualifiedHeliosX36 {{
            guard data.count==277524,CityArchiveDigest.hex(data)=="{DIGEST}" else{{throw CityTileError.unsupportedSource}}
        }}
        let wire:Wire
        do {{wire=try JSONDecoder().decode(Wire.self,from:data)}}''')
    # Old western tile constraints unchanged. New ordinary source tiles
    # (all have no special pools/ramps or portal wall kinds) are narrow.
    s=replace(s,'            if [169,187].contains(t.id){guard nearby.allSatisfy({$0.kind=="tower" && !$0.requiresMouthSolver})else{throw CityTileError.invalidGeometry}}','''            if [169,187].contains(t.id) || (scope == .qualifiedHeliosX36 && !CityTileGrid.qualifiedWestIDs.contains(t.id)){
                guard nearby.allSatisfy({$0.kind=="tower" && !$0.requiresMouthSolver})else{throw CityTileError.invalidGeometry}
            }''')
    return s
if __name__=='__main__':
    if len(sys.argv)!=2:raise ValueError('new disposable output file required')
    p=Path(sys.argv[1])
    if p.exists() or p.resolve()==OLD.resolve():raise ValueError('refuse overwrite')
    p.write_text(generated());print('X36 exact loader overlay',sha(p))
