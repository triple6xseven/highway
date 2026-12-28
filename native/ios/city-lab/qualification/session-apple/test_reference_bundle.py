#!/usr/bin/env python3
"""Real reference admission, wrong candidate/source/attempt/bytes refusal."""
import os
from pathlib import Path
import shutil
import sys
import tempfile
from unittest.mock import patch
sys.dont_write_bytecode = True
import reference_bundle as b


def refused(reason, action):
    try:
        action()
    except (ValueError, OSError):
        print('NATIVE_CITY_CANONICAL_NEGATIVE_PASS', reason)
    else:
        raise AssertionError('accepted invalid ' + reason)


if __name__ == '__main__':
    assert len(sys.argv) == 2
    actual = Path(sys.argv[1]).absolute()
    receipt = b.verify(actual)
    with tempfile.TemporaryDirectory() as work:
        target = Path(work)/'bundle'
        shutil.copytree(actual, target)
        b.verify(target)
        for field in ('candidate_sha', 'candidate_tree', 'original_city_source', 'original_city_tree', 'x13_base_sha'):
            wrong = receipt.copy(); wrong[field] = '0'*40
            (target/b.RECEIPT).write_bytes(b.encoded(wrong))
            refused('changed '+field, lambda: b.verify(target))
        shutil.copyfile(actual/b.RECEIPT, target/b.RECEIPT)
        with patch.dict(os.environ, {'GITHUB_RUN_ID':'999999999','GITHUB_RUN_ATTEMPT':'999','GITHUB_SHA':receipt['candidate_sha'],
                                     'GITHUB_REF':b.BRANCH,'GITHUB_REPOSITORY':'triple6xseven/highway'}):
            refused('different run and attempt', lambda: b.verify(target))
        assert (target/b.ORACLE).stat().st_size == b.REFERENCE['bytes']
        with (target/b.ORACLE).open('r+b') as f:
            original = f.read(1); f.seek(0); f.write(bytes([original[0]^1]))
        refused('same-length changed oracle', lambda: b.verify(target))
        shutil.copyfile(actual/b.ORACLE, target/b.ORACLE)
        with (target/b.ORACLE).open('ab') as f:
            f.write(b'\n')
        refused('wrong oracle length', lambda: b.verify(target))
        shutil.copyfile(actual/b.ORACLE, target/b.ORACLE)
        extra = target/'extra'; extra.write_bytes(b'wrong')
        refused('extra artifact member', lambda: b.verify(target)); extra.unlink()
        oracle = target/b.ORACLE; oracle.unlink(); oracle.symlink_to(actual/b.ORACLE)
        refused('symlink oracle', lambda: b.verify(target)); oracle.unlink()
        shutil.copyfile(actual/b.ORACLE, oracle)
        r = target/b.RECEIPT; r.unlink(); r.symlink_to(actual/b.RECEIPT)
        refused('symlink receipt', lambda: b.verify(target)); r.unlink()
        shutil.copyfile(actual/b.RECEIPT, r)
        b.verify(target)
    print('NATIVE_CITY_SESSION_CANONICAL_BUNDLE_TEST_PASS')
