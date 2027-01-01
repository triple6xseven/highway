#!/usr/bin/env python3
"""Cook the independently pinned full-city exporter receipt; no geometry substitution."""
import sys,json,hashlib,struct,math
from pathlib import Path
SOURCE='cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'
PRIOR='52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4'
REV='9c9b6057e748332cb172de3b7a96a4158debb9c6'
TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
STATIC_KINDS='atrium canopy column crown deck dome fir house keep lodge marble orbit pier portal rail rib rock roof sceneProp spire support tower'.split()
STREET_KINDS='bench bin board bollard cone crates fountain hedge kiosk lamp marbleGatePost palm phone pine post pot railing shelter signal table timber urn'.split()
SOUNDS='glass stone tin wood'.split()
CORE='x y z w d h mass sn cs queryRange'.split()
OPTIONAL='yaw radius gx gz seed delay'.split()
STATIC_CORE='serial kind x y z w d h top area'.split()
STATIC_EXTRA='extensionMouth heliosPost marketCounter meetGate mouthRail tapeBeachShelter shelterId orchidStem copperStem districtFixture galleryLamp glasslineCourt vistaSupport stage'.split()
def sha(b):return hashlib.sha256(b).hexdigest()
def pinned(path,expected):
 b=Path(path).read_bytes()
 if sha(b)!=expected: raise ValueError(f'Unrecognized exact source: {path}')
 return json.loads(b)
def keys(o,required,allowed=()):
 if not set(required)<=set(o) or set(o)-set(required)-set(allowed):raise ValueError(f'unknown / missing field: {set(o)}')
def num(n):
 if type(n) not in (int,float) or not math.isfinite(n): raise ValueError('not finite')
 return n
def little(fmt,*values):return struct.pack('<'+fmt,*values)
def ids(v,limit):
 assert v==sorted(set(v)) and all(type(i) is int and 0<=i<limit for i in v)
 return little('H',len(v))+little('H'*len(v),*v)
def js(o):return json.dumps(o,ensure_ascii=False,allow_nan=False,separators=(',',':'),sort_keys=True).encode('utf-8')
def encode_street(o):
 keys(o,['id','kind','sound']+CORE,OPTIONAL+['zone','across','sibling'])
 mask=sum((1<<i) for i,k in enumerate(OPTIONAL+['zone','across','sibling']) if k in o)
 b=little('HBBH',o['id'],STREET_KINDS.index(o['kind']),SOUNDS.index(o['sound']),mask)
 b+=little('10d',*[num(o[k]) for k in CORE])
 for k in OPTIONAL:
  if k in o:b+=little('d',num(o[k]))
 if 'zone' in o:b+=little('B',o['zone'])
 if 'across' in o:
  assert type(o['across']) is bool
  b+=little('B',int(o['across']))
 if 'sibling' in o:b+=little('H',o['sibling'])
 return b
def restore_prior_static(o):
 q={k:o[k] for k in STATIC_CORE}
 for k in ['extensionMouth','heliosPost','marketCounter','meetGate','tapeBeachShelter','shelterId']:
  if k in o:q[k]=o[k]
 if 'mouthRail' in o:
  r=o['mouthRail'];g=r['g']
  q['rail']={k:r[k] for k in ['side','from','to','c','s','hw','hd']}
  q['rail']['gate']={k:g[k] for k in ['index','id','pose','layout','x','z','dir','roadWidth']}
 return q
def cook(source,prior,out):
 s=pinned(source,SOURCE);p=pinned(prior,PRIOR)
 keys(s,['sourceRevision','sourceTree','tiles','staticRecords','streetRecords','ramps'])
 assert (s['sourceRevision'],s['sourceTree'])==(REV,TREE)
 static=s['staticRecords'];street=s['streetRecords'];ramps=s['ramps'];tiles=s['tiles']
 assert [x['serial'] for x in static]==list(range(1369)) and [x['id'] for x in street]==list(range(11310)) and [x['id'] for x in tiles]==list(range(324)) and len(ramps)==7
 for o in static:
  keys(o,STATIC_CORE,STATIC_EXTRA)
  assert o['kind'] in STATIC_KINDS
 for o in p['staticRecords']: assert restore_prior_static(static[o['serial']])==o
 for o in p['streetRecords']: assert street[o['id']]==o
 for t in p['tiles']: assert {k:v for k,v in t.items() if k!='heights'}==tiles[t['id']]
 assert sorted(x for t in tiles for x in t['staticOwned'])==list(range(1369))
 assert sorted(x for t in tiles for x in t['streetOwned'])==list(range(11310))
 st_encoded=[encode_street(o) for o in street]
 blob=bytearray(b'HWYCOL01'+little('II',324,1)); directory=[]
 max_st=max_sr=0
 for t in tiles:
  keys(t,'id x z region seed staticOwned staticNearby wallRows streetOwned contactBins pool floorRamps'.split())
  id=t['id'];assert t['x']==id%18*120-1080 and t['z']==id//18*120-1080
  b=little('HhhBH',id,t['x'],t['z'],t['region'],t['seed'])
  b+=ids(t['staticOwned'],1369)+ids(t['staticNearby'],1369)
  assert len(t['wallRows'])==16
  b+=little('16H',*t['wallRows'])
  b+=ids(t['streetOwned'],11310)
  assert len(t['contactBins'])==36
  for v in t['contactBins']: b+=ids(v,11310)
  # Small tagged JSON metadata preserves specialized shape dimensions and
  # all authoring fields, including branch gate settings. All street numbers
  # in the hot record body below are exact IEEE754 words, never quantized.
  stat_ids=t['staticNearby'];s_records=[static[x] for x in stat_ids]
  assert set(t['staticOwned'])<=set(stat_ids)
  records=sorted(set(t['streetOwned']).union(*map(set,t['contactBins'])))
  metadata=js({'staticRecords':s_records,'pool':t['pool'],'ramps':[{'id':i,'record':ramps[i]} for i in t['floorRamps']]})
  b+=little('I',len(metadata))+metadata+little('H',len(records))
  b+=b''.join(st_encoded[i] for i in records)
  directory.append({'id':id,'offset':len(blob),'bytes':len(b),'sha256':sha(b)})
  blob.extend(b);max_st=max(max_st,len(stat_ids));max_sr=max(max_sr,len(records))
 manifest=js({'version':1,'sourceSHA':SOURCE,'priorSHA':PRIOR,'sourceRevision':REV,'sourceTree':TREE,'tileCount':324,'fileBytes':len(blob),'tiles':directory})+b'\n'
 out=Path(out);out.mkdir(exist_ok=False)
 (out/'collision.bin').write_bytes(blob);(out/'collision.json').write_bytes(manifest)
 receipt={'fileBytes':len(blob),'sourceBytes':Path(source).stat().st_size,'manifestBytes':len(manifest),'manifestSHA':sha(manifest),'fileSHA':sha(blob),'maxTileBytes':max(d['bytes'] for d in directory),'maxStaticRecords':max_st,'maxStreetRecords':max_sr,'priorExactTiles':len(p['tiles']),'priorExactStatic':len(p['staticRecords']),'priorExactStreet':len(p['streetRecords'])}
 print(json.dumps(receipt,sort_keys=True))
if __name__=='__main__':
 cook(*sys.argv[1:])
