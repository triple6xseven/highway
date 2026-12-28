import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gasLockDock} from '../../../../../../src/drive-docks.js'

// Refuse a silently changed web dependency. Changing a source formula
// requires a fresh native parity review, not regeneration against moving main.
const pinned = {
  'src/drive-docks.js': '877bc49fc818775243897cb7a05f6136bb5d0a21fb763a3fd73b138e1d6bd056',
  'src/fps-meter.js': '89a8662540bfffb9c9fb789661c70a2750e82ed4b18ab94eb63c8828c9bc2021',
}
for (const [path, expected] of Object.entries(pinned)) {
  const actual = createHash('sha256').update(readFileSync(path)).digest('hex')
  if (actual !== expected) throw new Error(`unexpected source ${path}: ${actual}`)
}
const rect = (x,y,w,h) => ({left:x,top:y,right:x+w,bottom:y+h,width:w,height:h})
const cases = [
  {id:'clear-reference',safe:rect(0,0,896,414),card:null,occupied:[],reference:896*.205-54},
  {id:'notch-card',safe:rect(56,8,784,377),card:rect(56,8,214,46),occupied:[rect(56,8,214,46),rect(656,8,184,30)],reference:896*.205-54},
  {id:'first-row-full',safe:rect(12,8,544,304),card:rect(12,8,214,46),occupied:[rect(12,8,544,45)],reference:568*.205-54},
  {id:'top-band-full',safe:rect(12,8,544,304),card:null,occupied:[rect(12,8,544,143)],reference:568*.205-54},
  {id:'no-fit',safe:rect(12,8,544,304),card:null,occupied:[rect(12,8,544,304)],reference:568*.205-54},
  {id:'narrow',safe:rect(12,8,80,304),card:null,occupied:[],reference:568*.205-54},
  {id:'fractional',safe:rect(17.25,8.5,709.75,311.2),card:rect(17.25,8.5,181.6,39.2),occupied:[rect(17.25,8.5,181.6,39.2),rect(208.6,8.5,142.8,43.4),rect(488.2,8.5,238.8,39.9)],reference:108.3},
  {id:'card-blocks-top',safe:rect(56,8,784,377),card:rect(56,8,720,70),occupied:[rect(56,8,720,70)],reference:896*.205-54},
]
const target = rect(0,0,108,45)
const fixtures = cases.map(c => ({...c,width:target.width,height:target.height,point:gasLockDock(target,c.safe,c.occupied,c.card,c.reference)}))
if (fixtures.filter(c=>c.point===null).length!==2 || fixtures[2].point[1]===fixtures[2].safe.top || fixtures[3].point[1]<=143) throw new Error('dock witness missing rejection/row/full fallback')
process.stdout.write(JSON.stringify({version:1,sourceRevision:'2bb35b1ea71b80acae63d5effbf8e616adc08274',fixtures})+'\n')
