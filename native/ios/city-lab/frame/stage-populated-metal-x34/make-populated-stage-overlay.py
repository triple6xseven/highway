"""One real private Stage owner, exact X33 flight plus populated assets.
No new app/session/command queue; all new uploads use the same Stage flight.
"""
import hashlib,sys,subprocess,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
OLD=LAB/'app/advanced-stage-flight-x33/make-stage-overlay.py'
PIN='eaa040b83a096595ab5278eb92504371cf828f4e0a926cf36e2f246b7d6d8d60'
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('exact X33 Stage seam drift: '+a[:120])
    return s.replace(a,b)
def main():
    if len(sys.argv)!=2:raise ValueError('fresh disposable Swift output required')
    d=Path(sys.argv[1])
    if d.exists():raise ValueError('refuse overwrite')
    with tempfile.TemporaryDirectory(prefix='x34-stage-overlay-') as name:
        old=Path(name)/'CityPracticeStage.swift'
        subprocess.run([sys.executable,str(OLD),str(old)],check=True)
        b=old.read_bytes()
        if hashlib.sha256(b).hexdigest()!=PIN:raise ValueError('X33 Stage overlay source drift')
    s=b.decode()
    s=replace(s,'        let counts:CityX33SharedPassCounts','        let counts:CityX34SharedPassCounts')
    s=replace(s,'             baseURL:URL,sidecarURL:URL,width:Int,height:Int,drawableLayer:CAMetalLayer?=nil,',
      '             baseURL:URL,sidecarURL:URL,width:Int,height:Int,drawableLayer:CAMetalLayer?=nil,\n             populationAssets:CityX34PopulationAssets,populationLibraries:CityX34PopulationLibraries,')
    old='''                sky=try CityAdvancedSkyMetal(device:device,library:skyLibrary,terrain:resources.terrain,geometry:skyGeometry,uploadCommand:upload)
                gpu=try CityStageAdvancedMetalResources(queue:queue,terrainLibrary:terrainLibrary,trafficLibrary:trafficLibrary,
                              streetLibrary:streetLibrary,resources:resources,player:player,sky:sky,order:order)'''
    new='''                guard let physical=recoveryResources else{throw CityStageError.unavailableOwner}
                // One Stage-owned upload, including original terrain texture
                // mipmaps. Reuse typed rough/tide and the advert atlas; no cold
                // second queue/wait or texture copies for sky/buildings.
                let terrainOwner=try CityTerrainContextMetal(queue:queue,library:terrainLibrary,mesh:resources.terrain,uploadCommand:upload)
                let streetOwner=try CityStreetDrawMetal(device:device,library:streetLibrary,mesh:resources.street,atlas:resources.adverts)
                let shared=try terrainOwner.materialTextures()
                sky=try CityAdvancedSkyMetal(device:device,library:skyLibrary,terrain:resources.terrain,geometry:skyGeometry,
                            uploadCommand:upload,sharedTextures:shared)
                let population=try CityX34PopulationMetalResources(device:device,assets:populationAssets,libraries:populationLibraries,
                    session:session,registry:physical.registry,physicalArchive:physical.archive,terrainTextures:shared,
                    adverts:streetOwner.sharedAdvertMetal,upload:upload,materialOwner:source.material,first:initial)
                gpu=try CityStageAdvancedMetalResources(queue:queue,terrainLibrary:terrainLibrary,trafficLibrary:trafficLibrary,
                              streetLibrary:streetLibrary,resources:resources,player:player,sky:sky,order:order,
                              terrainOwner:terrainOwner,streetOwner:streetOwner,population:population)'''
    s=replace(s,old,new)
    d.write_text(s);print(d.name,hashlib.sha256(d.read_bytes()).hexdigest())
if __name__=='__main__':main()
