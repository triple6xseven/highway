#!/usr/bin/env python3
"""Compact exact 91 owner/source review subset for future typed Stage proof.
This data cannot admit a tile, change scope or grant any contact.
"""
import json,sys,hashlib,collections
from pathlib import Path
cat,ledger,old48,source,out=map(Path,sys.argv[1:]); digest=lambda b:hashlib.sha256(b).hexdigest()
def load(p,wanted):
 b=p.read_bytes();assert digest(b)==wanted,(p,digest(b));return json.loads(b)
c=load(cat,'6c6f227e340a3124bc421d2da9632eee1f217df3c1dbe00b97bdb29bc9f42385')
l=load(ledger,'2e87950331268a647995288b979b7e26645b15065d0a03ec2a1dd909f31eecf0')
old=load(old48,c['wave48SHA']);s=load(source,c['collisionSourceSHA'])
O={q['id']:q for q in c['owners']};L={q['id']:q for q in l['owners']};V={q['id']for q in old['tiles']};N=set(l['summary']['newRouteFootprintOwners']);D=V|N
assert len(V)==48 and V.isdisjoint(N) and len(N)==43 and len(D)==91 and len(O)==118
assert l['summary']['actualContinuousSourceTicks']==63051 and l['summary']['actualContinuousPressure']==0
sourceRows=s['tiles'];staticIds={i for t in D for i in sourceRows[t]['staticNearby']};streetIds={i for t in D for i in sourceRows[t]['streetOwned']+sum(sourceRows[t]['contactBins'],[])}
staticOld={r['serial']for r in old['staticRecords']};streetOld={r['id']for r in old['streetRecords']}
newStatic=staticIds-staticOld;newStreet=streetIds-streetOld
assert len(staticIds)==350 and len(streetIds)==3275 and len(newStatic)==156 and len(newStreet)==1478
st=[r for r in c['statics']if r['serial']in newStatic];pr=[r for r in c['streets']if r[0]in newStreet]
assert len(st)==156 and len(pr)==1478 and collections.Counter(r['review']for r in st)=={'towerFacePrimitive':93,'ordinaryRectComponent':36,'nullRockComponent':19,'flaggedRectPlacementSkip':8}
assert collections.Counter(r[3]for r in pr)=={'contactRefused':236,'existingPrimitiveCandidate':1219,'invisibleLocalMarker':23}
rows=[]
for i in sorted(D):
 a=O[i];full=sourceRows[i];q=L[i]
 assert full['staticNearby']==q['originalStaticCandidateOrder']==a['staticNearby'] and full['streetOwned']==q['originalStreetOwned']==a['streetOwned'] and full['contactBins']==q['originalStreetBinOrder']
 # Critical: no owner/reference rewrite, no new pool/ramp, all original
 # exact negative mask rows and source hash, keep source prop bins in order.
 r=dict(a,role='prior48' if i in V else 'sourceRouteCenter' if i in l['summary']['newRouteCenterOwners'] else 'sourceRouteHaloOnly',contactBins=full['contactBins'])
 if i in N:assert r['pool'] is None and not r['ramps']
 rows.append(r)
routes=[]
for q in l['pendingSourceRoutes']:
 assert q['sourceContactPressure']==0 and q['old48Refusal'] and q['sourceNoTravel'] and set(q['footprint'])<=D
 routes.append({k:q[k]for k in ('label','sha256','ticks','owners','newCenters','newFootprint','old48Refusal','recovery','recoveryOwner','recoveryDelta','roadTicks','sourceContactPressure')})
external=l['summary']['91ForeignStreetOwners']
assert external==[[7969,153,[153,154]],[7972,153,[153,154]],[7982,102,[102,103]],[7986,84,[84,85]],[7990,84,[84,85]],[7997,166,[166,167]]]
assert all(s['streetRecords'][r[0]]['kind']=='post'and r[1]not in D for r in external)
assert l['summary']['91ForeignStaticOwners']==[]
outData={'schema':1,'sourceRevision':c['sourceRevision'],'sourceTree':c['sourceTree'],'collisionSourceSHA':c['collisionSourceSHA'],'collisionManifestSHA':c['collisionManifestSHA'],'heightManifestSHA':c['heightManifestSHA'],'prior48SHA':c['wave48SHA'],'north118DescriptorSHA':digest(cat.read_bytes()),'north118LedgerSHA':digest(ledger.read_bytes()),'originalRouteSummarySHA':l['routeSummarySHA'],'scopeIdForReview':'observed91-not-activated','owners':rows,'newStaticRules':st,'newStreetRules':pr,'newRouteFootprintOwners':sorted(N),'newCenterOwners':l['summary']['newRouteCenterOwners'],'newHaloOnlyOwners':l['summary']['newHaloOnlyOwners'],'excluded27Owners':l['summary']['remaining27Owners'],'originalRouteReceipts':routes,'sourceHeightEdges':[q for q in c['seams']if q[0]in D and q[1]in D],'externalStreetOwnerRefs':external}
raw=(json.dumps(outData,separators=(',',':'),sort_keys=True,allow_nan=False)+'\n').encode();out.write_bytes(raw)
print('OBSERVED91_DESCRIPTOR',digest(raw),'bytes',len(raw),'owners',len(rows),'static',len(staticIds),'street',len(streetIds),'newStatic',len(st),'newStreet',len(pr),'trueHeightSeams',len(outData['sourceHeightEdges']),'trueWrap',sum(q[3]for q in outData['sourceHeightEdges']))
print('OBSERVED91_FLAGGED',[{k:r[k]for k in ('serial','owner','flags')}for r in st if r['flags']])
print('OBSERVED91_SOURCE_REFUSAL_KINDS',collections.Counter(r[2]for r in pr if r[3]=='contactRefused'))
