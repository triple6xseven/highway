#!/usr/bin/env python3
"""Source-roster regression for missing X41VisualError in run 53086909809."""
import importlib.util, json, sys, tempfile
from pathlib import Path
here = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('dry_runner', here/'run-apple.py')
run = importlib.util.module_from_spec(spec)
spec.loader.exec_module(run)
owner = Path(sys.argv[1])
plan = json.loads((here/'ApplePlan.json').read_bytes())
rows = plan['selectedSwift'].copy()
assert plan['sourceSHA'] == run.sha(run.canonical(rows))
assert len(rows) == 225 and rows.pop(run.X41_REL.name) == run.X41_SHA
assert run.sha(run.canonical(rows)) == 'b3177666365e1d65493ae92d059bc793b67005a4e6977f3d394a1257657e21c8'
selected = [Path(name) for name in rows]
good = run.x41_owner_path(owner, selected)
assert 'enum X41VisualError:' in good.read_text()
def refuses(root, sources):
    try:
        run.x41_owner_path(root, sources)
    except (AssertionError, ValueError):
        return
    raise AssertionError('accepted invalid X41 dependency')
refuses(owner, selected+[good])
with tempfile.TemporaryDirectory() as temp:
    bad = Path(temp)
    refuses(bad, selected)
    p = bad/run.X41_REL
    p.parent.mkdir(parents=True)
    p.write_bytes(good.read_bytes()+b'\n')
    refuses(bad, selected)
print('DRY134_X41_ROSTER_PASS 224 original leaves unchanged, 1 exact host owner added, 3 negatives; no Apple execution')
