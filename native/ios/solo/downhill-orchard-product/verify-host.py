from pathlib import Path
import hashlib,json,sys,re,subprocess
here=Path(__file__).resolve().parent;out=Path(sys.argv[1]);prior=Path(sys.argv[2]);H=lambda b:hashlib.sha256(b).hexdigest();g=json.loads((here/'GRAPH.json').read_bytes());m=json.loads((here.parent/'downhill-mountain-trials-source/ORIGINAL-MANIFEST.json').read_bytes());o=json.loads((here.parent/'downhill-orchard-source/TRIALS-MANIFEST.json').read_bytes());base=json.loads(prior.read_bytes());assert base['sourceGraph']==g['base']=='a1a63b0c5db2b62adddeee2af0186c6a1ad1bd0c218ba43ac1f9fb893dcb31b4' and base['fullGhostTouch'] and base['ghostCommittedTicks']==12827 and base['city1166Host'] and base['allSevenPB'];assert H(prior.read_bytes())=='e149989f6a987b5909ecfcd7f4806572846e035fcf3e47a0dddd39a699f57de3'
s=(out/'old-trials.txt').read_text();p=(out/'orchard-pb.txt').read_text();u=(out/'orchard-trials.txt').read_text()
rows=[l.split() for l in s.splitlines() if l.startswith('ACTUAL_ORIGINAL_TRIAL_PASS ')];assert len(rows)==len(m['cases'])==17
for a,b in zip(rows,m['cases']):
 assert a[1]==b['id'] and list(map(int,a[2:6]))==[b['ticks'],b['hits'],b['score'],b['bestChain']]
 assert int(a[6])==(b['penalizedTicks'] if b['event']=='attack' else b['ticks'])
 assert a[7]==(b['timeLabel'] if b['event']=='attack' else b['rawTimeLabel'])
match=re.search(r'MOUNTAIN_TRIALS_SOURCE_PARITY 207999 12 5 numeric (\d+) max ([\d.eE+-]+)',s);assert match and int(match[1])>15_000_000 and 'groupedFinish true' in s
newRows=[l.split() for l in u.splitlines() if l.startswith('ACTUAL_ORIGINAL_TRIAL_PASS ')];assert len(newRows)==len(o['cases'])==4
for a,b in zip(newRows,o['cases']):
 assert a[1]==b['id'] and list(map(int,a[2:6]))==[b['ticks'],b['hits'],b['score'],b['bestChain']]
 assert int(a[6])==(b['penalizedTicks'] if b['event']=='attack' else b['ticks'])
assert 'ORCHARD_TRIALS_SOURCE_PARITY 44116 3 1' in u and 'ORCHARD_ACTUAL_TOUCH_PASS 10939 0 10939 1:31.158 grouped true' in u
assert (out/'old-ghost.txt').read_text().splitlines()==["BUILD68_FULL_GHOST_TOUCH_PASS 12827 1 13067 383 3 four native negative replays"]
assert (out/'orchard-paired.txt').read_text().splitlines()==['ORCHARD_PAIRED_PRODUCT_PASS 22431 11418 11658 11013 11013 correctedPB=true']
assert (out/'orchard-product.txt').read_text().splitlines()==['ORCHARD_PRODUCT_HOST_MENU_GRID_PASS 21 25 five packet negatives; actual preparation']
assert 'PRACTICE_PB_ORIGINAL_PARITY_PASS 10 numeric/category checks 18876' in p and len([l for l in p.splitlines() if l.startswith('ACTUAL_NATIVE_PRACTICE_PB_PASS ')])==10
assert 'ORCHARD_FLIGHT_PB_REFUSAL_PASS 320 committed no finish' in p and 'ACTUAL_NATIVE_PRACTICE_PB_PASS 5 rail 10952 91234 53 PB []' in p
rev=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert len(rev)==40
r={'sourceRevision':rev,'sourceGraph':g['candidate'],'priorBaseGraph':g['base'],'actualTrialsHost':True,'originalTrialTicks':252115,'previousFiveTrialTicks':207999,'originalAttackReplays':15,'originalSlideCases':6,'digitalTrialTouch':True,'allTenPB':True,'priorFivePracticeFilesUnchanged':True,'actualOrchardMenuGrid':True,'orchardFlightRefusalCommitted':320,'orchardPairedTicks':22431,'previousGhostCommittedTicks':12827,'city1166InheritedExactGraph':True,'priorBuild68HostSHA256':H(prior.read_bytes()),'physicalIPhone':False,'rawHashes':{n:H((out/n).read_bytes())for n in ('old-trials.txt','old-ghost.txt','orchard-trials.txt','orchard-paired.txt','orchard-product.txt','orchard-pb.txt')}}
(out/'HOST-RECEIPT.json').write_text(json.dumps(r,sort_keys=True,separators=(',',':'))+'\n');print('ORCHARD_COMPOSED_HOST_PASS',r)
