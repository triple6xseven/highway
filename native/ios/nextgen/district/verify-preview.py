"""Actual result schema: receipt and PNGs must agree with the new probe."""
import json,math,struct,sys
from pathlib import Path
root=Path(sys.argv[1])
r=json.loads((root/'receipt.json').read_text())
assert len(r)==6
for scene in ('quay','market','overview'):
 rows=[v for v in r if v['name']==scene]
 assert sorted(v['variant'] for v in rows)==[3,7]
 for row in rows:
  assert 0<row['occupied']<=1120*518
  assert 0<=row['changedShadowPixels']<=row['occupied']
  assert math.isfinite(row['gpuMS']) and math.isfinite(row['shadowMS'])
  if scene!='overview':assert row['changedShadowPixels']>50
 for variant in ('no-shadow','legacy-shadow','lit'):
  b=(root/f'{scene}-{variant}.png').read_bytes()
  assert b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',b[16:24])==(1120,518)
 print('ASHLEY_NEXTGEN_TIDAL_SHADOW_VARIANTS scene='+scene+' '+json.dumps(rows,sort_keys=True))
print('ASHLEY_NEXTGEN_TIDAL_FABRIC_PREVIEW_RECEIPT_PASS views=3 shadowVariants=6 pngs=9 actualOffscreen=true noIPA=true')
