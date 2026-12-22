// Nominal dry tyre limits at each axle's own static load. The workshop
// shouldn't run physics ticks, or bake in one mode's launch/slide assists.
export function nominalTyreGrip(setup){
  const front=setup.grip*(1+setup.balance),rear=setup.grip*(1-setup.balance)
  const straight=setup.compoundLong??1
  return {frontLong:front*straight,rearLong:rear*straight,
    frontCorner:front*(setup.compoundFront??1),rearCorner:rear*(setup.compoundRear??1)}
}
