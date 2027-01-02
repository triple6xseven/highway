#!/usr/bin/env python3
"""Materialize exactly three existing native visual leaves, never mutate an input checkout."""
import argparse, ast, hashlib, json, shutil, subprocess, tempfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
MAN=json.loads((HERE/'VISUAL-OVERLAY-MANIFEST.json').read_text())
H=lambda b:hashlib.sha256(b).hexdigest()
NAMES=('SoloHighwayRoute.swift','SoloHighwaySceneryPlan.swift','SoloHighwayLifePlan.swift')
ROOT='native/ios/solo/highway/'

def checked(p,pin):
    if not p.is_file() or p.is_symlink(): raise ValueError(f'not a regular input: {p.name}')
    b=p.read_bytes()
    if H(b)!=pin: raise ValueError(f'input digest {p.name}')
    return b

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('repo',type=Path);ap.add_argument('output',type=Path)
    ap.add_argument('--selected',type=Path,help='optional flattened exact selected leaves');ap.add_argument('--academy-overlay',type=Path,help='optional already materialized prior physical owner directory')
    a=ap.parse_args();repo=a.repo.resolve();out=a.output.resolve()
    if out.exists() or out==repo or repo in out.parents: raise ValueError('fresh output outside input repository required')
    if bool(a.selected)!=bool(a.academy_overlay): raise ValueError('selected and academy-overlay must be paired')
    if a.selected:
        a.selected=a.selected.resolve();a.academy_overlay=a.academy_overlay.resolve()
        if a.selected in out.parents or a.academy_overlay in out.parents: raise ValueError('output inside input')
    base=MAN['pinnedBaseFiles'];before={k:checked(repo/k,v) for k,v in base.items()}
    patch=checked(HERE/'visual-leaves.patch',MAN['patchSHA256'])
    checked(HERE/'SwitchbackVisualChecks.swift',MAN['checksSHA256']);checked(HERE/'VISUAL-SOURCE-MANIFEST.json',MAN['sourceManifest'])
    headers=[l.split('\t',1)[0].split(' ',1)[1] for l in patch.decode().splitlines() if l.startswith(('--- ','+++ '))]
    if headers!=[n for n in NAMES for _ in range(2)]: raise ValueError('patch scope')
    source={n:checked(a.selected/n,base[ROOT+n]) if a.selected else before[ROOT+n] for n in NAMES}
    if a.academy_overlay:
        academy=checked(a.academy_overlay/'Academy.swift',MAN['hostSupportAcademySHA256'])
    else:
        # The already-qualified #84 recipe is immutable and is the sole owner
        # of this heading implementation. Read its literal, do not execute or
        # re-author it. The direct host subset needs no unrelated city graph.
        original=before['native/ios/solo/events/Academy.swift'].decode()
        recipe=ast.parse(before['native/ios/solo/academy-switchback-source/materialize.py'].decode())
        assignment=[n for n in recipe.body if isinstance(n,ast.Assign) and len(n.targets)==1 and isinstance(n.targets[0],ast.Name) and n.targets[0].id=='newAcademy']
        if len(assignment)!=1: raise ValueError('prior owner recipe')
        expr=assignment[0].value
        if not isinstance(expr,ast.BinOp) or not isinstance(expr.left,ast.BinOp) or not isinstance(expr.left.right,ast.Constant) or not isinstance(expr.left.right.value,str): raise ValueError('prior owner recipe shape')
        literal=expr.left.right.value;anchor='    static func curvature'
        if original.count(anchor)!=1: raise ValueError('prior owner insertion anchor')
        i=original.index(anchor);academy=(original[:i]+literal+original[i:]).encode()
        if H(academy)!=MAN['hostSupportAcademySHA256']: raise ValueError('prior owner heading output')
    out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.switchback-visual-',dir=out.parent) as tmp:
        work=Path(tmp)/'overlay';work.mkdir()
        for n,b in source.items(): (work/n).write_bytes(b)
        subprocess.run(['patch','--batch','--forward','--fuzz=0','-p0'],input=patch,cwd=work,check=True)
        if {p.name for p in work.iterdir()}!=set(NAMES): raise ValueError('output scope')
        result={n:H((work/n).read_bytes())for n in NAMES}
        if result!=MAN['outputLeaves']: raise ValueError('output digest mismatch')
        for k,b in before.items():
            if checked(repo/k,base[k])!=b: raise ValueError('input changed')
        if a.selected:
            for n,b in source.items():
                if checked(a.selected/n,base[ROOT+n])!=b: raise ValueError('selected input changed')
        # Support is not a fourth output leaf: it is exact prior owner bytes,
        # isolated under host-support, never added to selected product graph.
        (work/'host-support').mkdir();(work/'host-support'/'Academy.swift').write_bytes(academy)
        receipt={'schema':MAN['schema'],'baseRevision':MAN['baseRevision'],'input':'selected' if a.selected else 'exact repository leaves','sourcePins':{n:H(source[n])for n in NAMES},'outputLeaves':result,'priorOwnerAcademySHA256':H(academy),'productActivation':False,'integratedRenderer':False}
        (work/'visual-materialization.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
        work.rename(out)
    print('ACADEMY_VISUAL_SHARED_LEAVES_MATERIALIZED',json.dumps(result,sort_keys=True),'productActivation=false')

if __name__=='__main__':main()
