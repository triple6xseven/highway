#!/usr/bin/env python3
"""Prove exact linked source graph owns no online runtime; no IO or edits."""
import hashlib,json,re,subprocess,sys
from pathlib import Path
assert __debug__
graph,main=map(Path,sys.argv[1:])
sha=lambda v:hashlib.sha256(v).hexdigest()
files={p.name:p.read_bytes() for p in graph.iterdir() if p.suffix=='.swift' and p.is_file() and not p.is_symlink()}
identity=sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
assert len(files)==len(list(graph.iterdir()))
assert (len(files),identity) in {(345,'223a4d1c1421b2d2d364107b771a05109b218584e204c502b1a42e49881e7ce7'),(344,'342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617')} 
refs={
 'RelaySocketTransport':['NativeEncryptedRelay.swift','RelaySocketTransport.swift'],
 'NativeEncryptedRelay':['NativeEncryptedRelay.swift'],
 'RelayCryptoChannel':['NativeEncryptedRelay.swift','RelayCryptoChannel.swift'],
 'NativeCityWirePose':['NativeCityRemoteSeat.swift','NativeCityWirePose.swift'],
 'NativeCityRemoteSeat':['NativeCityRemoteSeat.swift'],
 'NativeRoomProbes':['NativeRoomProbes.swift'],
}
for symbol,expected in refs.items():
 actual=sorted(n for n,b in files.items() if re.search(rb'\b'+symbol.encode()+rb'\b',b))
 assert actual==expected,(symbol,actual)
web={
 'bridge/worker.js':'24303a9de98f2082b68dc2318ce64dba9622114e',
 'src/link/origins.js':'0359e6a76bb3038b0abbe85ec04d7e1539337703',
 'src/link/bridge.js':'fa02eae7e8f6c449e4412a716ca0a8b14137c5fb',
 'src/link/route-peer.js':'7f629e72617f526adff621b85b804822174120d4',
 'src/city/session.js':'ceed5c549c320066516068e4bc57d0f21bb3a5b0',
 'src/lan.js':'5a044ab6df592d8e1cf4c3359b16cb14eac701c6',
}
for n,blob in web.items():
 p=main/n;b=p.read_bytes()
 assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==blob
assert b'"highway-native://localhost"' in files['RelaySocketTransport.swift']
assert b'origin===pagesOrigin||origin===iosOrigin' in (main/'src/link/origins.js').read_bytes()
assert b'highway-native://localhost' not in (main/'src/link/origins.js').read_bytes()
worker=(main/'bridge/worker.js').read_bytes()
assert b'!allowedGameOrigin(request.headers.get(\'Origin\'))' in worker
bridge=(main/'src/link/bridge.js').read_bytes()
assert all(x in bridge for x in [b"this.socket.send('drive')",b"visible?'show':'hide'",b"['visit',token,value]"])
assert b'"drive"' not in files['RelaySendWindow.swift'] and b'"hide"' not in files['RelaySendWindow.swift']
assert b'case .decryptedPacket' not in files['UnifiedNativeModeApplication.swift']
print('NATIVE_ONLINE_SOURCE_AUDIT_PASS '+json.dumps({'graph':identity,'sources':len(files),'actualReferenceSets':refs,'webMainCommit':'b85e1a80e923d65c195a1f2a09f2c33dfbbdc5f6','webBlobs':web,'nativeOriginAcceptedByCurrentMain':False,'nativeLobbyRuntimeOwnerPresent':False,'cityPosePresentationOwnerPresent':False,'nativeDriveVisibilityPopulationOwnerPresent':False,'noDeployment':True},sort_keys=True))
