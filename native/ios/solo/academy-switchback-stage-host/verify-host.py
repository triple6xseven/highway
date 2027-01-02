#!/usr/bin/env python3
import json,hashlib,sys
from pathlib import Path
here=Path(__file__).resolve().parent;out=Path(sys.argv[1]);stage=Path(sys.argv[2]);M=json.loads((here/'GRAPH.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest()
text=(out/'actual-host-results.txt').read_text();rows=[x.split()for x in text.splitlines()if x.startswith('actual Arrows lesson ')]
assert len(rows)==8 and [int(r[3])for r in rows]==list(range(8))
ticks=[54,83,121,164,184,83,12470,74]
for row,n in zip(rows,ticks):assert int(row[5])==n and row[6:]==['progress','1.0','completed','true','failed','false','hits','0']
assert 'Restricted ZXC Sport touch binding: 8 host scenario groups' in text
assert 'Native stage coordinator: 8 deterministic groups' in text
assert 'ACADEMY_ACTUAL_HOST: 8/8 touch-pass mask=255 compared=13573 no UIKit/GPU/product admission' in text
receipt={'selectedGraph':M['candidate'],'actualHost':True,'actualSharedArrowControls':True,'oneHostStageEightLessons':True,'actualCompletedLessons':8,'actualCompletedTicks':ticks,'actualComparedPhysicalFrames':13573,'actualLocalCompletedMask':255,'actualFreshNextAndRetry':True,'actualExistingZxcBindingRegressionGroups':8,'actualExistingStageCoordinatorRegressionGroups':8,'inactiveActualMenuChoices':8,'hostOnly':True,'oldSixRouteFullRegressionNotAssertedByThisJob':True,'actualUIKit':False,'actualGPU':False,'actualAppStageIntegration':False,'productActivation':False,'transcript':H(text.encode())}
(out/'HOST-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,separators=(',',':'))+'\n')
print('ACTUAL_ACADEMY_STAGE_HOST_PROOF_PASS',receipt)
