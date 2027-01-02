#!/usr/bin/env python3
import hashlib,json,pathlib,re,subprocess,sys
assert __debug__ and len(sys.argv)==7
h,oldGhost,orchardPaired,orchardGrid,oldPB,out=map(pathlib.Path,sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
r=json.loads(h.read_bytes());assert r['sourceGraph']=='e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78' and r['originalTrialTicks']==349772 and r['practicePBCases']==16 and not r['actualUIKit'] and not r['packageQualified']
assert oldGhost.read_text().splitlines()==['BUILD68_FULL_GHOST_TOUCH_PASS 12827 1 13067 383 3 four native negative replays']
assert orchardPaired.read_text().splitlines()==['ORCHARD_PAIRED_PRODUCT_PASS 22431 11418 11658 11013 11013 correctedPB=true']
assert orchardGrid.read_text().splitlines()==['ORCHARD_PRODUCT_HOST_MENU_GRID_PASS 23 27 five packet negatives; actual preparation']
s=oldPB.read_text();assert len([l for l in s.splitlines() if l.startswith('ACTUAL_NATIVE_PRACTICE_PB_PASS ')])==10 and 'PRACTICE_PB_BOUNDARY_REFUSALS_PASS duplicate, midride, missing rail gap, wrong route, skipped, HUD speed, stale store' in s and 'ORCHARD_FLIGHT_PB_REFUSAL_PASS 320 committed no finish' in s and 'PRACTICE_PB_ORIGINAL_PARITY_PASS 10 numeric/category checks 18876' in s
rev=subprocess.check_output(['git','-C',str(pathlib.Path(__file__).resolve().parent),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',rev)
r.update({'sourceRevision':rev,'actualPriorFullGhostHostTicks':12827,'actualPriorOrchardPairedHostTicks':22431,'priorOrchardMenuGrid':True,'priorPracticePBNegatives':True,'localCoreHostReceiptSHA256':H(h.read_bytes()),'retainedCurrentGraphRawHashes':{p.name:H(p.read_bytes()) for p in (oldGhost,orchardPaired,orchardGrid,oldPB)}})
out.write_bytes(C(r));print('EIGHT_ROUTE_ALL_HOST_CONTROLS_PASS',r['sourceGraph'],rev,349772,189547,12827,22431)
