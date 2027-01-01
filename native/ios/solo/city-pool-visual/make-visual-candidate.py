"""Apply to a scratch graph only; no legacy X43 material or GPU admission widening."""
from pathlib import Path
import sys
graph=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
def patch(n,replacements):
 a=(graph/(n+'.swift')).read_text()
 for old,new in replacements:
  assert a.count(old)==1,(n,old[:150],a.count(old))
  a=a.replace(old,new,1)
 (out/(n+'.swift')).write_text(a)
patch('CityVehiclePose',[
('guard !b.airborne,b.loose==0,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0,\n              q.tumbleRoll==0,q.tumblePitch==0,q.bankRate==0,q.endRate==0 else','guard CityPoolVisualAdmission.admitted(s) else'),
('let f=1-exp(-19*dt) // THREE.MathUtils.damp = (1-f)*old + f*target','let f=1-exp(-(b.airborne ? 13:19)*dt) // original stock City airborne damping'),
('let chassis=CityVehicleModel.translation(SIMD3(b.x,b.altitude,b.z)).then(.y(-b.azimuth)).then(.x(p.airPitch)).then(.z(p.bank))','let chassis=try CityPoolVisualSupport.root(snapshot,rack:rack)'),
])
patch('CityAdvancedChaseCamera',[
('guard !b.airborne,b.loose==0,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0 else','guard CityPoolVisualAdmission.admitted(actual.snapshot),garageYaw==nil || (!b.airborne && p.tumbleRoll==0 && p.bankRate==0) else')
])
patch('CityStockTerrainContract',[
('w[14]==SIMD4(0,0,0,38),w[15] == .zero else','w[14]==SIMD4(0,Float(try CityPoolVisualAdmission.airLift(source.snapshot)),0,38),w[15] == .zero else')
])
patch('CityPracticeStage',[
('                let eye=actual.view.eye,m=actual.pose.pose.sprung,v=palette.words\n                let y=0.680/2+0.690/2,z=2.230/2+2.228/2\n                let lamp=SIMD4(Float(m.position.x+y*m.up.x+z*m.back.x),Float(m.position.z+y*m.up.z+z*m.back.z),Float(m.right.x),Float(m.right.z))\n                // Original clear stock Eco source material; source clock is\n                // callback time, tide is committed physical time. No raw\n                // source oracle or arbitrary caller-supplied uniform enters.\n                let words:[SIMD4<Float>]=[SIMD4(Float(eye.x),Float(eye.y),Float(eye.z),0),SIMD4(v[0],v[1],v[2],0),SIMD4(v[3],v[4],v[5],0),SIMD4(v[6],v[7],v[8],0),.zero,SIMD4(v[9],v[10],v[11],0),lamp,\n                    SIMD4(Float(0.520/2+0.760/2),10.6,0,0),.zero,SIMD4(Float(actual.pose.pose.braking),0,0,0),.zero,.zero,SIMD4(Float(next),Float(tide),v[12],v[13]),SIMD4(305.76,660.04,v[14],0),SIMD4(0,0,0,38),.zero]','                // Actual current source camera, palette and committed pose.\n                let words=try CityAsterionPoolMaterialWords.make(actual,palette:palette.words,clock:next)'),
('            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital',
 '''            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital'''),
('checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground,damageOrbitalWitness:damageOrbital)',
 '''checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground,damageOrbitalWitness:damageOrbital,
                    poolFlightEnabled:Self.poolFlightVisualCandidate && damageOrbital)'''),
('    private static func makeSession(archive:CityTileArchive,start:CitySessionStart,trig:PassReferenceTrig,',
 '''    /// Not enabled in released product graphs. Only the separately
    /// assembled physical+source visual qualification may opt in.
    private static var poolFlightVisualCandidate:Bool {
        #if HIGHWAY_CITY_POOL_FLIGHT_VISUAL_CANDIDATE
        return true
        #else
        return false
        #endif
    }
    private static func makeSession(archive:CityTileArchive,start:CitySessionStart,trig:PassReferenceTrig,''')
])
support=Path(__file__).with_name('CityPoolVisualSupport.swift').read_text()+Path(__file__).with_name('PoolVisualMath.swift.txt').read_text()
(out/'CityPoolVisualSupport.swift').write_text(support)
