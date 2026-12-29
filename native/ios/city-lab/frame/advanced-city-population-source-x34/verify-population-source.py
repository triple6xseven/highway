#!/usr/bin/env python3
"""Verify exact original CPU population, including independent row statistics.

This never upgrades source population to fragment visibility or Metal claims.
"""
from collections import Counter, defaultdict
import argparse
import hashlib
import math
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
EXPECTED = json.loads((ROOT / 'ExpectedPopulationSource.json').read_text())

def require(value, message):
    if not value:
        raise ValueError(message)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def identity(trace, row):
    return (trace, *(row[k] for k in ('tick', 'warp', 'phase', 'actionIndex')))

def semantic(doc, advanced):
    require(doc['pin'] == EXPECTED['source'] and doc['tree'] == EXPECTED['sourceTree'], 'source provenance')
    require(doc['originalSHA'] == EXPECTED['oracleRecoverSHA256'] and doc['advancedSHA'] == EXPECTED['advancedSourceSHA256'], 'input provenance')
    require(doc['profile'] == EXPECTED['profile'] and doc['coverage']['predictionChecks'] == 32, 'source visibility profile')
    expected_rows = [(trace['name'], row) for trace in advanced['traces'] for row in trace['rows'] if row['supported']]
    rows = doc['rows']; require(len(expected_rows) == len(rows) == 3080, 'exact 3,080 original views')
    geom = doc['geometry']; materials = doc['materials']
    require(len(doc['chunks']) == 324 and len(geom) == 359, 'exact source construction coverage')
    require(all(c['id'] == i for i,c in enumerate(doc['chunks'])), 'tile identity')
    stats = {name:[0,0,0,0,set()] for name in EXPECTED['coverage']['counts']}
    kinds = defaultdict(set)
    detail_material = Counter(); hits = Counter(); glow = []
    def add(name, ids, triangles, kind=None):
        require(name in stats and len(ids) == len(set(ids)) and all(type(i) is int and i>=0 for i in ids), 'invalid/duplicate original IDs '+name)
        s=stats[name];s[0]+=bool(ids);s[1]+=len(ids);s[2]+=triangles;s[3]=max(s[3],len(ids));s[4].update(ids)
        if kind is not None:kinds[kind].update(ids)
    def tri(name):
        n=geom[name]['indices'];return (geom[name]['vertices'] if n is None else n)//3
    for row,(trace,source) in zip(rows,expected_rows):
        require(identity(row['trace'],row)==identity(trace,source) and row['time']==source['time'],'wrong actual view order/time')
        seen={x[0]:x[1] for x in row['ordered']}
        require(len(seen)==len(row['ordered']) and all(k in geom and v in materials for k,v in seen.items()),'wrong Three object/material receipt')
        detailed=[];triangle_count=0
        for ident,mode,start,count,x,z in row['detailed']:
            name=f'building.tile.{ident}'
            require(mode in ('inner','facade') and seen.get(name)==mode and type(start) is int and type(count) is int and count>0 and start>=0 and start%3==0 and count%3==0 and start+count<=geom[name]['indices'],'bad original detail draw range/material')
            require(x % 2160 == 0 and z % 2160 == 0,'bad tile wrapped origin')
            detailed.append(ident);triangle_count+=count//3;detail_material[mode]+=1
        require(set(f'building.tile.{i}' for i in detailed)=={n for n in seen if n.startswith('building.tile.')},'Three detailed tile mismatch')
        add('building.detail',detailed,triangle_count,'detail')
        distant=row['distant'];require(('building.skyline' in seen)==bool(distant),'Three skyline mismatch');add('building.skyline',distant,len(distant)*12,'skyline')
        for name,val in row['instances'].items():
            require(name in seen and name in geom and len(val['matrixSHA256'])==64,'instance source identity')
        instance_kind={'tree.palm':'palms','tree.pine':'pines','landmark.relics':'relics'}
        for name in stats:
            if name in ('building.detail','building.skyline','landmark.skyrail','landmark.ferries'):continue
            val=row['instances'].get(name)
            ids=val['ids'] if val else []
            require((name in seen)==bool(ids),'missing source instance lane '+name)
            kind=instance_kind.get(name,'parked' if name.startswith('parked.') else 'keep' if name.startswith('keep.') else 'markers' if name.startswith('marker.') else None)
            add(name,ids,len(ids)*tri(name),kind)
        moving={m['id']:m for m in row['moving']}
        require(len(moving)==len(row['moving']),'duplicate movement batch')
        for name in ('landmark.skyrail','landmark.ferries'):
            n=moving.get(name,{}).get('count',0)
            require((name in seen)==bool(n) and type(n) is int and 0<=n<=108,'invalid original moving batch')
            add(name,list(range(n)),n*tri(name))
        glow.append(row['glowPoints']);require(('building.glow' in seen)==bool(row['glowPoints']),'building-glow lane mismatch')
        for key in ('palmHits','pineHits','parkedHidden'):hits[key]+=bool(row[key])
    observed={name:{'frames':s[0],'instances':s[1],'triangles':s[2],'maxInstances':s[3],'unique':len(s[4])} for name,s in stats.items()}
    require(observed==EXPECTED['coverage']['counts'],'population-count semantic regression')
    observed_ids={key:sorted(kinds[key]) for key in EXPECTED['coverage']['ids']}
    require(observed_ids==EXPECTED['coverage']['ids'] and observed_ids==doc['coverage']['ids'],'population ID semantic regression')
    require(doc['coverage']['counts']==observed,'incorrect declared count receipt')
    require(dict(detail_material)==EXPECTED['detailMaterials'],'source detail LOD/material regression')
    require([min(glow),max(glow)]==EXPECTED['glowRange'],'source building glow window')
    require(dict(hits)==EXPECTED['activeHitFrames'],'source intact population scope')
    return observed

