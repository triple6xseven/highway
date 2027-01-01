"""Private actual 137 match source graph, existing Stage and matched cache.
No product/default changes, no renderer grant. Original typed orchid stem
floor/inside/SAT, shared existing strike tail with omitted vertical branch."""
from pathlib import Path
import hashlib,json,sys,collections,re
old,archive,ledger,out=map(Path,sys.argv[1:]);assert not out.exists();sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:p.read_bytes()for p in old.iterdir()};digest=lambda f:sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode());assert len(files)==347 and digest(files)=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
data=archive.read_bytes();assert sha(data)=='fbdca30b73c383d8ea63512df5d426d4a2f4330c72743b4d16b0f3a7d88aa55f';assert sha(ledger.read_bytes())=='c442bac636cfc32f642d7fcfc65b0250157c26b0dfd7ffad21f1a307b741a788'
a=json.loads(data);l=json.loads(ledger.read_bytes());assert a['schema']==12 and l['newOwners']==[110,111,112]
def arr(v):return '['+','.join(map(str,sorted(v)))+']'
def edit(s,x,y,count=1):assert s.count(x)==count,(x[:170],s.count(x));return s.replace(x,y)
def patch(name,*edits):
 n=name+'.swift';s=files[n].decode()
 for x,y,*count in edits:s=edit(s,x,y,*count)
 files[n]=s.encode()
statics={r['serial']:r for r in l['statics']};street={r['id']:r for r in l['streets']};ownerrows=[]
for t in l['owners']:
 sid=t['id'];assert t['pool'] is None and not t['floorRamps'];stat=[];streetGroups=collections.defaultdict(list)
 for i in t['staticOwned']:
  r=statics[i];o=r['orchidStem'];assert r['area']==0 and r['kind']=='sceneProp'
  props=','.join(f'{k}:{o[k]}'for k in ('x','y','z','height','turn','h','base','tip','color'));stat.append(f'{i}:.init(kind:"sceneProp",area:0,heliosPost:nil,groundedFace:false,orchidStem:.init({props}))')
 for i in sorted(set(t['streetOwned']).union(*map(set,t['contactBins']))):
  r=street[i];# prior generic contact allowlist unchanged, exact new unknown urn/timber guarded
  if r['kind'] in ('cone','crates','urn','timber','pine','palm'):streetGroups[r['kind']].append(i)
 streets=','.join(f'("{k}",{arr(ids)},true)'for k,ids in sorted(streetGroups.items()));ownerrows.append(f'    private static let orchidWest{sid}=Owner(id:{sid},region:{t["region"]},pool:nil,statics:[{",".join(stat)}],streets:streets([{streets}]))')
