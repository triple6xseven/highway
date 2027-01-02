#!/usr/bin/env python3
"""Independent real Apple view/entry candidate. No new product or IPA."""
import hashlib,json,subprocess,shutil,sys
from pathlib import Path
assert __debug__
D=Path(__file__).resolve().parent
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
BASE='6235f63eeeeb63e27f630542cf9d1c6331dfeeef93a2cbe4c76a3c8ac01eb330'
NEW='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3'
def files(p):
 q=list(p.iterdir());assert all(x.is_file()and not x.is_symlink()and x.suffix=='.swift' for x in q)
 return {x.name:H(x.read_bytes())for x in q}
def main(source,qualification,selected,out,priorlink):
 assert not selected.exists()and not out.exists()
 g=json.loads((D/'graph.json').read_bytes());assert g['base']==BASE and g['candidate']==NEW and g['sourceCount']==435 and g['actualHostChecks']==1090 and not g['activation'] and not g['actualUIKitSimulator'] and not g['actualMetal']
 base=files(source);assert len(base)==432 and H(C(base))==BASE and base==json.loads((D/'BASE-PINS.json').read_bytes())
 patch=(D/'visible-runtime.patch').read_bytes();assert H(patch)==g['patchSHA256']=='2ed48737027d272d67315472754a64a9113664badc706cc51e02ec040306a187'
 selected.mkdir()
 for p in source.iterdir():(selected/p.name).write_bytes(p.read_bytes())
 subprocess.run(['patch','-p1','--fuzz=0','--no-backup-if-mismatch'],cwd=selected,input=patch,check=True)
 new=files(selected);assert len(new)==435 and H(C(new))==NEW and new==json.loads((D/'CANDIDATE-PINS.json').read_bytes()) and files(source)==base
 assert {n:{'before':base.get(n),'after':new.get(n)}for n in set(base)|set(new) if base.get(n)!=new.get(n)}==g['changed']
 oldlink=(priorlink/'LINK-RECEIPT.json').read_bytes();assert H(oldlink)=='5da845d7fc29c91688fa71cfa275c3e6347b13efa3a2543644fbb37dd371a28f'
 old=json.loads(oldlink);flags=json.loads((D/'FLAGS-CANDIDATE.json').read_bytes());assert len(flags)==65 and len(set(flags))==65 and flags[:62]==old['flags'] and flags[-3:]==['HIGHWAY_NATIVE_WORLD_MAP_HOME','HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE']
 shutil.copytree(qualification,out)
 oldg=json.loads((out/'GRAPH.json').read_bytes());assert oldg['productGraph']==BASE and oldg['schema']=='highway-native-next-final-apple-v1' and not oldg['productActivation']
 fmt={'schema':'highway-native-visible-runtime-candidate-apple-v1','sourceCount':435,'productGraph':NEW,'baseGraph':BASE,'productActivation':False,'releaseQualified':False,'physicalIPhone':False,'previousFinalLinkReceiptSHA256':H(oldlink)}
 (out/'GRAPH.json').write_bytes(C(fmt));(out/'PRODUCT-FLAGS.json').write_bytes(C(flags))
 rp=json.loads((out/'RESOURCE-PINS.json').read_bytes());assert rp['sourceGraph']==BASE and len(rp['files'])==281;rp['sourceGraph']=NEW;(out/'RESOURCE-PINS.json').write_bytes(C(rp))
 ui=out/'ui-witness';frozen=json.loads((ui/'FROZEN.json').read_bytes());pins=json.loads((D/'UI-WITNESS-PINS.json').read_bytes())
 assert set(pins)=={'OriginalMenuUIKitChecks.swift','UIKitWitnessHost.swift','WorldMapRideUIKitChecks.swift','run-ui-witness.py'}
 for n,h in pins.items():
  p=D/'ui-witness'/n;raw=p.read_bytes();assert H(raw)==h
  q=ui/n
  if n in frozen['sourceFiles']:assert H(q.read_bytes())==frozen['sourceFiles'][n]
  q.write_bytes(raw)
  if n.endswith('.swift'):frozen['sourceFiles'][n]=h
 assert 'productMapGuide144' in (ui/'run-ui-witness.py').read_text() and 'productMapGuide144' in (ui/'UIKitWitnessHost.swift').read_text()
 (ui/'FROZEN.json').write_bytes(C(frozen))
 print('VISIBLE_RUNTIME_EXACT_PRIVATE_SOURCE_PASS',NEW,435,'noIPA=true currentProduct144 unchanged')
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