def verify(path, advanced_path):
    raw=Path(path).read_bytes();adv=Path(advanced_path).read_bytes()
    require(len(raw)<=32*1024*1024,'unbounded population witness')
    require(sha(adv)==EXPECTED['advancedSourceSHA256'],'wrong exact X32 source input')
    observed=semantic(json.loads(raw),json.loads(adv))
    require(len(raw)==EXPECTED['fixtureBytes'] and sha(raw)==EXPECTED['fixtureSHA256'],'exact population witness bytes')
    return observed

def verify_combined(path, advanced_path):
    raw=Path(path).read_bytes();adv=Path(advanced_path).read_bytes()
    require(len(raw)<=32*1024*1024 and sha(adv)==EXPECTED['advancedSourceSHA256'],'unbounded combined/wrong X32 source input')
    doc=json.loads(raw);source=json.loads(adv);contract=EXPECTED['combined'];profile=dict(doc['profile']);calls=profile.pop('rasterCalls')
    require(calls==contract['rasterCalls'] and profile=={k:v for k,v in EXPECTED['profile'].items() if k!='rasterCalls'},'combined source profile')
    require(doc['pin']==EXPECTED['source'] and doc['tree']==EXPECTED['sourceTree'] and doc['originalSHA']==EXPECTED['oracleRecoverSHA256'] and doc['advancedSHA']==EXPECTED['advancedSourceSHA256'],'combined input provenance')
    expected_rows=[(t['name'],r) for t in source['traces'] for r in t['rows'] if r['supported']]
    require(len(doc['rows'])==len(expected_rows)==3080,'combined exact view count')
    # Coarse grouping permits varying source object order inside the same
    # material. Shared facade parked/rail or tree palm/pine are not separated
    # by an invented fixed tie-breaker. Exact full per-object Z is sealed.
    def rank(row):
        name,material,group,order,z=row
        require(group==0 and math.isfinite(z),'unexpected source group/clip Z')
        if name=='player.body':require(order==-2,'player order');return 0
        if name=='player.wheels':require(order==-1,'wheel order');return 1
        if name.startswith('parked.') or name=='landmark.skyrail':require(order==0 and material=='facade','shared facade order');return 2
        if name.startswith('building.tile.') and material=='inner':require(order==0,'inner detail order');return 3
        if name.startswith('tree.'):require(order==0 and material=='tree.palm','tree order');return 4
        if name.startswith('street.'):require(order==0,'street order');return 5
        if name.startswith('traffic.'):require(order==0,'traffic order');return 6
        if name=='landmark.relics':require(order==0,'relic order');return 7
        if name.startswith('terrain.') and int(name.split('.')[-1])<4:require(order==1,'inner terrain order');return 8
        if name.startswith('building.tile.') and material=='facade':require(order==1,'fade detail order');return 9
        if name.startswith('terrain.'):require(order==2,'outer terrain order');return 10
        if name=='building.skyline':require(order==3,'skyline order');return 11
        if name=='sky':require(order==90,'sky order');return 12
        raise ValueError('unexpected opaque source object '+name)
    alpha=Counter();min_gap=math.inf;parked_rail=tree_co=0
    for row,(trace,source) in zip(doc['rows'],expected_rows):
        require(identity(row['trace'],row)==identity(trace,source),'combined source row identity')
        order=[rank(i) for i in row['opaque']]
        require(order==sorted(order) and order[:2]==[0,1] and order[-1]==12,'opaque source group order regression')
        names={i[0] for i in row['opaque']};parked_rail+=('landmark.skyrail' in names and any(n.startswith('parked.') for n in names));tree_co+=('tree.palm' in names and 'tree.pine' in names)
        transparent=row['transparent'];tn=[i[0] for i in transparent];z=[i[4] for i in transparent]
        require(len(tn)==3 and set(tn)=={'street.glow','building.glow','player.optics'} and all(i[2:4]==[0,0] for i in transparent),'three original alpha lanes')
        require(all(math.isfinite(a) for a in z) and z[0]>z[1]>z[2],'dynamic descending original clip Z')
        min_gap=min(min_gap,z[0]-z[1],z[1]-z[2]);alpha[','.join(tn)]+=1
    require(dict(alpha)==contract['transparentOrders'] and min_gap==contract['minTransparentGap'] and parked_rail==contract['parkedRailCooccurrence'] and tree_co==contract['treeCooccurrence'],'combined order semantic regression')
    require(len(raw)==contract['fixtureBytes'] and sha(raw)==contract['fixtureSHA256'],'exact combined source witness bytes')

