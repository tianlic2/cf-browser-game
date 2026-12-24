import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const [html, css, bootCss, main, audio, lobby] = await Promise.all([
  read('index.html'), read('styles/game.css'), read('styles/boot.css'),
  read('scripts/main.js'), read('scripts/audio.js'), read('scripts/lobby.js'),
]);

assert.match(html, /<title>暗潮行动 · UNDERTOW<\/title>/);
assert.match(html, /class="lobby-id">[\s\S]*?aria-label="暗潮行动 UNDERTOW"/);
assert.match(html, /class="ops-title">UNDERTOW<\/h1>/);
assert.match(html, /class="ops-kicker">暗潮行动<\/p>/);
assert.match(html, /正在进入大厅/);
assert.doesNotMatch(html, /id="(?:mapSelect|modeSelect|opsInvite)"/);
assert.match(html, /class="ops-mission">[\s\S]*?团队竞技/);
assert.match(html, /id="lobbyMapName">霜林遗宫<\/h2>/);
const locations = html.match(/<section class="ops-locations">([\s\S]*?)<\/section>/)?.[1];
assert.ok(locations, 'lobby includes the battlefield brief');
assert.equal(locations.match(/<img\b/g)?.length, 1, 'one battlefield poster');
assert.match(locations, /src="\.\/assets\/map-posters\/ruins\.jpg\?v=palace-1"/);
assert.match(locations, /class="ops-tactics">[\s\S]*?<p>[\s\S]*?钟楼.*地宫/);
const skin = await read('styles/operations.css');
assert.match(skin, /ops-word\.svg/);
assert.match(skin, /ops-mark\.svg/);
assert.match(await read('assets/ui/field/ops-word.svg'), /aria-label="UNDERTOW"/);
assert.match(html, /id="mapLoadScreen"[\s\S]*id="mapLoadName"[\s\S]*id="mapLoadProgress"/,
  'selected map gets its own loading screen');
