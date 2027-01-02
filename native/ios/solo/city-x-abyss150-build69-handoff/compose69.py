#!/usr/bin/env python3
"""Source-only composition of already selected private City150 with Ashley's Build69.
No shared files, source flags, release, actual game link or public activation are edited.
"""
from pathlib import Path
import json,sys
SOLO=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(SOLO/'city-x-abyss150-product-candidate'))
import product150 as p
c=p.combined;n=c.n;require=n.require
D68='a1a63b0c5db2b62adddeee2af0186c6a1ad1bd0c218ba43ac1f9fb893dcb31b4'
D69='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
D69_FLAGS='513f7c7c19499adb53a486152adad9f72fff20f15bc83596214d787ec59a6022'
D69_PLAN='d17ab49347b46a5dc240fbe953533f9fcbd8582e7f6e3e0ce9d2e0d7a6dac3d4'
D69_SHA='a42b2c40d4bd25c36e2855d0bbe72d66a037689f'
OWNERS=set(p.INPUTS)|{'CityCheckpoint.swift','CityCollisionSourceProjection.swift'}
def compose_maps(old,donor,selected,owners):
    require(set(old)==set(selected) and set(old)<set(donor),'exact expanded donor roster')
    require({k for k in old if old[k]!=selected[k]}==owners,'only seven selected City leaves')
    require(all(donor[k]==old[k] for k in owners),'no concurrent City edits')
    result=dict(donor);result.update({k:selected[k] for k in owners})
    require({k for k in donor if donor[k]!=result[k]}==owners and set(result)==set(donor),'exact seven-leaf composition')
    return result
def private_flags(old_flags,new_flags):
    a=json.loads(n.pinned(old_flags,c.DONOR_FLAGS));b=json.loads(n.pinned(new_flags,D69_FLAGS))
    require(len(a)==77 and len(b)==len(set(b))==79 and b[:77]==a and b[77:]==['HIGHWAY_NATIVE_ORCHARD_ROUTE','HIGHWAY_NATIVE_ORCHARD_PERIODIC_RENDER'],'exact donor flags preserved')
    require(not set(b)&set(p.EXTRA) and not any(x in b for x in ('HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_STAGE_METAL_TEST')),'no preexisting private or host authority')
    return b+p.EXTRA
def compose(old,donor,base,receipt,candidate,old_flags,new_flags,plan,out):
    old_r=n.roster(old);donor_r=n.roster(donor);selected=p.check_candidate(candidate,base,receipt,old_flags)
    require(len(old_r)==453 and n.H(n.C(old_r))==D68 and len(donor_r)==460 and n.H(n.C(donor_r))==D69,'exact independent donor graphs')
    manifest=json.loads(n.pinned(plan,D69_PLAN));delta={k:h for k,h in donor_r.items() if old_r.get(k)!=h}
    require(manifest=={'base':D68,'candidate':D69,'leaves':460,'changed':delta} and len(delta)==19 and not set(delta)&OWNERS,'exact Orchard delta and no City overlap')
    handoff=json.loads(n.pinned(receipt,c.HANDOFF))
    require(set(handoff['changedCityOwners'])==OWNERS and all(handoff['changedCityOwners'][k]['before']==old_r[k] for k in OWNERS),'seven preimages match immutable Build68')
    result=compose_maps(old_r,donor_r,selected,OWNERS)
    f=private_flags(old_flags,new_flags);require(len(f)==len(set(f))==85,'exact private donor69 flags')
    out.mkdir();code=out/'selected';code.mkdir()
    for k,h in result.items():
        src=candidate/'selected' if k in OWNERS else donor
        (code/k).write_bytes(n.pinned(src/k,h))
    require(n.roster(code)==result and n.roster(donor)==donor_r and n.roster(old)==old_r,'verified immutable leaf projection')
    (out/'PRIVATE-PRODUCT-FLAGS.json').write_bytes(n.C(f))
    graph=n.H(n.C(result))
    report={'donorSHA':D69_SHA,'donorGraph':D69,'candidate68':n.H(n.C(selected)),'candidate69':graph,'sourceCount':460,'unchangedDonorLeaves':453,'changedCityOwners':{k:{'before':donor_r[k],'after':result[k]} for k in sorted(OWNERS)},'preservedOrchardDelta':delta,'privateFlagsSHA256':n.H(n.C(f)),'privateFlagCount':85,'additionalCityAssets':p.ASSETS,'selectedCandidate':150,'defaultProduct':147,'actualCurrentLink':False,'publicActivation':False,'physicalIPhone':False}
    (out/'HANDOFF69.json').write_bytes(n.C(report));print(json.dumps(report,sort_keys=True))
def self_test(old_flags,new_flags):
    a={'a':'old','b':'base'};b={'a':'old','b':'fresh','new':'new'};s={'a':'selected','b':'base'}
    require(compose_maps(a,b,s,{'a'})=={'a':'selected','b':'fresh','new':'new'},'preserve unrelated changes')
    for donor,selected in [({**b,'a':'foreign'},s),(b,{**s,'b':'unowned'}),(a,s),({**b,'extra':'x'},{**s,'extra':'x'})]:
        try:compose_maps(a,donor,selected,{'a'})
        except ValueError:pass
        else:raise ValueError('mutation accepted')
    f=private_flags(old_flags,new_flags);require(len(f)==85 and len(set(f))==85,'exact flag union')
    print('CITY150_BUILD69_SOURCE_COMPOSE_SELF_TEST_PASS 4 rejected mutations 85 flags; no composed runtime claim')
if __name__=='__main__':
    cmd=sys.argv[1];require(cmd in ('compose','self_test'),'explicit command')
    globals()[cmd](*map(Path,sys.argv[2:]))
