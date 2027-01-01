#!/usr/bin/env python3
"""Expanded prior failure artifact identity, no positive gate."""
import hashlib,json,sys
from pathlib import Path
D=Path(__file__).resolve().parent
p=Path(sys.argv[1]);raw=(D.parent/'city-boundary152-tick60-negative/observed.json').read_bytes();assert hashlib.sha256(raw).hexdigest()=='1bcb4bf62f0a7de89ee0d5c5cd242f4afc81ad03b57b76668146850db6fadd5d'
r=json.loads(raw);assert r['actualRun']==53185554745 and r['actualArtifact']==18421015912 and r['strictGatePassed'] is False and r['actualArtifactSHA']=='b1d3d7aaf4394d00b2032d038ed815c5560d5d55c6f86cecc7c764c15cc97c83'
actual={str(f.relative_to(p)):{'bytes':f.stat().st_size,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()} for f in p.rglob('*') if f.is_file() and not f.is_symlink()};assert actual==r['actualArtifactFiles']
print('CITY152_PRIOR_REAL_FAILURE_EXACT leaves=11 strictGateFailed=true noQualification=true')
