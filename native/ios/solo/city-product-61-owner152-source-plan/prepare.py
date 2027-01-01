"""Plan only: compose exact City152 host evidence with already sealed Tidal/health/log graph.
No linker, activation, packaging, new network access or push.
"""
from pathlib import Path
import hashlib,json,sys
sha=lambda b:hashlib.sha256(b).hexdigest()
canon=lambda d:(json.dumps(d,sort_keys=True,separators=(',',':'))+'\n').encode()
def graph(f):return sha(canon({k:sha(v) for k,v in f.items()}))
def read(p,pin,n):
    f={q.name:q.read_bytes() for q in p.iterdir()};assert len(f)==n and graph(f)==pin,p;return f
base,visual,combined,archive,donor_manifest,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert not out.exists()
a=read(base,'342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617',344)
v=read(visual,'ade563322a8a869ea1386687587bbe1edbcac7b8bb14f7dc86c241a833daaa61',344)
c=read(combined,'edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34',345)
raw=archive.read_bytes();assert len(raw)==988541 and sha(raw)=='6ddca7e3190643742c1082875e61dd58796282ab7755d1655cf3e3f0cfef2063'
data=json.loads(raw);assert data['schema']==152 and len(data['tiles'])==49 and len(data['staticRecords'])==200 and len(data['streetRecords'])==1826
assert [r['id']for r in data['tiles']].count(152)==1 and 153 not in [r['id']for r in data['tiles']]
owners={k for k in a if a[k]!=v[k]}
assert owners=={'CityHeliosFacadeHostPlan.swift','CityPracticeStage.swift','CityGroundedWallResponse.swift','CityStockTerrainContract.swift','CityAsterionSourcePalette.swift','CityTileArchive.swift','CityCheckpoint.swift','CityHeliosProductBindingX44.swift','CityStreetResponse.swift','CityContact.swift'}
# Do not overwrite any health/log/Tidal modification or new owner; each
# source owner must still equal the exact formerly qualified base.
assert all(c[k]==a[k] for k in owners)
f=dict(c);f.update({k:v[k] for k in owners})
def patch(file,a,b):
    s=f[file].decode();assert s.count(a)==1,(file,a,s.count(a));f[file]=s.replace(a,b).encode()
prior='HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'
flag='HIGHWAY_CITY_EXPANDED_49_PRODUCT_CANDIDATE'
product=flag+' && '+prior
# Note: don't widen the old global/coordinate-only visual scope. The live
# Stage's archive-derived CityAsterionSceneScope already carries 152.
patch('CityHeliosProductBindingX44.swift',f'        #if {prior}\n        return .extended48',
      f'        #if {product}\n        return .source152\n        #elseif {prior}\n        return .extended48')
oldhost='HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_BOUNDARY152_QUALIFICATION && '+prior
patch('CityTileArchive.swift',f'        #if {oldhost}\n        if self == .source152',
      f'        #if ({oldhost}) || ({product})\n        if self == .source152')
# Product scope is allowed only after the actual physical archive identity
# proves all 49 and the unchanged legacy visual scope maps exactly 48.
oldvisual='HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_BOUNDARY152_QUALIFICATION && HIGHWAY_CITY_BOUNDARY152_VISUAL_SOURCE_QUALIFICATION'
patch('CityAsterionSourcePalette.swift',f'            #if {oldvisual}\n            guard archive.scope.extraEnabled,',
      f'            #if ({oldvisual}) || ({product})\n            guard archive.scope.extraEnabled,')
assert {k for k in f if f[k]!=c[k]}==owners
gates={'CityHeliosProductBindingX44.swift','CityTileArchive.swift','CityAsterionSourcePalette.swift'}
assert {k for k in owners if f[k]!=v[k]}==gates
assert all(f[k]==v[k]for k in owners-gates)
assert all(f[k]==c[k]for k in set(c)-owners)
# Keep receiver authorization, Tidal ground, original stock glow and
# runtime product controller bytes EXACTLY as in the existing combined graph.
assert all(f[k]==c[k]for k in ['NativeRideLogSend.swift','CityRouteStopEvidence.swift','CityAsterionProductController.swift','TidalLiveController.swift','TidalLiveHUD.swift','TidalSportSession.swift','TidalWorldSurface.swift','TidalDistrictMesh.swift','CityX44StreetPlacements.swift'])
# Calculate the future resource inventory without assembling an IPA or
# pretending Build60 has been published. The earlier exact donor's 100
# immutable resources are explicitly retained by Build60's package plan.
mraw=donor_manifest.read_bytes();assert sha(mraw)=='c3a4c9ee145001f1085aa9b5a8e5a7ebc64098be345790c7ec3e5c811799fcec'
m=json.loads(mraw)
assert m['source']=='9f09ccadfdc774a160aadd6b7d5b25aa2e4c2ea0' and m['source_graph_sha256']=='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
resources=m['resources'];oldInventory=sha(canon(resources))
assert len(resources)==100 and oldInventory==m['resource_inventory_sha256']=='07afe2aae271106ee8c8f23775aabe99ddad6c3dd70405acca8be61975db3667'
assert len(m['libraries'])==14
newLeaf='CityHeliosPhysicalAssetsX44/terrain-private-48-plus-152.json';assert newLeaf not in resources
newResources={**resources,newLeaf:{'bytes':len(raw),'sha256':sha(raw)}};newInventory=sha(canon(newResources))
# No qualified Apple receipt is read or claimed. This is a staged source
# plan and actual Apple run53182622657 must pass before any activation.
out.mkdir();g=out/'source-plan';g.mkdir()
for name,b in f.items():(g/name).write_bytes(b)
(out/'private-resource-inventory.json').write_bytes(canon(newResources))
(out/'private-archive.json').write_bytes(raw)
plan={'schema':'city152-build61-source-plan-v1','baseCombinedGraph':graph(c),'privateCityProofGraph':graph(v),
      'candidateGraph':graph(f),'sourceCount':345,'changedOwners':{k:{'before':sha(c[k]),'after':sha(f[k])}for k in sorted(owners)},
      'gateOnlyOwners':sorted(gates),'unchangedOwners':len(f)-len(owners),'candidateCompileFlag':flag,
      'existingPrerequisiteFlags':prior.split(' && '),'compileFlagEnabled':False,'selectedProductWithoutNewFlag':48,
      'privateCityAppleRunRequired':53182622657,'privateCityAppleSourceRequired':'70a1ab6','actualCityAppleStatus':'not evaluated by this source-only lane',
      'productAppleQualificationRequired':True,'actualiPhoneOSLink':False,'productActivation':False,'ipaCreated':False,
      'priorResourceInventory':oldInventory,'futureResourceInventory':newInventory,'futureResources':101,'futureZipLeaves':123,
      'newResourcePath':newLeaf,'newResourceBytes':len(raw),'newResourceSHA256':sha(raw),'originalLibraries':m['libraries'],
      'priorExistingLeavesUnchanged':119,'buildCandidate':'61','versionCandidate':'0.1.30',
      'deviceQualified':False,'receiverAuthorizationChanged':False}
(out/'source-plan.json').write_bytes(canon(plan))
print('CITY152_BUILD61_SOURCE_PLAN_PASS graph='+plan['candidateGraph']+' changedOwners=10 untouched=335 gateOnly=3 resourceInventory='+newInventory+' compileFlagEnabled=false actualApple=false noIPA=true',flush=True)
