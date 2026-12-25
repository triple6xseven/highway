// The original byte (four 2-bit slots), 0x9xx–0xcxx wings and five
// signature flags never move. New choices use one disjoint flag per slot;
// the old field must be zero so there is exactly one spelling of a kit.
const legacyMask=0xfff,fields=[3,12,48,192,0xf00]
const signatureBit=slot=>0x1000<<slot
const workshopBits=[0x40000,0,0,0x80000,0]
export const workshopPart=5
export const signaturePart=slot=>slot===4?5:4
const legacy=x=>x<=255||(x>=0x900&&x<=0xcff)
export function kitValue(x){
  if(!Number.isInteger(x)||x<0||x>=0x100000||(x&0x20000)||!legacy(x&legacyMask))return 0
  if(x>legacyMask)for(let slot=0;slot<fields.length;slot++){
    const sig=x&signatureBit(slot),extra=x&workshopBits[slot]
    if((sig&&extra)||((sig||extra)&&(x&fields[slot])))return 0
  }
  return x
}
export function partAt(code,slot){
  const valid=kitValue(code)
  if(slot<0||slot>=fields.length||!Number.isInteger(slot))return 0
  if(valid&workshopBits[slot])return workshopPart
  if(valid&signatureBit(slot))return signaturePart(slot)
  return slot===4?(valid>>8)&7:(valid>>(slot*2))&3
}
export function fitPart(code,slot,part){
  const valid=kitValue(code)
  if(!Number.isInteger(slot)||slot<0||slot>=fields.length||!Number.isInteger(part)||part<0||
    part>(workshopBits[slot]?workshopPart:signaturePart(slot)))return valid
  const rest=valid&~(fields[slot]|signatureBit(slot)|workshopBits[slot])
  if(workshopBits[slot]&&part===workshopPart)return rest|workshopBits[slot]
  if(part===signaturePart(slot))return rest|signatureBit(slot)
  return slot===4?rest|(part?0x800|(part<<8):0):rest|(part<<(slot*2))
}
export function signatureKit(code=0){
  for(let slot=0;slot<fields.length;slot++)code=fitPart(code,slot,signaturePart(slot))
  return code
}
