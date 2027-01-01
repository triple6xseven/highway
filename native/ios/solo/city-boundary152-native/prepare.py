"""Private host graph overlay based on single authenticated Build58 graph, donor and delta."""
from pathlib import Path
import hashlib,json,sys
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=lambda v:(json.dumps(v,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n').encode()
def graphdigest(g):return sha((json.dumps({k:sha(v) for k,v in g.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
src,old,dpath,out,assets=map(Path,sys.argv[1:]);assert not out.exists(); files={p.name:p.read_bytes() for p in src.iterdir()};assert graphdigest(files)=='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
ob=old.read_bytes();db=dpath.read_bytes();assert sha(db)=='ccc46bf1b66585772f8901f965f00a3c8b2ce7e9cd42cf40f0d90c604ba71e02' and sha(ob)=='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
a=json.loads(ob);d=json.loads(db);a['schema']=152
for key,field,rows in [('tiles','id',[d['tile']]),('staticRecords','serial',d['staticRecords']),('streetRecords','id',d['streetRecords'])]:
    olddict={v[field]:v for v in a[key]};fresh={v[field]:v for v in rows};assert not set(olddict)&set(fresh)
    allrows=olddict|fresh;a[key]=[allrows[i] for i in sorted(allrows)]
new=raw(a);newsha=sha(new);assert len(new)==988541 and newsha=='6ddca7e3190643742c1082875e61dd58796282ab7755d1655cf3e3f0cfef2063';leaf='terrain-private-48-plus-152.json';dest=assets/leaf;assert not dest.exists()
def patch(file,a,b,count=1):
    n=file+'.swift';s=files[n].decode();assert s.count(a)==count,(n,a,s.count(a));files[n]=s.replace(a,b).encode()
prior='north,east,south,wave137,wave155,wave173,wave191,wave206,wave208,wave209'
bykind={}
for s in d['streetRecords']:bykind.setdefault(s['kind'],[]).append(s['id'])
streets=','.join(f'("{kind}",{json.dumps(ids)},true)' for kind,ids in sorted(bykind.items()))
tile='CityTileArchive'
patch(tile,'    func region(_ id:Int)->Int?{owners[id]?.region}',f'''    private static let halo152=Owner(id:152,region:4,pool:.init(index:3,x:-56,y:0,z:-94,r:9),statics:staticRules([("tower",4,nil,false,[379]),("sceneProp",4,true,false,[1257,1258,1259,1260,1261])]),streets:streets([{streets}]))
    static let source152=Self(schema:152,staticCount:200,streetCount:1826,bytes:{len(new)},
        leaf:"{leaf}",sha:"{newsha}",checkpointZ:-360...360,checkpointXMax:360,owners:[{prior},halo152],refusesUnqualifiedStreetContacts:true)
    func region(_ id:Int)->Int?{{owners[id]?.region}}''')
patch(tile,'qualifiedAsterionCombinedX47,qualifiedAsterionWaveX48\n','qualifiedAsterionCombinedX47,qualifiedAsterionWaveX48,source152\n')
patch(tile,'case .qualifiedAsterionWaveX48:return .wave48;default:return nil','case .qualifiedAsterionWaveX48:return .wave48;case .source152:return .source152;default:return nil')
patch(tile,'        if extraSeal==nil{return true}', '''        if extraSeal==nil{return true}
        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_BOUNDARY152_QUALIFICATION && HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        if self == .source152{return true}
        #endif''')
patch(tile,'.qualifiedAsterionCombinedX47,.qualifiedAsterionWaveX48:preconditionFailure','.qualifiedAsterionCombinedX47,.qualifiedAsterionWaveX48,.source152:preconditionFailure',4)
scope='CityHeliosProductBindingX44'
patch(scope,'case base36,extended38,extended39,extended41,extended48','case base36,extended38,extended39,extended41,extended48,source152')
patch(scope,'case .extended48:return .qualifiedAsterionWaveX48}','case .extended48:return .qualifiedAsterionWaveX48;case .source152:return .source152}')
patch(scope,'case .extended39,.extended41,.extended48:return scope.extraEnabled','case .extended39,.extended41,.extended48,.source152:return scope.extraEnabled')
patch(scope,'[.base36,.extended38,.extended39,.extended41,.extended48].filter','[.base36,.extended38,.extended39,.extended41,.extended48,.source152].filter')
patch('CityGroundedWallResponse','            if let strike{throw CityWallError.unsupportedMultiple(strike.serial,id)}','''            if archive.scope == .source152 && tile==152 {throw CityWallError.unsupportedCollider(id)}
            if let strike{throw CityWallError.unsupportedMultiple(strike.serial,id)}''')
patch('CityContact','        return support\n    }','''        if archive.scope == .source152 && id==152 && support.kind != .terrain {throw CityContactError.unsupportedScope}
        return support
    }''')
patch('CityStreetResponse','(archive.scope == .qualifiedAsterionCombinedX47 || archive.scope == .qualifiedAsterionWaveX48)','(archive.scope == .qualifiedAsterionCombinedX47 || archive.scope == .qualifiedAsterionWaveX48 || archive.scope == .source152)')
# The original tile-wide ramp disjointness gate correctly refuses this district:
# Sunrise's expanded recovery envelope protrudes 0.7m into owner 152 although
# the painted ramp itself is in 153. Fence every actual centre/recovery query;
# leave all previous tile-wide disjointness guarantees unchanged.
checkpoint='CityCheckpoint'
patch(checkpoint,'    private let asterion:Bool,damage:Bool','    private let guardedSunrise:CityRecoveryRampExtent?\n    private let asterion:Bool,damage:Bool')
patch(checkpoint,'        damage = archive.scope.damageFamily','''        guardedSunrise = archive.scope == .source152 ? Self.ramps.first{$0.name=="Sunrise"}:nil
        if archive.scope == .source152 && guardedSunrise != .init(name:"Sunrise",x:6,z:-58,w:8,d:33,dir:-1){throw CityCheckpointError.unsupportedScope}
        damage = archive.scope.damageFamily''')
patch(checkpoint,'Self.ramps.allSatisfy({!xs.overlaps($0.xBounds) || !zs.overlaps($0.zBounds)})','Self.ramps.allSatisfy({!xs.overlaps($0.xBounds) || !zs.overlaps($0.zBounds) || (id==152 && $0==guardedSunrise)})')
patch(checkpoint,'    private func liveCenter(_ x:Double,_ z:Double,window:CityTileWindow)throws{','''    func admitRampClearPoint(_ x:Double,_ z:Double)throws{
        if let ramp=guardedSunrise,ramp.xBounds.contains(x),ramp.zBounds.contains(z){throw CityCheckpointError.unsupportedScope}
    }
    private func liveCenter(_ x:Double,_ z:Double,window:CityTileWindow)throws{
        try admitRampClearPoint(x,z)''')
patch(checkpoint,'            checked+=1','            checked+=1\n            try admitRampClearPoint(x,z)')

patch('CityContact','        guard tile.floorRamps.isEmpty else','''        // Original ramp-walls.js runs its separate Sunrise shell narrow phase inside
        // width+3.6 and a 3.6m station halo, wider than rampBlocksStop's 2.7m.
        // Never supply a clear drive/recovery floor in that unqualified envelope.
        if archive.scope == .source152 && id==152 && abs(x-6)<=4+3.6 {
            let station = -(z+58)
            if station >= -3.6-0.07 && station<=33+3.6{throw CityContactError.unsupportedScope}
        }
        guard tile.floorRamps.isEmpty else''')
patch(checkpoint,'        trig=referenceTrig\n    }','    }')
patch(checkpoint,'        guardedSunrise = archive.scope','        trig=referenceTrig\n        guardedSunrise = archive.scope')
assert graphdigest(files)=='6eec6cdfbe6976f6a10bd14b29de7b56dc60e1bc56513696020eb8656b0f69f1'
out.mkdir();[(out/k).write_bytes(v) for k,v in files.items()];dest.write_bytes(new)
print('HOST152_GRAPH',graphdigest(files), 'archive',newsha,len(new), 'productDefault=48, noNewDrawableGrant')
