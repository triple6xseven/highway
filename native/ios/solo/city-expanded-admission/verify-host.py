"""Actual candidate product factory and authenticated archives, same route."""
from pathlib import Path
import os,shlex,shutil,sys,tempfile
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-playability'
p=OLD/'verify-host.py'
s=p.read_text()
def edit(a,b):
 global s
 assert s.count(a)==1,a[:100]
 s=s.replace(a,b,1)
edit('98c9de2baa995703f39c6d8d00616ced6fd446b83d53644eeb266435deec5fdf','0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed')
needle="tail=(HERE/'PolicyProbe.swift.txt').read_text()+tail"
edit(needle,r'''tail=edit(tail,'        let continuous=try CityHeliosProductSession.openDamageOrbitalPreviewHost(assets,physical:damagePhysical,streamDigest:stream,digest:digest)',ADMISSION)
tail=edit(tail,'        try require(continuous.acceptDrawableStart(permit)&&ch.currentLease()==cr,"actual physical input after receipt")','''+"'''"+'''        try require(admProgress.commits==0 && admProgress.status.found==2 && !continuous.installExpandedRelicProgress(admProgress),"pre-display and late collection guard")
        try require(continuous.acceptDrawableStart(permit)&&ch.currentLease()==cr,"actual physical input after receipt")'''+ "'''"+''')
tail=edit(tail,'        try continuous.retire()','''+"'''"+'''        let savedFinds=admProgress.visualHunt.found,savedCount=admProgress.status.found
        try require(savedFinds.isSuperset(of:[0,1]) && savedCount>=2 && admProgress.commits==route.rows.count,"existing finds retained, one commit receipt per real tick")
        let fullSaved=try need(admStore.read(NativeRelicHunt.ledgerKey),"extended saved ledger")
        try require(fullSaved==expandedRelicBits(78,savedFinds.union([75,77])),"preserved future ledger bits")
        try continuous.restart()
        try require(continuous.readout.snapshot.ticks==0 && continuous.expandedRelicStatus?.found==savedCount && continuous.physicalOwnerForHost != physicalOwner,"explicit restart same progress and fresh physical owner")
        try continuous.retire()
        let reopened=NativeCityRelicProgress(storage:NativeCityRelicAtomicStorage(directory:admRelicFolder))
        try require(reopened.visualHunt.found==savedFinds && reopened.status.found==savedCount,"real persistent reopen")
        print("ASHLEY_CITY_EXTENDED_PRODUCT_HOST_PASS selectedScope=38 legacyScope=36 packageNegatives=4 continuity=true savedCount=\\(savedCount) preservedFutureBits=true restart=true noPhysicalDevice=true")'''+ "'''"+''')
'''+needle)
compiler=os.environ.get('SWIFTC') or shutil.which('swiftc')
assert compiler
with tempfile.TemporaryDirectory() as d:
 wrapper=Path(d)/'swiftc'
 wrapper.write_text('#!/bin/sh\nexec '+shlex.quote(compiler)+' -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE "$@"\n')
 wrapper.chmod(0o700);os.environ['SWIFTC']=str(wrapper)
 exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'expanded_candidate_host','ADMISSION':(HERE/'AdmissionTail.swift.txt').read_text()})
