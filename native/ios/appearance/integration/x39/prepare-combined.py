#!/usr/bin/env python3
"""Materialize the pinned X44 owner graph in disposable output, never the app.
Requires the pinned checkout and Git objects listed in README, Swift for the
two original generator captures. No network, project edit, signing or IPA.
"""
import argparse, importlib.util, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
sys.dont_write_bytecode = True
X44 = "c2400efa5cdf94075fe21b2c36635b503bda8bf2"
ASH = "57c57ab3fd3b55f94b47ab5e1af6a4a4807943fa"
COMBINED = "6ac9be53388984e113130708e1f1633350245c92c011eba43b79ec4feef9ef55"

def need(b, msg):
    if not b: raise ValueError(msg)

def git(x, *args):
    return subprocess.check_output(["git", "-C", str(x), *args], text=True).strip()

def module(file, name):
    s = importlib.util.spec_from_file_location(name, file)
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m

def write(path, obj):
    path.write_text(json.dumps(obj, sort_keys=True, indent=2) + "\n")

def prepare(x, out):
    need(git(x, "rev-parse", "HEAD") == X44, "unexpected X44 revision")
    need(not git(x, "status", "--porcelain", "--untracked-files=normal"), "X44 checkout not clean")
    need(git(x, "rev-parse", "--verify", ASH+"^{commit}") == ASH, "missing original Ashley pin")
    need(not out.exists() and x not in out.parents and not out.is_symlink(), "new output outside checkout required")
    lab = x / "native/ios/city-lab"
    a = lab / "app"
    m41 = module(a/"x41-product-graph/join-product-graph.py", "x41")
    bind = module(a/"helios-product-binding-x42/join-binding-graph.py", "x42")
    phys = module(a/"helios-product-physical-x43/join-physical-graph.py", "x43physical")
    render = module(a/"helios-product-render-bridge-x43/join-render-graph.py", "x43render")
    joined = module(a/"helios-product-joined-x44/join-graph.py", "x44joined")
    appearance = module(a/"helios-product-appearance-x44/join-appearance.py", "x44appearance")
    final = module(a/"helios-product-appearance-x44/join-with-material.py", "x44combined")
    with tempfile.TemporaryDirectory(prefix="ashley-x44-graph-") as tmp:
        tmp = Path(tmp)
        v41, v42, phy, ren, mix, look, mat, result = [tmp/s for s in ("v41","v42","phys","render","join","look","mat","result")]
        v41.mkdir()
        receipt = bind.old_manifest()
        # Recover inputs directly from the canonical generators retained in
        # exact X44. No second source list. This does not re-prove the Git
        # product ancestry: byte-matched input/flag receipts are the boundary.
        need(m41.capture(x, m41.BASE_GATE, v41/"baseline") == receipt["baseline"], "X35 capture drift")
        need(m41.capture(x, m41.CANDIDATE_GATE, v41/"candidate", (m41.CONTACT_HALO,)) == receipt["candidate"], "X41 capture drift")
        shutil.copytree(v41/"baseline", v41/"union-preserved")
        write(v41/"GraphManifest.v1.json", receipt)
        b = bind.generate(v41,v42,receipt)
        write(v42/"BindingGraph.v1.json", b); bind.verify(v42,b,receipt)
        old, base = phys.prior()
        p = phys.generate(v42,phy,old,base); write(phy/"PhysicalGraph.v1.json",p); phys.verify(phy,p,old,base)
        oldr,baser = render.original()
        r = render.generate(v42,ren,oldr,baser); write(ren/"RenderGraph.v1.json",r); render.verify(ren,r,oldr,baser)
        jp,jr,jold,jbase,rbase = joined.originals()
        j = joined.generate(phy,ren,mix,jp,jr,jold,jbase,rbase)
        write(mix/"JoinedGraph.v1.json",j); joined.verify(mix,j,jp,jr,jbase)
        ap = appearance.generate(mix,look,x);write(look/"AppearanceGraph.v1.json",ap); appearance.verify(look,ap)
        subprocess.run([sys.executable, "-B", lab/"frame/helios-product-material-x44/prepare-product.py", "--joined", mix, mat],check=True)
        f = final.merge(mix,look,mat,result); write(result/"CombinedGraph.v1.json",f); final.verify(result,f)
        need(appearance.sha(appearance.canonical(f)) == COMBINED, "combined receipt drift")
        need(not git(x,"status","--porcelain","--untracked-files=normal"), "owner checkout changed")
        shutil.copytree(result, out)
        print(f"ASHLEY_X44_SOURCE_PASS candidate={len(f['candidate'])} baseline={len(base['files'])} receipt={COMBINED} runtime=false")

if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("x44",type=Path);p.add_argument("output",type=Path)
    args=p.parse_args()
    prepare(args.x44.resolve(),args.output.resolve())
