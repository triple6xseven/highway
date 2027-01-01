#!/usr/bin/env python3
"""Exercise strict comparison using the genuine prior failed raw planes.
No fabricated eight-command receipt and no successful Metal qualification.
"""
from pathlib import Path
import hashlib,importlib.util,sys,zipfile
D=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('verifier',D/'verify-diagnostic.py');v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
p=Path(sys.argv[1]);assert hashlib.sha256(p.read_bytes()).hexdigest()=='b1d3d7aaf4394d00b2032d038ed815c5560d5d55c6f86cecc7c764c15cc97c83'
with zipfile.ZipFile(p) as z:
 a,b=(z.read('mismatch-'+n+'-60.bgra') for n in ('old','new'));za,zb=(z.read('mismatch-'+n+'-60.depth') for n in ('old','new'))
 assert za==zb
 # Synthetic identical source metadata strictly to exercise comparator only;
 # it is NOT an Apple source receipt and cannot qualify an actual capture.
 sameSource=b'comparator-only-equal-source';meta=b'comparator-only';counts={'drawCounts':[1]}
 old=(a,za,sameSource,meta,counts);new=(b,zb,sameSource,meta,counts)
 r=v.compare_pair('A1','B1',60,old,new);assert not r['strictExact'] and r['colorPixelsChanged']==4 and r['alphaPixelsChanged']==0 and r['depthWordsChanged']==0 and r['maxRGBLSB']==2
 assert v.compare_pair('A1','A2',60,old,old)['strictExact']
 changedAlpha=bytearray(a);changedAlpha[3]^=1;assert not v.compare_pair('A1','A2',60,old,(bytes(changedAlpha),za,sameSource,meta,counts))['strictExact']
 changedDepth=bytearray(za);changedDepth[0]^=1;assert not v.compare_pair('A1','A2',60,old,(a,bytes(changedDepth),sameSource,meta,counts))['strictExact']
 assert not v.compare_pair('A1','A2',60,old,(a,za,sameSource+b'!',meta,counts))['strictExact']
 assert not v.compare_pair('A1','A2',60,old,(a,za,sameSource,meta,{'drawCounts':[2]}))['strictExact']
 print('CITY152_TICK60_STRICT_COMPARATOR_NEGATIVES_PASS actualPriorChanged4=true selfExact=true alphaDepthSourceCountsReject=true noNewGPU=true')