s=files['CityTileArchive.swift'].decode();prev=re.search(r'static let observed134=Self\(schema:11,.*?owners:\[([^\]]+)\]',s,flags=re.S).group(1);owners=prev+','+','.join('orchidWest'+str(i)for i in l['newOwners'])
flag='HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_EXPANDED_137_SCOPE_QUALIFICATION && HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION && HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE && HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'
patch('CityTileArchive',
 ('    var vistaSupport:String?=nil\n    var requiresMouthSolver','    var vistaSupport:String?=nil\n    var orchidStem:CityFullStaticRecord.OrchidStem?=nil // exact original tapered source\n    var requiresMouthSolver'),
 ('vistaSupport==nil || additional?.acceptsStatic(self)==true else','vistaSupport==nil || additional?.acceptsStatic(self)==true,\n              orchidStem==nil || additional?.acceptsStatic(self)==true else'),
 ('        var meetGate:String?=nil,districtFixture:String?=nil,vistaSupport:String?=nil','        var meetGate:String?=nil,districtFixture:String?=nil,vistaSupport:String?=nil\n        var orchidStem:CityFullStaticRecord.OrchidStem?=nil'),
 ('q.vistaSupport==vistaSupport && q.tapeBeachShelter==nil','q.vistaSupport==vistaSupport && q.orchidStem==orchidStem && q.tapeBeachShelter==nil'),
 ('    // Build55 bytes and its already selected defaults remain unchanged.','\n'.join(ownerrows)+'\n    // Build55 bytes and its already selected defaults remain unchanged.'),
 ('    static let southObservedNewIDs:Set<Int>',f'''    static let observed137=Self(schema:12,staticCount:453,streetCount:4570,bytes:{len(data)},
        leaf:"terrain-observed-137.json",sha:"{sha(data)}",
        checkpointZ:-1080...1080,checkpointXMax:1080,owners:[{owners}],refusesUnqualifiedStreetContacts:true)
    static let orchidWestIDs:Set<Int>=[110,111,112]
    static let southObservedNewIDs:Set<Int>'''),
 ('((schema==10 && Self.observedNewIDs.contains(owner)) || (schema==11 && (Self.observedNewIDs.contains(owner) || Self.southObservedNewIDs.contains(owner))))','((schema==10 && Self.observedNewIDs.contains(owner)) || ((schema==11 || schema==12) && (Self.observedNewIDs.contains(owner) || Self.southObservedNewIDs.contains(owner))) || (schema==12 && Self.orchidWestIDs.contains(owner)))'),
 ('    func region(_ id:Int)->Int?', '''    func qualifiedOrchid(_ q:CityStaticCollider,owner:Int)->Bool{
        schema==12 && Self.orchidWestIDs.contains(owner) && q.orchidStem != nil && owners[owner]?.statics[q.serial]?.accepts(q)==true
    }
    func region(_ id:Int)->Int?'''),
 ('qualifiedAsterionObserved91X49,qualifiedAsterionObservedSouthX50\n','qualifiedAsterionObserved91X49,qualifiedAsterionObservedSouthX50,qualifiedAsterionObservedWestX51\n'),
 ('case .qualifiedAsterionObservedSouthX50:return .observed134;default:return nil','case .qualifiedAsterionObservedSouthX50:return .observed134;case .qualifiedAsterionObservedWestX51:return .observed137;default:return nil'),
 ('        if extraSeal==nil{return true}\n','        if extraSeal==nil{return true}\n        #if '+flag+'\n        if self == .qualifiedAsterionObservedWestX51{return true}\n        #endif\n'),
 ('.qualifiedAsterionObservedSouthX50:preconditionFailure','.qualifiedAsterionObservedSouthX50,.qualifiedAsterionObservedWestX51:preconditionFailure',4),
 ('scope == .qualifiedAsterionObservedSouthX50),receipt.matchesHeightRoot','scope == .qualifiedAsterionObservedSouthX50 || scope == .qualifiedAsterionObservedWestX51),receipt.matchesHeightRoot'),
 ('archive.scope == .qualifiedAsterionObservedSouthX50 else','archive.scope == .qualifiedAsterionObservedSouthX50 || archive.scope == .qualifiedAsterionObservedWestX51 else'),
 ('archive.scope == .qualifiedAsterionObservedSouthX50) else','archive.scope == .qualifiedAsterionObservedSouthX50 || archive.scope == .qualifiedAsterionObservedWestX51) else'))
patch('CityHeliosProductBindingX44',
 ('extended48,observed91,observed134','extended48,observed91,observed134,observed137'),
 ('case .observed134:return .qualifiedAsterionObservedSouthX50}','case .observed134:return .qualifiedAsterionObservedSouthX50;case .observed137:return .qualifiedAsterionObservedWestX51}'),
 ('.extended48,.observed91,.observed134:return scope.extraEnabled','.extended48,.observed91,.observed134,.observed137:return scope.extraEnabled'),
 ('.extended48,.observed91,.observed134].filter','.extended48,.observed91,.observed134,.observed137].filter'),
 ('domain == .observed91 || domain == .observed134{','domain == .observed91 || domain == .observed134 || domain == .observed137{'))
patch('CityPracticeStage',
 ('helios.scope == .qualifiedAsterionObservedSouthX50{','helios.scope == .qualifiedAsterionObservedSouthX50 || helios.scope == .qualifiedAsterionObservedWestX51{'),
 ('guard domain != .observed91,domain != .observed134,domain.available','guard domain != .observed91,domain != .observed134,domain != .observed137,domain.available',2))
patch('CityStreetResponse',('archive.scope == .qualifiedAsterionObservedSouthX50),','archive.scope == .qualifiedAsterionObservedSouthX50 || archive.scope == .qualifiedAsterionObservedWestX51),'))
patch('CityCollisionSourceProjection',
 ('b.shelterId==nil,b.stage==nil,b.mouthRail==nil,b.orchidStem==nil,b.copperStem==nil else{return nil}','b.shelterId==nil,b.stage==nil,b.mouthRail==nil,b.copperStem==nil else{return nil}'),
 ('districtFixture:b.districtFixture,vistaSupport:b.vistaSupport)\n        return seal.observedLocalStatic(value,owner:source.id) ? value:nil','districtFixture:b.districtFixture,vistaSupport:b.vistaSupport,orchidStem:b.orchidStem)\n        if b.orchidStem != nil{return seal.qualifiedOrchid(value,owner:source.id) ? value:nil}\n        return seal.observedLocalStatic(value,owner:source.id) ? value:nil'))
