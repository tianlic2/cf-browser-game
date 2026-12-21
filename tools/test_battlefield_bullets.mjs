import fs from 'node:fs';
import assert from 'node:assert/strict';

const main = fs.readFileSync(new URL('../scripts/main.js', import.meta.url), 'utf8');
const marks = fs.readFileSync(new URL('../scripts/impact_marks.js', import.meta.url),'utf8');
const vfx = fs.readFileSync(new URL('../scripts/impact_vfx.js', import.meta.url), 'utf8');

assert.match(main, /const terminalImpact = impacts\[impacts\.length - 1\]/,
  'player tracer must derive its endpoint from the resolved hit sequence');
assert.match(main,/pendingPlayerTraces\.push\(\{weaponId:currentId, end:_playerTraceEnd\.clone\(\),style:progress\.fx\?signature\(def\.id,shotSkin,shotRank\)\?\.id:0\}\)/,
  'each shot must retain its own resolved end until the muzzle pose is ready');
assert.match(main,/vmCamera\.updateProjectionMatrix\(\);\s*flushPlayerTracers\(\);/,
  'resolve the muzzle after updating both camera projections');
assert.match(main,/else _playerTraceEnd\.copy\(origin\).addScaledVector\(dir, raycaster\.far\)/);
assert.doesNotMatch(main,/applyTracerLaunchCorrection|_playerTraceLaunchDir/);
assert.match(main,/raycaster\.set\(from,_enemyShotDir\);raycaster\.far=reach;[\s\S]*?interceptEnemyShot\(from,obstruction\?\.point\|\|mz,e\.damage\)/,
  'test the near wall and cage from the shooter before tracing beyond a protruding barrel');
assert.match(main,/_enemyShotDir\.subVectors\(aim,start\)[\s\S]*?raycaster\.set\(start,_enemyShotDir\)[\s\S]*?emitEnemyRound\(start,end,e\.gunId,\{hit\}\)[\s\S]*?queueEnemyImpact\(obstruction,_enemyShotDir,tracer\)/,
  'the aim, actual projectile, flyby and surface impact share the same muzzle ray');

assert.match(vfx, /this\.markLimit = 144/,
  'bullet marks must use a bounded circular instanced pool');
assert.match(vfx, /this\.markLife = 10/,
  'bullet marks must have a short, explicit lifetime');
assert.match(vfx, /this\.markFade = 2/,
  'bullet marks must fade before being removed');
assert.match(vfx, /mark\.t = Math\.min\(mark\.life, mark\.t \+ dt\)[\s\S]*?this\._syncMarks\(\)/,
  'the frame update must expire and compact old bullet marks');
assert.match(marks, /diffuseColor\.a \*= vInstanceOpacity/,
  'pooled bullet marks must fade independently without adding draw calls');
assert.match(vfx, /this\.markMesh\.raycast = \(\) => \{\}/,
  'visual bullet marks must never become raycast targets');
assert.match(marks,/new THREE\.MeshStandardMaterial\([\s\S]*?side:THREE\.DoubleSide,forceSinglePass:true,depthWrite:false/,
  'receiver-clipped decals share one lit double-sided draw');
assert.match(vfx, /normal\.dot\(incomingDirection\) > 0\) normal\.multiplyScalar\(-1\)/,
  'impact normals must face the shooter instead of pushing decals inside mirrored geometry');
assert.match(vfx, /for \(let i = 0; i < 40; i\+\+\)/,
  'tracers must use a fixed-size object pool');
assert.match(vfx, /head = Math\.min\(tracer\.distance, tracer\.initial \+ tracer\.speed \* tracer\.t\)/,
  'advance the player tracer in metres and stop at the real hit');
assert.match(vfx, /head = Math\.min\(tracer\.distance, travel\)[\s\S]*?tail = Math\.max\(0, travel - tracer\.segment\)/,
  'enemy tracers must use the original exposure length');
assert.match(vfx, /for \(const tracer of this\.tracers\) \{ tracer\.t = tracer\.life; tracer\.mesh\.visible = false; \}/,
  'match cleanup must hide every pooled tracer');
assert.match(vfx, /tracers: this\.tracers\.filter/,
  'debug stats must report active tracers');

console.log('battlefield bullet VFX checks passed');
