// Critically damped presentation offset. Physics and the aiming angles are
// independent of this small landing compression.
export function stepLandingView(player, dt) {
  const rate = 15;
  const x = player.landingView || 0, velocity = player.landingViewVelocity || 0;
  const c = velocity + rate * x;
  const decay = Math.exp(-rate * dt);
  player.landingView = (x + c * dt) * decay;
  player.landingViewVelocity = (velocity - rate * c * dt) * decay;
}

export function steerAirMovement(velocity, target, dt, acceleration) {
  const dx = target.x - velocity.x, dz = target.z - velocity.z;
  const distance = Math.hypot(dx, dz);
  const fraction = distance > 0 ? Math.min(1, acceleration * dt / distance) : 0;
  velocity.x += dx * fraction;
  velocity.z += dz * fraction;
}

// Analytic vertical motion avoids frame-dependent apex gain/loss.
export function ballisticDisplacement(velocity,gravity,dt) {
  return velocity*dt-.5*gravity*dt*dt;
}
export function ballisticPeakRise(velocity,gravity,dt) {
  if(velocity<=0)return 0;
  const riseTime=Math.min(dt,velocity/gravity);
  return ballisticDisplacement(velocity,gravity,riseTime);
}
