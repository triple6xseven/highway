"""One existing Native Lab application adapter, now populated City + original
Eco drawable policy. Copies no installed app, UI controls or physics clock."""
import hashlib,sys,subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
APP=LAB/'app'
OLD=APP/'advanced-preview-adapter-x33'
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('exact X33 app seam drift: '+a[:120])
    return s.replace(a,b)
def main():
    if len(sys.argv)!=2:raise ValueError('new disposable output directory')
    out=Path(sys.argv[1])
    subprocess.run([sys.executable,str(OLD/'make-preview-app-overlays.py'),str(out)],check=True)
    adapter=out/'CityPracticeStageAdapter.swift'
    if hashlib.sha256(adapter.read_bytes()).hexdigest()!='6dc9574979eebf60be55a6f91e151c543b2189cd5f2fff176bf183a12e9dd9ca':raise ValueError('X33 adapter drift')
    s=adapter.read_text()
    s=replace(s,'baseURL:baseURL,sidecarURL:sidecarURL,width:layout.extent.width,height:layout.extent.height,drawableLayer:surface.metalLayer,',
      'baseURL:baseURL,sidecarURL:sidecarURL,width:layout.extent.width,height:layout.extent.height,drawableLayer:surface.metalLayer,\n                    populationAssets:preview.populationAssets,populationLibraries:preview.populationLibraries,')
    adapter.write_text(s)
    r=OLD/'CityX33PreviewResources.swift'
    if hashlib.sha256(r.read_bytes()).hexdigest()!='88baf7f04be27a97215e37503d1416d77b343f9bb272a814bbf47137d02ff3a7':raise ValueError('X33 resource source drift')
    s=r.read_text()
    s=replace(s,'    let terrain,traffic,street,player,sky:MTLLibrary','    let terrain,traffic,street,player,sky:MTLLibrary\n    let populationAssets:CityX34PopulationAssets\n    let populationLibraries:CityX34PopulationLibraries')
    s=replace(s,'terrain:library("Terrain"),traffic:library("Traffic"),street:library("Street"),player:library("Player"),sky:library("Sky"))',
      '''terrain:library("Terrain"),traffic:library("Traffic"),street:library("Street"),player:library("Player"),sky:library("Sky"),
            populationAssets:CityX34PopulationAssets.locate(bundle:bundle,legacy:stage.stageAssets),
            populationLibraries:CityX34PopulationLibraries.locate(bundle:bundle,device:device))''')
    (out/r.name).write_text(s)
    subprocess.run([sys.executable,str(APP/'source-eco-resolution-x34/make-surface-overlay.py'),str(out/'CityPracticeSurface.swift')],check=True)
    for f in (adapter,out/r.name):print(f.name,hashlib.sha256(f.read_bytes()).hexdigest())
if __name__=='__main__':main()
