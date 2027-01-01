#!/usr/bin/env python3
import hashlib,sys
from pathlib import Path
from overlay import candidate,PIN
src,dst=map(Path,sys.argv[1:]);dst.mkdir()
def exact(n,h):
 b=(src/n).read_bytes();assert hashlib.sha256(b).hexdigest()==h,n;return b.decode()
raw=exact('CityX44StreetPlacements.swift',PIN)
prod=candidate(raw.encode())
# Both implementations share precisely the original input/output types.
# Only remove live wrapper relying on CitySessionSnapshot: the tested
# qualificationReduced path calls the actual same private select function.
def remove_live(s):
 a=s.index('    func selectReduced(');b=s.index('    #if HIGHWAY_STREET_DAMAGE_HOST_ONLY',a)
 return s[:a]+s[b:]
(dst/'Candidate.swift').write_text(remove_live(prod))
base=remove_live(raw);a=base.index('enum X44StreetError:');b=base.index('/// New immutable visual-only',a);base=base[:a]+base[b:]
a=base.index('struct X44StreetInput{');b=base.index('/// One per actual source owner.',a);base=base[:a]+base[b:]
base=base.replace('CityX44StreetPlacements','BaselineStreetPlacements').replace('CityX44StreetSelector','BaselineStreetSelector')
(dst/'Baseline.swift').write_text(base)
# Real coordinate math and digest, copied verbatim from current pinned graph;
# minimal model lookup reads authenticated original manifest only. The latter
# is intentionally a CPU metadata fixture; it is not render/mesh authorization.
a=exact('CityTileArchive.swift','1f89cfb35784a63c4ec605455b06316cea7d0b0d89a53cfb658b9134692c2bff')
grid=a[a.index('    static let world ='):a.index('    /// In these four exact tiles')]
head=a[a.index('    static let sourceRevision ='):a.index('    static let scopeIDs')]
digest=a[a.index('enum CityArchiveDigest {'):]
assert digest.strip().endswith('}')
b=exact('CityStreetMeshPack.swift','f1b6b56f3e237dcc7d76e9fdad2ef4d3ee6579432a82e8b2d21cc03e039f0660')
types=b[b.index('enum CityStreetMeshError:'):b.index('struct CityStreetMeshVertex:')]
kinds=next(x for x in b.splitlines() if 'static let originalKinds=' in x)
lookup=b[b.index('    func model(assetID:'):b.index('    /// Resource lookup, NOT current-frame authority.')]
r=exact('CityStreetResponse.swift','0283a6c0715ddfc7d8095b22f4a295f94ff89d3b0c70fc3dc6758d537a92e6d4')
hit=r[r.index('struct CityStreetHit:'):r.index('struct CityStreetHistory:')]
limit=next(x for x in r.splitlines() if 'static let dt=1.0/120.0,restore=' in x)
g=exact('CityGreenStart.swift','bb749f218cbd97e7755f994deff1d037212a5f6e62a79e5fe96bd57540909d72')
signal=g[g.index('enum CityGreenSignal:'):g.index('struct CityGreenJunction:')]
fn=g[g.index('    static func signalAt('):g.index('    /// JS Math.round ties')]
core='import Foundation\nenum CityTileError:Error {case invalidCoordinate}\nenum CityTileGrid {\n'+head+grid+'}\n'+digest+'\n'+types+'\n'+'''final class CityStreetMeshPack {
'''+kinds+'''
    private let models:[String:CityStreetMeshModel]
    init(_ raw:Data)throws{
        guard raw.count==21161,CityArchiveDigest.hex(raw)=="bfd01d17c572ccdcbd2b3ef10c0affcd1495a96419eec43afa9932c2826ab27e" else{throw CityStreetMeshError.invalidManifest}
        let m=try JSONDecoder().decode(CityStreetMeshManifest.self,from:raw)
        guard m.models.map(\\.kind)==Self.originalKinds else{throw CityStreetMeshError.invalidManifest}
        models=Dictionary(uniqueKeysWithValues:m.models.map{($0.assetID,$0)})
    }
'''+lookup+'\n}\n'+hit+'\nstruct CityStreetResponseKernel {\n'+limit+'\n}\n'+signal+'\nstruct CityGreenStartKernel { static let period=18.6\n'+fn+'}\n'
(dst/'Core.swift').write_text(core)
