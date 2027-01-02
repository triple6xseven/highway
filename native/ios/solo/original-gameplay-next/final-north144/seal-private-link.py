#!/usr/bin/env python3
"""Transfer verified unsigned link inputs confidentially to the user's private delivery workspace.
The GitHub repository and Actions artifact must never receive a readable executable or IPA.
The recipient's private key is not present on the runner; only its public certificate is checked in.
"""
from pathlib import Path
import hashlib,json,subprocess,sys,zipfile,tempfile,os
assert __debug__
D=Path(__file__).resolve().parent
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
CERT_SHA='6bbbdda65060a45112e08ac3caef755b42761225cba67ff1b559d0fdc1a97755'
def main(link,out):
 assert not out.exists()
 cert=D/'recipient.pem';assert H(cert.read_bytes())==CERT_SHA and b'PRIVATE KEY' not in cert.read_bytes()
 rraw=(link/'LINK-RECEIPT.json').read_bytes();r=json.loads(rraw)
 assert r['schema']=='highway-native-next-final-apple-link-v1' and r['graph']=='6235f63eeeeb63e27f630542cf9d1c6331dfeeef93a2cbe4c76a3c8ac01eb330' and r['actualAppleTypecheck'] and r['actualiPhoneOSLink'] and r['unsigned'] and r['selectionFlagsEnabled'] and not r['physicalIPhone'] and r['noIPA']
 assert len(r['metalLibrarySHA256'])==14
 exe=link/'HighwayNative';exe_raw=exe.read_bytes();assert len(exe_raw)==r['executableBytes'] and H(exe_raw)==r['executableSHA256']
 leaves={'HighwayNative':exe_raw,'LINK-RECEIPT.json':rraw}
 for n,d in r['metalLibrarySHA256'].items():
  p=link/(n+'.metallib');raw=p.read_bytes();assert H(raw)==d;leaves[p.name]=raw
 out.mkdir()
 with tempfile.TemporaryDirectory(prefix='private-link-plain-',dir=str(out.parent))as td:
  plain=Path(td)/'private-link.zip'
  with zipfile.ZipFile(plain,'w',compression=zipfile.ZIP_DEFLATED)as z:
   for n,b in sorted(leaves.items()):z.writestr(n,b)
  assert len(leaves)==16
  zsha=H(plain.read_bytes());bytes_plain=plain.stat().st_size
  enc=out/'CONFIDENTIAL-LINK.cms'
  subprocess.run(['openssl','cms','-encrypt','-aes-256-cbc','-binary','-in',str(plain),'-out',str(enc),'-outform','DER',str(cert)],check=True)
  assert enc.is_file()and enc.stat().st_size>0 and enc.read_bytes()[:2]!=b'PK'
  receipt={'schema':'highway-final-link-confidential-transfer-v1','sourceGraph':r['graph'],'sourceRevision':r['sourceRevision'],'linkReceiptSHA256':H(rraw),'recipientPublicCertificateSHA256':CERT_SHA,'publicReadableExecutable':False,'publicIPA':False,'ciphertextSHA256':H(enc.read_bytes()),'ciphertextBytes':enc.stat().st_size,'innerZIPBytes':bytes_plain,'innerZIPSHA256':zsha,'innerFiles':{n:{'bytes':len(b),'sha256':H(b)}for n,b in leaves.items()}}
  (out/'CONFIDENTIAL-TRANSFER-RECEIPT.json').write_bytes(C(receipt))
 exe.unlink()
 assert {p.name for p in out.iterdir()}=={'CONFIDENTIAL-LINK.cms','CONFIDENTIAL-TRANSFER-RECEIPT.json'}
 print('FINAL_LINK_ENCRYPTED_TO_PRIVATE_RECIPIENT',r['graph'],'no public readable executable, no IPA')
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
