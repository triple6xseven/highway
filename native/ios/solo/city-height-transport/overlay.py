"""Opt-in seek transport in the existing selected-38 Stage, not a package.
Original admission, collision, visual owner and snapshot queries remain intact.
"""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE='0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed'
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('seek transport seam drift: '+a[:120])
 return s.replace(a,b,1)
def transform(files):
 if len(files)!=314 or digest(files)!=BASE:raise ValueError('exact selected Build49 graph required')
 out=dict(files)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityTileArchive.swift',[
 ('    func activate()->CityTileSnapshot {','''    func droppingHeight()->SealedCityTile {
        .init(id:id,raw:Data(),staticOwned:staticOwned,staticNearby:staticNearby,
              wallRows:wallRows,streetOwned:streetOwned,contactBins:contactBins,pool:pool,floorRamps:floorRamps)
    }
    func activate(raw:Data)->CityTileSnapshot {'''),
 ('    private let sealed:[Int:SealedCityTile]','''    private let sealed:[Int:SealedCityTile]
    private let heightSource:CityFullHeightStore?
    // Cold archive validation reads each admitted tile once. During play the
    // existing CityTileCache owns all snapshots; the seek source has no cache.
    var seekReads:Int {heightSource?.verifiedReads ?? 0}
    var seekReadNS:UInt64 {heightSource?.verifiedReadNS ?? 0}'''),
 ('var archiveHeightBytes:Int {sealed.count*CityTileGrid.tileBytes}','var archiveHeightBytes:Int {heightSource == nil ? sealed.count*CityTileGrid.tileBytes:0}'),
 ('init(data:Data,scope:CityPhysicalArchiveScope = .legacyFour)throws {','''init(data:Data,scope:CityPhysicalArchiveScope = .legacyFour,heightRoot:URL?=nil)throws {
        if heightRoot != nil && scope != .qualifiedAsterionDamageX45 {throw CityTileError.unsupportedSource}
        let source=try heightRoot.map{try CityFullHeightStore(fileURL:$0.appendingPathComponent("height.bin"),manifestURL:$0.appendingPathComponent("height.json"))}'''),
 ('        self.scope=scope;spawn=wire.spawn;inputBytes=data.count;sealed=rawTiles','''        if let source {
            // Every old gate above has already checked source bytes and seams.
            // Compare each independently sealed new tile, then drop heights
            // from metadata. Failed preparation publishes no archive.
            for id in scope.ids {
                guard let tile=rawTiles[id],try source.verifiedTile(id)==tile.raw else{throw CityTileError.invalidGeometry}
                rawTiles[id]=tile.droppingHeight()
            }
        }
        heightSource=source
        self.scope=scope;spawn=wire.spawn;inputBytes=data.count;sealed=rawTiles'''),
 ('        return tile.activate()','''        let raw:Data
        if let heightSource {raw=try heightSource.verifiedTile(id)}else{raw=tile.raw}
        guard raw.count==CityTileGrid.tileBytes else{throw CityTileError.invalidGeometry}
        return tile.activate(raw:raw)''')])
 patch('CityPracticeStage.swift',[
 ('    let scope:CityPhysicalArchiveScope\n    init(terrain:Data,registry:Data,npcGround:CityTrafficOnlyTerrain,scope:CityPhysicalArchiveScope = .qualifiedHeliosX36){\n        self.terrain=terrain;self.registry=registry;self.npcGround=npcGround;self.scope=scope','''    let scope:CityPhysicalArchiveScope
    let heightRoot:URL?
    init(terrain:Data,registry:Data,npcGround:CityTrafficOnlyTerrain,scope:CityPhysicalArchiveScope = .qualifiedHeliosX36,heightRoot:URL?=nil){
        self.terrain=terrain;self.registry=registry;self.npcGround=npcGround;self.scope=scope;self.heightRoot=heightRoot'''),
 ('archive=try CityTileArchive(data:helios.terrain,scope:helios.scope)','archive=try CityTileArchive(data:helios.terrain,scope:helios.scope,heightRoot:helios.heightRoot)')])
 for n in ('CityFullHeightStore.swift','CityFullGroundSampler.swift'):
  if n in out:raise ValueError('duplicate file')
  out[n]=(HERE.parent/'city-full-height-store'/n).read_bytes()
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);assert not b.exists()
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_SEEK_TRANSPORT_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' admitted=38 newIPA=false')
