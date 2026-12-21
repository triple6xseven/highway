import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))

export function buildInfo(env=process.env,cwd=root,now=Date.now){
  const sha=env.GITHUB_SHA
  const ci=env.GITHUB_ACTIONS==='true'
  const valid=typeof sha==='string'&&(sha.length===40||sha.length===64)&&!(/[^a-f0-9]/i.test(sha))
  if(valid){
    let seconds=''
    try{
      // Resolve the checked-out revision itself, not the current date or a
      // Pages timestamp. Pass arguments directly rather than invoking a shell.
      seconds=execFileSync('git',['show','-s','--no-show-signature','--format=%ct',sha+'^{commit}'],
        {cwd,encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:5000}).trim()
    }catch{ /* Local builds without Git may fall back below. */ }
    const releaseAt=Number(seconds)*1000
    if(/^\d+$/.test(seconds)&&releaseAt>0&&releaseAt<=8.64e15){
      if(ci){
        let head=''
        try{head=execFileSync('git',['rev-parse','HEAD'],{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:5000}).trim()}catch{}
        if(head!==sha.toLowerCase())throw new Error('Checked-out HEAD does not match GITHUB_SHA')
      }
      return {id:sha.slice(0,10),releaseAt}
    }
    if(ci)throw new Error('Cannot read commit timestamp for GITHUB_SHA')
  }else if(ci)throw new Error('A full hexadecimal GITHUB_SHA is required for a Pages release')
  return {id:'local',releaseAt:now()}
}
