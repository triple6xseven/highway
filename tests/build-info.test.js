import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {buildInfo} from '../scripts/build-info.js'

test('release metadata names the given revision and does not age from a new build run',async t=>{
  const cwd=await mkdtemp(join(tmpdir(),'highway-build-info-'))
  t.after(()=>rm(cwd,{recursive:true,force:true}))
  const git=(args,dates)=>execFileSync('git',args,{cwd,encoding:'utf8',env:{...process.env,...dates}}).trim()
  const commit=(author,committer)=>{
    git(['-c','user.name=Highway Test','-c','user.email=test@example.com','commit','--allow-empty','--no-gpg-sign','-qm',committer],{
      GIT_AUTHOR_DATE:author,GIT_COMMITTER_DATE:committer
    })
    return git(['rev-parse','HEAD'])
  }
  git(['init','-q'])
  const utc='2026-03-19T13:02:06Z'
  const sha=commit('2026-03-01T22:00:00Z','2026-03-19T15:02:06+02:00')
  commit(utc,'2026-03-24T11:04:12Z') // HEAD and author time differ from the requested commit time.
  const env={GITHUB_SHA:sha}
  const ci={...env,GITHUB_ACTIONS:'true'}
  const expected={id:sha.slice(0,10),releaseAt:Date.parse(utc)}
  assert.deepEqual(buildInfo(env,cwd,()=>10),expected)
  assert.deepEqual(buildInfo(env,cwd,()=>20),expected)
  assert.throws(()=>buildInfo(ci,cwd),/Checked-out HEAD does not match GITHUB_SHA/)
  assert.throws(()=>buildInfo({...ci,GITHUB_SHA:'0'.repeat(40)},cwd),/Cannot read commit timestamp/)
  git(['checkout','--detach',sha])
  assert.deepEqual(buildInfo(ci,cwd,()=>30),expected)
})

test('local Vite has a timestamp without GitHub metadata; CI rejects invalid revisions',()=>{
  assert.deepEqual(buildInfo({},undefined,()=>1000),{id:'local',releaseAt:1000})
  for(const sha of [undefined,'438f977a09','HEAD;echo x','1'.repeat(39)+'\n','1'.repeat(40)+'\n']){
    assert.throws(()=>buildInfo({GITHUB_ACTIONS:'true',GITHUB_SHA:sha}),/full hexadecimal GITHUB_SHA/)
    assert.deepEqual(buildInfo({GITHUB_SHA:sha},undefined,()=>1000),{id:'local',releaseAt:1000})
  }
})
