#!/usr/bin/env python3
"""Authenticate each actual original resource/draw, static source MSL, original
source-frame identity and genuine EGL output. Dynamic font atlas bytes are
sealed within the actual source run, never silently replaced across GPU jobs."""
import hashlib,json,pathlib,struct,sys,os
lane,out=map(pathlib.Path,sys.argv[1:3]);write='--write-seal' in sys.argv;H=lambda b:hashlib.sha256(b).hexdigest();sha=lambda p:H(p.read_bytes());read=lambda p:json.loads(p.read_text());rev='2bb35b1ea71b80acae63d5effbf8e616adc08274';tree='bdbde5d7dbbece7035d350a02891de8e59e17daf';staticPin='4b1d47171e7c3c3da8bb33c370120b0d17468211f1891040a8a9f9fde3cdd8e0';packPin='447505c1583aef088277ead728ff614c5bb02d8cd72d6c5dfc69f22b4ba753b1'
assert sha(lane/'METAL-SOURCE-RECEIPT.json')==staticPin and sha(lane/'STATIC-MSL.json')==packPin
assert sha(out/'PLAZA-DESCRIPTORS.json')=='6c8b3e9d9238f5697e45fde1cd20b15687f615f05ebfe35afe3345108fbbfd9e' and sha(out/'SOURCE-CHUNKS-r187.json')=='582524e4421739a143ae69fd12c9ed318ac37eaf41df976009e13112c020c1f8'
assert sha(out/'full-camera-inputs.json')=='6e3b94a31c19988adc211d1cddc49a3eb7d383d9c63118d49bef257e74c5e7ec' and sha(out/'full-scene-tape.json')=='f39fb36bf785c69079411d04ceae0b2f3baa57ffbe9240d84b25176ff73b13d3' and sha(out/'ORIGINAL-FULL-NORMAL-CHASE.json')=='9ac3420b6fa091f0210578d81bad11ee6494180358bea6d9e7d8259b2bd69f1b'
sc=out/'full-scene-source-r4';st=out/'close-stock-source-r1';hz=out/'full-horizon-source-r1';mp=out/'full-disjoint-texture-mips-r1';gp=out/'full-source-egl-r1';pk=out/'packed-scene-r1';ex=out/'existing-resources';fleet=ex/'FleetStockV1';sm=read(sc/'MANIFEST.json');sf=read(sc/'FRAMES.json');stock=read(st/'CLOSE-STOCK.json');h=read(hz/'HORIZON.json');source=read(gp/'SOURCE-FULL-SCENE-GPU-RECEIPT.json');rawRows=read(out/'full-scene-tape.json')['rows'];assert sm['sourceRevision']==sf['sourceRevision']==stock['sourceRevision']==h['sourceRevision']==source['sourceRevision']==rev and sm['sourceTree']==stock['sourceTree']==h['sourceTree']==tree and sm['threeRevision']=='187' and sm['actualSourceGeometry'] and len(sm['meshes'])==37 and len(sf['frames'])==len(h['frames'])==len(rawRows)==len(source['frames'])==54 and len(stock['frames'])==44
assert [x['id'] for x in sf['frames']]==[x['name']+'-t'+str(x['tick'])+'-district'+str(x['district']) for x in rawRows]==[x['id'] for x in h['frames']]==[x['id'] for x in source['frames']]
assert sha(hz/'HORIZON.json')=='db1a2965800d8245ddb5bc321d3ae6006fffc7bfc285cffcfe377e12c5aaf432'
for root,doc in [(sc,sm),(st,stock)]:
 for name,desc in doc['files'].items():p=root/name;assert p.is_file() and p.stat().st_size==desc['bytes'] and sha(p)==desc['sha256'],name
 actual={str(x.relative_to(root)) for x in root.rglob('*.bin')};assert actual==set(doc['files']),actual^set(doc['files'])
for m in h['meshes']:
 for x in [m,*m['shaders'].values()]:p=hz/x['path'];assert sha(p)==x['sha256'] and p.stat().st_size==x['bytes']
