import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {readTape} from '../src/world-ghost.js'

// The unranked practice file is a directory of 32 exact 5 Hz excerpts.
// Keep the original finish sample even when the last step is shorter.
export function writePractice(cards,city){
  assert.equal(cards.length,32)
  const offsets=Buffer.alloc(33*4)
  const files=cards.map(({tape,board,entry},i)=>{
    const src=Buffer.from(tape,'base64'),count=(src.length-32)/16
    assert.equal(src.readUInt16BE(16),50)
    const blocks=[src.subarray(0,32)]
    for(let n=0;n<count-1;n+=4)blocks.push(src.subarray(32+16*n,48+16*n))
    blocks.push(src.subarray(src.length-16))
    const result=Buffer.concat(blocks)
    result.writeUInt16BE(200,16)
    const [kind,weather,,gate]=board.split('/')
    const view=readTape(Uint8Array.from(result).buffer,kind,+gate,{...entry,weather})
    assert(view&&view.index===Math.floor(i/4)&&view.direction===(i%2?1:-1))
    return result
  })
  let offset=offsets.length
  for(const [i,file] of files.entries()){offsets.writeUInt32BE(offset,4*i);offset+=file.length}
  offsets.writeUInt32BE(offset,128)
  writeFileSync(new URL(city?'../public/paces.hwg':'../public/solo-paces.hwg',import.meta.url),Buffer.concat([offsets,...files]))
}
