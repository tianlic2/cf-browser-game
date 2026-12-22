import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const [enemies, main, html, fox] = await Promise.all([
  readFile(new URL('scripts/enemies.js', root), 'utf8'),
  readFile(new URL('scripts/main.js', root), 'utf8'),
  readFile(new URL('index.html', root), 'utf8'),
  readFile(new URL('scripts/enemy_model.js', root), 'utf8'),
]);

assert.match(fox, /this\.deathTime=Math\.min\(\.7,this\.deathTime\+dt\)/,
  'the public soldier finishes falling after 0.70 seconds');
assert.match(enemies, /const NATIVE_DEATH_FALL = 0\.70/);
assert.match(enemies, /const CORPSE_GROUND_HOLD = 1\.0/,
  'the grounded corpse hold is one second');
assert.match(enemies, /return this\.corpseFallDuration \+ CORPSE_GROUND_HOLD/,
  'corpse cleanup begins after the fall plus the grounded hold');
assert.match(enemies, /return this\.dead && this\.corpseT >= this\.corpseLifetime/,
  'corpse pooling uses the direct lifetime threshold');
assert.doesNotMatch(enemies, /CORPSE_SINK|this\.tilt\.position\.y -= sink/,
  'the corpse no longer sinks below the floor');
assert.doesNotMatch(enemies, /drop\.group\.scale\.setScalar\(fade\)/,
  'the detached helmet is removed with the corpse instead of shrinking away');
assert.match(fox,/this\.helmetMeshes=\[this\.meshes\[2\]\]/,
  'the public soldier has an authored helmet');
assert.match(fox,/detachHelmet\(\)[\s\S]*?source\.geometry\.clone\(\)[\s\S]*?this\.helmetAnchor\.visible=source\.visible=false/,
  'the detached helmet is independent of the dying soldier');
assert.match(fox,/this\.helmetAnchor\.visible=true[\s\S]*?this\.helmetMeshes\[0\]\.visible=true/,
  'pooled soldiers show the helmet again on reuse');
assert.match(enemies, /add\(new THREE\.Vector3\(0, 4\.25, 0\)\)/,
  'a lethal headshot launches the detached helmet visibly upward');
assert.match(enemies, /drop\.bounces === 0 && impactSpeed > 1\.25/,
  'the helmet performs at most one restrained landing bounce');
assert.match(enemies, /drop\.velocity\.set\(0, 0, 0\)[\s\S]*drop\.landed = true/,
  'the helmet reaches a stable grounded state before cleanup');

assert.match(main, /enemyDrop: lifecycle\?\.enemyDrop === true/,
  'enemy weapon drops have an explicit lifecycle type');
assert.match(main, /if \(it\.enemyDrop\) \{[\s\S]*?it\.age \+= dt;[\s\S]*?scene\.remove\(it\.root\)/,
  'enemy weapon drops expire and are removed from the scene');
const enemyBranch = main.match(/if \(it\.enemyDrop\) \{[\s\S]*?\n    \} else if/)?.[0] || '';
assert.ok(enemyBranch, 'enemy weapon drop update branch exists');
assert.doesNotMatch(enemyBranch, /rotation\.y|Math\.sin/,
  'enemy weapon drops neither rotate nor bob');
assert.match(main, /const GROUND_MAX = 10/,
  'the ground keeps at most ten guns in total');
assert.match(main, /const ENEMY_DROP_LIFETIME = 20/,
  'enemy guns keep an independent twenty-second lifetime');
assert.match(main, /while \(groundItems\.length > GROUND_MAX\) scene\.remove\(groundItems\.shift\(\)\.root\)/,
  'the oldest gun is removed first when the cap is exceeded');
assert.match(main, /enemyDrop: true,[\s\S]*?lifetime: ENEMY_DROP_LIFETIME,[\s\S]*?restYaw: e\.group\.rotation\.y/,
  'enemy weapon lifetime is decoupled from corpse cleanup while preserving death yaw');
const move=main.slice(main.indexOf('function updateGroundItems('),main.indexOf('function clearGroundItems('));
assert.doesNotMatch(move,/\.rotation|\.quaternion|Math\.sin|position\.y\s*=/,
  'no spinning in flight, no bobbing at rest');
assert.match(move,/if \(p >= 1\)[\s\S]*?it\.throwMotion = null;[\s\S]*?sfx\.weaponLand\(/,
  'landing triggers a single contact');
assert.match(main, /PLAYER_DROP_FORWARD = 1\.35[\s\S]*?GROUND_PICKUP_RADIUS = 1\.15/,
  'player guns spawn just beyond the unchanged pickup radius');
assert.match(main, /const PLAYER_DROP_FLIGHT_TIME = \.52/,
  'player drops use a short authored throw interval');
assert.match(main, /playerThrow: \{ start: dropStart\.toArray\(\), yaw: player\.yaw \}/,
  'the player drop begins at the first-person hand-side launch position');
assert.match(main, /q \* q \* motion\.start\.x[\s\S]*?2 \* q \* p \* motion\.control\.y[\s\S]*?p \* p \* motion\.end\.z/,
  'the dropped gun follows a quadratic forward arc to the ground');
assert.match(main, /root\.rotation\.y = Number\.isFinite\(playerThrow\.yaw\) \? playerThrow\.yaw : 0/,
  'the thrown gun keeps its original heading');
assert.match(main, /true, ammo, \{[\s\S]*?playerThrow: \{/,
  'player-dropped guns remain armed while receiving the throw lifecycle');
assert.doesNotMatch(main, /d > 2\.2/,
  'the old walk-away-and-return pickup gate is removed');
assert.match(html, /main\.js\?v=/,
  'the entry page invalidates the gameplay module cache');

console.log('PASS: corpses still clear quickly, enemy guns persist for 20s with a ten-gun cap, and player drops are immediately armed.');
