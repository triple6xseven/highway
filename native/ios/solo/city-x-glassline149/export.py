#!/usr/bin/env python3
"""Append exact source-only Glassline owners to immutable West147; 43 remains a wet negative."""
from pathlib import Path
import base64, hashlib, json, sys, collections
H=lambda raw:hashlib.sha256(raw).hexdigest()
PIN147='06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c'
PIN149='2dba39472095a9c56163ab2e719727e7b2cc5539c1e958c4e2bba719803cab0e'
PIN150='35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71'
SOURCE='9c9b6057e748332cb172de3b7a96a4158debb9c6';TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
PINS={'collision-source.json':'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48','height.bin':'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a','height.json':'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}

def need(ok, what):
    if not ok: raise ValueError(what)
def read_pin(path,sha):
    raw=path.read_bytes();need(H(raw)==sha,str(path)+' source SHA');return raw
def serialize(a):return (json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode()
def owner(r):return int((r['x']+1080)%2160//120)+18*int((r['z']+1080)%2160//120)
def project(old,full,heights,height_manifest,new,schema):
    need(old['sourceRevision']==full['sourceRevision']==SOURCE and old['sourceTree']==full['sourceTree']==TREE,'immutable source')
    fields={'tiles':'id','staticRecords':'serial','streetRecords':'id'}
    existing={k:{v[field]:v for v in old[k]} for k,field in fields.items()}
    for k in fields:need(len(existing[k])==len(old[k]),'duplicate prior '+k)
    merged={k:dict(v) for k,v in existing.items()}
    def heightbytes(i):
        raw=heights[16+i*6724:16+(i+1)*6724];need(len(raw)==6724 and H(raw)==height_manifest['tiles'][i]['sha256'],'exact owner height');return raw
    for i in new:
        t=full['tiles'][i];need(t['id']==i and i not in merged['tiles'] and t['pool'] is None and not t['floorRamps'] and t['staticOwned']==t['staticNearby'],'new owner shape')
        need(len(t['contactBins'])==36 and set(sum(t['contactBins'],[]))==set(t['streetOwned']),'ordered local bins')
        expected_static={123:[294,295,296,297],141:[347,348,349,350],43:[]}[i]
        need(t['staticOwned']==expected_static and len(t['streetOwned'])=={123:42,141:38,43:24}[i],'exact source occupancy')
        for field,k,serials in [('serial','staticRecords',t['staticOwned']),('id','streetRecords',t['streetOwned'])]:
            for serial in serials:
                r=full[k][serial];need(r[field]==serial and owner(r)==i and serial not in merged[k],'identity or ownership')
                if k=='staticRecords':need(r['kind']=='tower' and r.get('area')==t['region'] and not any(k in r for k in ('orchidStem','rail','extensionMouth','vistaSupport','districtFixture')),'unqualified shape')
                else:need(r.get('sibling') is None or r['sibling'] in t['streetOwned'],'out-of-owner sibling')
                merged[k][serial]=r
        merged['tiles'][i]=dict(t,heights=base64.b64encode(heightbytes(i)).decode())
    edges=[]
    for i in merged['tiles']:
        for axis,to in [('x',(i//18)*18+(i%18+1)%18),('z',((i//18+1)%18)*18+i%18)]:
            if to not in merged['tiles'] or (i not in new and to not in new):continue
            x,y=heightbytes(i),heightbytes(to)
            if axis=='x':need(all(x[(j*41+40)*4:(j*41+41)*4]==y[j*41*4:(j*41+1)*4] for j in range(41)),f'x seam {i}/{to}')
            else:need(x[-164:]==y[:164],f'z seam {i}/{to}')
            edges.append([i,to,axis])
    for k,v in existing.items():need(all(merged[k][i]==r for i,r in v.items()),'prior row mutation')
    result=dict(old,schema=schema)
    for k,v in merged.items():result[k]=[v[i] for i in sorted(v)]
    return result,sorted(edges)

def main():
    prior,source_dir,out=map(Path,sys.argv[1:]);base=json.loads(read_pin(prior,PIN147));full=json.loads(read_pin(source_dir/'collision-source.json',PINS['collision-source.json']));height=read_pin(source_dir/'height.bin',PINS['height.bin']);hm=json.loads(read_pin(source_dir/'height.json',PINS['height.json']))
    need(base['schema']==15,'baseline schema');out.mkdir()
    archive,edges=project(base,full,height,hm,[123,141],16);raw=serialize(archive);need(H(raw)==PIN149 and len(raw)==2759339,'149 seal');need([len(archive[k]) for k in ('tiles','staticRecords','streetRecords')]==[149,500,4838],'149 counts');need(len(edges)==4,'149 edges')
    (out/'terrain-city-x-glassline-149.json').write_bytes(raw)
    wet,wet_edges=project(archive,full,height,hm,[43],17);wet_raw=serialize(wet);need(H(wet_raw)==PIN150 and len(wet_raw)==2775404,'150 negative seal');need(len(wet_edges)==2,'wet edges')
    # Compare complete original data for 43 without admitting it to the dry archive.
    need(43 not in {t['id'] for t in archive['tiles']},'dry scope must refuse 43')
    # Reject independent corruptions: a changed prior source hash, wrong owner, missing candidate or unsafe extra owner.
    changed=bytearray(prior.read_bytes());changed[-2]^=1;need(H(changed)!=PIN147,'mutated base accepted')
    for bad in ([123],[141],[43],[123,141,43]):
        alt,_=project(base,full,height,hm,bad,16);need(H(serialize(alt))!=PIN149,'wrong scope accepted')
    receipt={'sourceRevision':SOURCE,'sourceTree':TREE,'base':PIN147,'candidate':PIN149,'bytes':len(raw),'tiles':149,'statics':500,'streets':4838,'newOwners':[123,141],'seams':edges,'exactSeamWords':len(edges)*41,'wet43SourceOnlySHA':PIN150,'wet43Seams':wet_edges,'physicalAdmission':False,'renderAdmission':False,'productActivation':False}
    (out/'ARCHIVE-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True)+'\n');print(json.dumps(receipt))
if __name__=='__main__':main()
