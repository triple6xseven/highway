"""Source-only exact light-prop response candidate, no scope/production activation."""
from pathlib import Path
import hashlib,json,sys
g,out=map(Path,sys.argv[1:]);sha=lambda x:hashlib.sha256(x).hexdigest()
files={p.name:sha(p.read_bytes()) for p in g.iterdir()}
assert len(files)==344 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='991b33ab1783b508fdf21c193ef8fc0ff1bb8c14ec141ca33e79c5ad5aa87dca'
raw=(g/'CityStreetResponse.swift').read_bytes();assert sha(raw)=='a43435f7eeea7fd6564d337cb2de436970672f13b2f46f612c7c3f06d18e6ea3'
s=raw.decode()
a='            if archive.scope.extraSeal?.refusesStreetContact(id:o.id,kind:o.kind)==true{throw CityStreetResponseError.unsupportedSite(o.id)}'
b='''            if archive.scope.extraSeal?.refusesStreetContact(id:o.id,kind:o.kind)==true {
                #if HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION
                // Only exact original individually qualified contact IDs.
                // Archive has already authenticated full shape/material/mass.
                guard (archive.scope == .qualifiedAsterionCombinedX47 || archive.scope == .qualifiedAsterionWaveX48),
                      o.sibling==nil, CityLightPropContactSeal.accepts(id:o.id,kind:o.kind) else{throw CityStreetResponseError.unsupportedSite(o.id)}
                #else
                throw CityStreetResponseError.unsupportedSite(o.id)
                #endif
            }'''
assert s.count(a)==1
# Existing source footprint, ordered contact/knock/history/impulse remains exactly unchanged.
helper='''
#if HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION
/// Explicit temporary witness gate; does not accept an unqualified kind or ID.
enum CityLightPropContactSeal {
    static let cones:Set<Int>=[1907,1911,2376,2377,2378,2757,2758,2759,2761,2768,2769,2770,2781,3152,3153,3154,3155,3156,3157,3164,3168,3169,3170,3175,3176,3177,3580,3865,3884,3954,3960]
    static let crates:Set<Int>=[1906,1910,2760,2780,3163,3579,3593,3864,3883,3943,3953,3959]
    static let urns:Set<Int>=[3958,10172]
    static func accepts(id:Int,kind:String)->Bool {
        switch kind {
        case "cone":return cones.contains(id)
        case "crates":return crates.contains(id)
        case "urn":return urns.contains(id)
        default:return false
        }
    }
}
#endif
'''
new=s.replace(a,b)+helper
assert new.removesuffix(helper).replace(b,a)==s
out.write_text(new)
files['CityStreetResponse.swift']=sha(new.encode())
print('LIGHT_PROP_CANDIDATE_GRAPH',sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()),'onlyStreetResponse=true defaultGuardRetained=true')
