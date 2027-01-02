#!/usr/bin/env python3
"""Seven leaf source-only handoff to Ashley's immutable Build68 graph.
No product flag, asset manifest, packaging, web or shared pipeline edit.
The result is a qualification graph, not an IPA or activated City150."""
from pathlib import Path
import hashlib,json,sys,shutil
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def must(x,msg):
    if not x:raise ValueError(msg)
def roster(p):
    return {f.name:H(f.read_bytes()) for f in p.glob('*.swift') if f.is_file() and not f.is_symlink()}
def digest(r):return H(C(r))
BASE='93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d'
PHYSICAL='2df995810fb6d70d13614f2ea924922c45c42627c0026c9a0cd3ac69a697f73a'
VISUAL='fccbb8b302c6de57ce7dbeab7b668662968d8c509d93893a3aee99db774a153c'
RESPONSE='03b4a997b62aea8c148731bbc77af9a5aa6ee379643397e18d5f412f54559574'
DONOR='a1a63b0c5db2b62adddeee2af0186c6a1ad1bd0c218ba43ac1f9fb893dcb31b4'
P={'CityCheckpoint.swift','CityCollisionSourceProjection.swift','CityHeliosProductBindingX44.swift','CityTileArchive.swift','CityVehicleSupport.swift'}
V='CityAsterionSourcePalette.swift';R='CityStreetResponse.swift';W='CityGroundedWallResponse.swift'
def changes(a,b):
    must(set(a)==set(b),'source roster changed')
    return {key for key in a if a[key]!=b[key]}
def merge(b,d,p,v,r,visual_digest):
    must(len(b)==451 and digest(b)==BASE and len(d)==453 and digest(d)==DONOR,'immutable Build66 and Build68')
    must(len(p)==451 and digest(p)==PHYSICAL and changes(b,p)==P,'strict physical150 five leaves')
    must(digest(v)==visual_digest==VISUAL and changes(p,v)=={V},'strict visual150 leaf')
    must(digest(r)==RESPONSE and changes(p,r)=={R},'strict 719 leaf')
    owners=P|{V,R};must(all(d.get(k)==b[k] for k in owners),'no Ashley source overlap')
    must(d[W]=='0266f2c18bfbcac6e1f1c6af27a678d4c2abf9f8777aa332cb0801c1f806111e','preserve verified 1166')
    merged=dict(d)
    for k in P:merged[k]=p[k]
    merged[V]=v[V];merged[R]=r[R]
    must(changes(d,merged)==owners and len(merged)==453 and merged[W]==d[W],'only seven source leaves')
    return merged
def compose(base,donor,physical,visual,response,visual_receipt,verification,response_receipt,flags,out):
    b,d,p,v,r=map(roster,(base,donor,physical,visual,response))
    must(H(verification.read_bytes())=='1226b9fa666f9a8fec2611b65680fe8311e458bc18ebdb4b39b538876a1b51ad','exact Apple verified receipt bytes')
    must(H(response_receipt.read_bytes())=='6ddf6e6ef74d0a3c40273217921eb261477345d25a31ed61235d57d2d1589c16','exact 719 graph receipt bytes')
    vp=json.loads(visual_receipt.read_bytes());proof=json.loads(verification.read_bytes());rr=json.loads(response_receipt.read_bytes())
    must(vp['base']==PHYSICAL and vp['count']==451 and vp['productActivation'] is False and proof['sourceGraph']==vp['candidate'] and proof['actualApple'] and proof['actualGPU'] and proof['nativeSharedColorDepthFrames']==27 and not proof['physicalIPhone'] and not proof['drawablePresented'] and not proof['productActivation'],'exact observed Apple qualification')
    must(rr['base']==PHYSICAL and rr['candidate']==RESPONSE and rr['changedLeaf']==R and rr['productActivation'] is False,'exact 719 host qualification')
    flagsraw=flags.read_bytes();fl=json.loads(flagsraw)
    must(len(fl)==len(set(fl))==77 and not any('HIGHWAY_CITY_X_ABYSS_150' in x or 'HIGHWAY_CITY_X_GLASSLINE_149' in x or 'STAGE_HOST_ONLY' in x for x in fl),'exact unchanged production flags; City stays147')
    m=merge(b,d,p,v,r,vp['candidate']);out.mkdir()
    for k,h in m.items():
        src=physical if k in P else visual if k==V else response if k==R else donor
        raw=(src/k).read_bytes();must(H(raw)==h,'source drift '+k);(out/k).write_bytes(raw)
    must(roster(out)==m and roster(donor)==d and roster(base)==b,'source-only composition without input mutation')
    receipt={'baseBuild66':BASE,'donorBuild68':DONOR,'physical150':PHYSICAL,'visual150':vp['candidate'],'response719':RESPONSE,'combinedPrivateGraph':digest(m),'sourceCount':453,'changedCityOwners':{k:{'before':d[k],'after':m[k]} for k in sorted(P|{V,R})},'untouchedLeaves':446,'original1166Preserved':True,'existingProductFlagsSHA256':H(flagsraw),'existingProductSelection':147,'candidateResource':'terrain-city-x-abyss-150.json','candidateResourceSHA256':'35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71','productActivation':False,'actualIPhone':False,'actualCombinedLink':False}
    print(json.dumps(receipt,sort_keys=True),flush=True)
if __name__=='__main__':compose(*map(Path,sys.argv[1:]))
