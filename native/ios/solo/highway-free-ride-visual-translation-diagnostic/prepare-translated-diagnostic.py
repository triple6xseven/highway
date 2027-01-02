#!/usr/bin/env python3
import hashlib,json,pathlib,sys
pack,source,previous,out=map(pathlib.Path,sys.argv[1:]);assert not out.exists();out.mkdir();p=json.loads(pack.read_text());sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest();pins=p['exactPriorInputPin'];native=previous/'visual-native/native-inputs';assert p['sourceRevision']=='2bb35b1ea71b80acae63d5effbf8e616adc08274' and p['sourceThree']=='187'
assert set(x.name for x in native.iterdir() if x.is_file())==set(pins['nativeInputs']) and all(sha(native/k)==v for k,v in pins['nativeInputs'].items()) and len(pins['nativeInputs'])==18
assert sha(source/'SOURCE-SEAL.json')==pins['priorOriginalSourceSealSHA256'];R=source/'native-gpu-r1/source-egl';H=source/'native-horizon-r1/source-egl';assert sha(R/'SOURCE-GPU-RECEIPT.json')==pins['priorOriginalRoadReceiptSHA256'] and sha(H/'SOURCE-HORIZON-GPU-RECEIPT.json')==pins['priorOriginalHorizonReceiptSHA256']
# Preserve old actual red and authenticate all original/previous GPU raw bytes.
oldsets={'road':['t1694-district0','t1694-district1','t1925-district0','t2151-district0','t2152-district0','t2492-district0','t2609-district0','t2900-district0'],'horizon':['t240-district0','t628-district0','t746-district0','t1694-district1','t1694-district2']}
for kind,root,origName,oldName in [('road',R,'SOURCE-GPU-RECEIPT.json','APPLE-ROAD-RECEIPT.json'),('horizon',H,'SOURCE-HORIZON-GPU-RECEIPT.json','APPLE-HORIZON-RECEIPT.json')]:
 oldroot=previous/'visual-apple'/(kind+'-readback');old=oldroot/oldName;assert sha(old)==pins['priorManual'+kind.title()+'ReceiptSHA256'];j=json.loads(old.read_text());assert j['device']=='Apple Paravirtual device' and j['diagnosticInstrumentationOnly'] and not j['allPredeclaredBoundsPass'] and j['rejected']==oldsets[kind] and len(j['frames'])==15
 for x in j['frames']:assert sha(oldroot/(x['id']+'.rgba8'))==x['sha256']
 z=json.loads((root/origName).read_text());assert len(z['frames'])==15
 for x in z['frames']:assert sha(root/x['path'])==x['sha256'] and (root/x['path']).stat().st_size==x['bytes']
road=json.loads((source/'native-gpu-r1/source-inputs-r2/GPU-ROAD-INPUTS.json').read_text());horiz=json.loads((source/'native-horizon-r1/original-horizon-r1/HORIZON.json').read_text());actual={'road':(source/'original-scene-r3',road['roadShader']),**{x['id']:(source/'native-horizon-r1/original-horizon-r1',x['shaders']) for x in horiz['meshes']}};ids=['road','ridge0','ridge1','sky','sun','sea'];assert [x['id'] for x in p['programs']]==ids
for row in p['programs']:
 root,sourceShaders=actual[row['id']]
 for stage,phase,key in [('V','vertex','sourceVertexSHA256'),('F','fragment','sourceFragmentSHA256')]:
  sourceDesc=sourceShaders[phase];assert row[key]==sourceDesc['sha256']==sha(root/sourceDesc['path']);s=row['stages'][stage];b=s['metalSource'].encode();assert hashlib.sha256(b).hexdigest()==s['sha256'] and '/' not in s['path'] and '.metal'==pathlib.Path(s['path']).suffix;s.pop('metalSource');(out/s['path']).write_bytes(b);assert len(s['uniformBlocks'])<=1 and all(x['binding']==0 and x['size']<=576 for x in s['uniformBlocks'])
(out/'PROGRAMS.json').write_text(json.dumps({'programs':p['programs']},indent=2));print('FREE_RIDE_LITERAL_TRANSLATION_EXACT_PRIOR_SOURCE_AND_REAL_INPUTS_AUTHENTICATED',len(p['programs']),len(pins['nativeInputs']),'old manual red road8/horizon5')
