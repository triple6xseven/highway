#!/usr/bin/env python3
"""Candidate graph of exact sampled original road lanes and current no-wrap 9m footprint.
Authority remains with actual Stage/physics qualification.
"""
from pathlib import Path
import json,collections,hashlib
import sys
O,full=map(Path,sys.argv[1:])
s=json.loads((O/'inventory.json').read_text());m=json.loads((O/'seam-source.json').read_text()); rock={r['serial']:r for r in json.loads((O/'rock-families.json').read_text())}
src=json.loads((full/'collision-source.json').read_text())
D=set(s['old41']); T=s['allTiles']; static={j for i in D for j in T[i]['statics']};street={j for i in D for j in T[i]['street']}
same={t['id']for t in T if t['tier']=='same-primitives'}
rect={t['id']for t in T if t['tier']in ('same-primitives','rect-cohort-extension')}
null={t['id']for t in T if t['tier']!='selected'and t['blockers']==['special:rock'] and all(rock[j]['family']=='literal-rect-fallback' for j in t['statics']if j in rock)}
lyra={t['id']for t in T if t['tier']!='selected'and t['blockers']==['special:rock'] and all(rock[j]['family']=='lyra-taper-spurs' for j in t['statics']if j in rock)}
def nowrap(l):
 c=[n%18 for n in l['needed']];r=[n//18 for n in l['needed']]
 return max(c)-min(c)<=1 and max(r)-min(r)<=1
# Exact original source lane selection, deterministic tie break on grade then offset.
def graph(available):
 G=collections.defaultdict(list);edges=[]
 for e in m['rows']:
  a,b=e['a'],e['b']
  if a not in available or b not in available or e['wrapping']:continue
  lanes=[l for l in e['lanes']if l['clear'] and not l['stunt'] and set(l['needed'])<=available and nowrap(l)]
  if not lanes:continue
  q=min(lanes,key=lambda l:(l['maxGrade'],l['offset'],l['needed']))
  E=dict(a=a,b=b,axis=e['axis'],**q)
  edges.append(E);G[a].append((b,E));G[b].append((a,E))
 return G,edges
def candidate(name,available):
 G,_=graph(D|available);seen={189};visit=[189];back={189:None}
 for i in visit:
  for j,E in sorted(G[i],key=lambda q:q[0]):
   if j not in seen:seen.add(j);back[j]=(i,E);visit.append(j)
 selected=D|seen
 # Recompute after discarding all inaccessible prospective owners, so
 # no halo-only or unsafely missing tile is hidden in the proposed graph.
 g,edges=graph(selected)
 reach={189};visit2=[189];back={189:None}
 for i in visit2:
  for j,E in sorted(g[i],key=lambda q:q[0]):
   if j not in reach:reach.add(j);back[j]=(i,E);visit2.append(j)
 assert reach==seen,(name,reach^seen)
 assert all(set(e['needed'])<=selected for e in edges)
 ids=sorted(seen-D);S={j for i in ids for j in T[i]['statics']}-static;P={j for i in ids for j in T[i]['street']}-street
 paths=[]
 def path(target):
  route=[target];w=[]
  while back[route[-1]] is not None:
   i,E=back[route[-1]];w.append(E);route.append(i)
  return dict(ids=route[::-1],seams=w[::-1],ownerTransitions=len(w))
 if ids:
  far=max(ids,key=lambda i:(len(path(i)['ids']),i));paths.append(path(far))
 for target in [137,191,206,209,118,97,46,10,89,17,223,277,295,323]:
  if target in seen and target not in D:paths.append(path(target))
 eadd=[e for e in edges if e['a'] not in D or e['b'] not in D]
 hist=lambda a:dict(sorted(collections.Counter(a).items()))
 sourceStatic=src['staticRecords'];sourceStreet=src['streetRecords']
 sf=hist(sourceStatic[j]['kind']for j in S);pf=hist(sourceStreet[j]['kind']for j in P)
 labels=hist(m['features'][i]['district']for i in ids)
 seamPairs=[(q['a'],q['b'])for q in s['seams']if not q['wrap'] and q['a'] in selected and q['b'] in selected and (q['a'] in ids or q['b'] in ids)]
 recordMax=max((T[i]['collisionBytes']for i in selected),default=0)
 # Exact worst local 2x2 neighborhood byte total, not RSS.
 blocks=[]
 for col in range(17):
  for row in range(17):
   w=[18*row+col,18*row+col+1,18*(row+1)+col,18*(row+1)+col+1]
   if set(w)<=selected:blocks.append((sum(T[i]['collisionBytes']for i in w),w))
 peakBlock=max(blocks,default=(0,[]))
 return dict(name=name,ids=ids,count=len(ids),total=len(selected),reachableOld=len(seen&D),isolatedOld=sorted(D-seen),newStatic=len(S),newStaticKinds=sf,newStreet=len(P),newStreetKinds=pf,newStaticIDs=sorted(S),newStreetIDs=sorted(P),newPhysicalPalms=sorted(j for j in P if sourceStreet[j]['kind']=='palm'),newNullRockIDs=sorted(j for j in S if j in rock and rock[j]['family']=='literal-rect-fallback'),newLyraRockIDs=sorted(j for j in S if j in rock and rock[j]['family']=='lyra-taper-spurs'),newStreetVariants={k:sorted(j for j in P if sourceStreet[j]['kind']==k)for k in ['cone','crates','pine','urn','timber']},newFlags={j:sorted(set(sourceStatic[j])-{'serial','kind','area','x','y','z','w','d','h','top'})for j in sorted(S) if set(sourceStatic[j])-{'serial','kind','area','x','y','z','w','d','h','top'}},regions=hist(T[i]['region']for i in ids),labels=labels,qualifiedSampledNewSeams=len(eadd),qualifiedSampledAllSeams=len(edges),sharedHeightSeams=len(seamPairs),sharedHeightWords=41*len(seamPairs),boundarySeams=[e for e in eadd if (e['a'] in D)!=(e['b'] in D)],allNewSeams=eadd,highestLaneGrade=max((e['maxGrade']for e in eadd),default=0),allNewTilePayloadBytes=sum(T[i]['collisionBytes']for i in ids),allNewHeightBytes=6724*len(ids),peakTilePayloadBytes=recordMax,peakFourNeighborhoodEncodedBytes=peakBlock[0],peakFourNeighborhoodIDs=peakBlock[1],paths=paths)
waves=[
 candidate('same-primitives',same),
 candidate('first-wave48',rect),
 candidate('north-small77',same|null),
 candidate('north118-full',rect|null),
 candidate('south98-full',rect|lyra),
 candidate('combined168',rect|null|lyra),
 candidate('later-173-with-stunt-roof',rect|null|lyra|{120,138,121,122})
]
assert [(w['name'],w['count'])for w in waves]==[('same-primitives',5),('first-wave48',7),('north-small77',36),('north118-full',77),('south98-full',57),('combined168',127),('later-173-with-stunt-roof',132)]
out=dict(waves=waves,nullOnlyTiles=sorted(null),lyraOnlyTiles=sorted(lyra),rockFamilies={k:sorted(j for j,r in rock.items()if r['family']==k)for k in sorted({r['family']for r in rock.values()})})
(O/'corridors.json').write_text(json.dumps(out,indent=2,sort_keys=True))
for w in waves:
 print(w['name'],'+',w['count'],'total',w['total'],'source records+',w['newStatic'],w['newStreet'],'sampled new seams',w['qualifiedSampledNewSeams'],'seam words',w['sharedHeightWords'],'peak neighborhood',w['peakFourNeighborhoodEncodedBytes'],w['peakFourNeighborhoodIDs'],'labels',w['labels'])
 print('  new static kinds',w['newStaticKinds'],'new street variants', {k:len(v)for k,v in w['newStreetVariants'].items()},'palms',w['newPhysicalPalms'])
 print('  far route',w['paths'][0]['ids'] if w['paths'] else [])
