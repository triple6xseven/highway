#!/usr/bin/env python3
"""One exact candidate owner with test-only A/B switch/capture. No renderer changes."""
from pathlib import Path
import hashlib,sys
sha=lambda b:hashlib.sha256(b).hexdigest()
def make(path):
 raw=path.read_bytes();assert sha(raw)=='3114892532f8baa1bf63cc25bbffba591de24a56a14ba4b3bfa701ce2f9e1052';s=raw.decode()
 def edit(a,b):
  nonlocal s
  assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
 edit('''@MainActor final class CityX44StreetSelector {
    private let pack:CityX44StreetPlacements,models:[CityStreetMeshModel]''','''@MainActor final class CityX44StreetSelector {
    #if HIGHWAY_CITY_STAGE_METAL_TEST
    // Private offscreen proof only: the actual shared renderer still invokes
    // this same selector. Capture exact returned rows, no authority or state.
    static var appleGlowProofReference=false
    static var appleGlowProofCapture:((X44StreetPlan)->Void)?
    #endif
    private let pack:CityX44StreetPlacements,models:[CityStreetMeshModel]''')
 edit('''        glowIDs.reserveCapacity(glowIndices.count)
        glowWords.reserveCapacity(glowIndices.count*2)''','''        #if HIGHWAY_CITY_STAGE_METAL_TEST
        let proofReference=Self.appleGlowProofReference
        if !proofReference {
            glowIDs.reserveCapacity(glowIndices.count)
            glowWords.reserveCapacity(glowIndices.count*2)
        }
        #else
        glowIDs.reserveCapacity(glowIndices.count)
        glowWords.reserveCapacity(glowIndices.count*2)
        #endif''')
 edit('''                glowIDs.append(g.id);glowWords.append(position);glowWords.append(g.tint)''','''                #if HIGHWAY_CITY_STAGE_METAL_TEST
                if proofReference {
                    glowIDs.append(g.id);glowWords += [position,g.tint]
                }else{
                    glowIDs.append(g.id);glowWords.append(position);glowWords.append(g.tint)
                }
                #else
                glowIDs.append(g.id);glowWords.append(position);glowWords.append(g.tint)
                #endif''')
 edit('''        return .init(batches:batches,glowIDs:glowIDs,glowWords:glowWords)''','''        let result=X44StreetPlan(batches:batches,glowIDs:glowIDs,glowWords:glowWords)
        #if HIGHWAY_CITY_STAGE_METAL_TEST
        Self.appleGlowProofCapture?(result)
        #endif
        return result''')
 return s
if __name__=='__main__':
 path,out=map(Path,sys.argv[1:]);assert not out.exists();out.write_text(make(path));print('STREET_GLOW_TEST_ONLY_OWNER_SHA',sha(out.read_bytes()))
