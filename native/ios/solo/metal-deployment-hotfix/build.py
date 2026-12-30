"""Actual Apple shader compilation for the exact existing Build40 package."""
import importlib.util,platform,subprocess,sys,tempfile
from pathlib import Path
import compat as c
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[3]
def load(name,p):
    s=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def main():
    owner,source,out=map(lambda s:Path(s).resolve(),sys.argv[1:])
    c.need(platform.system()=='Darwin' and not out.exists() and REPO not in out.parents and owner not in out.parents,'Apple SDK and fresh output')
    head=subprocess.check_output(['git','-C',REPO,'rev-parse','HEAD'],text=True).strip()
    c.need(not subprocess.check_output(['git','-C',REPO,'status','--porcelain','--untracked-files=normal'],text=True).strip(),'clean source')
    c.base(source)
    assembly=load('metal_compat_product_assembly',HERE.parent/'product-integration/assemble.py')
    with tempfile.TemporaryDirectory(prefix='hwy-metal-compat-') as name:
        work=Path(name)
        rows,shader_rows,paths=assembly.asset_and_shaders(owner,work)
        c.need(c.sha(assembly.canonical(rows))==c.RESOURCE and c.sha(assembly.canonical(shader_rows))==c.SHADER,'exact original shader and asset sources')
        c.need(set(paths)==c.LIBS,'complete original shader inventory')
        print('ASHLEY_METAL_COMPAT_SOURCE_PASS libraries=10 originalMetalSHA='+c.SHADER,flush=True)
        libs={}
        for title,sources in sorted(paths.items()):
            airs=[]
            for i,s in enumerate(sources):
                air=work/f'{title}-{i}.air'
                assembly.run('xcrun','--sdk','iphoneos','metal','-std=metal3.0','-mios-version-min=16.0','-fno-fast-math','-c',s,'-o',air)
                c.need(air.is_file() and air.stat().st_size>0,'actual AIR required')
                airs.append(air)
            lib=work/(title+'.metallib')
            assembly.run('xcrun','--sdk','iphoneos','metallib',*airs,'-o',lib)
            libs[title]=lib.read_bytes()
            c.verify_metal(libs[title])
        c.repack(source,libs,out,head)
if __name__=='__main__':main()
