#!/usr/bin/env python3
"""Materialize final exact two-leaf North144 selection on the reviewed candidate."""
from pathlib import Path
import hashlib,json,subprocess,shutil,sys
assert __debug__
D=Path(__file__).resolve().parent
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
PRE='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df'
POST='6235f63eeeeb63e27f630542cf9d1c6331dfeeef93a2cbe4c76a3c8ac01eb330'
def pin(n,h):
 b=(D/n).read_bytes();assert H(b)==h,n;return b
def roster(p):
 q=list(p.iterdir());assert len(q)==432 and all(x.is_file()and not x.is_symlink()and x.suffix=='.swift' for x in q)
 return {x.name:H(x.read_bytes())for x in q}
def main(source,qualification,selected,out,priorlink,replay):
 assert not selected.exists() and not out.exists()
 raw=pin('FINAL-SOURCE-PLAN.json','8c5868a0f10f1377a5bc571a140b68b25137d94a8fb5ba0d5311d4826b5844ad')
 plan=json.loads(raw);reviewraw=pin('ACTUAL-CANDIDATE-REVIEW.json',plan['candidateAppleReviewSHA256']);review=json.loads(reviewraw)
 host=json.loads(pin('HOST-MATRIX.json',plan['hostMatrixSHA256']));assert plan['actualCandidateAppleGates'] and not plan['actualFinalAppleLink'] and not plan['productActivation'] and plan['baseGraph']==PRE and plan['finalGraph']==POST
 assert review['sourceGraph']==PRE and review['actualApple'] and all(review['checks'].values()) and len(review['checks'])==7 and review['strictSameAppleFullScene']=='FAILED' and review['strictOriginalCrossAPI']=='FAILED' and not review['physicalIPhone']
 assert host['sourceGraph']==POST and host['sourceBaseGraph']==PRE and host['totalChecks']==1108 and not host['productActivation']
 assert H((priorlink/'LINK-RECEIPT.json').read_bytes())==review['proofSHA256']['candidateLink']
 assert H((replay/'REPLAY-RECEIPT.json').read_bytes())==review['proofSHA256']['cityActualPreservedReplay']
 assert H((replay/'AGGREGATE-APPLE-PLAN.json').read_bytes())==review['proofSHA256']['cityPlan']
 assert H((replay/'ACTUAL-NORTH-SHARED-SCENE.json').read_bytes())==review['proofSHA256']['northShared']
 flags=json.loads(pin('FINAL-FLAGS.json',plan['flagsSHA256']));assert flags[:-2]==review['flags'] and len(flags)==len(set(flags))==62 and flags[-2:]==['HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_RENDER_QUALIFIED']
 old=roster(source);assert H(C(old))==PRE
 selected.mkdir()
 for p in source.iterdir():(selected/p.name).write_bytes(p.read_bytes())
 patch=pin('activation.patch','7d915ef7e2031d36705113fef5c5a21850301049ec8fe9c4bee29d068a2f51dd')
 subprocess.run(['patch','-p1','--fuzz=0','--no-backup-if-mismatch'],cwd=selected,input=patch,check=True)
 new=roster(selected);assert H(C(new))==POST and new==json.loads((D/'FINAL-SOURCE-ROSTER.json').read_bytes()) and roster(source)==old
 assert {n:{'before':old[n],'after':new[n]}for n in old if old[n]!=new[n]}==plan['changedSources']
 shutil.copytree(qualification,out)
 oldg=json.loads((out/'GRAPH.json').read_bytes());assert oldg['productGraph']==PRE and oldg['schema']=='highway-native-next-candidate-apple-v1' and not oldg['productActivation']
 final={'schema':'highway-native-next-final-apple-v1','sourceCount':432,'productGraph':POST,'baseGraph':PRE,'readyForIntegratedLink':True,'selectionFlagsEnabled':True,'productActivation':False,'releaseQualified':False,'physicalIPhone':False,'candidateReviewSHA256':H(reviewraw),'sourcePlanSHA256':H(raw)}
 (out/'GRAPH.json').write_bytes(C(final));(out/'PRODUCT-FLAGS.json').write_bytes(C(flags))
 rp=json.loads((out/'RESOURCE-PINS.json').read_bytes());assert rp['sourceGraph']==PRE and len(rp['files'])==281;rp['sourceGraph']=POST;(out/'RESOURCE-PINS.json').write_bytes(C(rp))
 ui=out/'ui-witness';ui_pins=json.loads((D/'ui-overlay/PATCH-PINS.json').read_bytes())
 f=json.loads((ui/'FROZEN.json').read_bytes())
 for n,q in ui_pins['files'].items():
  p=ui/n;assert H(p.read_bytes())==q['before'];newbytes=(D/'ui-overlay'/n).read_bytes();assert H(newbytes)==q['after'];p.write_bytes(newbytes)
  if n in f['sourceFiles']:assert f['sourceFiles'][n]==q['before'];f['sourceFiles'][n]=q['after']
 (ui/'FROZEN.json').write_bytes(C(f))
 print('FINAL_REVIEWED_SOURCE_RECONSTRUCTION_PASS',POST,'432 leaves 62 flags; candidate real gates reviewed, actual final link pending')
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
