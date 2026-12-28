#!/usr/bin/env python3
"""Exercise actual canonical fixture admission and fail-closed split receipts."""
import os
from pathlib import Path
import shutil
import sys
sys.dont_write_bytecode = True
import tempfile
from unittest.mock import patch

import reference_bundle as b


def refused(reason, action):
    try:
        action()
    except (ValueError, OSError):
        print('CANONICAL_REFERENCE_NEGATIVE_PASS', reason)
    else:
        raise AssertionError('accepted invalid ' + reason)


if __name__ == '__main__':
    assert len(sys.argv) == 2
    actual = Path(sys.argv[1]).absolute()
    b.verify(actual)
    with tempfile.TemporaryDirectory() as work:
        root = Path(work)
        p, t = root/'primitives', root/'trajectory'
        p.mkdir(); t.mkdir()
        for path, name in ((p, 'trig-words.txt'), (t, 'tilted-oracle.json')):
            shutil.copyfile(actual/name, path/name)
            shutil.copyfile(actual/b.RECEIPT, path/b.RECEIPT)
        b.assemble(p, t, root/'joined')
        refused('duplicate output bundle', lambda: b.assemble(p,t,root/'joined'))
        receipt = (p/b.RECEIPT).read_bytes()
        wrong = b.expected_receipt(); wrong['candidate_sha'] = '0'*40
        (p/b.RECEIPT).write_bytes(b.encoded(wrong))
        refused('different candidate source', lambda: b.assemble(p,t,root/'wrong-source'))
        (p/b.RECEIPT).write_bytes(receipt)
        # Same bytes from a different run attempt cannot be admitted.
        with patch.dict(os.environ, {'GITHUB_RUN_ID': '999999999', 'GITHUB_RUN_ATTEMPT': '999'}):
            refused('wrong run/attempt', lambda: b.assemble(p,t,root/'wrong-attempt'))
        extra = t/'extra'; extra.write_bytes(b'wrong')
        refused('extra artifact member', lambda: b.assemble(p,t,root/'extra')); extra.unlink()
        with (p/'trig-words.txt').open('r+b') as f:
            original = f.read(1); f.seek(0); f.write(bytes([original[0]^1]))
        refused('changed primitive digest (same length)', lambda: b.assemble(p,t,root/'bad-primitive'))
        shutil.copyfile(actual/'trig-words.txt',p/'trig-words.txt')
        with (t/'tilted-oracle.json').open('r+b') as f:
            original = f.read(1); f.seek(0); f.write(bytes([original[0]^1]))
        refused('changed trajectory digest (same length)', lambda: b.assemble(p,t,root/'bad-trajectory'))
        shutil.copyfile(actual/'tilted-oracle.json',t/'tilted-oracle.json')
        f=t/'tilted-oracle.json';f.unlink();f.symlink_to(actual/'tilted-oracle.json')
        refused('symlink artifact', lambda: b.assemble(p,t,root/'link'))
        assert not any((root/name).exists() for name in ('wrong-source','wrong-attempt','extra','bad-primitive','bad-trajectory','link'))
    print('CANONICAL_REFERENCE_BUNDLE_TEST_PASS')
