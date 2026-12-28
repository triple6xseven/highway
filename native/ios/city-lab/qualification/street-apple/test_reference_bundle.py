#!/usr/bin/env python3
"""Actual three-file canonical receipt, source/attempt/tamper rejection."""
import os
from pathlib import Path
import shutil
import sys
import tempfile
from unittest.mock import patch
sys.dont_write_bytecode=True
import reference_bundle as b


def refused(reason, action):
    try:
        action()
    except (ValueError,OSError):
        print('NATIVE_CITY_STREET_CANONICAL_NEGATIVE_PASS',reason)
    else:
        raise AssertionError('accepted invalid '+reason)


arg=Path(sys.argv[1]).absolute();receipt=b.verify(arg)
with tempfile.TemporaryDirectory() as work:
    target=Path(work)/'bundle';shutil.copytree(arg,target)
    for field in ('candidate_sha','candidate_tree','native_source_sha','native_source_tree','original_city_source','original_city_tree'):
        wrong=receipt.copy();wrong[field]='0'*40;(target/b.RECEIPT).write_bytes(b.encoded(wrong))
        refused('changed '+field,lambda:b.verify(target))
    shutil.copyfile(arg/b.RECEIPT,target/b.RECEIPT)
    with patch.dict(os.environ,{'GITHUB_RUN_ID':'999999999','GITHUB_RUN_ATTEMPT':'999','GITHUB_SHA':receipt['candidate_sha'],
                                'GITHUB_REF':b.BRANCH,'GITHUB_REPOSITORY':'triple6xseven/highway'}):
        refused('different run and attempt',lambda:b.verify(target))
    for name in b.FILES:
        with (target/name).open('r+b') as f:
            first=f.read(1);f.seek(0);f.write(bytes([first[0]^1]))
        refused('same-length changed '+name,lambda:b.verify(target))
        shutil.copyfile(arg/name,target/name)
    extra=target/'extra';extra.write_bytes(b'wrong');refused('extra artifact member',lambda:b.verify(target));extra.unlink()
    for name in ('tower-session.json',b.RECEIPT):
        p=target/name;p.unlink();p.symlink_to(arg/name);refused('symlink '+name,lambda:b.verify(target));p.unlink();shutil.copyfile(arg/name,p)
    b.verify(target)
print('NATIVE_CITY_STREET_CANONICAL_BUNDLE_TEST_PASS')
