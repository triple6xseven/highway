#!/usr/bin/env python3
"""Regenerate the actual original Three lists/cache and reject real mutants."""
from pathlib import Path
import hashlib
import json
import os
import subprocess
import sys
import tempfile

HERE=Path(__file__).resolve().parent
EXPECTED=json.loads((HERE/'ExpectedRenderSource.json').read_bytes())
ORDER=HERE/'generate-render-source.mjs'
GLOW=HERE/'verify-glow-cache.mjs'


def build(script, a, b, out, seal):
    subprocess.run(['node',script,a,b,out],check=True)
    data=out.read_bytes()
    if [len(data),hashlib.sha256(data).hexdigest()] != [seal['bytes'],seal['sha256']]:
        raise ValueError('original source receipt mismatch '+out.name)
    return data


def main():
    if len(sys.argv)!=4:
        raise ValueError('provide exact oracle-recover.json advanced-source.json oracle-street.json')
    recover,advanced,street=[Path(p).absolute() for p in sys.argv[1:]]
    with tempfile.TemporaryDirectory() as work:
        work=Path(work)
        a=build(ORDER,recover,advanced,work/'order.json',EXPECTED['orderWitness'])
        b=build(ORDER,recover,advanced,work/'again.json',EXPECTED['orderWitness'])
        if a!=b: raise ValueError('original render list nondeterministic')
        g=build(GLOW,street,advanced,work/'cache.json',EXPECTED['glowCacheWitness'])
        g2=build(GLOW,street,advanced,work/'cache-again.json',EXPECTED['glowCacheWitness'])
        if g!=g2: raise ValueError('original glow cache nondeterministic')
        print('CITY_X33_SOURCE_REPEAT_EXACT',len(a),len(g),flush=True)
        for tag, script, args, old, new, marker in [
            ('fixedTransparent',ORDER,[recover,advanced],
             'renderList.finish();renderList.sort(null,null)',
             'renderList.finish();renderList.sort(null,(a,b)=>a.object===glow&&b.object===optic?-1:a.object===optic&&b.object===glow?1:0)',
             'actual source transparent sort'),
            ('earlySky',ORDER,[recover,advanced],
             'renderList.finish();renderList.sort(null,null)',
             'renderList.finish();renderList.sort((a,b)=>a.object===sky?-1:b.object===sky?1:a.renderOrder-b.renderOrder,null)',
             'actual player depth-first opaque order'),
            ('recomputeGlowSphere',GLOW,[street,advanced],
             'list.init();project(',
             'glow.geometry.computeBoundingSphere();list.init();project(',
             'actual original cached glow sort sphere changed'),
        ]:
            text=script.read_text()
            if text.count(old)!=1: raise ValueError('mutant target drift '+tag)
            fd,name=tempfile.mkstemp(prefix='.x33-mutant-',suffix='.mjs',dir=HERE)
            try:
                with os.fdopen(fd,'w') as f:f.write(text.replace(old,new))
                bad=work/(tag+'.json')
                r=subprocess.run(['node',name,*args,bad],capture_output=True,text=True)
            finally:Path(name).unlink()
            # Require the intended semantic source assertion, not a syntax,
            # dependency, source-identity or fixture path failure.
            if r.returncode==0 or marker not in r.stderr or bad.exists():
                raise ValueError('wrong source mutant failure '+tag+' '+r.stdout+r.stderr)
            print('CITY_X33_SOURCE_MUTANT_RED',tag,marker,flush=True)

if __name__=='__main__':main()
