"""Tag the actual failed support sampler without changing accepted force steps.
The original telemetry owner filters non-finite unavailable coordinates.
"""
from pathlib import Path
import hashlib,sys
def sha(x):return hashlib.sha256(x).hexdigest()
def one(s,a,b):
    if s.count(a)!=1:raise ValueError('unexpected source anchor '+a[:50])
    return s.replace(a,b)
def apply(src,out):
    if out.exists() or sha(src.read_bytes())!='ef7d51788acf0675a28dd5700643ee1ae923b8eb006b9d26181c702307858153':raise ValueError('requires exact Build58/59 Tidal session; new output only')
    s=src.read_text()
    s=one(s,'    private static func ground(_ field:', '''    private enum GroundSite:String{
        case center,crestAhead,crestBehind,arrival,afterObstacle,frontLeft,frontRight,rearLeft,rearRight
    }
    private struct MissingSupport:Error {let site:GroundSite,x,z,heightInput:Double}
    private static func ground(_ field:''')
    s=one(s,'_ z:Double,_ altitude:Double)throws->','_ z:Double,_ altitude:Double,_ site:GroundSite?=nil)throws->')
    s=one(s,'guard let q=field.contact(x:x,z:z),q.normal.y>0.001 else{throw Failure.missingGround}', '''guard let q=field.contact(x:x,z:z),q.normal.y>0.001 else{
            if let site{throw MissingSupport(site:site,x:x,z:z,heightInput:altitude)}
            throw Failure.missingGround
        }''')
    s=one(s,'a:Double,field:TidalWorldSurface,obstacles:TidalObstacleField)throws->WheelSet','a:Double,field:TidalWorldSurface,obstacles:TidalObstacleField,driving:Bool=false)throws->WheelSet')
    s=one(s,'let g=try ground(field,obstacles,wx,wz,y)','let g=try ground(field,obstacles,wx,wz,y,driving ? (i==0 ? .frontLeft:i==1 ? .frontRight:i==2 ? .rearLeft:.rearRight):nil)')
    a='    func advance(_ command:PassAssistCommand,lease token:Lease)throws->Snapshot{'
    s=one(s,a,a+'''
        do{return try advanceChecked(command,lease:token)}
        catch let missing as MissingSupport {
            // Unavailable fields are omitted by the existing finite-only JSON exporter.
            noteRefusal("ground."+missing.site.rawValue,x:missing.x,z:missing.z,y:missing.heightInput,
                        supportY:.nan,azimuth:.nan,speed:.nan)
            throw Failure.missingGround
        }
    }
    private func advanceChecked(_ command:PassAssistCommand,lease token:Lease)throws->Snapshot{''')
    for args,site in [('old.x,old.z,old.y','center'),('old.x+dx,old.z+dz,old.y','crestAhead'),('old.x-dx,old.z-dz,old.y','crestBehind'),('x,z,old.y','arrival'),('x,z,selected.y','afterObstacle')]:
        s=one(s,'Self.ground(field,obstacles,'+args+')','Self.ground(field,obstacles,'+args+',.'+site+')')
    s=one(s,'Self.wheelSamples(x:x,z:z,y:y,a:moved.azimuth,field:field,obstacles:obstacles)','Self.wheelSamples(x:x,z:z,y:y,a:moved.azimuth,field:field,obstacles:obstacles,driving:true)')
    out.write_text(s)
if __name__=='__main__':apply(*map(Path,sys.argv[1:]))