# Typed original source heptagon. Reuse verified source constants; no duplicate
# camera clip, no source store I/O, no standalone owner. Exact current shape
# membership is checked by caller against the same active archive + window.
shape=l['shape']
def pairs(v):return '['+','.join('('+repr(x)+','+repr(y)+')'for x,y in v)+']'
geo='''
/// Pure original tapered heptagon source geometry. No cache, draw or lease.
/// The camera continues to use its original authenticated camera pack.
struct CityOrchidContactGeometry {
    struct Pressure {let nx,nz,depth:Double}
    private static let points:[(Double,Double)]='''+pairs(shape['points'])+'''
    private static let faces:[(Double,Double)]='''+pairs(shape['faces'])+'''
    private static let apothem='''+str(shape['apothem'])+'''
    private static let opposite = -1.0
    private let y,h,base,tip:Double
    init(_ b:CityStaticCollider)throws {
        guard let stem=b.orchidStem,b.kind=="sceneProp",b.area==0,b.rail==nil,
              stem.x==b.x,stem.y==b.y,stem.z==b.z,stem.h==b.h,b.top==b.y+b.h,b.h==stem.height+1,
              b.w==stem.base*2,b.d==stem.base*2,stem.base==0.065*stem.height,stem.tip==0.037*stem.height,
              b.h.isFinite,b.h>0,stem.base>stem.tip,stem.tip>0
        else{throw CityContactError.invalidSourceCollider}
        y=b.y;h=b.h;base=stem.base;tip=stem.tip
    }
    private func radius(at y:Double)->Double{base+(tip-base)*max(0,min(1,y/h))}
    func inside(x:Double,y:Double,z:Double,margin:Double)->Bool{
        let local=y-self.y
        if local<=0||local>=h{return false}
        let r=radius(at:local)*Self.apothem+margin
        return Self.faces.allSatisfy{nx,nz in nx*x+nz*z<r}
    }
    func contact(x:Double,y:Double,z:Double,s:Double,c:Double,length:Double,width:Double,radius:Double)->Pressure?{
        let y=y-self.y
        if y>=h-0.035{return nil}
        let r=self.radius(at:y)
        var depth=Double.infinity,nxOut=0.0,nzOut=0.0
        func project(_ nx:Double,_ nz:Double,_ lo:Double,_ hi:Double)->Bool{
            let extent=length*abs(s*nx-c*nz)+width*abs(c*nx+s*nz)+radius
            let u=x*nx+z*nz,ahead=r*hi+extent-u,behind=u+extent-r*lo
            if ahead<=0||behind<=0{return false}
            if ahead<depth{depth=ahead;nxOut=nx;nzOut=nz}
            if behind<depth{depth=behind;nxOut = -nx;nzOut = -nz}
            return true
        }
        for (nx,nz) in Self.faces{if !project(nx,nz,Self.opposite,Self.apothem){return nil}}
        var minF=Double.infinity,maxF = -Double.infinity,minR=Double.infinity,maxR = -Double.infinity
        for (nx,nz) in Self.points{
            let f=s*nx-c*nz,a=c*nx+s*nz
            minF=min(minF,f);maxF=max(maxF,f);minR=min(minR,a);maxR=max(maxR,a)
        }
        guard project(s,-c,minF,maxF),project(c,s,minR,maxR)else{return nil}
        return .init(nx:nxOut,nz:nzOut,depth:depth)
    }
}
'''
patch('CityContact',
 ('            if shelters.hides(slab){continue}\n            if slab.rail','            if shelters.hides(slab){continue}\n            if slab.orchidStem != nil{\n                guard archive.scope.extraSeal?.qualifiedOrchid(slab,owner:id)==true else{throw CityContactError.invalidSourceCollider}\n                continue // original floorAt deliberately skips stalks\n            }\n            if slab.rail'),
 ('            if shelters.hides(b){continue}\n            if y<=b.y','''            if shelters.hides(b){continue}
            if b.orchidStem != nil{
                let id=try CityTileGrid.owner(x,z)
                guard archive.scope.extraSeal?.qualifiedOrchid(b,owner:id)==true else{throw CityContactError.invalidSourceCollider}
                let dx=CityTileGrid.wrap(x-b.x),dz=CityTileGrid.wrap(z-b.z),r=b.w*0.5+margin
                let shape=try CityOrchidContactGeometry(b)
                if abs(dx)<r && abs(dz)<r && shape.inside(x:dx,y:y,z:dz,margin:margin){return true}
                continue
            }
            if y<=b.y'''),
 ('        let R=CityContactReference.radius,L=CityContactReference.length,W=CityContactReference.width,height=CityContactReference.height','        guard b.orchidStem==nil else{throw CityContactError.unsupportedScope}\n        let R=CityContactReference.radius,L=CityContactReference.length,W=CityContactReference.width,height=CityContactReference.height'))
