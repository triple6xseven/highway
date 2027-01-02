#!/usr/bin/env python3
"""Extract exact selected genuine source R4 committed snapshots, no substitutes.
Input is the prior #95 source-qualified original raw tapes directory."""
import argparse, json, math
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('r4_original',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir()
revision='2bb35b1ea71b80acae63d5effbf8e616adc08274';tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
camera=[];scene=[]
plan=[('rigid-fresh-steady',966,2637,[0,1,60,120,240,360,480,590,630,631,749,1000,1285,1578,1716,1800,2165,2166,2300,2590,2591,2637]),('rigid-fresh-steer',1027,2900,[0,240,628,746,1694,1925,2151,2152,2492,2609,2900]),('exposed-throttle-extended',964,2900,[609,636,754,1582,1591,1857,1887,2232,2603,2702,2900])]
for name,seed,last,ticks in plan:
 t=json.loads((a.r4_original/(name+'.json')).read_text());assert t['sourceRevision']==revision and t['sourceTree']==tree and t['seed']==seed and len(t['steps'])>=last;flow=0.0
 for i in range(last+1):
  e=t['initial'] if i==0 else t['steps'][i-1]['expected'];assert e['ground']['tick']==i
  outer=e['outer'];target=min(1,outer['combo']*.2)*min(1,outer['comboTime']);flow+=(target-flow)*(1-math.exp(-(0 if i==0 else 1/120)*3))
  if name!='exposed-throttle-extended':camera.append({'name':name,'seed':seed,'tick':i,'ground':e['ground'],'outer':{k:v for k,v in outer.items() if k not in ('ramps','traffic')}})
  if i not in ticks:continue
  assert len(outer['traffic'])==40
  for district in (range(3) if name=='rigid-fresh-steady' and i in (0,1000,1800,2300,2590) else range(1)):
   scene.append({'name':name,'seed':seed,'tick':i,'district':district,'flow':flow,'expected':e})
assert len(camera)==5539 and len(scene)==54
for name,x in [('camera-inputs.json',{'sourceRevision':revision,'rows':camera}),('scene-inputs.json',{'sourceRevision':revision,'sourceTree':tree,'rows':scene})]:
 (a.out/name).write_text(json.dumps(x,separators=(',',':'),ensure_ascii=False)+'\n')
