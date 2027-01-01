#!/usr/bin/env python3
"""Actual GL inputs plus deliberate comparator mutations, no fake Apple receipt."""
from pathlib import Path
import json
from audit import plane,check_local,diff
D=Path(__file__).parent
m=json.load(open(D/'inputs/compact.json'));r=json.load(open(D/'gl-reference/gl-receipt.json'));records={(x['key'],x['fmt'],x['mode']):x for x in r['records']}
samples={x['key']:x for x in m['samples']};s=samples['control-136']
def source(fmt,mode):return plane(D/'gl-reference',s,fmt,mode,records,True)
def find_bad(mode,which):
 def get(fmt,k):
  a=source(fmt,k)
  if fmt!='srgb' or k!=mode:return a
  c,z,meta=a
  if which=='prefix':return source(fmt,'baseA')
  if which=='color':
   bad=bytearray(c);bad[0]^=1;return bytes(bad),z,meta
  if which=='depth':
   bad=bytearray(z);bad[0]^=1;return c,bytes(bad),meta
  if which=='near':
   bad=bytearray(c);p=s['marker']['left']*4;bad[p]^=1;return bytes(bad),z,meta
  raise AssertionError(which)
 return get
mutants=[('baseB','color'),('wrongDepth','depth'),('ordered','near'),('prefix64','prefix')]
for mode,which in mutants:
 try:check_local(s,find_bad(mode,which),True)
 except AssertionError:pass
 else:raise AssertionError('mutant accepted: '+mode)
d=diff(source('srgb','baseA'),source('srgb','prefix64'))
assert not d['exact'] and d['colorDifferencePixels']==68 and d['depthBitDifferencePixels']==68
assert diff(source('srgb','baseA'),source('srgb','baseB'))['exact']
print('SHOAL_RAW_COMPARATOR_SELFTEST_PASS actualOriginalGLInputs=true mutationsDenied=4 exactVsDifferenceSeparately=true Apple=false')