def generate(recover, advanced, out, mutation='none'):
    return subprocess.run(['node','--max-old-space-size=4096',str(ROOT/'generate-population-source.mjs'),str(recover),str(advanced),str(out),mutation],check=True,capture_output=True,text=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('recover',type=Path);parser.add_argument('advanced',type=Path)
    parser.add_argument('--verify-only',type=Path);parser.add_argument('--verify-combined',type=Path);parser.add_argument('--mutations',action='store_true')
    args=parser.parse_args()
    require(sha(args.recover.read_bytes())==EXPECTED['oracleRecoverSHA256'],'wrong raw Recover input')
    if args.verify_combined:
        verify_combined(args.verify_combined,args.advanced)
        print('CITY_X34_COMBINED_VERIFY_PASS',EXPECTED['combined']['fixtureSHA256']);return
    if args.verify_only:
        verify(args.verify_only,args.advanced)
        print('CITY_X34_POPULATION_VERIFY_PASS',EXPECTED['fixtureSHA256']);return
    with tempfile.TemporaryDirectory(prefix='city-x34-population-verify-') as name:
        out=Path(name)
        first=out/'first.json';second=out/'repeat.json'
        generate(args.recover,args.advanced,first);generate(args.recover,args.advanced,second)
        verify(first,args.advanced);verify(second,args.advanced)
        require(first.read_bytes()==second.read_bytes(),'non-deterministic source witness')
        print('CITY_X34_POPULATION_VERIFY_PASS repeat exact',EXPECTED['fixtureSHA256'])
        combined=out/'combined.json';generate(args.recover,args.advanced,combined,'combined');verify_combined(combined,args.advanced)
        print('CITY_X34_COMBINED_VERIFY_PASS',EXPECTED['combined']['fixtureSHA256'])
        if args.mutations:
            for mutation in ('drop-parked','no-frustum'):
                mutant=out/(mutation+'.json');generate(args.recover,args.advanced,mutant,mutation)
                try:verify(mutant,args.advanced)
                except ValueError as exc:
                    require(str(exc)=='population-count semantic regression',f'{mutation} failed for wrong reason: {exc}')
                    print('CITY_X34_POPULATION_MUTANT_REJECTED',mutation,str(exc))
                else:raise ValueError('accepted '+mutation)
            bad=out/'tampered.json';raw=first.read_bytes();bad.write_bytes(raw.replace(b'"glbSHA":"76fd',b'"glbSHA":"86fd',1))
            try:verify(bad,args.advanced)
            except ValueError as exc:
                require(str(exc)=='exact population witness bytes','byte mutation wrong reason')
                print('CITY_X34_POPULATION_MUTANT_REJECTED','provenance byte',str(exc))
            else:raise ValueError('accepted altered source provenance')
if __name__=='__main__':main()
