// Tangent-space radii around the current aim axis. All distances here are
// dimensionless; projection to the HUD and the ray's world rotation happen later.
const SHOTGUN_PATTERN_RADIUS = Math.tan(2.4 * Math.PI / 180);
const DISK_FALLOFF = 2.6;
const DISK_PROBABILITY = -Math.expm1(-DISK_FALLOFF);

export function movementSpreadTangent(inacc, motion, moveScale = .125, jumpScale = .25) {
  if (!inacc) return 0;
  const groundSpeed = Math.max(0, motion.horizontalSpeed - .05);
  const speedFraction = Math.min(1, groundSpeed / Math.max(.01, motion.runSpeed - .05));
  const stanceScale = motion.crouching ? .70 : motion.sneaking ? .55 : 1;
  const moving = inacc.move * moveScale * speedFraction * (1.45 - .45 * speedFraction) * stanceScale;
  const resting = motion.crouching ? inacc.crouch : inacc.stand;
  const vertical = Math.min(1, Math.abs(motion.verticalSpeed) / Math.max(.01, motion.jumpVelocity));
  const air = Math.max(0, inacc.jumpInitial + inacc.jump * vertical - resting) * jumpScale;
  if (!motion.onGround) return Math.hypot(moving, air);
  // The controller supplies its decaying landing impulse. This also works for
  // walking off a crate, and introduces no new timer to reset or replay.
  const landing = Math.min(1, Math.max(0, motion.landingImpact ?? 0));
  const landingRadius = Math.max(0, inacc.jumpInitial - resting) * jumpScale * landing;
  return Math.hypot(moving, landingRadius);
}

export function bloomAfterShot(def, previousBloom) {
  if (!def.inacc) return 0;
  // The movement coefficient contributes a small repeated-shot instability
  // even on the AK, whose authored fire coefficient is zero. Keep that gun's
  // deliberate recoil pattern dominant; comparable guns with fire > 0 open up faster.
  const increment = def.inacc.move * .018 + def.inacc.fire * .66;
  if (increment <= 0) return 0;
  const ceiling = Math.min(.09, increment * 4.8);
  const previous = Math.max(0, Math.min(ceiling, previousBloom));
  return Math.min(ceiling, previous + increment * (1 - previous / ceiling));
}

export function recoverShotBloom(def, bloom, previousSinceShot, dt) {
  if (bloom <= 0 || !def.inacc) return 0;
  if (dt <= 0) return bloom;
  const hold = Math.min(.10, def.stats.interval * .8);
  const recovery = Math.max(.01, def.inacc.recoverStand);
  const end = previousSinceShot + dt;
  if (end >= hold + 1.5 * recovery) return 0;
  const elapsed = Math.max(0, end - Math.max(previousSinceShot, hold));
  return bloom * 10 ** (-elapsed / recovery);
}

export function shotSpreadTangent(def, movementRadius, rawBloom, crouching = false, aimScale = 1) {
  const burst = rawBloom * (crouching ? .72 : 1);
  const pellet = def.pellets > 1 ? SHOTGUN_PATTERN_RADIUS : 0;
  return Math.hypot(movementRadius, burst, pellet) * aimScale;
}

// Invert the radial CDF of a circular Gaussian truncated at the HUD radius.
// This places more hits near the aim point without outliers beyond the cone.
// Unscoped snipers retain their separately authored empty-centre annulus.
export function sampleShotOffset(radius, hipMin = 0, hipMax = 0, random = Math.random) {
  if (radius <= 0 && hipMax <= 0) return { x: 0, y: 0 };
  const angle = random() * Math.PI * 2;
  const u = random();
  const r = hipMax > 0
    ? Math.sqrt(hipMin ** 2 + u * ((hipMax + radius) ** 2 - hipMin ** 2))
    : radius * Math.sqrt(-Math.log1p(-u * DISK_PROBABILITY) / DISK_FALLOFF);
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
}