# Actual original stock body+independent close wheel+optics raw source bytes
# must exactly match the existing native FleetStockV1 packed owner.
fd=read(fleet/'fleet.json');assert sha(fleet/'fleet.json')=='c3221cc3c278db905be9512e20fa527756faa29f62d5c8ec4f670deb9cb403f8' and sha(fleet/'plate-alpha.bin')=='9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2';vehicle=fd['vehicles'][31];assert vehicle['vehicleID']==31
layouts={'stock.body':('body',28,{'position':(0,12),'normal':(12,6),'finish':(20,8)}),'stock.closeWheel':('closeWheel',28,{'position':(0,12),'normal':(12,6),'finish':(20,8)}),'stock.optics':('optic',32,{'position':(0,12),'normal':(12,6),'glazing':(18,1),'color':(20,12)})}
for m in stock['meshes']:
 if m['id'] not in layouts:continue
 k,stride,fields=layouts[m['id']];digest=vehicle[k];p=fleet/'meshes'/(digest+'.bin');b=p.read_bytes();assert H(b)==digest and b[:8]==b'HWNMESH1';vc,ic=struct.unpack_from('<II',b,16);assert struct.unpack_from('<H',b,24)[0]==stride and struct.unpack_from('<I',b,32)[0]==128+vc*stride
 for name,(offset,n) in fields.items():a=next(x for x in m['attributes'] if x['name']==name);raw=(st/a['path']).read_bytes();assert a['count']==vc and len(raw)==vc*n and b''.join(b[128+i*stride+offset:128+i*stride+offset+n] for i in range(vc))==raw,(m['id'],name)
 assert b[128+vc*stride:]==(st/m['index']['path']).read_bytes() and ic==m['index']['count']
# Ground/air shadow and NPC contact actually share the original plane.
contact=next(x for x in sm['meshes'] if x['id']=='npc.shadow')
for m in stock['meshes']:
 if m['id'] in ['stock.shadow','stock.airShadow']:assert {x['name']:x['sha256'] for x in m['attributes']}=={x['name']:x['sha256'] for x in contact['attributes']} and m['index']['sha256']==contact['index']['sha256']
assert sha(pk/'scenery.json')=='1e9fe178597a72dc82d046f57a721522a4a5f2aaf443b12127ec4561ca954d39' and sha(pk/'extras.json')=='8b8863fe1ced665d86644678c1efb0bbc2e2357cc73078863b5dc6fcc96a23a0';old=read(pk/'scenery.json')['meshes'];extra=read(pk/'extras.json')['meshes'];assert len(old)==31 and len(extra)==6 and len({x['sha256'] for x in old})==30
for m in old+extra:p=pk/'meshes'/(m['sha256']+'.bin');assert sha(p)==m['sha256'] and p.stat().st_size==m['bytes']
for m in extra[:3]:assert next(x for x in m['attributeStreams'] if x['name']=='finish')['storage']=='f16' and m['capacity']==40
# All static literal shader source programs authenticated against freshly
# executed original Three source shader strings, not expected native output.
programs=read(lane/'METAL-SOURCE-RECEIPT.json');pack=read(lane/'STATIC-MSL.json');assert programs['sourceRevision']==pack['sourceRevision']==rev and pack['sourceReceiptSHA256']==staticPin and len(programs['programs'])==48 and len(pack['shaderSources'])==96
sourceShaders={**{m['id']:(sc,m['material']['shaders']) for m in sm['meshes']},**{m['id']:(st,m['material']['shaders']) for m in stock['meshes']},'road':(sc,sm['roadShader']),**{m['id']:(hz,m['shaders']) for m in h['meshes']}};assert len(sourceShaders)==48
static=out/'static-msl';static.mkdir(exist_ok=True)
if write:(static/'METAL-SOURCE-RECEIPT.json').write_bytes((lane/'METAL-SOURCE-RECEIPT.json').read_bytes())
assert sha(static/'METAL-SOURCE-RECEIPT.json')==staticPin
for program in programs['programs']:
 root,sh=sourceShaders[program['id']]
 for stage,phase,key in [('V','vertex','sourceVertexSHA256'),('F','fragment','sourceFragmentSHA256')]:
  raw=sh[phase];assert sha(root/raw['path'])==raw['sha256']==program[key];s=program['stages'][stage];b=pack['shaderSources'][s['path']].encode();assert H(b)==s['sha256'];p=static/s['path'];
  if write:p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
  assert sha(p)==s['sha256']
