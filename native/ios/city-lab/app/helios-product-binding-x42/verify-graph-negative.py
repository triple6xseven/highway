"""Reject mismatched transferred graph before any compiler launch."""
from pathlib import Path
import importlib.util,json,shutil,sys,tempfile
q=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('join',q/'join-binding-graph.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
source=Path(sys.argv[1]).resolve();receipt=module.load(source/'BindingGraph.v1.json');old=module.old_manifest()
module.verify(source,receipt,old)
with tempfile.TemporaryDirectory(prefix='x42-binding-negative-') as name:
    temp=Path(name)/'graph';shutil.copytree(source,temp)
    def reject(label,work):
        try:work()
        except ValueError:print('X42_GRAPH_NEGATIVE_PASS',label)
        else:raise SystemExit('X42_GRAPH_NEGATIVE_FAIL '+label)
    candidate=temp/'candidate';owner=candidate/'CityModeStageController.swift'
    original=owner.read_bytes();owner.write_bytes(original+b'\n')
    reject('changed candidate controller',lambda:module.verify(temp,receipt,old))
    owner.write_bytes(original)
    extra=candidate/'DuplicateCityModeStageController.swift';extra.write_bytes(original)
    reject('extra competing owner',lambda:module.verify(temp,receipt,old));extra.unlink()
    binder=candidate/'CityHeliosProductBindingX42.swift';original=binder.read_bytes();binder.unlink()
    reject('missing binder',lambda:module.verify(temp,receipt,old));binder.write_bytes(original)
    wrong=json.loads(json.dumps(receipt));wrong['diagnostic_flags'].remove(module.NEW_FLAG)
    reject('changed explicit feature flag',lambda:module.verify(temp,wrong,old))
    oldOwner=temp/'baseline/CityModeStageController.swift';original=oldOwner.read_bytes()
    oldOwner.write_bytes(original+b'\n')
    reject('changed released baseline',lambda:module.verify(temp,receipt,old))
