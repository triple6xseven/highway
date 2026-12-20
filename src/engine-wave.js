const tau=Math.PI*2

export function engineWave(ctx,spec,intake,character){
  const n=spec.bank.length
  const real=new Float32Array(181),imag=new Float32Array(181)
  // Bore and runner length affect harmonic balance and reflection phase,
  // not pitch. Both paths remain locked to the two-turn crank cycle.
  const body=character?.body??1,runner=character?.intake??1,edge=character?.edge??1
  const width=intake ? .155/runner : .31*spec.pipe*body
  const travel=(intake?1.45*runner:2.1*body)*spec.pipe
  const reflection=.46*(intake?runner:body)
  // Every harmonic sees a whole-number multiple of the same crank angle.
  // Rotate each cylinder once per harmonic instead of evaluating sin/cos
  // thousands of times on the first driving/garage tick of a cold vehicle.
  // Accumulate in double precision until the final Web Audio Float32 buffers.
  const turns=new Float64Array(4*n)
  for(let i=0;i<n;i++){
    const level=spec.bank[i],offset=spec.delay*(1-level)+.009*Math.sin((i+1)*3.81)
    const phase=tau/n*(i+(spec.spacing?.[i]??0)+(intake?-.26-offset*.57:offset))
    const c=Math.cos(phase),s=Math.sin(phase)
    const weight=intake?1.09-level*.57:level
    turns[4*i]=c
    turns[4*i+1]=s
    turns[4*i+2]=weight*c
    turns[4*i+3]=weight*s
  }
  for(let k=1;k<real.length;k++){
    const order=k/n
    const pulse=1/(1+(width*order)**2)
    const ring=(intake ? .14+.9*order/(order+1.12):.92+.19*Math.cos(k*.47))
    let x=0,y=0
    for(let i=0;i<turns.length;i+=4){
      const c=turns[i],s=turns[i+1],re=turns[i+2],im=turns[i+3]
      x+=re
      y+=im
      turns[i+2]=re*c-im*s
      turns[i+3]=re*s+im*c
    }
    const a=ring*pulse*(1+(edge-1)*order/(2+order))/n
    // A pressure pulse and its delayed reflection of opposite polarity.
    const d=order*travel
    const u=1-reflection*Math.cos(d),v=reflection*Math.sin(d)
    real[k]=a*(x*u-y*v)
    imag[k]=a*(x*v+y*u)
  }
  return ctx.createPeriodicWave(real,imag)
}
