import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {markLocalPassTape,readLocalPassTape,readTape} from '../src/world-ghost.js'
import {sharedPassCount} from '../src/mountain-contract.js'

// Keep the original finish sample even when the last step is shorter.
function practiceClip({tape,board,entry},index,direction,local){
  const src=Buffer.from(tape,'base64'),count=(src.length-32)/16
  assert.equal(src.readUInt16BE(16),50)
  const blocks=[src.subarray(0,32)]
  for(let n=0;n<count-1;n+=4)blocks.push(src.subarray(32+16*n,48+16*n))
  blocks.push(src.subarray(src.length-16))
  const result=Buffer.concat(blocks)
  result.writeUInt16BE(200,16)
  const [kind,weather,,gate]=board.split('/')
  assert.equal(+gate,index)
  if(local)assert(markLocalPassTape(result,kind,index))
  const decode=local?readLocalPassTape:readTape
  const view=decode(Uint8Array.from(result).buffer,kind,index,{...entry,weather})
  assert(view&&view.index===index&&view.direction===direction)
  return result
}
function writeDirectory(cards,file,first,count,local=false){
  assert.equal(cards.length,4*count)
  const offsets=Buffer.alloc((cards.length+1)*4)
  const files=cards.map((card,i)=>practiceClip(card,first+Math.floor(i/4),i%2?1:-1,local))
  let offset=offsets.length
  for(const [i,payload] of files.entries()){offsets.writeUInt32BE(offset,4*i);offset+=payload.length}
  offsets.writeUInt32BE(offset,4*cards.length)
  writeFileSync(new URL('../public/'+file,import.meta.url),Buffer.concat([offsets,...files]))
}
export function writePractice(cards,city){
  return writeDirectory(cards,city?'paces.hwg':'solo-paces.hwg',0,sharedPassCount)
}
export function writeExtraPractice(cards){
  return writeDirectory(cards,'solo-extra-paces.hwg',sharedPassCount,7,true)
}