assert.match(html, /data-battle="quarter"[^>]*>爆破模式 · 黑色城镇/);
assert.doesNotMatch(html, /id="fieldFile"/);
assert.deepEqual([...html.matchAll(/<button data-battle="([^"]+)"/g)].map(m=>m[1]).sort(),['canal','quarter','ruins']);
assert.match(main, /let MAP_ID = 'ruins'/);
assert.match(main, /name: '霜林遗宫', poster: '\.\/assets\/map-posters\/ruins\.jpg\?v=palace-1'/);
assert.match(main, /await import\('\.\/ruins_map\.js/);
assert.ok((await stat(new URL('assets/map-posters/ruins.jpg', root))).size > 100_000,
  'the palace has a local fallback poster');
for (const [phase, priority] of [['boot','high'],['lobby','auto'],['load','low']]) {
  const url = 'assets/ui/field/palace-' + phase + '.webp';
  const preloads = html.match(/<link rel="preload" as="image"[^>]*>/g).filter(tag=>tag.includes('href="./'+url+'"'));
  assert.equal(preloads.length, 1, phase+' art should be preloaded once');
  assert.equal(preloads[0].match(/fetchpriority="(\w+)"/)?.[1] || 'auto',priority);
  assert.ok((await stat(new URL(url,root))).size > 100_000);
}
assert.match(skin, /--ops-art:url\("\.\.\/assets\/ui\/field\/palace-boot\.webp"\)/);
assert.match(skin, /#menu\.ops:before\s*\{[^}]*background-image:url\("[^"]*palace-lobby\.webp"\)/);
assert.match(skin, /#mapLoadScreen \.boot-grid\s*\{[^}]*palace-load\.webp"\),var\(--map-poster\)/,
  'the map loading screen layers its own artwork over the original poster');
assert.doesNotMatch(html + skin, /ops-harbor\.webp|ruins-dawn\.webp/);
assert.match(main, /await image\.decode\(\)[\s\S]*?await prepareMap\(/,
  'poster is decoded before deferred map construction');
assert.doesNotMatch(html + lobby, /crossfire|穿越火线|战术突击|TACTICAL STRIKE|TACTICAL ASSAULT/i,
  'player-facing branding uses the current title');

for (const id of [
  'nicknameGate', 'nicknameInput', 'nicknameEnter', 'lobbyNickname', 'modernPlayerName',
  'hudMuteBtn', 'hudFullscreenBtn', 'hudPauseBtn', 'hudSession',
  'hpVal', 'hpFill', 'ammoMag', 'ammoReserve', 'weaponMode', 'enemyMinus', 'enemyCountVal', 'enemyPlus', 'mlDiff',
  'opsMembers', 'opsRoster', 'roomEnemyList', 'roomPlayerList', 'opsChat', 'roomChatLog', 'roomChatInput',
  'opsLoadout', 'renameNicknameBtn', 'nicknameCancel',
]) assert.match(html, new RegExp(`id="${id}"`), `modern shell contains #${id}`);

assert.match(html, /styles\/game\.css\?v=[a-z0-9-]+/i,
  'modern shell CSS has a cache-busting version');
assert.match(html, /styles\/boot\.css\?v=[a-z0-9-]+/,
  'deployment CSS has a cache-busting version');

assert.match(css, /#menu\.lobby[\s\S]*modern-room-grid[\s\S]*\.hud-utility/,
  'modern lobby and match chrome are both styled');
assert.match(css, /#menu\.lobby\s*\{[\s\S]{0,220}position:\s*fixed;[\s\S]{0,120}inset:\s*0;[\s\S]{0,120}z-index:\s*10;/,
  'modern lobby owns its full-screen stacking context instead of relying on legacy menu CSS');
assert.match(css, /\.nickname-gate\.hidden\s*\{\s*display:\s*none/,
  'first-run nickname gate can be dismissed');
assert.match(bootCss, /var\(--map-poster\) center \/ cover no-repeat/,
  'map loading artwork follows the selected map');
assert.match(bootCss, /\.boot-percent[\s\S]*\.boot-progress/,
  'loading percent and progress remain visible');

assert.match(main, /localStorage\.getItem\("tactical\.nickname"\)/,
  'nickname is restored locally');
assert.match(main, /localStorage\.setItem\("tactical\.nickname", clean\)/,
  'nickname is persisted locally');
assert.match(main, /shellParams\.get\("debugAutoStart"\) === "1"/,
  'automated gameplay can bypass the first-run gate');
assert.doesNotMatch(html, /match-hint|manualBoltHint|hudBackpackBtn|hudChatBtn/);
assert.match(main, /e\.code === "KeyB" && !e\.repeat\) toggleBackpack\(\)/);
assert.match(main, /if \(chat\.handleKey\(e\)\) return/);
assert.match(main, /bindHudAction\("hudPauseBtn", \(\) => \{[\s\S]*?openGameMenu\(\);\s*toggleMatchPause\(\);/);
assert.match(main, /sfx\.setMuted\(!sfx\.muted\)/);
assert.match(main, /requestFullscreen\(\)/);
assert.match(main, /const modeLabel = bombMode\(\)\?'爆破模式':'团队竞技'[\s\S]*?hudSession\.textContent = '本地 · ' \+ modeLabel/,
  'HUD identifies local team deathmatch');
assert.match(audio, /setMuted\(muted\)[\s\S]*setTargetAtTime/,
  'mute control changes the real audio buses');
for(const attr of ['data-tab','data-pane']){
  assert.deepEqual([...html.matchAll(new RegExp(attr+'="([^"]+)"','g'))].map(m=>m[1]),['play','storage']);
}
assert.match(html,/id="openForge"/);
assert.doesNotMatch(lobby+main,/lobbyArsenalRows|_renderManual|_renderArsenal/);

console.log('PASS: Frostfall Palace and Canal team deathmatch, lobby controls, loading screen, nickname flow and match HUD.');
