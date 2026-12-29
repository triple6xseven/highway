"""Append one read-only window-revision seam to the exact X36 generated
session. No window object, pose setter, or update ownership escapes.
"""
from pathlib import Path
from hashlib import sha256
import sys
p=Path(sys.argv[1]);raw=p.read_bytes()
assert sha256(raw).hexdigest()=='09ab480fd591471969c997eed1c25b3d76fb68b67711e3cb7008d4aea13048db'
s=raw.decode()
a='    var tileIDs:[Int]{window?.tileIDs ?? []}'
assert s.count(a)==1
p.write_text(s.replace(a,a+'\n    var trafficWindowRevisionX41:UInt64?{window?.revision}'))
print('X41_WINDOW_REVISION_OVERLAY',sha256(p.read_bytes()).hexdigest())
