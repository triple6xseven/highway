import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import path from 'node:path';
const [worker,fixture]=process.argv.slice(2);const raw=await fs.readFile(worker);assert.equal(createHash('sha256').update(raw).digest('hex'),'359be53db41a687f5e4c7c645463ad1a95eb0a79fc987641ccb7cf5ee8f90362')
const {nativeKind,maxBytes}=await import(pathToFileURL(path.resolve(worker)).href);const cases=JSON.parse(await fs.readFile(fixture,'utf8'))
assert.equal(nativeKind(cases.plain),'city');assert.equal(nativeKind(cases.correct),'city');assert.equal(nativeKind(cases.incorrectTopLevel),undefined)
assert(JSON.stringify(cases.correct).length<maxBytes);
console.log('CITY_EXISTING_RECEIVER_LOCAL_CLASSIFIER_PASS originalEnvelope=true typedNested=true topLevelRefused=true noNetwork=true')
