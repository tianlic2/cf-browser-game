// aimPunch is the player's sight offset in game degrees. The shot that caused
// the kick has already been resolved when applyShotRecoil is called.
const automaticPaths = new WeakMap();

function smooth(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// Keep each weapon's authored axes. The opening shots climb nearly straight
// up; adjacent samples carry lateral movement through the sustained burst.
function recoilPath(def) {
  const source = def.pattern;
  if (!def.fullAuto || source.length < 5 || def.type === 'shotgun') return source;
  if (automaticPaths.has(source)) return automaticPaths.get(source);

  const last = source.length - 1;
  const path = source.map(([x, y], i) => {
    if (i === 0) return [x, y];
    const burst = smooth((i - 1) / 6);
    const nearby = (source[i - 1][0] + 2 * x + source[Math.min(i + 1, last)][0]) * .25;
    return [(x + (nearby - x) * burst) * (.50 + .50 * burst), y * (.90 + .10 * burst)];
  });
  automaticPaths.set(source, path);
  return path;
}

// Larger magazines can outlast their authored path. Turn smoothly through
// its settled end instead of accumulating the last lateral delta forever.
function curvePosition(phase, last) {
  if (phase <= last) return phase;
  const length = Math.max(1, Math.min(12, Math.round(last * .42)));
  return last - length * .5 * (1 - Math.cos(Math.PI * (phase - last) / length));
}

function sample(path, position, axis) {
  const i = Math.floor(position), a = path[i][axis];
  const b = path[Math.min(path.length - 1, i + 1)][axis];
  return a + (b - a) * (position - i);
}

function riseTime(def) {
  const duration = def.type === 'sniper' || def.type === 'shotgun' ? .058 :
    def.type === 'pistol' ? .038 : .046;
  return Math.min(duration, def.punchHold ?? .15, (def.stats?.interval ?? .1) * .65);
}

export function resetShotRecoil(state) {
  state.aimPunch.x = 0;
  state.aimPunch.y = 0;
  state.recoilIdx = 0;
  state.recoilPhase = 0;
  state.recoilKickX = 0;
  state.recoilKickY = 0;
  state.sinceShot = 99;
}

export function applyShotRecoil(state, def, scale = 1) {
  const gap = state.sinceShot;
  state.sinceShot = 0;
  if (!def.pattern || def.pattern.length < 2) return 0;
  const hold = def.punchHold ?? .15, reset = def.recoilReset ?? .55;
  const rested = reset > hold ? smooth((gap - hold) / (reset - hold)) : Number(gap >= reset);
  const phase = (state.recoilPhase ?? state.recoilIdx) * (1 - rested);
  const path = recoilPath(def), last = path.length - 1;
  const a = curvePosition(phase, last), b = curvePosition(phase + 1, last);
  const lateral = sample(path, b, 0) - sample(path, a, 0);
  const x = lateral * scale;
  const y = (sample(path, b, 1) - sample(path, a, 1)) * scale;
  const immediate = riseTime(def) > 0 ? .42 : 1;
  state.aimPunch.x += x * immediate;
  state.aimPunch.y += y * immediate;
  state.recoilKickX = (state.recoilKickX ?? 0) + x * (1 - immediate);
  state.recoilKickY = (state.recoilKickY ?? 0) + y * (1 - immediate);
  state.recoilPhase = phase + 1;
  state.recoilIdx = Math.floor(state.recoilPhase);
  // The viewmodel spring takes this same signed impulse in its own axes.
  return lateral;
}

// Integral of a return rate that ramps from zero to one. Evaluating both
// endpoints applies only the part of this frame that lies past the hold.
function returnClock(time, hold) {
  const elapsed = Math.max(0, time - hold);
  const ramp = Math.min(.065, Math.max(.025, hold * .4));
  return elapsed < ramp ? elapsed * elapsed / (2 * ramp) : elapsed - ramp * .5;
}

export function stepShotRecoil(state, def, dt) {
  if (!(dt > 0)) return;
  const before = state.sinceShot, now = Math.min(999, before + dt);
  state.sinceShot = now;
  if (now + 1e-10 >= (def.recoilReset ?? .55)) {
    state.recoilPhase = 0;
    state.recoilIdx = 0;
  }
  const punch = state.aimPunch;
  if (state.recoilKickX || state.recoilKickY) {
    const rise = riseTime(def);
    // The unspent fraction follows a cubic ease-out. A frame that crosses
    // the peak delivers the exact remaining impulse.
    const left = now >= rise ? 0 : ((rise - now) / (rise - before)) ** 3;
    punch.x += state.recoilKickX * (1 - left);
    punch.y += state.recoilKickY * (1 - left);
    state.recoilKickX *= left;
    state.recoilKickY *= left;
  }
  const hold = def.punchHold ?? .15;
  if (now <= hold || (!punch.x && !punch.y)) return;
  const elapsed = returnClock(now, hold) - returnClock(before, hold);
  const exp = def.punchDecay?.exp ?? 6, lin = def.punchDecay?.lin ?? 10;
  const length = Math.hypot(punch.x, punch.y);
  // Exact solution of dL/dt = -exp*L - lin, including its finite stop.
  const remaining = exp > 0 ? length * Math.exp(-elapsed * exp) +
    lin * Math.expm1(-elapsed * exp) / exp : length - lin * elapsed;
  const ratio = Math.max(0, remaining) / length;
  punch.x *= ratio;
  punch.y *= ratio;
}
