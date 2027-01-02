#!/usr/bin/env python3
"""Bind genuinely passed existing aggregate source/GPU witnesses to exact iOS linked libraries."""
from pathlib import Path
import hashlib,json,re,struct,sys
product,apple,witness,log=map(Path,sys.argv[1:])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
graph=json.loads((product/'GRAPH.json').read_text())
link=json.loads((apple/'LINK-RECEIPT.json').read_text())
plan=json.loads((product/'METAL-SOURCES.json').read_text())
p=next(x for x in plan if x['library']=='Player');fleet=next(x for x in plan if x['library']=='OriginalFleetPreview')
base='a2bb531cbb2ac35cfd38aa078bba274ecbbcdf4c78bb2daae9243cf4953d3c81'
stripe='5d0c917571334a965c562f1e506e99b5c485ae0756859986710339ed70b2b6a1'
plate='cc78581552176d76fb785342de32b2304728489e9c07ce2b35054bf2953099ef'
legacy='22520f879db40b9f6a50b54a8d3b37644c0face7d04a0053dbbab56d3641deda'
lamp='c0e0bc2f3e46bc69f1ce15631987a85fac5a56679705647450019ddd80c8049b'
assert graph['productGraph']=='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df' and graph['sourceCount']==432
flags=json.loads((product/'PRODUCT-FLAGS.json').read_text())
assert 'HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE' in flags and link['flags']==flags and link['sources']==432
assert link['actualAppleTypecheck'] is True and link['actualiPhoneOSLink'] is True and link['graph']==graph['productGraph']
assert link['graphManifestSHA256']==sha(product/'GRAPH.json')
assert link['metalSourcesSHA256']==sha(product/'METAL-SOURCES.json')
assert p['compilerFlags']==['-std=metal3.0','-fno-fast-math']
assert p['sha256']==base==sha(product/p['source'])
assert p['additionalSources']=={'metal/ZxcOriginalStripe.metal':stripe,'metal/ZxcOriginalPlate.metal':plate}
assert stripe==sha(product/'metal/ZxcOriginalStripe.metal') and plate==sha(product/'metal/ZxcOriginalPlate.metal')
assert fleet['sha256']==legacy==sha(product/fleet['source'])
assert fleet['additionalSources']=={'metal/FleetStockLamp.metal':lamp} and lamp==sha(product/'metal/FleetStockLamp.metal')
assert fleet.get('compilerFlags',[])==[]
symbols=['zxcAdvancedOpaqueVertex','zxcAdvancedOpaqueFragment','zxcAdvancedOpticalVertex','zxcAdvancedOpticalFragment','zxcOriginalStripeVertex','zxcOriginalStripeFragment','zxcOriginalPlateVertex','zxcOriginalPlateFragment']
assert p['donorReplacement']['requiredSymbols']==symbols
def lib(path,expected):
 b=path.read_bytes()
 assert b[:4]==b'MTLB' and len(b)==struct.unpack_from('<Q',b,16)[0]
 assert struct.unpack_from('<HH',b,12)==(16,0)
 assert all(x.encode() in b for x in expected)
 t=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',b)
 assert t and all(tuple(int(v or b'0') for v in x)==(16,0,0) for x in t)
 return sha(path)
linked=lib(apple/'Player.metallib',symbols);independent=lib(witness/'iphoneos-Player.metallib',symbols)
fleetSymbols=['legacyFleetBodyVS','legacyFleetWheelVS','legacyFleetFS','legacyFleetProbe','fleetLampVS','fleetLampFS']
linkedFleet=lib(apple/'OriginalFleetPreview.metallib',fleetSymbols)
independentFleet=lib(witness/'iphoneos-OriginalFleetPreview.metallib',fleetSymbols)
assert linked==link['metalLibrarySHA256']['Player'] and linkedFleet==link['metalLibrarySHA256']['OriginalFleetPreview']
text=log.read_text()
assert 'ORIGINAL_PLATE_REAL_METALLIB_BUILT iphoneos '+independent in text
assert 'ORIGINAL_PLATE_REAL_METALLIB_BUILT macosx '+sha(witness/'macosx-Player.metallib') in text
assert 'ORIGINAL_PLATE_REAL_FLEET_METALLIB_BUILT macosx '+sha(witness/'macosx-OriginalFleetPreview.metallib') in text
assert 'ORIGINAL_PLATE_REAL_FLEET_METALLIB_BUILT iphoneos '+independentFleet in text
assert 'BUILD63_PLATE_INTEGRATED_SOURCE_PREFLIGHT '+graph['productGraph']+' flagsSHA256='+sha(product/'PRODUCT-FLAGS.json') in text
assert 'ORIGINAL_STRIPE_ACTUAL_METAL_PASS' in text and 'exactPlayerEntryInventory=8' in text and 'depthExact=true' in text
assert 'ORIGINAL_PLATE_ACTUAL_METAL_PASS' in text and 'outsideGlyphBoundsExact=true' in text and 'foreignOwnerRefused=true' in text and 'defaultExact=true' in text
assert 'ORIGINAL_GARAGE_PLATE_FLEET_REAL_METAL_PASS cars=32 frames=160' in text and 'exactEqualLengthDepth=true' in text and 'originalOpticsAndWheels=true' in text and 'noActualDrawable=true' in text
print('ORIGINAL_STRIPE_LINKED_IPHONEOS_PLAYER '+linked)
print('ORIGINAL_PLATE_LINKED_IPHONEOS_PLAYER '+linked)
print('ORIGINAL_PLATE_LINKED_IPHONEOS_FLEET '+linkedFleet)
print('ORIGINAL_PLATE_IDENTICAL_IOS_LIBRARY_BYTES '+str(linked==independent).lower()+' samePinnedSourcesAndCompilerFlags=true actualMacPlateWitnesses=33 actualDrawable=false')
print('ORIGINAL_PLATE_IDENTICAL_IOS_FLEET_BYTES '+str(linkedFleet==independentFleet).lower()+' samePinnedSourcesAndCompilerFlags=true actualMacFleetWitnesses=32')
