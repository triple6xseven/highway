#!/usr/bin/env python3
"""Bind a genuinely passed Mac source/material witness to actual linked iOS Player."""
from pathlib import Path
import hashlib,json,re,struct,sys,subprocess
here=Path(__file__).resolve().parent
apple,witness,log=map(Path,sys.argv[1:])
flags=json.loads((here.parent/'PRODUCT-FLAGS.json').read_text())
if 'HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE' in flags:
    subprocess.run([sys.executable,'-B',str(here/'bind-plate-receipt.py'),str(here.parent),str(apple),str(witness),str(log)],check=True)
    raise SystemExit(0)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
graph=json.loads((here.parent/'GRAPH.json').read_text())
link=json.loads((apple/'LINK-RECEIPT.json').read_text())
plan=json.loads((here.parent/'METAL-SOURCES.json').read_text())
p=next(x for x in plan if x['library']=='Player')
assert link['actualAppleTypecheck'] is True and link['graph']==graph['productGraph']
assert link['metalSourcesSHA256']==sha(here.parent/'METAL-SOURCES.json')
assert p['compilerFlags']==['-std=metal3.0','-fno-fast-math']
base='a2bb531cbb2ac35cfd38aa078bba274ecbbcdf4c78bb2daae9243cf4953d3c81'
stripe='5d0c917571334a965c562f1e506e99b5c485ae0756859986710339ed70b2b6a1'
assert p['sha256']==base==sha(here.parent/p['source'])==sha(here/'gate/ZxcAdvancedPlayer.baseline.metal.txt')
assert p['additionalSources']=={'metal/ZxcOriginalStripe.metal':stripe}
assert stripe==sha(here.parent/'metal/ZxcOriginalStripe.metal')==sha(here/'gate/ZxcOriginalStripe.metal')
expected=p['donorReplacement']['requiredSymbols']
def library(path):
 b=path.read_bytes()
 assert b[:4]==b'MTLB' and len(b)==struct.unpack_from('<Q',b,16)[0]
 assert struct.unpack_from('<HH',b,12)==(16,0)
 assert all(x.encode() in b for x in expected)
 t=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',b)
 assert t and all(tuple(int(v or b'0') for v in x)==(16,0,0) for x in t)
 return sha(path)
linked=library(apple/'Player.metallib');independent=library(witness/'iphoneos-Player.metallib')
assert linked==link['metalLibrarySHA256']['Player']
text=log.read_text()
assert 'ORIGINAL_STRIPE_REAL_METALLIB_BUILT iphoneos '+independent in text
assert 'ORIGINAL_STRIPE_ACTUAL_METAL_PASS' in text and 'exactPlayerEntryInventory=6' in text and 'depthExact=true' in text
print('ORIGINAL_STRIPE_LINKED_IPHONEOS_PLAYER '+linked)
print('ORIGINAL_STRIPE_IDENTICAL_IOS_LIBRARY_BYTES '+str(linked==independent).lower()+' samePinnedSourcesAndCompilerFlags=true actualMacMaterialWitness=true')
