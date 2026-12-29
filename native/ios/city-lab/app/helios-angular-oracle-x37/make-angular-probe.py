"""Generate disposable Swift diagnostic observations on exact X36 overlays."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
tmp=Path(sys.argv[1])
s=(q/'../../world/vehicle-tyres/CityVehicleTyres.swift').read_bytes()
assert sha256(s).hexdigest()=='e3da55992e9857dded030996afea46e9adefd6041dd2437d5306e1aa02d35e27'
s=s.decode()
candidate=len(sys.argv)==3 and sys.argv[2]=='--candidate'
if candidate:
    s=(tmp/'CityVehicleTyres.swift').read_text()
    assert s.count('Node24RelaxationExp.evaluate(exponent)')==1
def change(s,a,b):
    assert s.count(a)==1,a
    return s.replace(a,b)
for a,b in [
 ('        var response=0.0,recovery=1.0','        AngularProbe.emit(front ? "F.input":"R.input",u,v,load,rest,skew,loadFactor,wheel,scale,spinning,alpha,q.frontLoad,q.rearLoad)'),
 ('            response=(alpha*stored>0 ? stored:0)*(1-k)+k*alpha',
  '            AngularProbe.emit(front ? "F.flex":"R.flex",length,'+
  ('exponent,relaxation' if candidate else '-dt*max(11,abs(u))/length,exp(-dt*max(11,abs(u))/length)')+
  ',k,stored,alpha,response)'),
 ('        let side=lateralWork ? -trig.sin(shape*trig.atan(stiffness*response)):-response','        AngularProbe.emit(front ? "F.lateral":"R.lateral",response,contact,limit,corner,stiffness,shape,stiffness*response,trig.atan(stiffness*response),side)'),
 ('        if brake>0 && next*free<0{next=0}','        AngularProbe.emit(front ? "F.force":"R.force",torque,brake,free,stopping,braked,demand,lateral,sideDemand,combined,share,fx,fy,next)'),
 ('        next.tyres.front.wheel=b.frontWheel;next.tyres.rear.wheel=b.rearWheel','        AngularProbe.emit("axles",b.longitudinal,b.lateral,b.yawRate,b.frontWheel,b.rearWheel,load.frontLoad,load.rearLoad,load.transfer,load.gradeForce,load.deflection,load.heaveRate)'),
 ('        let yawRate=b.yawRate+moment/inertia*dt','        AngularProbe.emit("moment",frontDistance,rearDistance,cs,sn,frontY,ax,ay,moment,inertia,b.yawRate,moment/inertia*dt,yawRate)'),
]:
    s=change(s,a,a+'\n'+b)
s+='''

enum AngularProbe {
    static var tick=0,route=0
    static func emit(_ phase:String,_ args:Double...){
        guard route==151 && tick>0 else{return}
        print(([String(tick),phase]+args.map{String(format:"%016llx",$0.bitPattern)}).joined(separator:"\\t"))
    }
}
'''
(tmp/'CityVehicleTyres.swift').write_text(s)
r=(tmp/'ReplayChecks.swift').read_text()
r=change(r,'      let owner:CityVehicleSession','      AngularProbe.route=id;AngularProbe.tick=0\n      let owner:CityVehicleSession')
r=change(r,'        do{actual=try owner.step(row.command,lease:lease)}','''        AngularProbe.tick=i+1
        do{actual=try owner.step(row.command,lease:lease)
          AngularProbe.emit("final",actual.pose.body.azimuth,actual.pose.yawRate,actual.pose.body.mx,actual.pose.body.mz,actual.pose.s)
        }''')
(tmp/'ReplayChecks.swift').write_text(r)
