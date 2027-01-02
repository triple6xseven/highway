#!/usr/bin/env python3
import json,sys
from pathlib import Path
r=Path(sys.argv[1]);s=Path(sys.argv[2]);o=Path(sys.argv[3]);rev='2bb35b1ea71b80acae63d5effbf8e616adc08274';tree='bdbde5d7dbbece7035d350a02891de8e59e17daf';old=json.load(open(s/'scene-inputs.json'));assert old['sourceRevision']==rev and old['sourceTree']==tree;camera=[]
for name,last in [('rigid-fresh-steady',2637),('rigid-fresh-steer',2900),('exposed-throttle-extended',2900)]:
 t=json.load(open(r/(name+'.json')));assert t['sourceRevision']==rev and t['sourceTree']==tree
 for i in range(last+1):
  e=t['initial'] if i==0 else t['steps'][i-1]['expected'];assert e['ground']['tick']==i
  camera.append({'name':name,'seed':t['seed'],'tick':i,'ground':e['ground'],'outer':{k:v for k,v in e['outer'].items() if k not in ('ramps','traffic')}})
assert len(camera)==8440 and len(old['rows'])==54;(o/'full-camera-inputs.json').write_text(json.dumps({'sourceRevision':rev,'rows':camera},separators=(',',':'),ensure_ascii=False)+'\n');(o/'full-scene-tape.json').write_text(json.dumps(old,separators=(',',':'),ensure_ascii=False)+'\n')
