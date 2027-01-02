#!/usr/bin/env python3
"""Repack authenticated actual original Three bytes into the already existing
SoloHighwaySceneryCatalog ABI, plus six disjoint new extra source meshes.
No alternate geometry, normalized attributes retain source semantics."""
import argparse,json,hashlib,struct
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('catalog',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir();(a.out/'meshes').mkdir();H=lambda b:hashlib.sha256(b).hexdigest();src=json.load(open(a.source/'MANIFEST.json'));catalogBytes=a.catalog.read_bytes();assert H(catalogBytes)=='1e9fe178597a72dc82d046f57a721522a4a5f2aaf443b12127ec4561ca954d39';catalog=json.loads(catalogBytes);m={x['id']:x for x in src['meshes']};assert len(m)==37 and len(catalog['meshes'])==31

def raw(q):
 b=(a.source/q['path']).read_bytes();assert H(b)==q['sha256'] and len(b)==q['bytes'];return b

def pack(length,streams):
 b=bytearray(length);b[:8]=b'HWSGEO1\0';struct.pack_into('<II',b,8,length,0)
 for o,data in streams:b[o:o+len(data)]=data
 return bytes(b)
written=set();existingProof=[]
for d in catalog['meshes']:
 q=m[d['id']];attrs={x['name']:x for x in q['attributes'] if not x['instanced']};assert q['capacity']==d['instanceCapacity'] and set(attrs)=={x['name'] for x in d['attributeStreams']};streams=[]
 for x in d['attributeStreams']:
  attr=attrs[x['name']];b=raw(attr);assert attr['components']==x['components'] and attr['count']==x['count'] and attr['normalized']==x['normalized'] and len(b)==x['length'];streams.append((x['offset'],b))
 if d['index'] is not None:
  b=raw(q['index']);assert len(b)==d['index']['length'] and q['index']['count']==d['index']['count'];streams.append((d['index']['offset'],b))
 data=pack(d['bytes'],streams);assert H(data)==d['sha256'],(d['id'],H(data),d['sha256']);existingProof.append({'id':d['id'],'bytes':len(data),'sha256':d['sha256'],'sourcePackedRawIdentical':True})
 if d['sha256'] not in written:(a.out/'meshes'/(d['sha256']+'.bin')).write_bytes(data);written.add(d['sha256'])
(a.out/'scenery.json').write_bytes(catalogBytes);assert len(written)==30
extra=[]
for id in ['npc.shape0','npc.shape1','npc.shape2','npc.shadow','plaza.building','plaza.display']:
 q=m[id];attrs=[x for x in q['attributes'] if not x['instanced']];assert attrs==sorted(attrs,key=lambda x:x['name']);rows=[];streams=[];offset=16;vc=next(x['count'] for x in attrs if x['name']=='position')
 for x in attrs:
  b=raw(x);offset=(offset+3)&~3;storage='f16' if x['semantic']=='float16' else {'Float32Array':'f32','Uint16Array':'u16','Int16Array':'i16','Uint8Array':'u8'}[x['storage']];rows.append({'name':x['name'],'storage':storage,'components':x['components'],'count':x['count'],'normalized':x['normalized'],'offset':offset,'length':len(b)});streams.append((offset,b));offset+=len(b)
 idx=q['index'];b=raw(idx);offset=(offset+3)&~3;assert idx['storage']=='Uint16Array';index={'name':'index','storage':'u16','components':1,'count':idx['count'],'normalized':False,'offset':offset,'length':len(b)};streams.append((offset,b));offset+=len(b);length=(offset+3)&~3;data=pack(length,streams);digest=H(data);(a.out/'meshes'/(digest+'.bin')).write_bytes(data)
 extra.append({'id':id,'kind':'triangles','vertexCount':vc,'capacity':q['capacity'],'bytes':length,'sha256':digest,'attributeStreams':rows,'index':index,'instanceStreams':[{'name':x['name'],'storage':x['storage'],'components':x['components'],'count':x['count'],'normalized':x['normalized']} for x in q['attributes'] if x['instanced']],'sourceMaterial':q['material']})
assert [x['id'] for x in extra]==['npc.shape0','npc.shape1','npc.shape2','npc.shadow','plaza.building','plaza.display'];assert all(next(s for s in x['attributeStreams'] if s['name']=='finish')['storage']=='f16' for x in extra[:3]);extras={'schema':1,'sourceTree':src['sourceTree'],'sourceRevision':src['sourceRevision'],'format':'HighwayFreeRideExtraSceneV1','meshes':extra};(a.out/'extras.json').write_text(json.dumps(extras,sort_keys=True,indent=2)+'\n')
receipt={'schema':1,'existingCatalogSHA256':H(catalogBytes),'sourceManifestSHA256':H((a.source/'MANIFEST.json').read_bytes()),'existingIdentities':existingProof,'existingUniqueAssets':len(written),'newExtraIdentities':[{'id':x['id'],'sha256':x['sha256'],'bytes':x['bytes']} for x in extra],'extrasManifestSHA256':H((a.out/'extras.json').read_bytes())};(a.out/'PACKED-RESOURCE-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n');print('FREE_RIDE_FRESH_ORIGINAL_EXISTING_SCENERY_PACKED_RESOURCE_PASS',len(existingProof),'existing-pool identities',len(written),'existing unique exact raw blobs',len(extra),'disjoint extra source pools',receipt['extrasManifestSHA256'])
