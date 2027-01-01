"""Private test-only existing facade owner: bind draw identity ONLY in marker libraries."""
import hashlib
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def patch(raw):
 assert hashlib.sha256(raw).hexdigest()=='42348b489ba30c53ba5cf148c57541cfd13e76fdb23a45311e715487705ede93'
 s=raw.decode()
 s=once(s,'    private var intactComparison=false','''    private var intactComparison=false
    private let tagIdentityBinding:Bool''')
 s=once(s,'        device=d;self.pack=pack;self.shared=shared;self.expansion=expansion','''        device=d;self.pack=pack;self.shared=shared;self.expansion=expansion
        #if HIGHWAY_CITY_STAGE_METAL_TEST
        tagIdentityBinding=library.makeFunction(name:"cityFacadeTagIdentityMarker") != nil
        #endif''')
 s=once(s,'        for row in p.facadeRows where row.inner==inner {','        for (traceOrdinal,row) in p.facadeRows.enumerated() where row.inner==inner {')
 old='''            for r in (decor==nil ? row.runs:[row.start..<(row.start+row.count)]) {
                e.drawIndexedPrimitives'''
 new='''            for r in (decor==nil ? row.runs:[row.start..<(row.start+row.count)]) {
                #if HIGHWAY_CITY_STAGE_METAL_TEST
                if tagIdentityBinding {
                    guard traceOrdinal>=0,traceOrdinal<63,r.lowerBound>=0,r.lowerBound%3==0,
                          r.upperBound%3==0,r.upperBound/3<=262144 else{throw CityBuildingsVisualError.stale}
                    var identity=SIMD2<UInt32>(UInt32(traceOrdinal),UInt32(r.lowerBound/3))
                    e.setFragmentBytes(&identity,length:8,index:3)
                }
                #endif
                e.drawIndexedPrimitives'''
 s=once(s,old,new)
 # Reconstruct the shipping source byte-for-byte; the test binding is conditional
 # per library, not called for standard stock/gradient/tag renders.
 return s.encode()
