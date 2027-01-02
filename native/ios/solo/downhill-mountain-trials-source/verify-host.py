from pathlib import Path
import hashlib,json,sys,re
here=Path(__file__).resolve().parent;source,practice,prior,out=map(Path,sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest();g=json.loads((here/'GRAPH.json').read_bytes());m=json.loads((here/'ORIGINAL-MANIFEST.json').read_bytes())
s=source.read_text();p=practice.read_text();old=json.loads(prior.read_bytes());assert old['sourceGraph']==g['base'] and old['allSevenPB'] and old['diagnosticsHost'] and old['receiverCompatibility']
rows=[l.split() for l in s.splitlines() if l.startswith('ACTUAL_ORIGINAL_TRIAL_PASS ')];assert len(rows)==len(m['cases'])==17
for a,b in zip(rows,m['cases']):
 assert a[1]==b['id'] and list(map(int,a[2:6]))==[b['ticks'],b['hits'],b['score'],b['bestChain']]
 assert int(a[6])==(b['penalizedTicks'] if b['event']=='attack' else b['ticks'])
 assert a[7]==(b['timeLabel'] if b['event']=='attack' else b['rawTimeLabel'])
match=re.search(r'MOUNTAIN_TRIALS_SOURCE_PARITY 207999 12 5 numeric (\d+) max ([\d.eE+-]+)',s);assert match and int(match[1])>15_000_000
assert 'ACTUAL_TRIAL_TOUCH_FINISH ' in s and 'groupedFinish true' in s
assert 'PRACTICE_PB_ORIGINAL_PARITY_PASS 7' in p and len([l for l in p.splitlines()if l.startswith('ACTUAL_NATIVE_PRACTICE_PB_PASS ')])==7
r={'sourceGraph':g['candidate'],'priorBaseGraph':g['base'],'actualTrialsHost':True,'originalTrialTicks':207999,'originalAttackReplays':12,'originalSlideCases':5,'originNumericComparisons':int(match[1]),'originMaxResidual':float(match[2]),'digitalTrialTouch':True,'allSevenPB':True,'priorDiagnosticsInherited':True,'physicalIPhone':False,'originalManifestSHA256':H((here/'ORIGINAL-MANIFEST.json').read_bytes()),'rawHashes':{'trial':H(source.read_bytes()),'practice':H(practice.read_bytes()),'priorBuild66Host':H(prior.read_bytes())}}
out.write_text(json.dumps(r,sort_keys=True,separators=(',',':'))+'\n');print('TRIALS_COMBINED_HOST_PASS',r)
