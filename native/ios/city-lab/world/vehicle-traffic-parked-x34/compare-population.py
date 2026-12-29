"""Independent original population-owner cross-check, not native GPU proof."""
import json,struct,hashlib,sys
from pathlib import Path
if not __debug__:raise RuntimeError('qualification requires assertions')
assert len(sys.argv)==3,'independent X34 population witness, final parked source witness'
def sealed(path,want):
 b=Path(path).read_bytes();assert hashlib.sha256(b).hexdigest()==want;return json.loads(b)
D=sealed(sys.argv[1],'250e873d1e493b7291a8199239247b5bf3897fcbbb5d181244f79a1472cd7ef2')
C=sealed(sys.argv[2],'0e423276cc219e2c0ce69660b169c060e0b772244326c93187ae7b41aee09964')
rows=[r for r in C['cases'] if r['label']=='chase'];n=0;groups=0
assert len(rows)==len(D['rows'])==3080 and D['pin']==C['pin'] and D['tree']==C['tree'] and D['originalSHA']==C['rawSHA'] and D['advancedSHA']==C['advancedSHA']
for p,q in zip(D['rows'],rows):
 assert (p['trace'],p['tick'],p['warp'],p['phase'],p['actionIndex'],p['trafficClock'],p['parkedHidden'])==(q['trace'],q['tick'],q['warp'],q['phase'],q['actionIndex'],q['clock'],q['hidden'])
 for k in range(4):
  pgroup=p['instances'].get('parked.'+str(k),{'ids':[],'matrixSHA256':hashlib.sha256(b'').hexdigest()});qgroup=q['batches'][k]
  assert pgroup['ids']==[r['id'] for r in qgroup],(p['trace'],p['tick'],k,pgroup['ids'],[r['id'] for r in qgroup])
  a=[x for r in qgroup for x in r['words']]; assert pgroup['matrixSHA256']==hashlib.sha256(struct.pack('<%dI'%len(a),*a)).hexdigest();n+=len(qgroup);groups+=bool(qgroup)
assert n==2701 and groups==1903
print('X34 independent actual source population matrix prefix witnesses matched',len(rows),n,groups)