# Exact source texture mip chains read from actual original EGL on this run.
rough=read(mp/'SOURCE-ASPHALT-MIPS-ACTUAL.json');mipReferencePath=pathlib.Path(os.environ.get('HIGHWAY_ORIGINAL_MIP_RECEIPT',str(lane.parent/'highway-free-ride-visual-mip-source'/'SOURCE-ASPHALT-MIPS.json')));assert sha(mipReferencePath)=='c23b2cef68cb5b3c0df8ff3d4559bb213d65663eff6b45d8eaaa6d5993f3d143';mipReference=read(mipReferencePath);assert len(rough['levels'])==10
for m,r in zip(rough['levels'],mipReference['mips']):assert m['level']==r['level'] and m['width']==r['width'] and sha(mp/m['path'])==m['sha256']==r['sha256']
mips=read(mp/'SOURCE-FULL-TEXTURE-MIPS.json');assert mips['sourceRevision']==rev and len(mips['textures'])==3 and sum(len(x['levels']) for x in mips['textures'])==29
for x in mips['textures']:
 role=x['role'];assert role in ['letters','maps','stockPlate'];d=next(t for t in sm['textures'].values() if t['role']==('plateFont' if role=='stockPlate' else role));w,h0=d['width'],d['height'];channels=x['channels'];assert channels==(1 if role=='letters' else 4)
 if role=='stockPlate':alpha=(fleet/'plate-alpha.bin').read_bytes();base=bytes(v for a in alpha for v in [255,255,255,a]);assert x['sourceTextureSHA256']==H(alpha)
 else:
  base=(sc/d['path']).read_bytes();assert H(base)==x['sourceTextureSHA256']==d['sha256'];
  if d['flipY']:row=w*channels;base=b''.join(base[i*row:(i+1)*row] for i in reversed(range(h0)))
 for i,m in enumerate(x['levels']):b=(mp/m['path']).read_bytes();assert m['level']==i and m['width']==max(1,w>>i) and m['height']==max(1,h0>>i) and len(b)==m['bytes']==m['width']*m['height']*channels and H(b)==m['sha256'];assert i or b==base
# Same genuine full original source shader draws twice on the source GPU;
# source receipt retains full pool submission and actual removal controls.
assert source['sourceFrameSHA256']==sha(sc/'FRAMES.json') and source['sourceManifestSHA256']==sha(sc/'MANIFEST.json') and source['sourceStockSHA256']==sha(st/'CLOSE-STOCK.json') and source['sourceHorizonSHA256']==sha(hz/'HORIZON.json') and source['commonOriginalSourcePlateAlphaSHA256']==sha(fleet/'plate-alpha.bin')
assert len(source['submittedIdentities'])==46 and set(source['removalControls'])=={'stock','npc','scenery','horizon','road','localSourcePlateVsCommonEarlierOriginalPlate'} and min(source['removalControls'][k] for k in ['stock','npc','scenery','horizon','road'])>32
npcs=0
for x,f in zip(source['frames'],sf['frames']):
 p=gp/x['path'];assert sha(p)==x['sha256'] and p.stat().st_size==x['bytes']==f['width']*f['height']*4 and x['coverage']>=f['width']*f['height']*.99;npcs+=sum(v for k,v in x['submitted'].items() if k.startswith('npc.shape'))
 assert all(x['submitted'].get(p['id'],0)==p['count'] for p in f['packets'])
assert npcs==1809 and sum('stock.body' in x['submitted'] for x in source['frames'])==53
seal={'schema':1,'sourceRevision':rev,'sourceFrames':sha(sc/'FRAMES.json'),'sourceManifest':sha(sc/'MANIFEST.json'),'sourceHorizon':sha(hz/'HORIZON.json'),'sourceStock':sha(st/'CLOSE-STOCK.json'),'sourceGPUReceipt':sha(gp/'SOURCE-FULL-SCENE-GPU-RECEIPT.json'),'disjointMipManifest':sha(mp/'SOURCE-FULL-TEXTURE-MIPS.json'),'staticMSLCatalog':staticPin,'scope':'authentic original source full EGL GPU packets, selected original static literal MSL source, no native/Stage/product qualification'};sealPath=gp/'FULL-SOURCE-SEAL.json';raw=json.dumps(seal,sort_keys=True,indent=2)+'\n'
if write:assert not sealPath.exists();sealPath.write_text(raw)
assert sealPath.read_text()==raw
print('FREE_RIDE_AUTHENTIC_FULL_ORIGINAL_SOURCE_SEALED',54,46,1809,'source GPU frames; actual source stock close parts/capsules, static 48 MSL programs, all source mip identities, no Stage')