files['CityContact.swift']+=geo.encode()
# Real fixed-candidate ordered wall kernel, same archive/cache and same
# response numeric tail for both ordinary and shaped. Exact full-world
# multi-hit still refuses atomically, cross-owner projection unchanged.
s=files['CityGroundedWallResponse.swift'].decode()
start=s.index('        p.x=CityTileGrid.wrap(p.x+nx*depth);p.z=CityTileGrid.wrap(p.z+nz*depth)',s.index('    private func apply('))
end=s.index('\n    }\n}',start)
before=s[:start];tail=s[start:end];after=s[end:]
before=before.replace('        var p=state.body,h=state.history\n        let L=Self.length,W=Self.width,R=Self.radius,cg=setup.cgHeight,g=Self.g','        let p=state.body\n        let L=Self.length,W=Self.width,R=Self.radius')
tail=tail.replace('hit.serial','serial')
tail=tail.replace('        let hitY=0.5*(max(0.09,hit.bottom-p.altitude)+min(1.19,hit.top-p.altitude)),heightArm=cg-hitY','''        let heightArm:Double
        if let vertical {
            let hitY=0.5*(max(0.09,vertical.bottom-p.altitude)+min(1.19,vertical.top-p.altitude))
            heightArm=cg-hitY
        }else{heightArm=0} // source shaped call has undefined solid/bottom/top''')
# Keep original arithmetic unchanged for ordinary strikes; shaped original
# non-rollable branch cannot execute vertical torque/rigid trip logic.
a0=tail.index('        let impulse=heightArm*along');a1=tail.index('        p.mx+=',a0);vertical=tail[a0:a1]
tail=tail[:a0]+'        if vertical != nil {\n'+''.join('    '+line+'\n'for line in vertical.splitlines())+'        }\n'+tail[a1:]
before+='''        return try respond(&state,serial:hit.serial,nx:nx,nz:nz,depth:depth,forward:forward,right:right,low:low,high:high,vertical:(hit.bottom,hit.top))
    }
    /// Single shared source numeric strike after typed geometric dispatch.
    /// No duplicate physics/lease/impulse owner.
    private func respond(_ state:inout CityWallState,serial:Int,nx:Double,nz:Double,depth:Double,
                        forward:Double,right:Double,low:Double,high:Double,vertical:(bottom:Double,top:Double)?)throws->CityWallStrike{
        var p=state.body,h=state.history
        let L=Self.length,W=Self.width,cg=setup.cgHeight,g=Self.g
'''
s=before+tail+after
needle='            let p=next.body\n            guard let hit=try query(id,p)else{continue}'
replace='''            let p=next.body
            if collider.orchidStem != nil{
                guard archive.scope.extraSeal?.qualifiedOrchid(collider,owner:tile)==true else{throw CityWallError.unsupportedCollider(id)}
                // Same actual fixed source candidate list and corrected pose
                // for each later record. No ordinary-box fallback.
                let sn=trig.sin(p.azimuth),cs=trig.cos(p.azimuth),L=Self.length,W=Self.width,R=Self.radius
                if p.altitude+1.35<=collider.y || p.altitude>=collider.top-0.035{continue}
                let x=CityTileGrid.wrap(p.x-collider.x),z=CityTileGrid.wrap(p.z-collider.z),r=collider.w*0.5
                if abs(x)>=r+reach(sn,cs) || abs(z)>=r+reach(cs,sn){continue}
                let shape=try CityOrchidContactGeometry(collider)
                guard let hit=shape.contact(x:x,y:p.altitude,z:z,s:sn,c:cs,length:L,width:W,radius:R)else{continue}
                if let strike{throw CityWallError.unsupportedMultiple(strike.serial,id)}
                #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_EXPANDED_137_SHAPED_CONTACT_QUALIFICATION
                // Only 1167 in owner111 has an actual continuous source full-world contact witness.
                guard id==1167,tile==111 else{throw CityWallError.unsupportedCollider(id)}
                let low=norm(L,W),forward=sn*hit.nx-cs*hit.nz,right=cs*hit.nx+sn*hit.nz
                strike=try respond(&next,serial:id,nx:hit.nx,nz:hit.nz,depth:hit.depth,forward:forward,right:right,low:-low,high:low,vertical:nil)
                _=try w.tile(CityTileGrid.owner(next.body.x,next.body.z))
                guard try CityTileGrid.owner(next.body.x,next.body.z)==tile else{throw CityWallError.unsupportedProjection}
                continue
                #else
                throw CityWallError.unsupportedCollider(id)
                #endif
            }
            guard let hit=try query(id,p)else{continue}'''
s=edit(s,needle,replace)
files['CityGroundedWallResponse.swift']=s.encode()
out.mkdir();[(out/n).write_bytes(b)for n,b in files.items()];changed=[n for n in files if files[n]!=(old/n).read_bytes()];print('OBSERVED137_ACTUAL_GRAPH',digest(files),'sources',len(files),'changed',changed,'sourceOnly=true selected48Unchanged=true')
