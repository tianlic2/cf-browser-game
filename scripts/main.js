import {editionPacks} from './editions/catalog.js';
import { createMouseSensitivity, bindMouseSensitivity } from './mouse_sensitivity.js?v=jump-sensitivity-1';
import { createFullscreenKeyboardGuard } from './fullscreen_keyboard.js?v=edge-stability-1';
import { installBrowserShortcutGuard } from './browser_shortcuts.js?v=edge-stability-1';
import { consumeGraphicsRecovery, installGraphicsRecovery } from './graphics_recovery.js?v=edge-stability-1';
import { enemyRoundProfile, closestBulletPass } from './enemy_ballistics.js?v=approach-1';
import { stepLandingView, steerAirMovement, ballisticDisplacement, ballisticPeakRise, duckTransition, applyDuckTransition } from './player_jump_motion.js?v=cf-duck-jump-1';
import { flightMotion } from './player_flight.js';
import { PUBLIC_CF_WEAPONS } from './public_weapons.js';
import {updateHeading, updateMagazine, updateVitals, matchNotice} from './match_hud.js';
// ===== CrossFire FPS - 主游戏（运输船 · 团队竞技 · CF 手感）=====
import * as THREE from "three";
import { makeGLTFLoader } from "./gltf.js";
import { SFX } from "./audio.js?v=pass-field-4";
import { hasDirectRainPath as hasDirectShipSoundPath } from './transport_rain_acoustics.js';
let createHarborRifleModel, createHarborRifleView, HARBOR_ACTION_SECONDS;
import { EnemyManager, ENEMY_TUNING } from "./enemies.js?v=approach-1";
import { loadTransportCharacterSurfaces, setTransportFoxSurface } from './transport_character_surfaces.js';
import { setTransportHandSurfaces } from './transport_hand_surfaces.js';
import { setEnemyMuzzleTexture } from "./enemy_model.js";
import { ClassicView } from "./classic_view.js?v=kukri-unified-hands-2";
import { loadScarLightView, SCAR_LIGHT_SELECT_DURATION,
  SCAR_LIGHT_FIRE_CLIPS } from './scar_light.js?v=transport-hand-surfaces-1';
import { ADMITTED_GAMEBANANA, loadAdmittedGameBananaView } from './admitted_gamebanana.js?v=transport-hand-surfaces-1';
import { CF_VANILLA } from './cf_vanilla_catalog.js?v=cfv-awp-name-2';
import { CF_VANILLA_POSES } from './cf_vanilla_visuals.js?v=approved-m4-1';
import { AWM_DRAW_TIME_SPLIT, awmDrawSourcePhase, awmDrawTimePhase } from './awm_nature_draw.js?v=draw-6';
import { AWM_BOLT_DURATION, awmBoltElapsedAt, awmBoltSourceAt } from './awm_nature_bolt.js?v=bolt-20';
import { loadAuthoredViews } from "./authored_view.js?v=orient3";
import { KNIFE, knifePose } from "./melee.js?v=weapon-tuning-1";
import { GRENADE, advanceGrenade, sweepGrenade, grenadePose } from "./grenades.js?v=ruins-wards-1";
import { GrenadeVfx } from "./grenade_vfx.js?v=flight-blast-1";
import { BioMode } from "./bio_mode.js?v=jump-feel-1";
import { Zone13Presentation } from "./zone13_presentation.js?v=initial-eight-1";
import { BIO_INITIAL_ZOMBIES, BIO_NPC_COUNT, refillTwoMagazines, bioDamageBadges } from "./bio_rules.js?v=initial-eight-1";
import { HUMAN_RUN_SPEED, weaponMoveScale } from "./move_speed.js?v=weapon-weight-1";
import { ImpactVfx } from "./impact_vfx.js?v=approach-1";
import { BrowseCharacter } from "./browse_character.js";
import { BrowseCamera } from "./browse_camera.js";
import { loadFoxSoldier, cloneFoxForVisit } from "./fox_soldier.js?v=npc-natural-2";
import { VIEWMODEL_BOB_DISTANCE, viewmodelBobProfile } from "./viewmodel_bob.js?v=kn57-bob-1";
import { createLookInertiaState, lookInertiaScreenScale,
  pushLookInertia, resetLookInertia, stepLookInertia } from "./viewmodel_look_inertia.js?v=akgold-screen-sway-1";
import { GroundNavigation } from "./navigation.js?v=lingyin-game-update-1-npc-waypoint-1";
import { indexStaticBrushes, brushCandidates, intersectsBrush, brushSupport, brushSupportIsExposed, brushBottom, canMoveThroughBrushes,
  brushClusterEscape, jumpVelocityForHeightScale, shouldSnapDownToSupport,
  preserveCameraAcrossGroundStep, decayGroundViewOffset } from "./brush_collision.js?v=ruins-1";
import { sweepActorAxis, overlapsActors, findActorSpawn } from "./actor_collision.js";
import { chooseDistributedSpawnIndex } from './distributed_spawns.js';
import { ViewArms, ARM_ANCHORS, ELBOWS, MAGWELL } from "./viewarms.js?v=orient5";
import { prepareMapMaterials, prepareMapTextures } from "./map_material_warmup.js?v=2";
import { RenderBudget } from './render_budget.js?v=edge-stability-1';
import {
  SKINS, STOCK, DEFAULT_SKIN, DEFAULT_MUZZLE,
  skinsFor, findSkin, isSkinned, skinLabel, paintSkin, modelOf, allModelSkins,
} from "./skins.js?v=editions-1";
import { buildGunCatalog, worldModel, enemyModel, randomGunRoll } from "./guncatalog.js?v=approach-1";
import { Chat } from "./chat.js";
import { makeBlobShadow } from "./blobshadow.js";
// IBL 去蓝的唯一实现（规则、推导与**实测的剂量–反应**都在 envtame.js 的文件头）
import { tameEnvIntensity as tameWorldEnv } from "./envtame.js";
import { weaponIconSvg, headshotBadgeSvg, killMedalSvg } from "./icons.js?v=hbr7-1";
import { Minimap, mmVisible } from "./minimap.js";
import { Lobby } from "./lobby.js?v=room-ui-1";
import { weaponPreview } from "./weapon_preview.js?v=atelier-1";
import { rollHeadshotDamage, rollBodyshotDamage } from "./headshot_damage.js?v=awm-nature-1";
import { movementSpreadTangent, shotSpreadTangent, sampleShotOffset, bloomAfterShot, recoverShotBloom } from "./shot_spread.js?v=firing-range-1";
import { applyShotRecoil, stepShotRecoil, resetShotRecoil } from "./shot_recoil.js?v=firing-range-1";
import { isHeadshotIntersection } from "./head_hit.js?v=zombie-head-height-1";
import { createShotShakeState, resetShotShake, triggerShotShake, stepShotShake } from "./shot_feedback.js?v=gamebanana-admitted-1";
import { createNpcNamePool } from './npc_names.js';
import { npcRankForDifficulty } from './npc_ranks.js?v=1';
import { applyTracerLaunchCorrection, tracerMuzzleKey, tracerMuzzleProfile } from './tracer_muzzle.js?v=1';
import { WEAPON_TUNING } from './weapon_tuning.js?v=cfv-awp-damage-1';
import { loadBioZombieView } from './bio_zombie_view.js?v=kukri-hand-material-2';
import { PlayerSkillSystem, PLAYER_SKILL_RULES } from './player_skills.js?v=enemy-flyby-1';

// GitHub Pages is a public redistribution target. Several reviewed weapon and
// bio-map packages are licensed for this user's local game only and remain
// gitignored, so the public build must never advertise or preload them. Local
// HTTP/file previews keep the complete game unchanged.
const PUBLIC_DEPLOY = /\.github\.io$/i.test(globalThis.location?.hostname || '')
  || new URLSearchParams(globalThis.location?.search || '').has('publicDeploy');
// Original high-detail rifle stays local, including its geometry/contact code.
if (!PUBLIC_DEPLOY) {
  const [model, view] = await Promise.all([
    import('./harbor_rifle_model.js?v=contact-4'),
    import('./harbor_rifle_view.js?v=contact-4'),
  ]);
  createHarborRifleModel=model.createHarborRifleModel;
  createHarborRifleView=view.createHarborRifleView;
  HARBOR_ACTION_SECONDS=view.HARBOR_ACTION_SECONDS;
}

import { MultiplayerClient } from './multiplayer.js?v=online-room-1';

// ---------- DOM ----------
const viewport = document.getElementById("viewport");
const hud = document.getElementById("hud");
const menu = document.getElementById("menu");
const gameover = document.getElementById("gameover");
const bootScreen = document.getElementById("bootScreen");
const bootPercent = document.getElementById("bootPercent");
const bootFill = document.getElementById("bootProgressFill");
const bootBar = document.getElementById("bootProgress");
const bootStatus = document.getElementById("bootStatus");
const bootDetail = document.getElementById("bootDetail");
const shellParams = new URLSearchParams(location.search);
const nicknameGate = document.getElementById("nicknameGate");
const nicknameInput = document.getElementById("nicknameInput");
const nicknameEnter = document.getElementById("nicknameEnter");
const nicknameCancel = document.getElementById("nicknameCancel");
const nicknameTitle = document.getElementById("nicknameTitle");
const nicknameHint = document.getElementById("nicknameHint");
const renameNicknameBtn = document.getElementById("renameNicknameBtn");
const renameNicknameCardBtn = document.getElementById("renameNicknameCardBtn");
const nicknamePreview = shellParams.get("nicknamePreview") === "1";
let nicknameEditing = false;
let playerNickname = "";
try { playerNickname = (localStorage.getItem("tactical.nickname") || "").trim().slice(0, 16); }
catch { /* private browsing or disabled storage: keep a session-only nickname */ }
if (!playerNickname) playerNickname = `新兵${String(Math.floor(1000 + Math.random() * 9000))}`;

function applyPlayerNickname(value, persist = false) {
  const clean = String(value || "").trim().replace(/\s+/g, " ").slice(0, 16) || playerNickname;
  playerNickname = clean;
  // The gate is only shown after asynchronous boot, so this later module binding exists.
  PLAYER_NAME = clean;
  if (nicknameInput) nicknameInput.value = clean;
  const lobbyName = document.getElementById("lobbyNickname");
  const roomName = document.getElementById("modernPlayerName");
  const classicHost = document.getElementById("classicRoomHost");
  if (lobbyName) lobbyName.textContent = clean;
  if (roomName) roomName.textContent = clean;
  if (classicHost) classicHost.textContent = clean;
  if (persist) {
    try { localStorage.setItem("tactical.nickname", clean); } catch { /* session-only fallback */ }
  }
  lobby?.refresh();
}

function openNicknameGateIfNeeded() {
  applyPlayerNickname(playerNickname);
  if (!nicknameGate) return;
  // Automated gameplay/viewmodel QA must never be blocked by a first-run dialog.
  const bypass = shellParams.get("debugAutoStart") === "1" || VIEWMODEL_TUNER_ACTIVE;
  let hasSavedName = false;
  try { hasSavedName = !!localStorage.getItem("tactical.nickname"); } catch { /* no persistence */ }
  nicknameGate.classList.toggle("hidden", bypass || (!nicknamePreview && hasSavedName));
  if (!nicknameGate.classList.contains("hidden")) {
    configureNicknameGate(false);
    requestAnimationFrame(() => { nicknameInput?.focus(); nicknameInput?.select(); });
  }
}

function configureNicknameGate(editing) {
  nicknameEditing = !!editing;
  if (nicknameTitle) nicknameTitle.textContent = editing ? "修改游戏昵称" : "设置游戏昵称";
  if (nicknameHint) nicknameHint.textContent = editing
    ? "新昵称会立即用于大厅、战绩、击杀信息，并只保存在本机。"
    : "昵称只保存在本机，用于大厅、战绩与训练记录。";
  if (nicknameEnter) nicknameEnter.textContent = editing ? "保存昵称" : "进入大厅";
  if (nicknameCancel) nicknameCancel.hidden = !editing;
}

function openNicknameEditor() {
  if (!nicknameGate) return;
  configureNicknameGate(true);
  if (nicknameInput) nicknameInput.value = playerNickname;
  nicknameGate.classList.remove("hidden");
  requestAnimationFrame(() => { nicknameInput?.focus(); nicknameInput?.select(); });
}

function confirmNickname() {
  applyPlayerNickname(nicknameInput?.value, true);
  nicknameGate?.classList.add("hidden");
  nicknameInput?.blur();
  nicknameEditing = false;
}
function cancelNicknameEdit() {
  if (!nicknameEditing) return;
  if (nicknameInput) nicknameInput.value = playerNickname;
  nicknameGate?.classList.add("hidden");
  nicknameInput?.blur();
  nicknameEditing = false;
}
nicknameEnter?.addEventListener("click", confirmNickname);
nicknameCancel?.addEventListener("click", cancelNicknameEdit);
renameNicknameBtn?.addEventListener("click", openNicknameEditor);
renameNicknameCardBtn?.addEventListener("click", openNicknameEditor);
nicknameInput?.addEventListener("keydown", (event) => {
  event.stopPropagation();
  if (event.code === "Enter") { event.preventDefault(); confirmNickname(); }
  else if (event.code === "Escape" && nicknameEditing) { event.preventDefault(); cancelNicknameEdit(); }
});
const bootWeights = { assets: .59, skins: .15, audio: .22, ready: .04 };
const bootParts = { assets: 0, skins: 0, audio: 0, ready: 0 };
let bootStage = "actors";
function bootPart(part, fraction) {
  if (!bootScreen || bootScreen.classList.contains("is-error") || !Object.hasOwn(bootParts, part)) return;
  bootParts[part] = Math.max(bootParts[part], Math.min(1, Math.max(0, fraction)));
  const value = Math.min(99, Math.floor(100 * Object.entries(bootParts)
    .reduce((sum, [key, done]) => sum + bootWeights[key] * done, 0)));
  bootPercent.firstChild.nodeValue = String(value);
  bootFill.style.width = value + "%";
  bootBar.setAttribute("aria-valuenow", String(value));
}
function bootPhase(stage, status, detail = "") {
  if (!bootScreen) return;
  bootStage = stage;
  bootStatus.textContent = status;
  bootDetail.textContent = detail;
  const order = ["actors", "audio", "ready"];
  const active = order.indexOf(stage);
  for (const el of bootScreen.querySelectorAll("[data-boot-step]")) {
    const index = order.indexOf(el.dataset.bootStep);
    el.classList.toggle("is-active", index === active);
    el.classList.toggle("is-done", index < active);
  }
}
function bootFinish() {
  if (!bootScreen || bootScreen.classList.contains("is-error")) return;
  bootPhase("ready", "基础资源就绪，即将进入大厅", "地图将在开局时加载");
  bootParts.ready = 1;
  bootPercent.firstChild.nodeValue = "100";
  bootFill.style.width = "100%";
  bootBar.setAttribute("aria-valuenow", "100");
  setTimeout(() => {
    menu.inert = false;
    bootScreen.classList.add("is-complete");
    openNicknameGateIfNeeded();
    setTimeout(() => bootScreen.remove(), 500);
  }, 220);
}
function bootFail(error) {
  console.error("游戏初始化失败", error);
  if (!bootScreen) return;
  bootScreen.classList.add("is-error");
  bootStatus.textContent = "资源部署失败";
  bootDetail.textContent = String(error?.message || error).slice(0, 100);
  document.getElementById("bootRetry").hidden = false;
}
// 大厅（scripts/lobby.js 的实例）。在 `init()` 的**第一句**创建 —— 必须早于
// `buildMenuMatch()`（它会往大厅顶栏写徽章）。节点缺失时 lobby.js 自己转静默禁用，
// 所以这里判空只为「旧 index.html 缓存」那一类场景兜底，不是常规分支。
let lobby = null;
const fxLayer = document.getElementById("fx-layer");
const cross = document.getElementById("crosshair");
const CROSSHAIR_STYLE_IDS = ["classic", "wide", "fine", "cross", "tshape", "dot", "ring", "hybrid"];
function applyCrosshairStyle(styleId, persist = false) {
  const safeId = CROSSHAIR_STYLE_IDS.includes(styleId) ? styleId : "classic";
  for (const id of CROSSHAIR_STYLE_IDS) cross.classList.toggle(`style-${id}`, id === safeId);
  document.querySelectorAll("[data-crosshair-style]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.crosshairStyle === safeId));
  });
  if (persist) {
    try { localStorage.setItem("cf.crosshairStyle", safeId); } catch { /* storage may be disabled */ }
  }
}
let savedCrosshairStyle = "classic";
try {
  const storedCrosshairStyle = localStorage.getItem("cf.crosshairStyle");
  if (CROSSHAIR_STYLE_IDS.includes(storedCrosshairStyle)) savedCrosshairStyle = storedCrosshairStyle;
} catch { /* use the default when storage is unavailable */ }
applyCrosshairStyle(savedCrosshairStyle);
document.querySelectorAll("[data-crosshair-style]").forEach(button => {
  button.addEventListener("click", () => applyCrosshairStyle(button.dataset.crosshairStyle, true));
});
const CROSSHAIR_DEFAULT_COLOR = "#e8e4da";
function normalizedCrosshairColor(color) {
  return /^#[0-9a-f]{6}$/i.test(color || "") ? color.toLowerCase() : CROSSHAIR_DEFAULT_COLOR;
}
function applyCrosshairColor(color, persist = false) {
  const safeColor = normalizedCrosshairColor(color);
  cross.style.setProperty("--crosshair-color", safeColor);
  document.querySelectorAll(".crosshair-choice-preview").forEach(preview => {
    preview.style.setProperty("--crosshair-color", safeColor);
  });
  document.querySelectorAll("[data-crosshair-color]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.crosshairColor.toLowerCase() === safeColor));
  });
  const custom = document.getElementById("crosshairCustomColor");
  if (custom && custom.value.toLowerCase() !== safeColor) custom.value = safeColor;
  if (persist) {
    try { localStorage.setItem("cf.crosshairColor", safeColor); } catch { /* storage may be disabled */ }
  }
}
let savedCrosshairColor = CROSSHAIR_DEFAULT_COLOR;
try { savedCrosshairColor = normalizedCrosshairColor(localStorage.getItem("cf.crosshairColor")); }
catch { /* use the default when storage is unavailable */ }
applyCrosshairColor(savedCrosshairColor);
document.querySelectorAll("[data-crosshair-color]").forEach(button => {
  button.addEventListener("click", () => applyCrosshairColor(button.dataset.crosshairColor, true));
});
document.getElementById("crosshairCustomColor")?.addEventListener("input", event => {
  applyCrosshairColor(event.currentTarget.value, true);
});
const hpVal = document.getElementById("hpVal");
const hpFill = document.getElementById("hpFill");
const ammoVal = document.getElementById("ammoVal");
const ammoMag = document.getElementById("ammoMag");
const ammoReserve = document.getElementById("ammoReserve");
const hudWeaponIcon = document.getElementById("hudWeaponIcon");
const aceBadge = document.getElementById("aceBadge");
const ammoFill = document.getElementById("ammoFill");
const teamScoreVal = document.getElementById("teamScoreVal");
const enemyScoreVal = document.getElementById("enemyScoreVal");
const roundTimeEl = document.getElementById("roundTime");
const limitVal = document.getElementById("limitVal");
const toast = document.getElementById("toast");
const killfeed = document.getElementById("killfeed");
const streakEl = document.getElementById("streak");
// 连杀窗口倒计时（常驻，见 updateStreakHud）+ 高档位的全屏边缘辉光
const streakTimerEl = document.getElementById("streakTimer");
const streakTimerNumEl = document.getElementById("streakTimerNum");
const streakTimerFillEl = document.getElementById("streakTimerFill");
const streakFlashEl = document.getElementById("streakFlash");
const killIconEl = document.getElementById("killIcon");
const killBurstEl = document.getElementById("killBurst");
const hitdir = document.getElementById("hitdir");
const flashOverlay = document.getElementById("flashOverlay");
const scopeEl = document.getElementById("scope");
const scarScopeEl = document.getElementById("scarScope");
const scoreboardEl = document.getElementById("scoreboard");
const deathEl = document.getElementById("deathScreen");
const deathKillerEl = document.getElementById("deathKiller");
const deathWeaponEl = document.getElementById("deathWeapon");
const deathFillEl = document.getElementById("deathFill");
const deathCountdownEl = document.getElementById("deathCountdown");
const deathKillerHealthEl = document.getElementById("deathKillerHealth");
const deathWeaponIconEl = document.getElementById("deathWeaponIcon");
const deathWeaponMetaEl = document.getElementById("deathWeaponMeta");
const deathKillerMarkerEl = document.getElementById("deathKillerMarker");
const deathMarkerNameEl = document.getElementById("deathMarkerName");
const deathMarkerDistanceEl = document.getElementById("deathMarkerDistance");

// ---------- 常量 ----------
const EYE = 1.62;
const CROUCH_EYE = 1.02;
const PLAYER_RADIUS = 0.45;
// 站立时头顶的高度（下蹲不参与判定：碰撞体是按「站着能不能过」算的）。
// 只被 colliders 的 y0 用到 —— 判断一个悬空物（天桥 / 舱室屋顶）是在头顶还是在身前。
const PLAYER_TOP = 1.78;
// Source/CF-style duck hull: crouching changes the physical capsule as well as
// the camera. 1.12m keeps the crouched eye inside the hull and leaves enough
// clearance for the authored Zone13 second-floor window route.
const CROUCH_TOP = 1.12;
// 一个「台阶」的最大高度：矮于它的碰撞体不挡人，只当作可以迈上去的台面。
// 0.4m 的舷侧走道、0.345m 的甲板舱盖都靠它变成能走上去的地方；
// 0.93m 的木箱 / 1.85m 的箱堆 / 2.43m 的集装箱仍然要跳。
const STEP_H = 0.5;

// CF 没有冲刺键：默认就是奔跑，Shift 是静步潜行
const RUN_SPEED = HUMAN_RUN_SPEED;
const SNEAK_SPEED = 3.5;
const CROUCH_SPEED = 3.0;
const GRAVITY = 21;
const JUMP_VEL = 7.5;
const ACCEL_GROUND = 14; // 地面加速度
const ACCEL_AIR = 4;     // 空中转向加速度，单位 m/s²
const COYOTE_TIME = 0.1;
const JUMP_BUFFER = 0.12;

const BASE_FOV = 75;
// 两级变倍照抄 CS 的 AWP（`WeaponDefs.js` 的 `zoom: [30.5, 7.5]`，2.75× / 11.4×）。
// 原值 22 / 11 是 CF 的量级，比 CS 收得更紧 —— 换成 CS 的口径后一级镜的开阔度明显变大，
// 更适合我们这张 40×68m 的运输船甲板（22° 时几乎只剩一条缝）。
const SCOPE_FOV = 30.5; // 一级镜
const SCOPE_FOV2 = 7.5; // 二级镜
// 白虎枪身是开放式矩形反射瞄具，不是狙击镜。50° 相对 75° 基础视野约为 1.65×；
// 倍率需要在实战里能明确辨认，同时仍保留镜外视野。准心始终固定在画面中心。
const SCAR_SCOPE_FOV = 50;
const SCAR_SCOPE_RECOIL_SCALE = .4;
const SCAR_SCOPE_SPREAD_SCALE = .4;
const SCAR_SCOPE_ENTER_TIME = .24;
const SCAR_SCOPE_EXIT_TIME = .18;
const SCAR_SCOPE_FIRE_ANIM_SCALE = .22;
// 世界相机负责真正的放大；视模相机只使用温和的广角来控制占屏。过大的视模 FOV
// 会把原模型刻意藏在画面外的袖口末端拍进来，看起来就像手臂被硬截断，也会把枪身
// 压成夸张的长条。82° 配合适度整体缩放，在减小下方遮挡的同时保留原生双手
// 的自然透视。开镜时只把有限长度的前臂袖口平滑淡出，手套和枪械骨骼仍完整渲染，
// 避免把袖口网格的人工截面误看成人物手臂被切断。
const SCAR_SCOPE_VIEWMODEL_FOV = 82;
const SCAR_SCOPE_VIEW_SCALE = .55;
const SCAR_SCOPE_VIEW_POSE = Object.freeze({ x: -.133, y: .034, z: .04, pitch: 0, yaw: 0, roll: 0 });

// ---------- 渲染器 / 场景 / 相机 ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
const graphicsStorage=(()=>{try{return window.localStorage;}catch{return null;}})();
const graphicsRecoveryBoot=consumeGraphicsRecovery(graphicsStorage);
const mouseSensitivity=createMouseSensitivity(graphicsStorage);
const renderBudget=new RenderBudget(graphicsRecoveryBoot?{maxPixels:1800000,maxDpr:1}:{});
renderer.setPixelRatio(renderBudget.setViewport(window.innerWidth,window.innerHeight,window.devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
// 曝光是**唯一色相中性**的亮度旋钮：调它不会把画面重新推回蓝。IBL 从 1.0 降到 0.35
// 之后整体暗了约 15%（实测四个机位的全图均值），用天光补回来只能补**背光面**
// （天光是定向的），受光面的落差得靠曝光补。1.05 → 1.18 是照
// 「受光甲板仍要是 DESIGN.md 里那个近黑炭灰」定的 —— 再高甲板就浮到中灰了。
renderer.toneMappingExposure = 1.18;
// 两通道渲染（世界 + 视模）自己管清屏，不能让 three 在每次 render 时自动清 ——
// 自动清会把视模通道刚画上的东西一起抹掉。
renderer.autoClear = false;
// **默认值是 true，它会在**每次** `render()` 调用时把累加器清零** —— 而本作每帧要渲两遍
// （世界 + 视模），所以直接读 `renderer.info.render.calls` 拿到的是**最后一遍**（视模）
// 的数字。实测：不关它读到 12 次/帧，真实值 1453。关掉之后由 `renderStats()` 按帧取平均。
renderer.info.autoReset = false;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.08, 1200);
camera.rotation.order = "YXZ";
scene.add(camera);

// ---------- 视模通道（武器 + 手臂）----------
// 为什么单开一层：枪和手是挂在相机上的，深度永远比场景近，只要和世界一起画，
// 贴到集装箱/墙角上时枪管与手臂就会直接插进墙里。单开一个场景，先用世界自己的深度清掉，
// 再画视模，等价于「枪永远在最前面」，而且**不动 FOV、不动相机矩阵**（不像缩小模型的土办法）。
//
// vmCamera 是**单位变换**：武器组本来就挂在相机下（组局部 = 相机空间），搬过去之后
// 坐标语义一字不变。
// **vmCamera 必须 add 进 vmScene**：renderer.render(scene, camera) 只从 scene 这一棵树
// 往下 projectObject()，挂在「不在场景里的相机」下面的东西既不会被画、也不报错 ——
// 表现就是「枪和手全都不见了」，而控制台干净得很。
const vmScene = new THREE.Scene();
const vmCamera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.01, 5);
// vmScene 的灯：半球光给底光（背对太阳时枪不会全黑），方向光每帧从世界太阳镜像过来。
// 环境贴图（IBL）在 init 里 buildMap 之后补上 —— AWM 金皮/匕首金皮的 metalness 很高，
// 没有 IBL 会渲成两块黑铁。
const vmHemi = new THREE.HemisphereLight(0xb0d0ea, 0x8f8a7e, 1.1);
const vmSun = new THREE.DirectionalLight(0xfff4e0, 2.6);
vmSun.position.set(0, 1, 0);
// The close HBR-7 casts contact shadows between hands, receiver and scope.
// Refresh this small shadow only in the weapon render pass.
vmSun.shadow.mapSize.set(2048, 2048);
Object.assign(vmSun.shadow.camera, {left:-.85,right:.85,top:.85,bottom:-.85,near:47,far:53});
vmSun.shadow.bias=-.000015;
vmSun.shadow.normalBias=.00035;
vmSun.shadow.radius=1.7;
// 补光 + 轮廓光。只有「半球 + 镜像太阳」两盏时，太阳绕到背后（朝太阳走那半圈）
// 手和袖子会整片压暗，手套的织纹与磨损糊成一块 —— 视模是**相机锁定**的，
// 它永远待在画面的同一个角落，所以这两盏可以按相机空间写死方向，不必跟着世界转。
// 反过来说：它们只服务视模，**不要**搬进主场景（世界的光照是另一套，见下方「灯光」一节）。
const vmFill = new THREE.DirectionalLight(0xdae6f2, 0.55);   // 右后下方：托起掌背与袖管的底面
vmFill.position.set(0.75, -0.5, 0.85);
const vmRim = new THREE.DirectionalLight(0xfff2df, 0.7);     // 左后上方：给袖管勾一条边，与背景分开
vmRim.position.set(-1.0, 0.75, 0.9);
vmScene.add(vmHemi, vmSun, vmFill, vmRim, vmCamera);
const bioClaws = new THREE.Group();
bioClaws.name = 'bio-first-person-claws';
const bioSkin = new THREE.MeshStandardMaterial({ color: 0x52332f, roughness: .96, metalness: 0 });
const bioNail = new THREE.MeshStandardMaterial({ color: 0x211b1b, roughness: .76 });
for (const side of [-1, 1]) {
  const hand = new THREE.Group();
  hand.position.set(side * .28, -.41, -.76);
  hand.rotation.z = side * .16;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(.062, .11, .56, 12), bioSkin);
  arm.position.set(side * .045, -.24, .17);
  arm.rotation.x = -.32;
  hand.add(arm);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(.095, 14, 10), bioSkin);
  palm.scale.set(1.12, .72, 1.42);
  hand.add(palm);
  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.CylinderGeometry(.019, .03, .19, 9), bioSkin);
    finger.position.set((i - 1.5) * .049, .07, -.12 - Math.abs(i - 1.5) * .012);
    finger.rotation.x = -.58;
    hand.add(finger);
    const nail = new THREE.Mesh(new THREE.ConeGeometry(.023, .14, 9), bioNail);
    nail.position.set(finger.position.x, .14, -.22 - Math.abs(i - 1.5) * .012);
    nail.rotation.x = -Math.PI / 2 - .22;
    hand.add(nail);
  }
  bioClaws.add(hand);
}
bioClaws.visible = false;
vmScene.add(bioClaws);
let bioGhostView = null;

// ---------- 灯光（晴天正午）----------
// 天光：天顶偏暖的冷蓝 + 甲板反射的暖灰地色。原来地色 0x8d9aa2 明显偏蓝，
// 深色甲板会被染成蓝灰，所以地色改成中性暖灰。
//
// **配比是按「拉开明暗」调的，不是按「够不够亮」调的。** 这一版之前半球光是 1.1、
// 太阳 2.6：天光把背光面整个托起来，于是阴影里的集装箱、箱子侧面、甲板全被抬到
// 差不多同一个亮度，画面就「平」——`DESIGN.md` 那条「深色甲板 + 米黄木箱最亮」的
// 辨识度也正是这么丢掉的。现在天光砍到 0.62、太阳提到 3.05，比值从 2.4 拉到 4.9。
// 顺带把地色从 0x8f8a7e 压到 0x6b6456：甲板本身是近黑的炭灰，反弹出来的光不该是米色。
// **天光色不能再是饱和的浅蓝（0xb0d0ea）。** 那盏灯对**背光面**而言是唯一的照明
// —— 比如 `port-house` 机位那面墙（法线 +x，与太阳方向点积为负，一点直射光都没有），
// 它的亮度**全部**来自天光与环境贴图。饱和蓝的后果是那面墙整片发蓝发暗（实测：
// 削掉 IBL 之后该机位全图均值掉到 #384750、六成像素落在 64 以下，墙上的拼缝与锈迹
// 全被埋掉）。所以天光既要给够**能量**、又要是**接近中性**的色：
// 真实的天空辐照度本来就是很淡的蓝，`0x0d3f86` 那种天顶色的蓝度（线性 B/R ≈ 55）
// 属于把「天空的观感颜色」当成了「天空的照明颜色」，两者差得很远。
// 强度 0.62 → 1.25 是配合 `tameWorldEnv()` 把介质 IBL 砍到 0.35 之后补回来的：净填充量
// 与改动前相当（甚至略高），但色相从「蓝」换成了「暖白」，压在最上面的高对比
// 依旧是「太阳 3.05 对填充 ≈1.2」这个比值给的，不是靠把阴影压死给的。
const worldHemi = new THREE.HemisphereLight(0xe0dcd2, 0x726a5a, 1.25);
scene.add(worldHemi);
const sun = new THREE.DirectionalLight(0xfff4e0, 3.05);
sun.position.set(-34, 78, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
sun.shadow.camera.far = 240;
sun.shadow.bias = -0.0004;
// three r155+ 支持 shadow.intensity：调它拿到硬朗的直射光，而不用动全局 shadowMap.type
if ("intensity" in sun.shadow) sun.shadow.intensity = 1.0;
scene.add(sun);

// ---------- 世界 IBL 去蓝 ----------
// 规则本身、根因推导与**实测的剂量–反应**都在 `scripts/envtame.js`（**唯一的实现**）。
// 这里只记两条调用纪律：
//   ① **只遍历主场景**，绝不碰 `vmScene` —— 视模的枪与手靠同一个环境贴图出金属感，
//      而且它本来就是画面正确的一部分。
//   ② 枪械目录（敌人手持 + 地面掉落）与敌人本体**刻意不走这一趟**。这不是漏的：
//      冻结姿势 A/B 实测过，它们吃满 IBL 时的色偏本来就是中性的（敌人躯干 R−B = −3），
//      接上这一趟只会让敌人整体暗 26% / 枪暗 10%，冷暖差一个点都看不出来。
//      数字在 envtame.js 的文件头，别再把「掉在地上的枪发蓝」记在这条账上。

// ---------- 地图 ----------
let gameReady = false;
let mapData = null;
const mapCatalog = {};
const MAP_META = {
  transport: { name: '运输船', poster: './assets/map-posters/transport.jpg' },
  blacktown: { name: '黑色城镇', poster: './assets/map-posters/blacktown.png' },
  lingyin: { name: '灵隐寺', poster: './assets/map-posters/lingyin-layout-v2.jpg' },
  ruins: { name: '霜林荒寺', poster: './assets/map-posters/ruins.jpg' },
  ...(!PUBLIC_DEPLOY ? {
    bio: { name: '13号地区', poster: './assets/local/cf_bio_candidates/zone13/loading-art-hospital.png' },
  } : {}),
};
let selectedMapId = "transport";
let lastArenaMapId = "transport";
let selectedModeId = "tdm";
let bioMode = null;
let pendingMapStart = false;
let mapLoading = false;
let mapPreparedForStart = false;
let mapEntryLockGuardUntil = 0;
let mapEntryRelockAttempted = false;
let pointerUnlockIntent = null;
let pointerRecoveryPending = false;
let pointerRecoveryLastAttemptAt = -Infinity;
let pointerLastEscapeAt = -Infinity;
const pointerLockDiagnostics = {
  unexpectedLosses: 0, recoveryAttempts: 0, recoverySuccesses: 0,
  lastLossReason: null, lastLossAt: -Infinity,
};
let pointerLookIgnoreUntil = 0;
let pointerLockClientX = null;
let pointerLockClientY = null;
const mapLoadScreen = document.getElementById('mapLoadScreen');
const mapLoadEnter = document.getElementById('mapLoadEnter');
const mapLoadStatus = document.getElementById('mapLoadStatus');
const mapLoadDetail = document.getElementById('mapLoadDetail');
const mapLoadPercent = document.getElementById('mapLoadPercent');
const mapLoadFill = document.getElementById('mapLoadFill');
const mapLoadBar = document.getElementById('mapLoadProgress');
function mapLoadProgress(fraction, status, detail = '') {
  const percent = Math.max(0, Math.min(100, Math.floor(fraction * 100)));
  mapLoadPercent.firstChild.nodeValue = String(percent);
  mapLoadFill.style.width = percent + '%';
  mapLoadBar.setAttribute('aria-valuenow', String(percent));
  mapLoadStatus.textContent = status;
  mapLoadDetail.textContent = detail;
}
function finishPreparedMapStart() {
  if (!pendingMapStart || !mapPreparedForStart || document.pointerLockElement !== viewport) return false;
  pendingMapStart = false;
  mapPreparedForStart = false;
  if (mapLoadEnter) mapLoadEnter.hidden = true;
  mapLoadScreen.classList.add('hidden');
  viewport.style.visibility = 'visible';
  gameStart();
  mapEntryLockGuardUntil = performance.now() + 1500;
  mapEntryRelockAttempted = false;
  lobby?.setResume(false);
  return true;
}
function waitForMapEntryLock() {
  mapLoadProgress(1, '地图已就绪', browseMatch() ? '点击进入地图以锁定鼠标' : '点击进入战场以锁定鼠标');
  if (mapLoadEnter) {
    mapLoadEnter.hidden = false;
    mapLoadEnter.focus({ preventScroll: true });
  }
}
async function ensureMapLoaded(id, onProgress = () => {}) {
  if (mapCatalog[id]) { onProgress(1); return mapCatalog[id]; }
  const loaders = {
    transport: attempt => import('./classic_map.js?v=xuanhai-theatre-glass-1' + (attempt ? '&retry=1' : '')).then(m => m.buildClassicMap),
    blacktown: () => import('./blacktown_map.js?v=visible-alpha-2').then(m => m.buildBlacktownMap),
    ruins: () => import('./ruins_map.js?v=ruins-wards-1').then(m => (scene,progress) => m.buildRuinsMap(scene,progress,sfx)),
    bio: () => import('./zone13_map.js?v=zone13-collision-alignment-1').then(m => m.buildZone13Map),
    lingyin: () => import('./lingyin_map.js?v=flanking-apron-leaf-1').then(m => m.buildLingyinMap),
  };
  if (!loaders[id]) throw new Error('未知地图：' + id);
  onProgress(.06);
  const beforeMap = new Set(scene.children);
  const originalBackground = scene.background, originalEnvironment = scene.environment;
  const originalFog = scene.fog;
  for (let attempt = 0; attempt < (id === 'transport' ? 2 : 1); attempt++) {
    try {
      const build = await loaders[id](attempt);
      onProgress(.12);
      const result = await build(scene, fraction => onProgress(.12 + fraction * .83));
      if (id === 'bio' && result.bio) {
        const requestedRules = new URLSearchParams(location.search).get('bioRules');
        if (['zone13zm', 'lczm', 'resortzm'].includes(requestedRules)) result.bio.ruleVariant = requestedRules;
      }
      if (id === 'transport') {
        result.name = MAP_META.transport.name;
        result.background = scene.background;
      }
      mapCatalog[id] = result;
      onProgress(1);
      return result;
    } catch (error) {
      for (const child of scene.children) if (!beforeMap.has(child)) scene.remove(child);
      scene.background = originalBackground;
      scene.environment = originalEnvironment;
      scene.fog = originalFog;
      if (id !== 'transport') throw error;
      if (attempt === 0) {
        console.warn('运输船资源加载失败，正在重试完整地图。', error);
        onProgress(.06);
        continue;
      }
      throw new Error('运输船资源加载失败，请重试加载地图。', { cause: error });
    }
  }
}
async function prepareSelectedMap(id, report = () => {}) {
  const warmSurfaces = id === 'lingyin' || id === 'ruins';
  await ensureMapLoaded(id, warmSurfaces ? value => report(value * .94) : report);
  if (id==='transport') await Promise.all([
    mapCatalog[id]?.footSurface && sfx.preloadShipSteps(),
    loadTransportCharacterSurfaces().catch(error=>console.warn('运输船人物表面贴图未就绪，使用原材质。',error)),
  ]);
  if (bioMatch()) await sfx.preloadBioExtras();
  if (bioMatch() && bioMode && !bioMode.loaded) {
    await bioMode.load();
    bioSkin.map = bioMode.skinTexture;
    bioSkin.normalMap = bioMode.skinNormal;
    bioSkin.color.setHex(0xaaaaaa);
    bioSkin.needsUpdate = true;
    bioMode.loaded = true;
  }
  if (!activateMap(id)) throw new Error('地图无法启用：' + MAP_META[id].name);
  if (id==='transport') await setTransportHandSurfaces(true);
  vmScene.environment = scene.environment;
  tameWorldEnv(scene);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  for (const root of [scene, vmScene]) root.traverse(object => {
    const materials = object.material ? (Array.isArray(object.material) ? object.material : [object.material]) : [];
    for (const material of materials) for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
      if (material[key] && material[key].anisotropy !== maxAniso) {
        material[key].anisotropy = maxAniso;
        material[key].needsUpdate = true;
        anisoCountTotal++;
      }
    }
  });
  renderer.shadowMap.needsUpdate = true;
  const selected = mapCatalog[id];
  selected.prepareRender?.(renderer,scene,camera);
  if (warmSurfaces) {
    // Compile only the selected temple, including surfaces hidden at spawn.
    await prepareMapMaterials(selected, renderer, camera, scene);
    await prepareMapTextures(selected,renderer);
    report(1);
  }
}
async function startSelectedMap() {
  if (mapLoading || state === 'playing') return;
  const id = selectedMapId;
  mapLoading = true;
  pendingMapStart = true;
  mapPreparedForStart = false;
  if (mapLoadEnter) mapLoadEnter.hidden = true;
  const startButton = document.getElementById('startBtn');
  startButton.disabled = true;
  mapLoadScreen.dataset.map = id;
  mapLoadScreen.style.setProperty('--map-poster', `url("${new URL(MAP_META[id].poster, location.href).href}")`);
  document.getElementById('mapLoadName').textContent = MAP_META[id].name;
  mapLoadScreen.classList.remove('hidden', 'is-error');
  mapLoadProgress(0, '正在准备地图', MAP_META[id].name);
  viewport.style.visibility = 'visible';
  requestLock();
  try {
    const image = new Image();
    image.src = MAP_META[id].poster;
    await image.decode();
    mapLoadProgress(.08, '正在读取地图文件', MAP_META[id].name);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await prepareSelectedMap(id, fraction => mapLoadProgress(.08 + fraction * .87, '正在构建场景', MAP_META[id].name));
    mapLoadProgress(1, '地图已就绪', '正在进入地图');
    await new Promise(resolve => requestAnimationFrame(resolve));
    mapPreparedForStart = true;
    if (!finishPreparedMapStart()) waitForMapEntryLock();
  } catch (error) {
    console.error('地图加载失败', error);
    pendingMapStart = false;
    mapPreparedForStart = false;
    if (mapLoadEnter) mapLoadEnter.hidden = true;
    mapLoadScreen.classList.add('is-error');
    mapLoadProgress(0, '地图加载失败', String(error?.message || error));
    document.getElementById('mapLoadRetry').hidden = false;
    releasePointerLock('map-error');
    menu.classList.remove('hidden');
    viewport.style.visibility = 'hidden';
  } finally {
    mapLoading = false;
    startButton.disabled = false;
  }
}
const bioCountdown = document.getElementById('bioCountdown');
const bioCountdownNumber = document.getElementById('bioCountdownNumber');
const bioCountdownFill = document.getElementById('bioCountdownFill');
const bioCountdownKicker = bioCountdown.querySelector('.bio-countdown-kicker');
const bioCountdownLabel = bioCountdown.querySelector('.bio-countdown-label');
const bioCountdownHint = bioCountdown.querySelector('small');
const bioHealthLayer = document.getElementById('bioHealthLayer');
const zone13Presentation = new Zone13Presentation(
  PUBLIC_DEPLOY ? null : document.getElementById('zone13Presentation'),
);
const bioHealthNodes = new Map();
let lastBioCountdownSecond = null;
const bioMatch = () => selectedModeId === "bio";
const trainingMatch = () => selectedModeId === "training";
const browseMatch = () => selectedModeId === "browse";
const tdmMatch = () => selectedModeId === "tdm";
const onlineMatch = () => selectedModeId === "online" && multiplayer.active();
const mapAvailableForMode = (id, mode = selectedModeId) =>
  !!MAP_META[id] && (id !== "lingyin" || mode === "browse") && (mode === "bio" ? id === 'bio' : mode === "online" ? id === "transport" : true);
let obstacleMeshes = [];
// 拍平后的障碍 Mesh 列表。map 的 obstacles 是 Mesh 与 Group 混装（106 Mesh + 28 Group
// 内含 392 Mesh），非递归 intersectObjects(obstacleMeshes,false) 会**静默漏掉** Group 里的
// 所有实体 —— 集装箱全是 Group，等于掩体完全不挡视线。障碍是静态的，初始化时拍平一次。
let obstacleFlat = [];
// Browsing, training target placement and skills still use only physical surfaces.
let solidSurfaces = [];
let colliders = [];
// 动态技能屏障只进入 NPC 的共享碰撞集合；玩家继续使用纯地图碰撞集合，
// 从而可以穿过屏障，但不会穿过地图本身的墙、箱子和栏杆。
let playerColliders = [];
let bounds = { hw: 28, hl: 70 };

// ---------- 小地图（左上角 CF 式雷达）----------
// 大厅构造空雷达，所选地图加载完成后才由 activateMap() 写入布局。
let minimap = null;
// 复用的 view 对象：每帧只改字段、不新建 —— 主循环里每帧分配一个对象是 GC 压力的来源，
// 而这里的字段全是数字与已存在的数组引用。
const mmView = { px: 0, pz: 0, yaw: 0, time: 0, enemies: [], colliders: null, smokeBlocks: null };
// 敌人点位也用池子里的对象复用（同上）。
const mmEnemyBuf = [];
function mmFeedEnemies() {
  const list = bioMatch()
    ? (bioMode?.playerZombie ? bioMode.humans.filter(h => h.alive) : bioMode?.zombies || [])
    : enemyManager.enemies;
  const out = mmView.enemies;
  out.length = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.dead) continue;
    let slot = mmEnemyBuf[out.length];
    if (!slot) { slot = { x: 0, z: 0, combatAt: -Infinity }; mmEnemyBuf[out.length] = slot; }
    slot.x = e.group.position.x;
    slot.y = e.group.position.y;
    slot.z = e.group.position.z;
    slot.combatAt = e.combatAt;
    out.push(slot);
  }
}

// ---------- 武器系统（多槽位） ----------
// ---------- 基于 CS2 的弹道表（逐发累积抬枪偏移，度；x 右+ / y 上+）----------
// 来源：counter-strike-in-browser（MIT，Copyright (c) 2026 StarKnightt）src/gameplay/WeaponDefs.js。
// 曲线提供各枪的纵向上扬与横移轮廓。枪口在当发命中结算后才抬起；
// 射线和镜头共享同一个后坐中心，准星开口显示围绕该中心的散点范围。
function akPattern() {
  const dy = [0, 0.30, 0.40, 0.55, 0.65, 0.65, 0.55, 0.40, 0.28, 0.22, 0.07, 0.06, 0.05, 0.04, 0.03, 0.03, 0.03, 0.02, 0.02, 0.02, 0.02, 0.02, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01];
  const dx = [0, 0.03, -0.03, 0.03, 0.00, -0.03, 0.03, -0.03, -0.06, -0.11, -0.25, -0.28, -0.25, -0.19, -0.11, 0.14, 0.30, 0.39, 0.39, 0.33, 0.25, 0.11, -0.06, -0.22, -0.28, -0.25, -0.17, 0.06, 0.19, 0.22];
  const out = []; let x = 0, y = 0;
  for (let i = 0; i < 30; i++) { x += dx[i]; y += dy[i]; out.push([x, y]); }
  return out;
}
// 把源弹道表按 (kx, ky) 缩放，保留形状并调整本作的后坐强度。
function scalePattern(src, kx, ky) {
  return src.map(([x, y]) => [+(x * kx).toFixed(4), +(y * ky).toFixed(4)]);
}
// M4 与 USP：CS 那边**没有**这两把（那份仓库只有 ak47 / awp / knife），按同一风格手配。
// 写出来是为了让「同风格」可核对，而不是含糊一句「参考 CS」：
//   · M4A4 的口径是「比 AK 更收窄、垂直更直、横向勾得更浅」，所以直接拿 AK 的逐发增量按
//     (dx × 0.55, dy × 0.82) 缩放 —— 30 发对 30 发，索引一一对应。
//   · USP 12 发半自动，间隔 0.17s：`sinceShot` 只在两发之间走 0.02s 的恢复（`punchHold` 0.15 挡住了大头），
//     所以连点会真的沿表往上爬，与 CS 的手枪压枪一致。
const M4_PATTERN = scalePattern(akPattern(), 0.55, 0.82);
// The approved tuner values are axis multipliers over these authored base
// patterns. Keeping the pattern shape and scaling X/Y independently makes the
// exported horizontal/vertical controls map exactly to runtime recoil.
const tunedPattern = (src, id) => scalePattern(src,
  WEAPON_TUNING[id].recoil.horizontal, WEAPON_TUNING[id].recoil.vertical);
const AK_LIVE_PATTERN = tunedPattern(akPattern(), 'ak');
const KN57_LIVE_PATTERN = tunedPattern(akPattern(), 'kn57');
const M4_LIVE_PATTERN = tunedPattern(M4_PATTERN, 'm4');
const CF_VANILLA_M4_PATTERN = tunedPattern(M4_PATTERN, 'cfv_m4a1');
const SCAR_LIVE_PATTERN = tunedPattern(M4_PATTERN, 'scar');
const AKGOLD_LIVE_PATTERN = tunedPattern(akPattern(), 'akgold');
const IRONBEAST_LIVE_PATTERN = tunedPattern(M4_PATTERN, 'ironbeast');
const USP_DY = [0, 0.55, 0.75, 0.80, 0.70, 0.55, 0.40, 0.28, 0.20, 0.14, 0.10, 0.08];
const USP_DX = [0, 0.05, 0.12, 0.20, 0.26, 0.30, 0.26, 0.18, 0.06, -0.08, -0.18, -0.24];
const USP_PATTERN = (() => {
  const out = []; let x = 0, y = 0;
  for (let i = 0; i < 12; i++) { x += USP_DX[i]; y += USP_DY[i]; out.push([x, y]); }
  return out;
})();
const DEAGLE_LIVE_PATTERN = tunedPattern(USP_PATTERN, 'deagle');
const SNIPER_PATTERN_BASE = [[0, 0], [0.25, 1], [-0.25, 1]];
const CF_VANILLA_AWP_PATTERN = tunedPattern(SNIPER_PATTERN_BASE, 'cfv_awp');
const BARRETT_LIVE_PATTERN = tunedPattern(SNIPER_PATTERN_BASE, 'barrett');
const M200_LIVE_PATTERN = tunedPattern(SNIPER_PATTERN_BASE, 'm200');
const AWM_NATURE_PATTERN = tunedPattern(SNIPER_PATTERN_BASE, 'awm_nature');

// Formal per-weapon cone coefficients are tangents. Recovery is measured in seconds.
const tunedInacc = (id, jumpInitial) => {
  const src = WEAPON_TUNING[id].inacc;
  return { stand: src.stand, crouch: src.crouch, move: src.move, jumpInitial,
    jump: src.jump, fire: src.fire, recoverStand: src.recover };
};
const INACC_AK = tunedInacc('ak', .10094);
const INACC_KN57 = tunedInacc('kn57', .10094);
const INACC_M4 = tunedInacc('m4', .09286);
const INACC_CF_VANILLA_M4 = tunedInacc('cfv_m4a1', .09286);
const INACC_CF_VANILLA_AWP = tunedInacc('cfv_awp', .17286);
const INACC_SCAR = tunedInacc('scar', .09286);
const INACC_AKGOLD = tunedInacc('akgold', .10094);
const INACC_IRONBEAST = tunedInacc('ironbeast', .09286);
const INACC_AWP = tunedInacc('barrett', .17286);
const INACC_M200 = tunedInacc('m200', .17286);
const INACC_AWM_NATURE = tunedInacc('awm_nature', .17286);
const INACC_USP = tunedInacc('deagle', .1615);

function tunedFirearmStats(id, extra = {}) {
  const s = WEAPON_TUNING[id].stats;
  return { magSize: s.magSize, reserve: s.reserve, interval: s.interval, dmg: s.dmg,
    reload: s.reload, rangeMod: s.rangeMod, ...extra };
}

// 1=当前背包主武器 2=副武器 3=近战 4=投掷物(手雷/闪光弹/烟雾弹循环)
// Q=切换到最近切出的上一把武器，B=背包选主武，右键=狙击枪开镜 / 匕首重击
const WEAPON_DEFS = {
  ...(!PUBLIC_DEPLOY ? {
  hbr7: {
    id: 'hbr7', slot: 'primary', type: 'sniper', name: 'HBR-7 精密步枪',
    targetLen: 1.02, rotY: 0, key: '1', fullAuto: false,
    stats: { magSize: 5, reserve: 30, dmg: 112, head: 230, interval: HARBOR_ACTION_SECONDS.firebolt,
      boltTime: HARBOR_ACTION_SECONDS.firebolt, reload: HARBOR_ACTION_SECONDS.reload, rangeMod: .99, zoom: true },
    pattern: SNIPER_PATTERN_BASE, recoilReset: .55, punchHold: .08, viewTrack: .78,
    punchDecay: { exp: 6, lin: 10 }, inacc: INACC_AWP,
  },
  } : {}),
  awm_nature: {id:'awm_nature',slot:'primary',type:'sniper',name:'AWM 雷神',
    model:'./assets/local/awm_nature/world.glb',rotY:0,targetLen:1.14,key:'1',fullAuto:false,
    penetratesEnemies:true,woodPenetration:WEAPON_TUNING.awm_nature.stats.wood,
    stats:tunedFirearmStats('awm_nature',{boltTime:WEAPON_TUNING.awm_nature.stats.boltTime,zoom:true}),
    pattern:AWM_NATURE_PATTERN,recoilReset:WEAPON_TUNING.awm_nature.recoil.reset,
    punchHold:WEAPON_TUNING.awm_nature.recoil.hold,viewTrack:WEAPON_TUNING.awm_nature.recoil.viewTrack,
    punchDecay:{exp:6,lin:10},inacc:INACC_AWM_NATURE},
  kn57: { id: "kn57", slot: "primary", type: "rifle", name: "KN-57", model: "./assets/local/kn57/world.glb?v=pose-4", uiModel: "./assets/local/kn57/ui.glb?v=original-view-1", rotY: 0, targetLen: .82, key: "1", fullAuto: true, woodPenetration: WEAPON_TUNING.kn57.stats.wood, enemyFireMul: 1, stats: tunedFirearmStats("kn57"), pattern: KN57_LIVE_PATTERN, recoilReset: WEAPON_TUNING.kn57.recoil.reset, punchHold: WEAPON_TUNING.kn57.recoil.hold, viewTrack: WEAPON_TUNING.kn57.recoil.viewTrack, punchDecay: {exp:5,lin:2}, inacc: INACC_KN57 },
  ak: {
    id: "ak", slot: "primary", type: "rifle", name: "AK-47", model: "./models/ak47.glb",
    rotY: -Math.PI / 2, targetLen: 0.82, key: "1", fullAuto: true,
    woodPenetration: WEAPON_TUNING.ak.stats.wood,
    // enemyFireMul：敌人端着这把枪时的**点射节奏**倍率（只影响 burstPause，不动伤害）。
    // 端着 AWM 按 AK 的节奏扫射太出戏。敌人 HP 与 ENEMY_TUNING 一律不碰，
    // 「AK 三枪死」那条数值不受影响。
    enemyFireMul: 1.0,
    // rangeMod：CS 的落点衰减 `rangeMod ^ (距离/9.525)`（见 damageAt）。比原来那条
    // `max(0.65, 1-(d-18)/40*0.35)` 平缓得多（50m 处 CS → 0.90、旧式 → 0.72）。
    // 近距离 3 枪死保住了（36 × 3 = 108 > 100），50m 处由 5 枪变 4 枪 —— 这是一次真实的手感改动。
    stats: tunedFirearmStats('ak'),
    pattern: AK_LIVE_PATTERN, recoilReset: WEAPON_TUNING.ak.recoil.reset,
    punchHold: WEAPON_TUNING.ak.recoil.hold, viewTrack: WEAPON_TUNING.ak.recoil.viewTrack, punchDecay: { exp: 5, lin: 2 },
    inacc: INACC_AK,
  },
  m4: {
    id: "m4", slot: "primary", type: "rifle", name: "M4A1", model: "./models/m4.glb",
    rotY: Math.PI / 2, targetLen: 0.82, key: "1", fullAuto: true,
    woodPenetration: WEAPON_TUNING.m4.stats.wood,
    enemyFireMul: 0.9,
    stats: tunedFirearmStats('m4'),
    pattern: M4_LIVE_PATTERN, recoilReset: WEAPON_TUNING.m4.recoil.reset,
    punchHold: WEAPON_TUNING.m4.recoil.hold, viewTrack: WEAPON_TUNING.m4.recoil.viewTrack, punchDecay: { exp: 5, lin: 2 },
    inacc: INACC_M4,
  },
  scar: {
    id: "scar", slot: "primary", type: "rifle", name: "SCAR Light 白虎",
    model: "./assets/local/scar_light/world.glb?v=baihu-world-forward-2",
    rotY: 0, targetLen: .82, key: "1", fullAuto: true,
    woodPenetration: WEAPON_TUNING.scar.stats.wood, enemyFireMul: .9,
    // Use the existing balanced rifle profile, not undocumented CF stats.
    // Draw/reload timing comes from this gun's own complete authored clips.
    stats: tunedFirearmStats('scar', { zoom: true }),
    pattern: SCAR_LIVE_PATTERN, recoilReset: WEAPON_TUNING.scar.recoil.reset,
    punchHold: WEAPON_TUNING.scar.recoil.hold, viewTrack: WEAPON_TUNING.scar.recoil.viewTrack,
    punchDecay: { exp: 5, lin: 2 }, inacc: INACC_SCAR,
  },
  akgold: {
    id: "akgold", slot: "primary", type: "rifle", name: "炫金无影",
    model: "./assets/local/akgold/world.glb?v=pose-4",
    rotY: 0, targetLen: .82, key: "1", fullAuto: true,
    woodPenetration: WEAPON_TUNING.akgold.stats.wood, enemyFireMul: 1,
    stats: tunedFirearmStats('akgold'),
    pattern: AKGOLD_LIVE_PATTERN, recoilReset: WEAPON_TUNING.akgold.recoil.reset,
    punchHold: WEAPON_TUNING.akgold.recoil.hold, viewTrack: WEAPON_TUNING.akgold.recoil.viewTrack,
    punchDecay: { exp: 5, lin: 2 }, inacc: INACC_AKGOLD,
  },
  barrett: {
    id: "barrett", slot: "primary", type: "sniper", name: "巴雷特 M82A1", model: "./assets/classic/barrett/world.glb",
    rotY: 0, targetLen: 1.14, key: "1", fullAuto: false,
    penetratesEnemies: true,
    woodPenetration: WEAPON_TUNING.barrett.stats.wood,
    // CF 端游把 M82A1 做成栓动狙：每发退镜、拉栓、再回镜。比 AWM 略慢的
    // 1.55s 间隔是当前手感标定值，不能按现实枪械的半自动结构放开连续射击。
    // fire.smd is 71 frames at 35 FPS (2.0s) and contains the complete
    // shot -> bolt pull -> return-to-ready cycle.  The firing snap stays at
    // source speed; the following bolt segment is intentionally 20% slower,
    // making the complete gameplay lock 2.36s.  The runtime derives this from
    // the imported clip; this value is its safe fallback and public stat.
    stats: tunedFirearmStats('barrett', { boltTime: 2.36, zoom: true }),
    pattern: BARRETT_LIVE_PATTERN,
    recoilReset: WEAPON_TUNING.barrett.recoil.reset, punchHold: WEAPON_TUNING.barrett.recoil.hold,
    viewTrack: WEAPON_TUNING.barrett.recoil.viewTrack, punchDecay: { exp: 6, lin: 10 },
    inacc: INACC_AWP,
  },
  m200: {
    id: "m200", slot: "primary", type: "sniper", name: "M200-幻神",
    model: "./assets/local/m200/world.glb?v=pose-4",
    rotY: 0, targetLen: 1.14, key: "1", fullAuto: false,
    penetratesEnemies: true, woodPenetration: WEAPON_TUNING.m200.stats.wood,
    stats: tunedFirearmStats('m200', { boltTime: 1.29, zoom: true }),
    pattern: M200_LIVE_PATTERN,
    recoilReset: WEAPON_TUNING.m200.recoil.reset, punchHold: WEAPON_TUNING.m200.recoil.hold,
    viewTrack: WEAPON_TUNING.m200.recoil.viewTrack, punchDecay: { exp: 6, lin: 10 },
    inacc: INACC_M200,
  },
  deagle: {
    id: "deagle", slot: "secondary", type: "pistol", name: "沙漠之鹰",
    model: "./assets/classic/deagle/desert_eagle.glb",
    uiModel: "./assets/classic/deagle_festa/ui.glb?v=original-view-1",
    rotY: Math.PI, targetLen: 0.30, key: "2", fullAuto: false,
    woodPenetration: WEAPON_TUNING.deagle.stats.wood,
    muzzleY: 0.055,
    stats: tunedFirearmStats('deagle'),
    pattern: DEAGLE_LIVE_PATTERN, recoilReset: WEAPON_TUNING.deagle.recoil.reset,
    punchHold: WEAPON_TUNING.deagle.recoil.hold,
    viewTrack: WEAPON_TUNING.deagle.recoil.viewTrack, punchDecay: { exp: 6, lin: 10 },
    inacc: INACC_USP,
  },
  knife: {
    id: "knife", slot: "melee", type: "melee", name: "CFS 2019 凤凰斧", model: "./assets/classic/axe_festa/axe.glb",
    // 静态模型从同一份 GoldSrc 视模的斧头网格派生，用于大厅预览与回退；
    // 战场第一人称画面由 axeView 显示原双手骨骼和原动作。
    rotY: -Math.PI / 2, targetLen: 0.55, key: "3",
    stats: KNIFE,
    pattern: [[0, 0]], recoilReset: 0.55, punchHold: 0.15, viewTrack: 0, punchDecay: { exp: 6, lin: 10 },
  },
  // ---- 投掷物三件套（CF 的 4 号槽循环切换）----
  frag: {
    id: "frag", slot: "grenade", type: "grenade", nade: "frag", name: "手雷",
    model: "./models/grenade.glb", rotY: 0, targetLen: 0.22, key: "4", tint: 0x4a5a3a,
    stats: { count: 1, throwCooldown: 0.85, radius: 6.5, dmg: 100, fuse: 2.2 },
  },
  flash: {
    id: "flash", slot: "grenade", type: "grenade", nade: "flash", name: "闪光弹",
    model: "./models/grenade.glb", rotY: 0, targetLen: 0.22, key: "4", tint: 0xb9c2c8,
    stats: { count: 1, throwCooldown: 0.85, radius: 22, blind: 4.5, fuse: 1.7 },
  },
  smoke: {
    id: "smoke", slot: "grenade", type: "grenade", nade: "smoke", name: "烟雾弹",
    model: "./models/grenade.glb", rotY: 0, targetLen: 0.22, key: "4", tint: 0x555c62,
    stats: { count: 1, throwCooldown: 0.85, radius: 4.6, life: 25, fuse: 1.5 },
  },
};
// The source models contain no game balance values. These local defaults use
// the existing game's weapon classes, retaining each authored reload length.
for (const spec of CF_VANILLA.filter(spec=>!PUBLIC_DEPLOY || PUBLIC_CF_WEAPONS[spec.id])) {
  const pistol = spec.type === 'pistol', sniper = spec.type === 'sniper', shotgun = spec.type === 'shotgun';
  const bolt = ['awp', 'scout'].includes(spec.sourceId);
  WEAPON_DEFS[spec.id] = {
    id:spec.id, name:spec.name, type:spec.type, slot:pistol?'secondary':'primary',
    model:PUBLIC_DEPLOY ? `./assets/classic/${PUBLIC_CF_WEAPONS[spec.id]}/world.glb?v=ordinary-1` : `./assets/local/cf_vanilla/${spec.sourceId}/world.glb?v=upright-2`, keepMap:true,
    rotY:0, targetLen:pistol?.30:sniper?1.14:.82, key:pistol?'2':'1',
    fullAuto:!pistol && !sniper && spec.sourceId !== 'm3', woodPenetration:.75,
    pellets:shotgun?8:1,
    stats:{magSize:spec.magSize,reserve:spec.magSize*3,interval:shotgun?(spec.sourceId==='m3'?1:.38):pistol?.23:sniper?(bolt?1.4:.35):.1,
      dmg:shotgun?13:pistol?35:sniper?85:33,head:shotgun?20:pistol?90:sniper?150:100,
      reload:spec.reloadDuration,rangeMod:shotgun?.82:.98,...(sniper?{zoom:true,boltTime:bolt?1.4:0}:{})},
    pattern:sniper?BARRETT_LIVE_PATTERN:pistol?DEAGLE_LIVE_PATTERN:M4_LIVE_PATTERN,
    recoilReset:.4,punchHold:.15,viewTrack:1,punchDecay:{exp:5,lin:2},
    inacc:sniper?INACC_AWP:pistol?INACC_USP:INACC_M4,
  };
  if (spec.id === 'cfv_m4a1') {
    const tuning=WEAPON_TUNING.cfv_m4a1, def=WEAPON_DEFS[spec.id];
    def.stats={...tuning.stats};
    def.woodPenetration=tuning.stats.wood;
    def.pattern=CF_VANILLA_M4_PATTERN;
    def.recoilReset=tuning.recoil.reset;def.punchHold=tuning.recoil.hold;def.viewTrack=tuning.recoil.viewTrack;
    def.inacc=INACC_CF_VANILLA_M4;
  }
  if (spec.id === 'cfv_awp') {
    const tuning=WEAPON_TUNING.cfv_awp, def=WEAPON_DEFS[spec.id];
    def.stats={...tuning.stats,zoom:true};
    def.woodPenetration=tuning.stats.wood;
    def.pattern=CF_VANILLA_AWP_PATTERN;
    def.recoilReset=tuning.recoil.reset;def.punchHold=tuning.recoil.hold;def.viewTrack=tuning.recoil.viewTrack;
    def.inacc=INACC_CF_VANILLA_AWP;
  }
}
const IRONBEAST_RUNTIME_DEF = Object.freeze({
  ...WEAPON_DEFS.m4,
  stats: Object.freeze(tunedFirearmStats('ironbeast')),
  pattern: IRONBEAST_LIVE_PATTERN,
  recoilReset: WEAPON_TUNING.ironbeast.recoil.reset,
  punchHold: WEAPON_TUNING.ironbeast.recoil.hold,
  viewTrack: WEAPON_TUNING.ironbeast.recoil.viewTrack,
  inacc: Object.freeze(INACC_IRONBEAST),
  woodPenetration: WEAPON_TUNING.ironbeast.stats.wood,
  headshotKey: 'ironbeast',
});
function activeWeaponDef(id = currentId) {
  return id === 'm4' && activeSkinId('m4') === 'ironbeastgold'
    ? IRONBEAST_RUNTIME_DEF : WEAPON_DEFS[id];
}
const PRIMARY_IDS = PUBLIC_DEPLOY
  ? ["ak", "cfv_m4a1", "barrett"]
  : ["ak", "m4", "barrett", "scar", "m200", "akgold", "kn57", "awm_nature", "hbr7", ...CF_VANILLA.filter(s=>s.type!=='pistol').map(s=>s.id)];
const NADE_IDS = ["frag", "flash", "smoke"];
const CF_VANILLA_SECONDARY = CF_VANILLA.filter(s=>s.type==='pistol');

// owned[id] = { group, gun, baseGun, baseMuzzle, muzzleLocal, models, modelMuzzles,
//               modelLoads, state, def, glowMats }
// `gun` = **当前挂着的**模型子树；`baseGun` = 出厂低模（模型皮肤会换掉前者，但永不换后者）。
// `baseGun` 保留出厂回退模板；世界目录另外接收预加载模型，保证经典枪械外观一致。
// 也不能靠 group.children[0] 现取：group 后面还会被 viewArms.attach / attachMuzzleTo
// 塞进别的子节点，第一个孩子是谁就不确定了。
const owned = {};
// WEAPON_STATE 恒指向当前武器 state（切枪时重新赋值），供换弹/弹药/后坐复用
let WEAPON_STATE = null;
let currentId = "ak";
let lastWeaponId = null;
// 后坐力仅作相机/射线的临时偏移，不写入 player.pitch，保证瞄准单一数据源。
// **它们是「当前武器 aimPunch 的派生量」，不是独立累加器** —— 唯一的写入点是 syncRecoil()。
// 这样做的意义是：相机（`camera.rotation`）与子弹（`Euler(pitch+recoilPitch, yaw+recoilYaw)`）
// 读的**必然是同一个值**，不可能出现「搬了弹道表但准星撒谎」。见 WEAPON_DEFS 上方的弹道表一节。
let recoilPitch = 0;
let recoilYaw = 0;
const D2R = Math.PI / 180;
// 开枪震动只在最终相机上叠加，不参与射线、准星、player.pitch/yaw 或 aimPunch。
// sequence 只用来交替左右震动，自动连发不会每发都向同一侧机械偏摆。
const shotShake = createShotShakeState();
let shotShakeSequence = 0;
// 开镜状态
let scoped = false;
let scarScopeBlend = 0;

function cur() { return owned[currentId]; }

// 把当前武器的 `aimPunch`（度）搬到相机/射线用的 `recoilPitch`/`recoilYaw`（弧度）。
// 符号：CS 的 `aimPunch.x` 是「往右」，而本作 +`rotation.y` 是**左转**（Euler Y 作用在 (0,0,-1) 上
// 得到 (-sinθ, 0, -cosθ)，θ>0 时朝 -x），所以横向取负。纵向两边同号（+ = 抬头）。
function syncRecoil() {
  const o = owned[currentId];
  if (!o) { recoilPitch = 0; recoilYaw = 0; return; }
  const vt = activeWeaponDef(currentId).viewTrack ?? 1.0;
  const p = o.state.aimPunch;
  recoilPitch = p.y * D2R * vt;
  recoilYaw = -p.x * D2R * vt;
}

// 按 CS 的落点衰减 `rangeMod ^ (距离/9.525)` 算命中伤害。9.525m 是 CS 的「一个衰减单位」
// （25 英尺），照抄即可 —— 它只影响曲线的快慢，与我们的甲板尺寸无关。
function damageAt(def, dist) {
  const rm = def.stats.rangeMod ?? 1;
  return Math.max(1, Math.round(def.stats.dmg * Math.pow(rm, dist / 9.525)));
}

// 爆头使用各枪独立的平均伤害，并在 90%～110% 间均匀浮动。这个数值不再沿用
// “至少等于敌人满血”或生化模式 2.2 倍身体伤害的旧规则；木箱衰减仍在后面统一乘入。
function headshotDamage(def, randomValue = Math.random()) {
  const rolled = rollHeadshotDamage(def.headshotKey || def.id, randomValue);
  return rolled ?? (def.stats.head != null ? def.stats.head * (.9 + .2 * randomValue) : damageAt(def, 0));
}

// 巴雷特身体命中按固定均值 300 做 ±10% 均匀随机，不再吃距离衰减；其他枪仍走
// damageAt()。木箱衰减在 fire() 的公共命中链路中后乘，因此随机范围与穿透规则不混淆。
function bodyshotDamage(def, dist, randomValue = Math.random()) {
  const rolled = rollBodyshotDamage(def.id, randomValue);
  return rolled ?? damageAt(def, dist);
}

function resetFiringState(state) {
  resetShotRecoil(state);
  state.inaccPenalty = 0;
}

// Holstered weapons recover on the same simulation clock as the active one.
function decayPunch(dt) {
  for (const id in owned) {
    const st = owned[id].state;
    const def = activeWeaponDef(id);
    if (st.inaccPenalty > 0) {
      st.inaccPenalty = recoverShotBloom(def, st.inaccPenalty, st.sinceShot, dt);
    }
    stepShotRecoil(st, def, dt);
  }
  syncRecoil();
}

function spreadAimScale(id, combat) {
  return (scoped && id === 'scar' ? SCAR_SCOPE_SPREAD_SCALE : 1) * combat.spreadScale;
}

function nextShotSpread(def, combat = playerSkills.combatProfile()) {
  const moving = movementSpreadTangent(def.inacc, {
    onGround: player.onGround, crouching: player.crouching, sneaking: player.sneaking,
    horizontalSpeed: Math.hypot(player.vel.x, player.vel.z), verticalSpeed: player.vel.y,
    runSpeed: RUN_SPEED, jumpVelocity: JUMP_VEL, landingImpact: player.viewDip,
  }) * combat.moveSpreadScale;
  return shotSpreadTangent(def, moving, WEAPON_STATE.inaccPenalty, player.crouching,
    spreadAimScale(currentId, combat));
}

function spreadOuterRadius(def) {
  const hipRing = def.type === 'sniper' && !scoped ? SNIPER_HIP_SPREAD_MAX : 0;
  return nextShotSpread(def) + hipRing;
}

const crosshairViewport = new THREE.Vector2();
function crosshairGap() {
  // The vertical focal length projects a tangent radius directly to CSS pixels,
  // including FOV interpolation, window resizing and render-scale changes.
  const focalLength = .5 * renderer.getSize(crosshairViewport).y * camera.projectionMatrix.elements[5];
  return Math.max(4, spreadOuterRadius(activeWeaponDef(currentId)) * focalLength);
}

// 栓动狙击枪的循环：拉栓计时 −dt，归零时若「开火前在镜里」且没有换弹就自动回镜。
// **走 dt 不用 setTimeout** —— 与换弹/死亡计时同一套理由：`pause()`（停 rAF）才能把它一起冻住，
// 无头测试也才能定步长快进。切枪可中断拉栓。
const BOLT_ACTION_IDS = Object.values(WEAPON_DEFS)
  .filter(def => def.type === "sniper" && def.stats.boltTime > 0)
  .map(def => def.id);
function updateBolt(dt) {
  // Every rifle that fire() places in the bolt lock must advance here. Keep
  // this list derived from the same definition instead of forgetting new guns.
  for (const id of BOLT_ACTION_IDS) {
    const s = owned[id] && owned[id].state;
    if (!s || s.boltT <= 0) continue;
    const previous = s.boltT;
    s.boltT -= dt;
    if (id === 'hbr7' && s.harborAction === 'rack' && s.harborEject) {
      const ejectAt = HARBOR_ACTION_SECONDS.rack - .52;
      if (previous > ejectAt && s.boltT <= ejectAt) {
        s.mag = Math.max(0, s.mag - 1);
        if (currentId === id) updateAmmoHud();
      }
    }
    if (s.boltT > 0) continue;
    s.boltT = 0;
    if (id === 'hbr7' && s.harborReloadQueued) {
      s.harborReloadQueued = false;
      s.reScope = false;
      if (currentId === id && state === 'playing' && !dead) startReload();
    }
    if (s.reScope && currentId === id && state === "playing" && !dead) setScoped(true);
    s.reScope = false;
  }
}

// 第一人称手臂（视模）。**全局只有一个实例**，切枪时被重挂进新武器的组 ——
// 与枪口火光同一套模式（attachMuzzleTo），免得每把枪各养一双永远看不见的手。
const viewArms = new ViewArms();

// 装载双手（`models/fps_arms.glb` 烘出的四块手/袖，见 viewarms.js）。
// **永不 reject**：失败时返回 false，手臂只是不显示（枪照常）—— 这是明确降级，不是静默失败，
// 调用方负责 toast 报错。
let handsOk = null;
function loadHands() {
  return viewArms.load().then((ok) => { handsOk = ok; return ok; });
}

// ---------- 通用武器 GLB 加载 ----------

// 把一棵刚 load 进来的模型树处理成「可以上漆、可以在视模通道里画」的状态。
// **顺序不能动**：① `matName` 必须在 `material.clone()` **之前**记（皮肤按 GLB 原始材质名
// 分部位上漆）；② `baseMat` 快照在 clone **之后**（它记的是出厂值 —— applySkinTo 每次都先
// 还原到它再叠皮肤，这是「切回原厂」能可靠回退的唯一前提）；③ 投掷物的 `def.tint` 又在快照
// **之后**（否则 base 里存的是被 tint 改过的色，切回原厂会还原成错的颜色）。
// `frustumCulled = false` 不是优化选项而是视模通道的硬需求：枪挂在单位变换的 vmCamera 下，
// 视锥剔除按主相机那套算会把枪整片闪没；`DoubleSide` 是因为视模里能看见背面。
// **懒加载进来的模型皮肤也必须走这一步**（见 mountGunModel），少一个都会静默坏掉。
function prepareGunMeshes(gun, def) {
  gun.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false;
    o.frustumCulled = false;
    // 模型皮肤的网格自带烘焙贴图 —— 打上这个标，paintSkin 就不会把它的 map 抹掉
    // （普通皮肤「丢贴图平涂」那条规则是为基础低模的迷彩贴图写的，不适用于这里）。
    if (def.keepMap) o.userData.keepMap = true;
    if (!o.material) return;
    o.userData.matName = o.material.name || "";
    // The original rifle only has its factory finish. Its shared DataTextures
    // stay on the material so cloning a pickup never serializes their pixels.
    if (def.id === 'hbr7') return;
    o.material = o.material.clone();
    o.material.side = THREE.DoubleSide;
    o.userData.baseMat = {
      color: o.material.color ? o.material.color.clone() : null,
      metalness: o.material.metalness,
      roughness: o.material.roughness,
      emissive: o.material.emissive ? o.material.emissive.clone() : null,
      emissiveIntensity: o.material.emissiveIntensity,
      envMapIntensity: o.material.envMapIntensity,
      map: o.material.map || null, // 贴图只存引用，不 clone（多网格共用一张）
    };
    if (def.tint && o.material.color) {
      o.material.color.lerp(new THREE.Color(def.tint), 0.75);
    }
  });
}

// 部分随包世界模型并不是玩家手里的实际视模：KN-57 的 world.glb 是 AK 系兼容模，
// 沙鹰的旧世界模也不是当前 Festa CFS 2019 枪身。背包和 HUD 对这些枪单独加载由原视模
// 烘焙出的无手臂静态枪体；失败时宁可退回专属 SVG，也不能用旧世界模冒充原枪。
const dedicatedUiModels = { kn57: null, deagle: null };
function loadDedicatedUiModel(id) {
  const file = WEAPON_DEFS[id]?.uiModel;
  if (!file) return Promise.resolve(false);
  return new Promise((resolve) => {
    makeGLTFLoader().load(file, (gltf) => {
      const model = gltf.scene;
      model.userData.previewSource = `${id}-ui-original`;
      prepareGunMeshes(model, { keepMap: true });
      dedicatedUiModels[id] = model;
      resolve(true);
    }, undefined, (error) => {
      console.warn(`${WEAPON_DEFS[id]?.name || id} 原枪 UI 模型加载失败，改用专属图标：`, error);
      dedicatedUiModels[id] = null;
      resolve(false);
    });
  });
}

function weaponUiPreviewSource(id, skinId) {
  if (Object.hasOwn(dedicatedUiModels, id)) return dedicatedUiModels[id];
  return worldModel(id, skinId) || classicNades[id]?.projectile() || owned[id]?.gun;
}

// 把模型归一化到「原点 = 包围盒中心、最长轴 = targetLen、枪口朝本组 -z」。
// 手上所有锚点（viewarms 的 ARM_ANCHORS、每把枪的 bx/by/bz 握持位、MAGWELL）都写在
// **这个坐标系**里，所以 targetLen 必须与被替换的基础枪**完全一致** —— 换了标尺，
// 那套手工量出来的数字全部失效。
//
// **顺序必须是 缩放 → 旋转 → 量 → 居中，不能把「居中」提前。**
// Object3D 的局部矩阵是 T·R·S，先居中再旋转会残留一个 (R−I)·center。实测残差：
// 现有三把基础枪 0.004 / 0.003 / 0.020（看不出来，所以一直没人发现），
// 而 m4a1_leishen 是 **1.651**、m4a1_bubblegum 是 **0.590** —— 枪会悬在手前方一米五。
// 先转再居中对九个模型全部给出 0.000。guncatalog.js 的 `makeVariant` 早就是正确写法。
//
// 返回**实测的**枪口锚点：居中之后枪管口就是包围盒 min.z 那一侧。
// y 默认 0.02（枪管轴线略高于枪身中线），个别模型可以用 `muzzleY` 覆盖。
function fitGunModel(gun, opts) {
  const size = new THREE.Vector3();
  new THREE.Box3().setFromObject(gun).getSize(size);
  const longest = Math.max(size.x, size.y, size.z) || 1;
  gun.scale.multiplyScalar(opts.targetLen / longest);
  gun.rotation.y = opts.rotY;
  const center = new THREE.Vector3();
  new THREE.Box3().setFromObject(gun).getCenter(center);
  gun.position.sub(center);
  // 居中之后再量一次，把「残差」留在模型上供测试断言（见 __tactical.modelResidual）。
  // **必须在这里量**：此时 gun 还没被 add 进任何父节点，`setFromObject` 用的是它自己的
  // 局部矩阵；一旦挂进武器组，量到的就是叠了握持位（bx/by/bz）之后的世界坐标，毫无意义。
  // 存成普通数字数组（而不是 Vector3）—— `Object3D.copy()` 会把 userData 走一遍
  // JSON 序列化，Vector3 会被拍平成普通对象；数组则两种形态读起来都一样。
  const box = new THREE.Box3().setFromObject(gun);
  gun.userData.fitCenter = box.getCenter(new THREE.Vector3()).toArray();
  const muzzle = new THREE.Vector3(0, opts.muzzleY === undefined ? 0.02 : opts.muzzleY, box.min.z - 0.02);
  gun.userData.fitMuzzle = muzzle.toArray();
  return muzzle;
}

// 有些下载来的资产，根节点自带一个「造型朝向」而不是正着的。`orient` 是把它掰回
// 「枪口 -X / 上方 +Y」的那个旋转，
// 这里**在模型外面套一层**来施加，而不是直接写 `raw.quaternion`：
//  ① three 里 `rotation` 与 `quaternion` 是联动的，而紧接着 `fitGunModel` 就要设
//     `gun.rotation.y = rotY` —— 那一行会读当前欧拉角、只替换 y 分量再回写四元数，
//     直接写在 `gun` 上的那个四元数会被拆开、掰正的部分全部丢掉。
//  ② guncatalog.js 的 `makeVariant` 同样靠重设 `src.rotation.y` 来派生「掉落物 / 敌人手持」的变体。
//     只有外层干净地持有 rotY、内层各自带着自己的朝向，派生出来的那两份才跟着对
//     （否则丢在地上的手枪会退回歪的那副样子）。
// 套一层对下游是透明的：traverse / clone(true) / Box3.setFromObject 都递归。
function withOrient(raw, q) {
  if (!q) return raw;
  const wrap = new THREE.Group();
  raw.quaternion.fromArray(q);
  wrap.add(raw);
  return wrap;
}

let harborView;
async function loadWeapon(def) {
  let source;
  if (def.id === 'hbr7') {
    source = createHarborRifleModel().root;
    harborView = createHarborRifleView();
    harborView.root.visible = false;
    vmScene.add(harborView.root);
  } else {
    try {
      source = (await makeGLTFLoader().loadAsync(def.model)).scene;
    } catch {
      return false;
    }
  }
  const gun = withOrient(source, def.orient);
  prepareGunMeshes(gun, def);
  const muzzleLocal = fitGunModel(gun, def);

  const group = new THREE.Group();
  group.add(gun);
  group.visible = false;
  // 挂到**视模相机**而不是主相机：组局部坐标 = 相机空间，所以武器/手臂的摆放一无变化，
  // 但它从此只在视模通道里被画出来，不会插进集装箱。
  vmCamera.add(group);

  const st = {
    mag: def.stats.magSize ?? 0,
    magSize: def.stats.magSize ?? 0,
    reserve: def.stats.reserve ?? 0,
    count: def.stats.count ?? 0,
    maxCount: def.stats.count ?? 0,
    reloading: false,
    reloadT: 0,
    reloadDur: def.stats.reload ?? 0,
    cooldown: 0,
    fireInterval: def.stats.interval ?? 0.5,
    // 射速闸门用「下次可开火的绝对时刻」存在每把枪自己身上。
    // 不能像以前那样共用一个模块级 lastFire：那是拿当前武器的 interval
    // 去比上一把枪的开火时刻——巴雷特打一枪再切 M4，M4 会被狙击枪的长间隔
    // 间隔卡住，与「切枪即时生效、切枪后立即可开火」的约定相反。
    nextFireAt: 0,
    // ---- CS 后坐（每把枪一份，语义见 WEAPON_DEFS 上方的「CS2 弹道表」）----
    recoilIdx: 0, recoilPhase: 0, recoilKickX: 0, recoilKickY: 0,
    aimPunch: { x: 0, y: 0 }, // 游戏瞄准中心偏移，单位为度
    sinceShot: 99,            // 距上一发的秒数，驱动 punchHold / recoilReset 两条时序
    inaccPenalty: 0,          // 上一发留下的散布，单位为偏角正切
    boltT: 0,                 // 栓动狙拉栓剩余秒数（0 = 可以开火/可以开镜）
    reScope: false,           // 开火前在镜里 → 拉完自动回镜（CS 的栓动循环）
    ks: makeKickSpring(), // 视模后坐的位移/速度状态（见 makeKickSpring 注释）
    throwCd: 0,
  };

  // `baseGun` 是**永不替换**的那一份，也是世界枪械目录的回退来源（见 init 的 buildGunCatalog）。
  // `gun` 的语义是「当前挂着的模型」—— 模型皮肤会把它换成另一棵树（mountGunModel），
  // 所以任何「枪的几何长什么样」的问询都必须显式说明自己要的是哪一份。
  // `models`/`modelMuzzles`/`modelLoads` 按皮肤 id 缓存「已装好的模型树 / 它的枪口锚点 /
  // 在飞的加载」。
  owned[def.id] = {
    group, gun, baseGun: gun, baseMuzzle: muzzleLocal.clone(), muzzleLocal,
    models: {}, modelMuzzles: {}, modelLoads: {},
    state: st, def,
  };
  return true;
}

// ---------- 枪口火光（挂到当前武器组）----------
// **无 map 的 SpriteMaterial 在 three 里就是一块纯色实心方框** —— 旧版正是这样，
// 于是「枪口焰」是一块 0.45×0.45 的方形色块糊在准星下方（枪口离相机约 0.93m，
// 75° FOV、800px 屏高下 1 世界单位 ≈ 1000px，0.45 就是 250 多 px、比整把枪还大）。
// 现在改成程序化生成的星芒贴图：每条尖刺的角度/长度/粗细各自随机，一次生成多款，
// 每发再随机换款 + 随机旋转 + 随机尺寸 ——「形状复杂且不固定」靠的就是这两个随机维度，
// 只换旋转角是看不出区别的。
function flashTexture() {
  const S = 128;
  const cx = S / 2;
  const cy = S / 2;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  g.globalCompositeOperation = "lighter"; // 尖刺与软核互相叠加，而不是后画的盖住先画的

  // 软核：两层径向渐变（外层大而淡、内层小而亮），把尖刺之间的负空间填住
  for (const [r, a] of [[0.30, 0.5], [0.15, 1.0]]) {
    const rad = S * r * (0.8 + Math.random() * 0.4);
    const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    grd.addColorStop(0, `rgba(255,255,255,${a})`);
    grd.addColorStop(0.5, `rgba(255,255,255,${a * 0.35})`);
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.beginPath();
    g.arc(cx, cy, rad, 0, Math.PI * 2);
    g.fill();
  }

  // 尖刺：从中心射出的细长三角，填一条沿轴衰减的线性渐变（尖端自然收没，不出现硬边）
  const n = 6 + Math.floor(Math.random() * 6);
  const base = Math.random() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = base + (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
    const len = S * (0.18 + Math.random() * 0.30);
    const wid = S * (0.015 + Math.random() * 0.05);
    g.save();
    g.translate(cx, cy);
    g.rotate(a);
    const grd = g.createLinearGradient(0, 0, len, 0);
    grd.addColorStop(0, "rgba(255,255,255,0.95)");
    grd.addColorStop(0.4, "rgba(255,255,255,0.32)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, -wid);
    g.lineTo(len, 0);
    g.lineTo(0, wid);
    g.closePath();
    g.fill();
    g.restore();
  }

  // 几粒飞溅余烬，把外轮廓再打碎一点（否则尖刺之间的留白太规整，像几何图形）
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = S * (0.16 + Math.random() * 0.24);
    g.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.4})`;
    g.beginPath();
    g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, S * (0.008 + Math.random() * 0.018), 0, Math.PI * 2);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  // CanvasTexture 的 colorSpace 默认是 NoColorSpace，不设会被当线性数据读进来再 sRGB
  // 编码输出，整体亮一档（与 map.js 里那几个程序化贴图同一个坑）
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// 贴图是**白底 + alpha 形状**，颜色留给 material.color 去乘 —— skins.js 的专属枪口焰色
// （每个皮肤一项 muzzle）正是这么上色的；贴图一旦自带橙黄，就会被色值再乘一遍变成脏红。
const MUZZLE_FLASHES = Array.from({ length: 5 }, flashTexture);
setEnemyMuzzleTexture(MUZZLE_FLASHES[0]);

const muzzleShot = new THREE.Sprite(
  new THREE.SpriteMaterial({
    color: 0xffcf70,
    map: MUZZLE_FLASHES[0],
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  })
);
muzzleShot.scale.set(0.17, 0.17, 1);
const muzzleLight = new THREE.PointLight(0xffa040, 0, 6);

// 时长与尺寸按武器类型给：狙击更亮更久、手枪最短。尺寸同样是按枪口距离上的屏高反推的
// （muzzle 在相机前 ≈0.93m，1 世界单位 ≈ 1000px），0.17 约合 95px，而贴图里真正亮的
// 只有中间那一小团（实测核心约 30px）—— 比旧版 250 多 px 的实心方框小一个量级。
const MUZZLE_FLASH = {
  rifle: { life: 0.07, size: 0.17 },
  sniper: { life: 0.10, size: 0.21 },
  pistol: { life: 0.06, size: 0.14 },
};
let muzzleLife = 0.07;
let muzzleSize = 0.17;
// muzzleT 的三段语义：`MUZZLE_HOLD`(负数) = 本帧刚触发、停一帧；`>=0` = 已过的秒数；
// `Infinity` = 没在闪。**不能让「刚触发」也用 0** —— 那样「muzzleT > 0 才推进」的判据
// 永远不成立，火光会卡在满亮不消（第一版实测就是这个：连打 6 发全程 opacity=1）。
const MUZZLE_HOLD = -1;
let muzzleT = Infinity;

function triggerMuzzleFlash(def) {
  if (def.id === 'hbr7') return; // its rig owns the flash at the modeled muzzle
  // The supplied M4A1-C update explicitly disables its muzzle flash
  // (weapon_sg552.txt: MuzzleFlashScale "0"). Do not add the generic rifle
  // flash back on top; the other M4 skins keep their existing effects.
  if (def.id === "m4" && activeSkinId("m4") === "classic") {
    muzzleT = Infinity;
    muzzleShot.material.opacity = 0;
    muzzleLight.intensity = 0;
    return;
  }
  const s = MUZZLE_FLASH[def.type] || MUZZLE_FLASH.rifle;
  // 换贴图**不需要** material.needsUpdate：map 从一张非空贴图换到另一张非空贴图不会
  // 改变着色器的 USE_MAP 分支，只有 null ↔ 非 null 才要（切皮肤那条路径才要）。
  muzzleShot.material.map = MUZZLE_FLASHES[(Math.random() * MUZZLE_FLASHES.length) | 0];
  muzzleShot.material.rotation = Math.random() * Math.PI * 2;
  muzzleLife = s.life;
  muzzleSize = s.size * (0.85 + Math.random() * 0.35);
  muzzleT = MUZZLE_HOLD;
}

// 每帧推进。**触发后的第一帧停在 p=0 不推进** —— dt 在低帧率下被 clamp 到 0.05，
// 若进来就 `+= dt`，20fps 下第一帧直接 p≈0.7、火光只剩 0.13 的不透明度，看着像没开火。
// 停一帧等价于「任何帧率下都完整亮一帧再开始消」。
function updateMuzzleFlash(dt) {
  if (muzzleT === MUZZLE_HOLD) muzzleT = 0;
  else if (muzzleT >= 0 && muzzleT < muzzleLife) muzzleT += dt;
  if (!(muzzleT >= 0) || muzzleT >= muzzleLife) { // Infinity / 已过期：连点光源一起关
    muzzleShot.material.opacity = 0;
    muzzleLight.intensity = 0;
    return;
  }
  const p = Math.min(muzzleT / muzzleLife, 1);
  const k = Math.pow(1 - p, 1.7);
  muzzleShot.material.opacity = k;
  muzzleLight.intensity = 2.5 * k; // 枪口光与火焰同涨同消，去掉旧版那条 setTimeout
  const sc = muzzleSize * (0.72 + 0.5 * p); // 边涨边消：贴图是尖刺状，涨的过程不会糊成一块
  muzzleShot.scale.set(sc, sc, 1);
}

// 把火光挂到指定武器枪口。初始化与切枪都走这里 —— 否则每局第一条命的火光
// 会留在世界原点（switchWeapon 因 id === currentId 提前 return，从没挂上去过）。
//
// **两个单例现在分居两处**：`muzzleShot`（Sprite 火焰）跟着枪留在视模场景里，
// 而 `muzzleLight`（点光源，照亮周围世界）必须回到主场景的相机下 —— 把它留在视模场景里
// 不会报任何错，只是「开枪照不亮墙」，是那种永远没人发现的静默回归。
// 光源的位置由 animateWeapon 每帧从武器组矩阵同步（见那里的注释）。
function attachMuzzleTo(id) {
  const c = owned[id];
  if (!c) return;
  if (muzzleShot.parent) muzzleShot.parent.remove(muzzleShot);
  muzzleShot.position.copy(c.muzzleLocal);
  c.group.add(muzzleShot);
  if (muzzleLight.parent !== camera) {
    if (muzzleLight.parent) muzzleLight.parent.remove(muzzleLight);
    camera.add(muzzleLight);
  }
  muzzleLight.position.copy(c.muzzleLocal);
  // 切枪时把在飞的那发收掉：Sprite 是单例、跟着组走，留着的话上一把枪的火焰会跟着
  // 挂到新枪口上再闪完剩下几帧（而且新枪的 spread/尺寸未必对）。
  muzzleT = Infinity;
  muzzleShot.material.opacity = 0;
  muzzleLight.intensity = 0;
}

// ---------- 玩家状态 ----------
const player = {
  pos: new THREE.Vector3(0, 0, 10),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  hp: 100,
  onGround: true,
  sneaking: false,
  crouching: false,
  airDuckLift: 0,
  eyeH: EYE,
  viewDip: 0,   // 落地缓冲：独立于 eyeH，否则会破坏蹲伏过渡
  landingView: 0,
  landingViewVelocity: 0,
  stepLift: 0,  // 上台阶的相机滞后（负值），同样独立于 eyeH
  coyote: 0,
  jumpBuf: 0,
  groundY: 0,   // 脚下台面高度：每帧由 supportAt() 重算，不是常量
  invuln: 0,
  lastSafeGround: null,
};
const keys = {};
// The first-person hands render in a separate scene. Indirect rays need the
// player's body at the feet, including when the camera views it from behind.
const localBounceBody={x:0,y:0,z:0,height:PLAYER_TOP,yaw:0};
const IS_SNEAK = "Sneak";
const IS_CROUCH = "Crouch";
const playerSkills = new PlayerSkillSystem(scene, hud);
const _skillFlightVelocity = new THREE.Vector3();

// ---------- 游戏状态 ----------
let state = "menu";
let kills = 0;
let enemyScore = 0;
let locked = false;
let matchPaused = false;
let lockRequestCancelled = false;
let time = 0;
let fireEnabled = false;
let knifeHeavyHeld = false, knifeChain = 0, knifeLastSwingAt = -Infinity, meleeState = null, meleeHold = null;
let classicView = null, classicFireT = Infinity;
let m4cView = null, m4cFireT = Infinity, m4cShotN = -1;
let scarLightView = null, scarLightFireT = Infinity, scarLightShotN = -1;
const admittedViews = PUBLIC_DEPLOY ? Object.fromEntries(Object.keys(PUBLIC_CF_WEAPONS).map(id=>[id,null])) : { m200: null, akgold: null, kn57: null, awm_nature:null, ...Object.fromEntries(CF_VANILLA.map(s=>[s.id,null])) };
const admittedFireT = { m200: Infinity, akgold: Infinity, kn57: Infinity, awm_nature:Infinity, ...Object.fromEntries(CF_VANILLA.map(s=>[s.id,Infinity])) };
let kn57InspectT = null;
const admittedShotN = { m200: -1, akgold: -1, kn57: -1, awm_nature:-1, ...Object.fromEntries(CF_VANILLA.map(s=>[s.id,-1])) };
const M4C_FIRE_CLIPS = Object.freeze(['fire1','fire2','fire3']);
let authoredViews = null, deagleFestaView = null, deagleFireT = Infinity, deagleShotN = -1;
const DEAGLE_FIRE_CLIPS = Object.freeze(['prefire','fire','postfire']);
const IRONBEAST_FIRE_CLIPS = Object.freeze(['prefire','fire','postfire']);
const IRONBEAST_MELEE = Object.freeze({
  // The source sequence is 267 samples at 500 fps (last sample at .532 s).
  // Its actual forward swing occupies roughly frames 70–145; damage/range are
  // project gameplay values because GoldSrc viewmodel files do not store them.
  duration: 266 / 500, hitStart: 70 / 500, hitEnd: 145 / 500,
  range: 1.5, dmg: 100, head: 100,
});
let ironbeastView = null, ironbeastFireT = Infinity, ironbeastShotN = -1, ironbeastMeleeState = null;
let barrettView = null, barrettFireT = Infinity;
let axeView = null, kukriView = null;
let knifeBind = null;
let strideAcc = 0;
let curFov = BASE_FOV;
let sbAcc = 0; // 战绩面板的刷新节流
let bpAcc = 0; // 背包面板**提示行**的刷新节流（列表不动，只在换背包时重建）

// 团队竞技参数
const TDM_LIMIT = 40;
const TDM_SPAWN_INTERVAL = 2.4;
const TDM_RESPAWN = 3.0; // 每次复活后 3 秒免疫伤害
const TDM_TIME = 600;     // 回合时长（秒）；时间到按比分判胜负

// 场上同时存活的敌人数。**不是常量**：开始菜单里选、对局中按 +/- 调。
// **单一数据源就是 enemyTarget 本身**（菜单与对局共用它，所以对局里 +/- 的结果
// 会留到下一局，菜单上也看得到）。它一变，名册（roster）与在场的实例必须跟着
// 原子地一起变 —— 见 setEnemyTarget()。
const ENEMY_MIN = 1;
const ENEMY_MAX = 8;
let enemyTarget = 8;

// 难度：只缩放敌人强度，**不动 ENEMY_HP** —— 血量固定才保住「AK 三枪死」的数值。
// 数值一律是相对现状（普通档全 1）的乘数。
const DIFFICULTIES = [
  { id: "easy",   name: "简单", dmg: 0.6,  acc: 0.65, speed: 0.85, pause: 1.5, aggro: 0.7 },
  { id: "normal", name: "普通", dmg: 1,    acc: 1,    speed: 1,    pause: 1,   aggro: 1   },
  { id: "hard",   name: "困难", dmg: 1.25, acc: 1.35, speed: 1.12, pause: 0.7, aggro: 1.3 },
];
let difficultyId = "normal";

function findDifficulty(id) {
  return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[1];
}

// 把选中的难度灌给敌人系统。对局中途换也立即生效：ENEMY_TUNING 是在
// 「每次刷人 / 每轮点射」现读的，不是在敌人构造时捕获的。
function applyDifficulty() {
  const d = findDifficulty(difficultyId);
  Object.assign(ENEMY_TUNING, { dmg: d.dmg, acc: d.acc, speed: d.speed, pause: d.pause, aggro: d.aggro });
  syncRosterRanks();
}

// 死亡流程：被击杀后先看 3 秒击杀者信息（镜头缓缓转向击杀者），再传送回出生点复活。
// 与 CF 一样，死亡期间不能移动/开枪/切背包 —— 那 3 秒只属于「看自己怎么死的」。
const DEATH_DELAY = 3.0;  // 死亡视角时长（秒）
const DEATH_TURN = 0.9;   // 转向前 0.9s 内转完，剩余时间停在击杀者方向
// 敌人的枪名不再是常量：每局随机、存在 `enemy.weaponName` 上，取用一律走 enemyWeaponName()。
// （旧版这里是写死的 `const ENEMY_WEAPON = "步枪"`。）
let timeLeft = TDM_TIME;
let spawnAcc = 0;
let dead = false;
function syncCrosshairVisibility() {
  const holdingSniper = WEAPON_DEFS[currentId]?.type === "sniper";
  cross.classList.toggle("hidden", scoped || holdingSniper || dead);
}
let deathT = 0;           // 死亡视角剩余时间（由主循环按 dt 推进，不用 setTimeout）
let lastKiller = null;    // 仅供调试钩子读取
let deathMarkerKiller = null;
const deathMarkerWorld = new THREE.Vector3();
// 死亡视角的转向：与 recoilPitch/recoilYaw 一样是**独立的相机叠加量**，
// 绝不写回 player.yaw/pitch —— 那是全项目唯一的朝向数据源。
const deathCam = { active: false, t: 0, dYaw: 0, dPitch: 0, yawOff: 0, pitchOff: 0 };
// 连杀（CF 口径）：**计数器 + 一个会重置的时间戳**，不是「最近 N 秒的击杀时间数组」。
// 每击杀一人 `streakCount++`，并且把 6 秒窗口**从这一发重新起算**；6 秒内没有下一杀就归零。
//   这两种写法不是口味不同，是**真的会算出不同的数**：在**相邻间隔都 < 6s、但首尾间隔 > 6s**
//   的时候分道扬镳。第 0 / 3.5 / 7.0 秒各杀一人 —— 「最近 6 秒内杀了几个人」（滑动窗口）
//   在第三杀只数得到 2 人（第 0 秒那杀被 `7.0 - 6.0` 挤出了窗口），而「每杀一人就把计时器
//   推翻重来」是 3 人：只要**相邻两杀**都接得上，连杀就一直续着，这才是 CF 的手感。
//   旧实现是 3.0s 的 `killTimes.filter(t => time - t < 3.0)`，窗口既短、又是滑动语义。
// 时间轴用主循环的 `time`（`time += dt`），不用 `performance.now()`：`__tactical.pause()`
// 停 rAF 时它跟着一起冻住，无头测试才能定步长快进（同 chat / 死亡计时那套）。
const STREAK_WINDOW = 6.0;
let streakCount = 0;
let lastKillAt = -Infinity;
// 主循环里被兜住的异常。以前任何一处抛异常都会让 update() 走不完 →
// renderer.render 永不执行 → 画布彻底冻住且没有任何提示（用户只能看到「卡住」）。
// 现在异常在这里留底：console 报一次，同时挂到 __tactical.lastError 上供排查。
let lastError = null;
let loopErrors = 0;
function noteLoopError(err, where) {
  const msg = String((err && err.message) || err);
  loopErrors++;
  if (!lastError || lastError.msg !== msg) console.error(`[${where}]`, err);
  lastError = { where, msg, count: lastError && lastError.msg === msg ? lastError.count + 1 : 1 };
}
// 死亡兜底定时器：死亡倒计时由主循环推进，万一主循环那头出了问题，
// 这个墙上时钟的兜底也会把死亡态解除（见 beginDeath / cancelDeath）。
let deathWatchdog = 0;

// 闪光弹白屏
let flashT = 0, flashDur = 0, flashIntensity = 0;

const sfx = new SFX();
const editions = PUBLIC_DEPLOY
  ? (await import('./editions/public.js?v=atelier-1')).publicEditions(scene,sfx)
  : null;
const enemyManager = new EnemyManager(scene, 60);
const enemyFootSource=new THREE.Vector3();
let footSoundMap=null, footSoundSolids=[];
enemyManager.onFootstep = (x,z,y,speed,landingStrength) => {
  if (mapData?.footSurface) {
    const audible=sfx.ready() && !sfx.muted;
    enemyFootSource.set(x,y,z);
    const nearby=mapData.wetStep && camera.position.distanceToSquared(enemyFootSource)<13*13;
    if (!audible && !nearby) return;
    const landing=landingStrength!==undefined;
    const weight=landing?landingStrength:Math.min(1,speed/6);
    const surface=mapData.footSurface(x,y,z);
    if (nearby && surface==='wet-steel') mapData.wetStep(enemyFootSource,weight);
    if (!audible) return;
    const ear=listenerEye();
    enemyFootSource.set(x,y+.14,z);
    let blocked=false;
    if (ear.distanceToSquared(enemyFootSource)<=32*32) {
      if (footSoundMap!==mapData) {
        footSoundSolids=mapData.colliders.filter(brush=>brush.planes?.length &&
          brush.textures?.some(name=>!name.startsWith('tools/')));
        footSoundMap=mapData;
      }
      blocked=!hasDirectShipSoundPath(footSoundSolids,ear,enemyFootSource);
    }
    sfx.shipStep(surface,weight,landing,x,enemyFootSource.y,z,blocked);
  } else if (landingStrength===undefined && !mapData?.siteEvents?.foot(x,y,z,false)) {
    sfx.footstep(x,mapData?.siteEvents ? y+.14 : 1,z);
  }
};

// ---------- Public friend room (transport 1V1) ----------
const multiplayer = new MultiplayerClient();
let onlinePeer = null;
const onlineShadowActors = [];
let onlinePeerTarget = null;
let onlineReady = false;
let onlineUiBound = false;

function onlinePlayer(id) { return multiplayer.players.find(entry => entry.id === id) || null; }
function onlineScores(entries = multiplayer.players) {
  if (!Array.isArray(entries)) return;
  multiplayer.players = entries;
  const mine = entries.find(entry => entry.id === multiplayer.id);
  const foe = entries.find(entry => entry.id !== multiplayer.id);
  kills = mine?.score || 0;
  enemyScore = foe?.score || 0;
  updateScoreHud();
  lobby?.refresh();
}
function clearOnlinePeer() {
  if (!onlinePeer) return;
  enemyManager.release(onlinePeer);
  onlineShadowActors.length = 0;
  onlinePeer = null;
  onlinePeerTarget = null;
}
function onlineLoadout(id = 'ak') {
  const weapon = WEAPON_DEFS[id] ? id : 'ak';
  return { rifle: enemyModel(weapon, null), gunId: weapon, gunSkin: null,
    weaponName: gunDisplayName(weapon), magSize: WEAPON_DEFS[weapon]?.stats?.magSize || 30 };
}
function ensureOnlinePeer(info = onlinePlayer(multiplayer.players.find(p => p.id !== multiplayer.id)?.id)) {
  if (onlinePeer) {
    if (info?.name) onlinePeer.name = info.name;
    return onlinePeer;
  }
  const spawn = multiplayer.team === 'a' ? mapData?.spawns?.enemy?.[0] : mapData?.spawns?.player?.[0];
  const x = spawn?.[0] || 0, z = spawn?.[2] || -27;
  onlinePeer = enemyManager.acquire(x, z);
  onlineShadowActors[0] = onlinePeer;
  onlinePeer.reset(x, z, { ...onlineLoadout('ak'), name: info?.name || '好友' });
  onlinePeer.group.position.y = spawn?.[1] || 0;
  onlinePeer.onlineRemote = true;
  onlinePeer.wantShoot = false;
  for (const mesh of onlinePeer.meshes) mesh.userData.enemy = onlinePeer;
  onlinePeerTarget = { pos: onlinePeer.group.position.clone(), yaw: 0, pitch: 0,
    moving: false, crouching: false, weapon: 'ak' };
  return onlinePeer;
}
function onlineSpawnFor(team = multiplayer.team) {
  const list = team === 'a' ? mapData?.spawns?.player : mapData?.spawns?.enemy;
  return list?.[0] || (team === 'a' ? [0, 0, 27] : [0, 0, -27]);
}
function beginOnlineRound() {
  onlineScores();
  const spawn = onlineSpawnFor();
  player.pos.fromArray(spawn);
  player.yaw = multiplayer.team === 'a'
    ? (mapData.spawnYaws?.player?.[0] ?? Math.PI)
    : (mapData.spawnYaws?.enemy?.[0] ?? 0);
  player.pitch = 0;
  player.invuln = 3;
  ensureOnlinePeer();
  const peerSpawn = onlineSpawnFor(multiplayer.team === 'a' ? 'b' : 'a');
  onlinePeer.group.position.fromArray(peerSpawn);
  onlinePeer.group.visible = true;
  onlinePeer.dead = false;
  onlinePeer.crouching = onlinePeerTarget.crouching = false;
  onlinePeer.health = 100;
  onlinePeerTarget.pos.copy(onlinePeer.group.position);
  const peerCameraYaw = multiplayer.team === 'a'
    ? (mapData.spawnYaws?.enemy?.[0] ?? 0) : (mapData.spawnYaws?.player?.[0] ?? Math.PI);
  onlinePeerTarget.yaw = onlinePeer.group.rotation.y = peerCameraYaw + Math.PI;
  multiplayer.sendState({ pos: player.pos.toArray(), yaw: player.yaw, pitch: player.pitch,
    weapon: currentId, moving: false, crouching: false }, performance.now());
}
function updateOnlineRound(dt) {
  multiplayer.sendState({ pos: player.pos.toArray(), yaw: player.yaw, pitch: player.pitch,
    weapon: currentId, moving: Math.hypot(player.vel.x, player.vel.z) > .15, crouching: player.crouching });
  const peer = onlinePeer;
  if (!peer) return;
  if (peer.dead) { peer.update(dt, player, [], false); return; }
  const beforeX = peer.group.position.x, beforeZ = peer.group.position.z;
  const alpha = 1 - Math.exp(-14 * dt);
  peer.group.position.lerp(onlinePeerTarget.pos, alpha);
  const yawStep = normAngle(onlinePeerTarget.yaw - peer.group.rotation.y) * alpha;
  peer.group.rotation.y += yawStep;
  const moved = Math.hypot(peer.group.position.x - beforeX, peer.group.position.z - beforeZ);
  const speed = moved / Math.max(dt, 1e-4);
  peer.motionSpeed = speed;
  peer.turnRate = yawStep / Math.max(dt, 1e-4);
  const dx = peer.group.position.x - beforeX, dz = peer.group.position.z - beforeZ;
  const yaw = peer.group.rotation.y;
  const directional = peer.rig.transportMotion && moved > 1e-4;
  peer.crouching = !!onlinePeerTarget.crouching;
  peer.rig.animate(dt, { moved, speed,
    moveSide: directional ? (dx*Math.cos(yaw)-dz*Math.sin(yaw))/moved : 0,
    moveForward: directional ? (dx*Math.sin(yaw)+dz*Math.cos(yaw))/moved : 1,
    crouching: peer.rig.transportMotion && peer.crouching, aim: 1,
    aimPitch: -(onlinePeerTarget.pitch || 0), blind: 0, flinch: peer.flinch, dead: false, scan: 0 });
  peer.eyeline.copy(peer.group.position);
  peer.eyeline.y += peer.crouching ? 1.22 : 1.68;
  peer.applyFlash(dt);
}
function setOnlineUi(status, message = '') {
  const label = document.getElementById('onlineRoomStatus');
  const server = document.getElementById('onlineServerLabel');
  const code = document.getElementById('onlineRoomCode');
  const leave = document.getElementById('onlineLeaveBtn');
  if (label) { label.textContent = status.toUpperCase(); label.classList.toggle('is-ready', status === 'ready' || status === 'playing'); }
  if (server) server.textContent = multiplayer.active() ? 'ONLINE' : 'LOCAL';
  if (code) code.textContent = multiplayer.room || '未连接';
  if (leave) leave.disabled = !multiplayer.active();
  if (message) document.getElementById('onlineRoomHint').textContent = message;
}
function leaveOnlineRoom(silent = false) {
  multiplayer.disconnect();
  clearOnlinePeer();
  onlineReady = false;
  if (selectedModeId === 'online') { selectedModeId = 'tdm'; selectedMapId = 'transport'; }
  document.getElementById('startBtn').disabled = false;
  setOnlineUi('ready', '本地单人模式可直接开始；也可以创建公网房间邀请一位好友。');
  updateMapChoiceUi(); buildMenuMatch(); lobby?.refresh();
  if (!silent) showToast('已离开公网房间');
}
function bindOnlineRoomUi() {
  if (onlineUiBound) return; onlineUiBound = true;
  const url = document.getElementById('onlineServerUrl');
  if (url) url.value = MultiplayerClient.defaultUrl();
  const connect = async action => {
    const room = document.getElementById('onlineJoinCode')?.value.trim().toUpperCase() || '';
    if (action === 'join' && room.length !== 6) { setOnlineUi('error', '请输入完整的 6 位房间码。'); return; }
    setOnlineUi('connecting', '正在连接房间服务器……');
    try { await multiplayer.connect({ url: url.value.trim(), name: PLAYER_NAME, action, room }); }
    catch (error) { setOnlineUi('error', error.message); }
  };
  document.getElementById('onlineCreateBtn')?.addEventListener('click', () => connect('create'));
  document.getElementById('onlineJoinBtn')?.addEventListener('click', () => connect('join'));
  document.getElementById('onlineLeaveBtn')?.addEventListener('click', () => leaveOnlineRoom());
  multiplayer.addEventListener('welcome', event => {
    selectedModeId = 'online'; selectedMapId = 'transport'; onlineReady = false;
    setOnlineUi('waiting', `房间 ${event.detail.room} 已创建，复制房间码给好友。`);
    document.getElementById('startBtn').disabled = true;
    updateMapChoiceUi(); buildMenuMatch(); lobby?.refresh();
  });
  multiplayer.addEventListener('roster', event => { multiplayer.players = event.detail.players || []; lobby?.refresh(); });
  multiplayer.addEventListener('waiting', event => {
    multiplayer.players = event.detail.players || []; onlineReady = false;
    document.getElementById('startBtn').disabled = true;
    setOnlineUi('waiting', '好友已离开，等待另一名玩家加入。'); lobby?.refresh();
  });
  multiplayer.addEventListener('status', event => {
    if (event.detail.status !== 'offline' || selectedModeId !== 'online') return;
    if (state === 'playing') { showToast('与房间服务器的连接已断开', true); endTDM('draw'); return; }
    clearOnlinePeer(); onlineReady = false; selectedModeId = 'tdm'; selectedMapId = 'transport';
    document.getElementById('startBtn').disabled = false; setOnlineUi('ready', '与房间服务器的连接已断开。');
    updateMapChoiceUi(); buildMenuMatch(); lobby?.refresh();
  });
  multiplayer.addEventListener('match-start', event => {
    multiplayer.players = event.detail.players || []; onlineReady = true;
    document.getElementById('startBtn').disabled = false;
    document.getElementById('startBtn').textContent = '进入在线对局';
    setOnlineUi('playing', '两名玩家已就绪，点击“进入在线对局”。');
    updateMapChoiceUi(); buildMenuMatch(); lobby?.refresh();
  });
  multiplayer.addEventListener('snapshot', event => {
    if (event.detail.id === multiplayer.id || state !== 'playing' || !onlineMatch()) return;
    const peer = ensureOnlinePeer(onlinePlayer(event.detail.id));
    onlinePeerTarget.pos.fromArray(event.detail.pos);
    onlinePeerTarget.crouching = !!event.detail.crouching;
    // Player cameras look down -Z, while Fox carries the rifle toward local +Z.
    onlinePeerTarget.yaw = (event.detail.yaw || 0) + Math.PI;
    onlinePeerTarget.pitch = event.detail.pitch || 0;
    const weapon = WEAPON_DEFS[event.detail.weapon] ? event.detail.weapon : 'ak';
    if (weapon !== peer.gunId) { const load = onlineLoadout(weapon); peer.rig.setRifle(load.rifle, weapon); peer.gunId = weapon; peer.weaponName = load.weaponName; }
  });
  multiplayer.addEventListener('peer-shot', event => {
    if (state !== 'playing' || !onlineMatch() || !onlinePeer) return;
    const origin = new THREE.Vector3().fromArray(event.detail.origin);
    const direction = new THREE.Vector3().fromArray(event.detail.dir);
    sfx.enemyShoot(origin.x, origin.y, origin.z, event.detail.weapon);
    const path=new THREE.Raycaster(origin,direction,0,140);
    const hit=path.intersectObjects(obstacleFlat,false)[0];
    const targetDistance=event.detail.targetDistance;
    const hitPlayer=Number.isFinite(targetDistance) && (!hit || targetDistance<=hit.distance+.02);
    const end=hitPlayer ? origin.clone().addScaledVector(direction,targetDistance) :
      hit?.point || origin.clone().addScaledVector(direction,90);
    onlinePeer.recoil();
    const muzzle=onlinePeer.muzzleWorld(_mz);
    const ahead=(end.x-muzzle.x)*direction.x+(end.y-muzzle.y)*direction.y+(end.z-muzzle.z)*direction.z>0;
    const tracer=emitEnemyRound(ahead?muzzle:origin,end,event.detail.weapon,{hit:hitPlayer});
    // Old room servers don't say whether the opposing player stopped this
    // shot. Leave their wall untouched until the endpoint is unambiguous.
    if(hit && targetDistance===null)queueEnemyImpact(hit,direction,tracer);
  });
  multiplayer.addEventListener('damage', event => {
    const hit = event.detail;
    if (hit.target === multiplayer.id) damagePlayer(hit.damage, true, onlinePeer);
    else if (hit.attacker === multiplayer.id && onlinePeer) {
      onlinePeer.health = hit.hp; onlinePeer.setFlash(); flashCrosshairHit();
      const point = onlinePeer.group.position.clone().add(new THREE.Vector3(0, hit.head ? 1.58 : .9, 0));
      spawnBlood(point, new THREE.Vector3(0, 0, -1)); addHitMark(hit.head ? 'head' : 'hit');
      hit.head ? sfx.headshot() : sfx.hit();
    }
  });
  multiplayer.addEventListener('kill', event => {
    const hit = event.detail;
    if (hit.victim !== multiplayer.id && onlinePeer && !onlinePeer.dead) {
      const direction = onlinePeer.group.position.clone().sub(player.pos).normalize();
      onlinePeer.takeDamage(10000, hit.head, direction);
    }
    if (hit.killer===multiplayer.id && onlinePeer && WEAPON_DEFS[hit.weapon])
      editions?.award(hit.weapon,activeSkinId(hit.weapon),onlinePeer.group.position,time,hit.head);
    if (hit.killer === multiplayer.id) onKill(hit.head, onlinePeer?.name || '好友', gunDisplayName(hit.weapon), false);
    onlineScores(hit.scores);
  });
  multiplayer.addEventListener('respawn', event => {
    const msg = event.detail;
    if (msg.id === multiplayer.id) { respawnPlayer(); player.pos.fromArray(msg.pos); player.yaw = msg.yaw; player.invuln = msg.invulnMs / 1000; }
    else {
      clearOnlinePeer(); const peer = ensureOnlinePeer(onlinePlayer(msg.id));
      peer.group.position.fromArray(msg.pos);
      onlinePeerTarget.yaw = peer.group.rotation.y = msg.yaw + Math.PI;
      onlinePeerTarget.pos.copy(peer.group.position);
    }
  });
  multiplayer.addEventListener('peer-left', () => {
    clearOnlinePeer();
    if (state === 'playing' && onlineMatch()) { showToast('好友已离开房间', true); endTDM('win'); }
  });
  multiplayer.addEventListener('match-end', event => {
    onlineScores(event.detail.scores); if (state === 'playing') endTDM(event.detail.winner === multiplayer.id ? 'win' : 'lose');
  });
}
const raycaster = new THREE.Raycaster();
const TRAINING_TARGET_MAX = 24;
const trainingTargets = [];
const trainingStats = { total: 0, hits: 0, heads: 0, last: 0, history: [] };
const trainingPanel = document.getElementById("trainingPanel");
const trainingDamageTotal = document.getElementById("trainingDamageTotal");
const trainingHitCount = document.getElementById("trainingHitCount");
const trainingHeadCount = document.getElementById("trainingHeadCount");
const trainingDamageAverage = document.getElementById("trainingDamageAverage");
const trainingLastDamage = document.getElementById("trainingLastDamage");
const trainingDamageLog = document.getElementById("trainingDamageLog");
const trainingTargetCount = document.getElementById("trainingTargetCount");

function renderTrainingPanel() {
  const active = state === "playing" && trainingMatch();
  trainingPanel?.classList.toggle("hidden", !active);
  document.body.classList.toggle("training-playing", active);
  if (!trainingPanel) return;
  document.getElementById("trainingMapLabel").textContent = MAP_META[selectedMapId].name;
  trainingDamageTotal.textContent = String(trainingStats.total);
  trainingHitCount.textContent = String(trainingStats.hits);
  trainingHeadCount.textContent = String(trainingStats.heads);
  trainingDamageAverage.textContent = trainingStats.hits
    ? (trainingStats.total / trainingStats.hits).toFixed(1) : "0";
  trainingLastDamage.textContent = trainingStats.hits ? String(trainingStats.last) : "—";
  trainingTargetCount.textContent = String(trainingTargets.length);
  trainingDamageLog.textContent = "";
  for (const hit of trainingStats.history) {
    const row = document.createElement("div");
    const weapon = document.createElement("span");
    const part = document.createElement("b");
    const damage = document.createElement("em");
    weapon.textContent = hit.weapon;
    part.textContent = hit.headshot ? "爆头" : "命中";
    damage.textContent = `-${hit.damage}`;
    row.append(weapon, part, damage);
    trainingDamageLog.appendChild(row);
  }
}

function resetTrainingStats() {
  Object.assign(trainingStats, { total: 0, hits: 0, heads: 0, last: 0 });
  trainingStats.history.length = 0;
  renderTrainingPanel();
}

function recordTrainingDamage(target, amount, headshot) {
  if (!trainingMatch()) return;
  const damage = Math.max(0, Math.round(Number(amount) || 0));
  trainingStats.total += damage;
  trainingStats.hits++;
  if (headshot) trainingStats.heads++;
  trainingStats.last = damage;
  trainingStats.history.unshift({ damage, headshot: !!headshot,
    weapon: gunDisplayName(currentId), target: target.name });
  trainingStats.history.length = Math.min(10, trainingStats.history.length);
  renderTrainingPanel();
  updateScoreHud();
}

function removeTrainingTarget(target, quiet = false) {
  const index = trainingTargets.indexOf(target);
  if (index < 0) return false;
  trainingTargets.splice(index, 1);
  const enemyIndex = enemyManager.enemies.indexOf(target);
  if (enemyIndex >= 0) enemyManager.enemies.splice(enemyIndex, 1);
  target.trainingImmortal = false;
  target.onTrainingDamage = null;
  enemyManager.release(target);
  renderTrainingPanel();
  updateScoreHud();
  if (!quiet) showToast(`已删除 ${target.name}`);
  return true;
}

function clearTrainingTargets(quiet = false) {
  for (const target of [...trainingTargets]) removeTrainingTarget(target, true);
  renderTrainingPanel();
  if (!quiet) showToast("已清空训练 NPC");
}

function trainingAimRay() {
  camera.updateMatrixWorld(true);
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const direction = new THREE.Vector3(0, 0, -1)
    .applyEuler(new THREE.Euler(player.pitch + recoilPitch, player.yaw + recoilYaw, 0, "YXZ"));
  return { origin, direction };
}

function addTrainingTargetAtCrosshair() {
  if (!trainingMatch() || state !== "playing" || dead) return false;
  if (trainingTargets.length >= TRAINING_TARGET_MAX) {
    showToast(`训练 NPC 最多 ${TRAINING_TARGET_MAX} 个`, true); return false;
  }
  const { origin, direction } = trainingAimRay();
  raycaster.set(origin, direction); raycaster.far = 120;
  const worldHit = raycaster.intersectObjects(solidSurfaces, false)[0];
  const base = worldHit?.point?.clone() || origin.clone().addScaledVector(direction, 6);
  let placement = null;
  for (const retreat of [.48, .8, 1.15, 0]) {
    const x = Math.max(-bounds.hw + .5, Math.min(bounds.hw - .5, base.x - direction.x * retreat));
    const z = Math.max(-bounds.hl + .5, Math.min(bounds.hl - .5, base.z - direction.z * retreat));
    const y = supportAt(x, z, worldHit?.point?.y ?? player.pos.y);
    if (Number.isFinite(y) && !blockedBy(x, z, y)) { placement = { x, y, z }; break; }
  }
  if (!placement) { showToast("准心位置无法放置训练 NPC", true); return false; }
  if (trainingTargets.some(target =>
    Math.hypot(target.group.position.x - placement.x, target.group.position.z - placement.z) < .75 &&
    Math.abs(target.group.position.y - placement.y) < 1.8)) {
    showToast("该位置已有训练 NPC，请瞄准其他位置", true);
    return false;
  }
  const target = enemyManager.acquire(placement.x, placement.z);
  target.group.position.set(placement.x, placement.y, placement.z);
  target.group.rotation.y = Math.atan2(player.pos.x - placement.x, player.pos.z - placement.z);
  target.eyeline.set(placement.x, placement.y + 1.68, placement.z);
  target.name = `训练靶 ${trainingTargets.length + 1}`;
  target.health = 99;
  target.maxHealth = 100;
  target.trainingImmortal = true;
  target.onTrainingDamage = (amount, headshot) => recordTrainingDamage(target, amount, headshot);
  target.wantShoot = false;
  enemyManager.enemies.push(target);
  trainingTargets.push(target);
  renderTrainingPanel();
  updateScoreHud();
  showToast(`${target.name} 已放置 · 不移动 / 不死亡`);
  return true;
}

function removeAimedTrainingTarget() {
  if (!trainingMatch() || !trainingTargets.length) return false;
  const { origin, direction } = trainingAimRay();
  raycaster.set(origin, direction); raycaster.far = 120;
  const meshes = trainingTargets.flatMap((target) => target.meshes);
  const hit = raycaster.intersectObjects(meshes, false)[0];
  const target = hit?.object?.userData?.enemy;
  if (!target?.trainingImmortal) { showToast("准心没有指向训练 NPC", true); return false; }
  return removeTrainingTarget(target);
}

// ---------- 预加载 ----------
// 敌人那把枪**不再单独加载**：世界模型目录（scripts/guncatalog.js）在初始化的最后
// 从玩家已加载的枪上派生全部「枪型 × 皮肤」变体，包括敌人手持的那一份。
// 旧版这里会再下载一遍 ak47.glb 给敌人当模板，那 92KB 和这个函数一起删掉了。
// 顺带一提：正因为共用一份来源，敌人手里的枪才能**带皮肤**（旧版只能是裸 AK）。

// ---------- 命中 / 受击反馈 ----------
function addHitMark(kind, opts) {
  // kind: "hit" | "head" | "kill"；opts = { golden }（黄金爆头那一下加一层金环）
  const el = document.createElement("div");
  el.className = "hitmark " + kind + (opts && opts.golden ? " gold" : "");
  fxLayer.appendChild(el);
  el.offsetWidth;
  el.classList.add("show");
  // lastHitMark 只给 __tactical.hitMark() 读（DOM 查 class 也能查，但读口要能报「刚才是哪种」）。
  lastHitMark = { kind: kind, golden: !!(opts && opts.golden), at: time };
  setTimeout(() => el.remove(), 280);
}

let bioDamagePanel = null;
function bioBadge(value) {
  return `<span class="bio-medal ${value === 500 ? 'gold' : 'silver'}"><svg viewBox="0 0 64 64" aria-hidden="true"><path class="medal-rays" d="M32 1 38 15 53 7 48 22 63 32 48 38 54 55 38 48 32 63 25 48 10 55 15 39 1 32 15 25 10 9 25 15Z"/><circle class="medal-core" cx="32" cy="32" r="20"/><path class="medal-bar" d="M7 24h50v17H7z"/></svg><b>${value}</b></span>`;
}
function resetBioDamagePanel() {
  bioDamagePanel?.remove();
  bioDamagePanel = null;
  fxLayer.querySelectorAll('.bio-damage-fly').forEach(el => el.remove());
}
function showBioDamageProgress({ thresholds, total }) {
  if (!bioMatch()) return;
  if (!bioDamagePanel) {
    bioDamagePanel = document.createElement('div');
    bioDamagePanel.className = 'bio-damage-panel';
    bioDamagePanel.setAttribute('aria-hidden', 'true');
    bioDamagePanel.innerHTML = '<div class="bio-damage-pips"></div><b class="bio-damage-score"></b>';
    fxLayer.appendChild(bioDamagePanel);
  }
  const pips = bioDamagePanel.querySelector('.bio-damage-pips');
  pips.innerHTML = bioDamageBadges(total).map(bioBadge).join('');
  const status = bioMode.status();
  bioDamagePanel.querySelector('.bio-damage-score').textContent = `伤害 ${Math.floor(total).toLocaleString('zh-CN')} · 杀敌 ${status.scoreKills} · 加成 +${Math.round((status.humanDamageMultiplier - 1) * 100)}%`;
  for (const threshold of thresholds.slice(-10)) {
    const el = document.createElement('div');
    el.className = 'bio-damage-fly';
    el.innerHTML = bioBadge(threshold % 500 === 0 ? 500 : 100);
    el.style.animationDelay = `${Math.min(.16, (thresholds.indexOf(threshold)) * .025)}s`;
    fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 850);
  }
}

function showBioDamageMilestone({ threshold, total, tier }) {
  if (!bioMatch()) return;
  const el = document.createElement("div");
  el.className = "bio-damage-award";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<svg viewBox="0 0 96 96" focusable="false" aria-hidden="true">
    <path class="award-wing" d="M42 20 16 10l11 22-20 4 26 15"/>
    <path class="award-wing right" d="M54 20 80 10 69 32l20 4-26 15"/>
    <path class="award-shield" d="M48 8 70 20v25c0 18-10 32-22 41-12-9-22-23-22-41V20z"/>
    <path class="award-bolt" d="m52 18-20 33h14l-3 25 21-37H50z"/>
    <circle cx="48" cy="47" r="28" class="award-ring"/>
  </svg>
  <span class="bio-damage-kicker">伤害突破</span>
  <strong>${threshold.toLocaleString("zh-CN")} DAMAGE</strong>
  <small>累计伤害 ${Math.round(total).toLocaleString("zh-CN")} · 阶段 ${tier}</small>`;
  fxLayer.appendChild(el);
  void el.offsetWidth;
  el.classList.add("show");
  sfx.damageMilestone();
  setTimeout(() => el.remove(), 1250);
}

// 只有玩家从 main.js 发出的攻击经过这个入口；佣兵 AI 在 bio_mode.js
// 直接调用 takeDamage，因此不会被误计入玩家的千伤奖励。只计目标实际扣除的生命，
// 一发过量伤害不能用溢出数值刷阶段。
function damageEnemyByPlayer(enemy, amount, headshot = false, impactDir = null) {
  const before = Number(enemy?.health) || 0;
  const killed = enemy.takeDamage(amount, headshot, impactDir);
  const dealt = Math.max(0, before - (Number(enemy.health) || 0));
  if (dealt > 0) playerSkills.addDamage(dealt);
  if (bioMatch() && bioMode && !bioMode.playerZombie && !bioMode.playerOut) {
    if (killed) bioMode.recordPlayerKill();
    if (dealt > 0) bioMode.recordPlayerDamage(dealt);
  }
  return killed;
}
const CROSSHAIR_HIT_FLASH = 0.11;
let crosshairHitUntil = -Infinity;
function flashCrosshairHit() {
  crosshairHitUntil = Math.max(crosshairHitUntil, time + CROSSHAIR_HIT_FLASH);
  cross.classList.add("hit");
}
let lastHitMark = { kind: null, golden: false, at: -1 };
function damageOverlay() {
  const d = document.createElement("div");
  d.className = "damage";
  fxLayer.appendChild(d);
  setTimeout(() => d.remove(), 520);
}
let toastTimer = null;
function showToast(msg, red = false) {
  toast.textContent = msg;
  toast.classList.toggle("red", red);
  toast.classList.toggle("show", !!msg);
  clearTimeout(toastTimer);
  if (msg) toastTimer = setTimeout(() => toast.classList.remove("show"), 1400);
}

// 受击方向指示：把指示器旋转到伤害来源的方位
//
// 那条红色弧**原来从未渲染过**：样式写在 `.hitdir span`（styles/game.css）上，
// 而 index.html 里 `#hitdir` 是个空 div、全仓库**没有任何 JS 创建过那个 span** ——
// 于是这里一直在旋转一个 0×0 的空盒子，「受击方向指示」这个功能实际上从未生效。
// 现在弧线改由 `.hitdir::before` 承载（见 styles/game.css）：**不需要任何子节点**，
// 也就免疫「index.html 与 main.js 版本不一致」那类混合加载（缓存旧页面的老问题）。
function showHitDir(wx, wz) {
  if (!hitdir) return;
  const dx = wx - player.pos.x, dz = wz - player.pos.z;
  const cy = Math.cos(player.yaw), sy = Math.sin(player.yaw);
  const fwd = -sy * dx - cy * dz;   // 前方分量
  const right = cy * dx - sy * dz;  // 右方分量
  const deg = Math.atan2(right, fwd) * 180 / Math.PI;
  hitdir.style.transform = "rotate(" + deg.toFixed(1) + "deg)";
  hitdir.classList.remove("show");
  void hitdir.offsetWidth;
  hitdir.classList.add("show");
}

// ---------- 战绩名册（按住 Tab 显示）----------
// 敌人对象是**池化**的，所以战绩不能挂在 Enemy 上；昵称固定在本局 roster 槽位上。
// 这里维护一份持久的红队名册（长度跟随 enemyTarget），敌人只是某条目当前在场的那具身体：
// 条目认得名字与累计战绩，身体死了就解绑、下次补员再绑到同一条目上。
let roster = [];
// 大厅先展示一批本局候选昵称；正式开局时重新生成并固化到 roster。
// 这样每局看到的人不同，但同一局的战绩、击杀信息和聊天称呼不会随复活跳变。
let lobbyNpcNames = createNpcNamePool(Math.max(ENEMY_MAX, BIO_NPC_COUNT));
let playerDeaths = 0;
let PLAYER_NAME = playerNickname;

function makeRosterEntry(name, index) {
  return {
    name,
    rank: npcRankForDifficulty(difficultyId, name, index),
    kills: 0,
    deaths: 0,
    enemy: null,
  };
}

function syncRosterRanks() {
  for (let i = 0; i < roster.length; i++) {
    const entry = roster[i];
    entry.rank = npcRankForDifficulty(difficultyId, entry.name, i);
    if (entry.enemy) entry.enemy.rank = entry.rank;
  }
}

// ---------- 模拟聊天（CF 风格 · 左下角）----------
// **打字绝不释放指针锁。** pointerlockchange 一旦走到失锁分支就会
// `hud.classList.add("hidden")` + 弹出主菜单 —— 一解锁，整个 HUD 连同聊天框自己一起消失。
// 所以流程是「保住锁 + 用 chat.handleKey 把整条键盘路径短路」，见下方 keydown 的第一条语句。
const chat = new Chat({
  logEl: document.getElementById("chatLog"),
  inputEl: document.getElementById("chatInput"),
  inputWrapEl: document.getElementById("chatInputWrap"),
  canOpen: () => state === "playing" && locked && !backpackOpen() && !gameMenuOpen(),
  onTypingChange: (typing) => {
    if (!typing) return;
    // 打字期间键盘不该再驱动游戏。keys 是本文件的模块级变量、chat.js 碰不到，
    // 所以清键必须在这里做 —— 否则「按住 W 时敲回车」会让玩家一边打字一边往前走。
    for (const k in keys) keys[k] = false;
    keys[IS_SNEAK] = false;
    keys[IS_CROUCH] = false;
    fireEnabled = false; // 别让打字期间续火
    cancelMelee();cancelGrenade();
  },
  getSpeakerNames: () => {
    // 只读 name 字符串、绝不留 Enemy 引用：对象池会反复易主，bindRoster 每次复用都会改写 name
    const live = enemyManager.enemies.filter((e) => !e.dead).map((e) => e.name);
    if (live.length) return live;
    return roster.map((r) => r.name); // 一个活人都没有时退化成名册名（整局稳定）
  },
});

function initRoster() {
  roster = [];
  lobbyNpcNames = createNpcNamePool(Math.max(ENEMY_MAX, BIO_NPC_COUNT));
  for (let i = 0; i < enemyTarget; i++) {
    roster.push(makeRosterEntry(lobbyNpcNames[i], i));
  }
  playerDeaths = 0;
}
// 名册随 enemyTarget 伸缩。**只用在对局中途改人数**（新开一局直接走 initRoster 全量重建）。
// 两条硬约束：
//   ① 只裁 `enemy === null` 的空闲条目。删掉仍被存活敌人引用的条目，那个敌人阵亡时
//      enemy.roster.deaths++ 就写进了一个已经不在名册里的对象 —— 不崩，但战绩凭空消失。
//      所以调用方必须先下线超编的敌人（那会把它们的条目解绑），这里才裁得干净。
//   ② 绝不调 initRoster()：那会把所有 kills/deaths/playerDeaths 清零，等于中途清空战绩。
function resizeRoster(n) {
  while (roster.length < n) {
    const i = roster.length;
    if (!lobbyNpcNames[i]) {
      lobbyNpcNames.push(...createNpcNamePool(1, Math.random,
        [...lobbyNpcNames, ...roster.map((entry) => entry.name)]));
    }
    roster.push(makeRosterEntry(lobbyNpcNames[i], i));
  }
  // 先摘空闲条目（从尾部往回找，不动战绩）
  for (let i = roster.length - 1; i >= 0 && roster.length > n; i--) {
    if (!roster[i].enemy) roster.splice(i, 1);
  }
  // 仍然超长 = 剩下的条目都被敌人占着（此时下线那一步没做完）。从尾部强删并解绑，
  // 宁可丢一条极端情况下的战绩，也不能让名册比敌人数还长。
  while (roster.length > n) {
    const gone = roster.pop();
    if (gone.enemy) { gone.enemy.roster = null; gone.enemy = null; }
  }
}
// 给新出场的敌人绑一个空条目（优先真正空闲的，其次尸体未清的）
function bindRoster(e) {
  // 名册为空时自愈：gameStart() 把 state 置 "playing" 放在第一行，一旦它中途抛异常，
  // 名册就停在 []，而 update() 照样跑 refillEnemies() → slot 为 undefined → 每 2.4 秒
  // 抛一次、连 renderer.render 一起带走（实测踩到，见 gameStart 的注释）。
  if (!roster.length) initRoster();
  const slot = roster.find((r) => !r.enemy) || roster.find((r) => r.enemy.dead) || roster[0];
  slot.enemy = e;
  e.roster = slot;
  e.name = slot.name; // 击杀信息条也用名册里的固定代号
  e.rank = slot.rank;
  return slot;
}
// 敌人阵亡：先记名册，再走原有的击杀结算。
// 必须**当场解开绑定**：敌人对象是池化的，下一条命会复用同一个对象，
// 若旧条目还攥着它，就会出现两个条目指向同一具身体、战绩串号。
function onEnemyDeath(enemy, headshot, weaponName, golden, killDetails = {}) {
  if(killDetails.sourceId)editions?.award(killDetails.sourceId,killDetails.sourceSkin,enemy.group.position,time,headshot);
  if (bioMatch()) {
    bioMode?.onZombieDeath(enemy);
    onKill(headshot, enemy.name, weaponName, golden, killDetails);
    return;
  }
  if (enemy.roster) {
    enemy.roster.deaths++;
    enemy.roster.enemy = null;
    enemy.roster = null;
  }
  // Feed the route planner a fading memory of where teammates are being
  // farmed. It is deliberately a soft cost: bots may still contest the choke,
  // but they stop filing through the identical pixel-perfect line.
  enemyManager.recordDanger?.(enemy.group.position);
  // 临死一句。`name` 是普通字符串属性、对象池复用时会被 bindRoster 改写，
  // 所以在这里**当场读成字符串**交给 chat（chat 只留字符串，绝不留 Enemy 引用）。
  // 只有一半概率触发：每具尸体都留一句遗言会变成刷屏。
  if (Math.random() < 0.5) chat.taunt("dyingWords", { speaker: enemy.name });
  // 掉枪挂在这里：它是三条伤害路径（手雷 / 近战 / 子弹）唯一的汇合点，
  // 也正是「一次阵亡只记一次」的那个函数 —— 挂别处会走漏其中一条路径。
  dropEnemyGun(enemy);
  // 一具身体砸在钢甲板上（替代「击杀只有一声音调」）。坐标**必须读 `enemy.group.position`**
  // —— `enemy.root` 只是内层模型，位置是零（见 AGENTS.md 的敌人四层结构）。
  sfx.enemyDeath(enemy.group.position.x, enemy.group.position.z, headshot);
  onKill(headshot, enemy.name, weaponName, golden, killDetails);
}

function renderScoreboard() {
  if (scoreboardEl.classList.contains("hidden")) return;
  const row = (name, k, d, me, rank = null) =>
    '<div class="sb-row' + (me ? " me" : "") + '">' +
    '<span class="sb-name">' + (rank
      ? '<img class="sb-rank-icon" src="' + resultText(rank.icon) + '" alt="" title="军衔：' + resultText(rank.name) + '">' : '') +
      resultText(name) + "</span>" +
    '<span class="sb-k">' + k + "</span>" +
    '<span class="sb-d">' + d + "</span></div>";
  const playerScore = bioMatch() ? (bioMode?.status().scoreKills || 0) : kills;
  document.getElementById("sbBlueScore").textContent = playerScore;
  document.getElementById("sbRedScore").textContent = enemyScore;
  document.getElementById("sbLimit").textContent = TDM_LIMIT;
  document.getElementById("sbBlueRows").innerHTML =
    row(PLAYER_NAME, playerScore, playerDeaths, true);
  // 红队按击杀降序（和 CF 一样）。Array.sort 自 ES2019 起保证稳定，
  // 所以同为 0 杀时会保持名册原有次序，不会莫名其妙按拼音重排。
  const sorted = roster.slice().sort((a, b) => b.kills - a.kills);
  document.getElementById("sbRedRows").innerHTML =
    sorted.map((r) => row(r.name, r.kills, r.deaths, false, r.rank)).join("");
}

const resultText = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const resultPoints = (killsValue, deathsValue) =>
  Math.max(0, Math.round(killsValue * 100 + Math.max(0, killsValue - deathsValue) * 20));

function resultRows(entries, winning) {
  return entries.map((entry, index) => {
    const isMvp = winning && index === 0;
    const grade = isMvp ? "MVP" : entry.kills > entry.deaths ? "优秀" : entry.kills ? "作战" : "待命";
    return '<div class="go-row' + (entry.me ? " is-player" : "") + '">' +
      '<span class="go-rank">' + String(index + 1).padStart(2, "0") + '</span>' +
      '<span class="go-name">' + resultText(entry.name) + '</span>' +
      '<span class="go-kd"><b>' + entry.kills + '</b><i>/</i>' + entry.deaths + '</span>' +
      '<span class="go-points">' + resultPoints(entry.kills, entry.deaths) + '</span>' +
      '<span class="go-grade' + (isMvp ? " mvp" : "") + '">' + grade + '</span></div>';
  }).join("");
}

function renderGameover(result) {
  const bio = bioMatch();
  const mine = bio ? (bioMode?.status().scoreKills || 0) : kills;
  const foe = bio ? (bioMode?.infections || 0) : enemyScore;
  const playerResult = result === "win" ? "WIN" : result === "lose" ? "LOSE" : "DRAW";
  const opponentResult = result === "win" ? "LOSE" : result === "lose" ? "WIN" : "DRAW";
  const playerOnBlue = !bio || !bioMode?.playerZombie;
  const blueName = bio ? "佣兵" : "保卫者";
  const redName = bio ? "生化幽灵" : "潜伏者";
  const blueCode = bio ? "MERCENARIES" : "GLOBAL RISK";
  const redCode = bio ? "BIOHAZARD" : "BLACK LIST";
  const playerEntry = { name: PLAYER_NAME, kills: mine,
    deaths: bio ? (bioMode?.playerOut ? 1 : 0) : playerDeaths, me: true };
  let blueEntries, redEntries;
  if (bio) {
    const opponentEntry = { name: playerOnBlue ? "感染者部队" : "佣兵部队",
      kills: foe, deaths: mine, me: false };
    blueEntries = playerOnBlue ? [playerEntry] : [opponentEntry];
    redEntries = playerOnBlue ? [opponentEntry] : [playerEntry];
  } else {
    blueEntries = [playerEntry];
    redEntries = roster.slice().sort((a, b) => b.kills - a.kills)
      .map((entry) => ({ name: entry.name, kills: entry.kills, deaths: entry.deaths, me: false }));
  }
  const blueResult = playerOnBlue ? playerResult : opponentResult;
  const redResult = playerOnBlue ? opponentResult : playerResult;
  const blueWon = blueResult === "WIN", redWon = redResult === "WIN";
  const totalSeconds = bio ? 180 : TDM_TIME;
  const elapsed = Math.max(0, Math.min(totalSeconds, Math.round(totalSeconds - timeLeft)));
  const elapsedLabel = String(Math.floor(elapsed / 60)).padStart(2, "0") + ":" +
    String(elapsed % 60).padStart(2, "0");
  const mapName = mapData?.name || "运输船";
  const modeName = bio ? "经典生化" : "团队竞技";
  const playerTeamName = playerOnBlue ? blueName : redName;
  const subtitle = bio
    ? ((playerOnBlue ? blueWon : redWon) ? "MISSION SUCCESS" : "MISSION FAILED")
    : ({ win: "TEAM VICTORY", lose: "TEAM DEFEATED", draw: "MATCH DRAW" }[result] || "MATCH OVER");

  gameover.dataset.result = result;
  document.getElementById("goFaction").textContent = playerTeamName;
  document.getElementById("goTitle").textContent = playerResult;
  document.getElementById("goSub").textContent = subtitle;
  document.querySelector("#gameover .go-team-mark").src =
    playerOnBlue ? "./assets/ui/room-gr.svg" : "./assets/ui/room-bl.svg";
  document.getElementById("goMine").textContent = mine;
  document.getElementById("goEnemy").textContent = foe;
  document.getElementById("goMap").textContent = mapName;
  document.getElementById("goMode").textContent = modeName;
  document.getElementById("goDuration").textContent = elapsedLabel;
  document.getElementById("goLimit").textContent = bio ? "生存" : TDM_LIMIT;
  document.getElementById("goBlueName").textContent = blueName;
  document.getElementById("goBlueCode").textContent = blueCode;
  document.getElementById("goRedName").textContent = redName;
  document.getElementById("goRedCode").textContent = redCode;
  document.getElementById("goBlueResult").textContent = blueResult;
  document.getElementById("goRedResult").textContent = redResult;
  document.getElementById("goBlueRows").innerHTML = resultRows(blueEntries, blueWon);
  document.getElementById("goRedRows").innerHTML = resultRows(redEntries, redWon);
  document.getElementById("goProfileMode").textContent = modeName;
  document.getElementById("goProfileMap").textContent = mapName;
  document.getElementById("goPlayerKD").textContent = playerEntry.kills + " / " + playerEntry.deaths;
  document.getElementById("goPlayerScore").textContent = resultPoints(playerEntry.kills, playerEntry.deaths);
  const weaponName = bio && bioMode?.playerZombie ? "感染利爪" : gunDisplayName(currentId);
  document.getElementById("goWeaponName").textContent = weaponName;
  document.getElementById("goWeaponIcon").innerHTML = bio && bioMode?.playerZombie
    ? '<span class="go-bio-mark">☣</span>' : combatWeaponIcon(currentId, "go-weapon-svg", activeSkinId(currentId));
}

function showScoreboard(v) {
  scoreboardEl.classList.toggle("hidden", !v);
  if (v) renderScoreboard();
}

// 击杀信息条。行结构（与 CF 一致）：击杀者 · 武器剪影 · 武器名 · [爆头徽记] · 被击杀者
//
// `weaponId` 是**可选的第 6 参**（向后兼容：老调用点只给武器名，图标回退成步枪剪影）。
// 两个调用点：玩家击杀传 `currentId`；玩家被杀传 `killer && killer.gunId` ——
// 后者**必须判空**，自伤手雷那条路径上 `killer` 是 `null`（见 damagePlayer）。
function pushKillFeed(killer, weapon, victim, headshot, foe, weaponId, weaponSkin = null) {
  if (!killfeed) return;
  const row = document.createElement("div");
  row.className = "kf-row" + (foe ? " foe" : "");
  const hs = headshot ? headshotBadgeSvg(false, "kf-hs") : "";
  row.innerHTML =
    '<span class="kf-k">' + killer + "</span>" +
    combatWeaponIcon(weaponId, "kf-ico", weaponSkin) +
    '<span class="kf-w">' + weapon + "</span>" + hs +
    '<span class="kf-v">' + victim + "</span>";
  killfeed.appendChild(row);
  while (killfeed.children.length > 5) killfeed.removeChild(killfeed.firstChild);
  setTimeout(() => row.remove(), 6500);
}

// Classic English titles match the first five announcer calls. Higher streaks
// show an explicit count; the counter remains uncapped independently of voice clips.
const STREAK_TITLES = {
  2: "DOUBLE KILL", 3: "MULTI KILL", 4: "ULTRA KILL", 5: "UNBREAKABLE",
  6: "UNBELIEVABLE", 7: "7 KILLS", 8: "8 KILLS", 9: "9 KILLS",
};
const STREAK_TITLE_MAX = 9;   // 超过它就改用中文数字连杀

const CN_DIGITS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
// 中文数字（够用即可：连杀数上百是不可能事件，超过 99 就退化成阿拉伯数字，不至于出错）
function cnNumber(n) {
  if (n < 10) return CN_DIGITS[n];
  if (n < 20) return n === 10 ? "十" : "十" + CN_DIGITS[n - 10];
  if (n < 100) {
    const tens = Math.floor(n / 10), ones = n % 10;
    return CN_DIGITS[tens] + "十" + (ones ? CN_DIGITS[ones] : "");
  }
  return String(n);
}

// 播报主文案。**单调且无上限**：n 越大文案一定越长/越靠后，绝不复用前档。
function streakLabel(n) {
  if (!(n >= 2)) return "";
  if (n <= STREAK_TITLE_MAX) return STREAK_TITLES[n];
  return cnNumber(n) + "连杀!";
}
function showStreak(n) {
  if (n < 2) return;
  const label = streakLabel(n);
  // className 整条重写会把上一发的 `show` 一起抹掉，正好用来重触发动画；
  // 顺序不能反 —— 先摆好类名、强制一次回流，再加 `show`。
  // Long English callouts use the smaller type size, keeping the medal group compact.
  streakEl.className = "streak" + (label.length > 10 ? " long" : "");
  streakEl.textContent = label;
  void streakEl.offsetWidth;
  streakEl.classList.add("show");
  sfx.streak(n);
}
function hideStreakCallout() {
  streakEl.className = "streak";
  streakEl.textContent = "";
}

// 连杀窗口倒计时（常驻 HUD）：只要身上挂着连杀就显示，进度条按 STREAK_WINDOW 走完。
// **每帧由 update() 推**（不是 CSS 动画）：这样才能跟着 __tactical.pause() 一起冻住、
// 也才能在无头测试里定步长快进 —— 与死亡面板的倒计时条同一套做法。
function updateStreakHud() {
  if (!streakTimerEl) return;
  const active = state === "playing" && !dead && streakCount >= 1;
  if (!active) {
    // 只在真的显示着的时候去改 DOM，免得每帧做无谓的写（顺带把 `low` 一起清掉）
    if (streakTimerEl.classList.contains("show")) {
      streakTimerEl.classList.remove("show", "low");
      streakTimerNumEl.textContent = "";
      streakTimerFillEl.style.width = "0%";
    }
    return;
  }
  const remain = Math.max(0, STREAK_WINDOW - (time - lastKillAt));
  streakTimerEl.classList.add("show");
  streakTimerNumEl.textContent = "×" + streakCount;
  streakTimerFillEl.style.width = ((remain / STREAK_WINDOW) * 100).toFixed(1) + "%";
  // 快断了（1.2s 内）就转红闪一下，提示「再不杀就断了」。单杀不给提示（还没成串）。
  streakTimerEl.classList.toggle("low", remain <= 1.2 && streakCount >= 2);
}
// 准星下方的击杀章：1～6 杀对应六张参考图，第 7 杀起使用金色鹰徽。
function showKillIcon(headshot, golden, details = {}) {
  if (!killIconEl) return;
  // 连杀徽章优先于爆头、穿箱和手雷；单杀才使用特殊击杀徽章。
  const isStreak = streakCount >= 2;
  const special = isStreak ? null : details.grenade ? 'grenade' : details.penetratedWood
    ? (headshot ? (golden ? 'wall-gold-head' : 'wall-head') : 'wall-kill')
    : headshot ? (golden ? 'gold-head' : 'head') : null;
  const soloHeadshot = headshot && streakCount === 1 && !details.penetratedWood;
  const highStreakEagle = streakCount > 6;
  const kind = isStreak || !headshot ? "hit" : golden ? "gold" : "head";
  killIconEl.className = "killicon " + kind
    + (soloHeadshot ? " solo-headshot" : "")
    + (highStreakEagle ? " high-streak-eagle" : "");
  killIconEl.innerHTML = special
    ? '<img class="ki-new-medal" src="./assets/ui/ember-kills/' + special + '.png" alt="" aria-hidden="true">'
    : highStreakEagle
    ? '<img class="ki-high-streak-eagle" src="./assets/ui/streak_eagle.png" alt="" aria-hidden="true">'
    : '<img class="ki-new-medal ki-streak-medal" data-tier="' + streakCount
      + '" src="./assets/ui/ember-kills/streak-' + streakCount + '.png" alt="" aria-hidden="true">';
  const medal = killIconEl.querySelector(".ki-streak-medal");
  medal?.addEventListener("error", () => {
    if (killIconEl.contains(medal)) killIconEl.innerHTML = killMedalSvg(streakCount, isStreak ? false : headshot, isStreak ? false : golden);
  }, { once: true });
  void killIconEl.offsetWidth;
  killIconEl.classList.add("show");
}

// ---------- 死亡界面 ----------
// 被击杀后显示击杀者信息 + 复活倒计时，3 秒后由 respawnPlayer() 收起。
// 浮层挂在 #hud 内部：层内 z-index 5 与战绩面板同级，天然压得住狙击镜(6)、
// 又低于闪光白屏(.fx-layer 8)与菜单(.menu 10)。
function showDeathPanel(killerName, weaponName, details = {}) {
  // 三个元素一律判空：cancelDeath() 在 gameStart() 的第一行就会被调到，一旦这里抛异常，
  // 整局会毁在「state 已置 playing、但 initRoster()/refillEnemies() 都没跑」的半截状态里
  // （表现是敌人永远刷不出来 + 名册为空 + 每 2.4 秒在 bindRoster 抛一次错、画面停住）。
  // 只要 index.html 是旧的（浏览器缓存了没有 #deathScreen 的老页面）就会踩到，实测复现过。
  if (deathKillerEl) deathKillerEl.textContent = killerName || "敌人";
  if (deathWeaponEl) deathWeaponEl.textContent = weaponName || "";
  const killer = details.killer || null;
  const byEnemy = details.byEnemy !== false && !!killer;
  const weaponId = byEnemy ? (killer.gunId || "ak") : "frag";
  const distance = byEnemy && killer.group
    ? Math.hypot(killer.group.position.x - player.pos.x, killer.group.position.z - player.pos.z)
    : 0;
  if (deathKillerHealthEl) {
    deathKillerHealthEl.textContent = byEnemy
      ? `剩余生命 ${Math.max(0, Math.ceil(killer.health || 0))}` : "自身伤害";
  }
  if (deathWeaponIconEl) deathWeaponIconEl.innerHTML = combatWeaponIcon(
    weaponId, "death-weapon-svg", byEnemy ? killer.gunSkin : null);
  if (deathWeaponMetaEl) deathWeaponMetaEl.textContent = byEnemy
    ? `距离 ${distance.toFixed(1)} 米` : "爆炸波及";
  if (deathCountdownEl) deathCountdownEl.textContent = `${DEATH_DELAY.toFixed(1)} 秒后复活`;
  deathMarkerKiller = byEnemy ? killer : null;
  if (deathMarkerNameEl) deathMarkerNameEl.textContent = killerName || "敌人";
  if (deathMarkerDistanceEl) deathMarkerDistanceEl.textContent = `${distance.toFixed(1)} m`;
  if (deathKillerMarkerEl) deathKillerMarkerEl.classList.add("hidden");
  // 准星在死亡期间没有意义（CF 也是收起的）
  syncCrosshairVisibility();
  hud?.classList.add("dead-state");
  if (deathFillEl) deathFillEl.style.width = "0%";
  if (deathEl) deathEl.classList.remove("hidden");
}
function hideDeathPanel() {
  if (deathEl) deathEl.classList.add("hidden");
  if (deathKillerMarkerEl) deathKillerMarkerEl.classList.add("hidden");
  deathMarkerKiller = null;
  hud?.classList.remove("dead-state");
  syncCrosshairVisibility();
}
// 复活倒计时进度条：每帧写 width（与 #crosshair 每帧写 --gap 同一套做法）。
// 不用 CSS 动画 —— 它跟不上 __tactical.pause()，也和 dt 驱动的死亡计时不同步。
function updateDeathBar(p) {
  if (deathFillEl)
    deathFillEl.style.width = (Math.max(0, Math.min(1, p)) * 100).toFixed(1) + "%";
  if (deathCountdownEl)
    deathCountdownEl.textContent = `${Math.max(0, deathT).toFixed(1)} 秒后复活`;
}

// 参考游戏会在死亡视角的世界画面中标出击杀者。这里只投影真实敌人位置，
// 不复制任何外部图片；击杀者在镜头外时标记收起，镜头转到他以后自然出现。
function updateDeathKillerMarker() {
  if (!deathKillerMarkerEl || !dead || !deathMarkerKiller?.group) {
    deathKillerMarkerEl?.classList.add("hidden");
    return;
  }
  const p = deathMarkerWorld.copy(deathMarkerKiller.group.position);
  p.y += 1.82;
  camera.updateMatrixWorld(true);
  p.project(camera);
  const visible = p.z >= -1 && p.z <= 1 && Math.abs(p.x) <= .94 && Math.abs(p.y) <= .88;
  deathKillerMarkerEl.classList.toggle("hidden", !visible);
  if (!visible) return;
  deathKillerMarkerEl.style.left = `${((p.x + 1) * 50).toFixed(2)}%`;
  deathKillerMarkerEl.style.top = `${((1 - p.y) * 50).toFixed(2)}%`;
  const gp = deathMarkerKiller.group.position;
  const distance = Math.hypot(gp.x - player.pos.x, gp.z - player.pos.z);
  if (deathMarkerDistanceEl) deathMarkerDistanceEl.textContent = `${distance.toFixed(1)} m`;
}

// ---------- 背包与切枪 ----------
// CF 式多背包：每个背包各带一把主武器，副武器统一为沙漠之鹰。
// 数字键 1/2/3/4 切的是「当前背包内的槽位」，不是背包编号 —— 切背包走 B + 数字键，
// 与 CF 一致（CF 里这也是两件不同的事）。
// Classic loadout; modern model skins remain available to the existing skin API.
const BACKPACKS = [
  { primary: "ak", skin: DEFAULT_SKIN.ak, secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: STOCK },
  { primary: PUBLIC_DEPLOY ? "cfv_m4a1" : "m4", skin: PUBLIC_DEPLOY ? STOCK : DEFAULT_SKIN.m4, secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: STOCK },
  { primary: "barrett", skin: DEFAULT_SKIN.barrett, secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: PUBLIC_DEPLOY ? STOCK : "dragon" },
  ...(PUBLIC_DEPLOY ? editionPacks : [
    { primary: "m4", skin: "ironbeastgold", secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: "dragon" },
    { primary: "scar", skin: DEFAULT_SKIN.scar, secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: "dragon" },
    { primary: "m200", skin: DEFAULT_SKIN.m200, secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: "dragon" },
    { primary: "akgold", skin: DEFAULT_SKIN.akgold, secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: "dragon" },
    { primary: "kn57", skin: DEFAULT_SKIN.kn57, secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: "dragon" },
    { primary: "awm_nature", skin: DEFAULT_SKIN.awm_nature, secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: "dragon" },
    { primary: "hbr7", skin: DEFAULT_SKIN.hbr7, secondary: PUBLIC_DEPLOY ? "cfv_deagle" : "deagle", meleeSkin: STOCK },
  ]),
];
let curBp = 0;

// 副武器种类由背包选，皮肤仍按枪型共用；近战装备不变。
const GEAR_SKIN = { deagle: STOCK, knife: STOCK };

// 出厂配装的一份只读副本。
// **捡枪不改写 BACKPACKS / GEAR_SKIN** —— 捡来的枪记在 lifePickup 里，只活这一条命。
// 这里保留 `resetLoadout()` 是因为 `__tactical.setSkin` 改的就是 BACKPACKS 本身：
// 它写下的皮肤必须在新开一局时还原，否则上一局调的皮肤会跟着进下一局。
// 注意调用顺序必须是「先 beginGame 再 setSkin」。
const LOADOUT_DEFAULT = {
  packs: BACKPACKS.map((b) => ({ ...b })),
  gear: { ...GEAR_SKIN },
};
const LOADOUT_STORAGE_KEY = 'cf.backpackLoadouts.v1';
const loadoutChoices = {
  primary: LOADOUT_DEFAULT.packs.map(({primary,skin})=>({id:primary,skin})),
  secondary: Object.values(WEAPON_DEFS).filter(d=>d.slot==='secondary' && (!PUBLIC_DEPLOY || d.id==='cfv_deagle'))
    .flatMap(d=>PUBLIC_DEPLOY?skinsFor(d.id).map(s=>({id:d.id,skin:s.id})):[{id:d.id,skin:DEFAULT_SKIN[d.id] || STOCK}]),
  melee: skinsFor('knife').map(s=>({id:'knife',skin:s.id})),
};
// All weapons currently admitted to the local game remain available even
// after none of the backpacks happens to equip one of them.
for (const id of PRIMARY_IDS) if (!loadoutChoices.primary.some(c=>c.id===id))
  loadoutChoices.primary.push({id,skin:DEFAULT_SKIN[id] || STOCK});
let savedLoadouts = LOADOUT_DEFAULT.packs.map(b=>({secondarySkin:STOCK,...b}));
function validLoadoutChoice(slot,id,skin) {
  return loadoutChoices[slot]?.some(c=>c.id===id && c.skin===skin) || false;
}
try {
  const saved=JSON.parse(localStorage.getItem(LOADOUT_STORAGE_KEY));
  if (Array.isArray(saved)) savedLoadouts=savedLoadouts.map((fallback,i)=>{
    const b=saved[i]; if (!b || typeof b!=='object') return fallback;
    const p=validLoadoutChoice('primary',b.primary,b.skin);
    const s=validLoadoutChoice('secondary',b.secondary,b.secondarySkin || STOCK);
    const m=validLoadoutChoice('melee','knife',b.meleeSkin);
    return {...fallback,...(p?{primary:b.primary,skin:b.skin}:{}),
      ...(s?{secondary:b.secondary,secondarySkin:b.secondarySkin || STOCK}:{}),
      ...(m?{meleeSkin:b.meleeSkin}:{})};
  });
} catch { /* Keep default loadouts when storage is unavailable or invalid. */ }
function resetLoadout() {
  BACKPACKS.forEach((b, i) => {
    Object.assign(b, savedLoadouts[i]);
  });
  GEAR_SKIN.deagle = LOADOUT_DEFAULT.gear.deagle;
  GEAR_SKIN.knife = LOADOUT_DEFAULT.gear.knife;
}
resetLoadout();
function setBackpackLoadout(index,slot,id,skin) {
  if (state === 'playing' || !BACKPACKS[index] || !validLoadoutChoice(slot,id,skin)) return false;
  const b=BACKPACKS[index];
  if(slot==='primary') { b.primary=id;b.skin=skin; }
  else if(slot==='secondary') { b.secondary=id;b.secondarySkin=skin; }
  else if(slot==='melee') b.meleeSkin=skin;
  else return false;
  savedLoadouts=BACKPACKS.map(pack=>({...pack}));
  try { localStorage.setItem(LOADOUT_STORAGE_KEY,JSON.stringify(savedLoadouts)); } catch {}
  return true;
}

// 「**这条命**捡来的枪」。形状 `null` 或 `{ id, skin }`（skin 在 pickUpItem 里已过
// `skinForGun` 校验，所以这里存的一定是这把枪自己的合法皮肤）。
//
// 捡到的枪**只活到死**，这是 CF 的规则，也是它与「背包配装」的分界：
//   · `pickUpItem` 写这里，**不碰** `BACKPACKS[curBp].primary/.skin` / `GEAR_SKIN`
//     （后者是玩家的配置，不该被一次拾取改写）；
//   · `respawnPlayer` 清空 ⇒ 复活时 `equippedPrimary()` 自然回到
//     `BACKPACKS[curBp].primary` 配的那把；
//   · `switchBackpack` 也清空 —— 按 B 确认一个背包就是「从这个背包里再取一把枪」，
//     那一下应当真的换回配枪，而不是继续端着上一条命捡的。
// 按槽位分两条：敌人掉的永远是 primary，玩家丢手枪才产生 secondary。
const lifePickup = { primary: null, secondary: null };
let viewmodelTunerSkinOverride = null;

// 某把武器此刻该用哪款皮肤。投掷物返回 null —— 它们靠 def.tint 区分三件套，
// 不吃皮肤（applySkinTo 收到 null 会直接返回，不碰材质，从而保住那份 tint）。
function usesClassicAk(){
  const skin=activeSkinId('ak');
  return skin==='classic'||(PUBLIC_DEPLOY && skin==='eclipse');
}
function activeSkinId(id) {
  const def = WEAPON_DEFS[id];
  if (!def) return null;
  if (viewmodelTunerSkinOverride?.id === id) return viewmodelTunerSkinOverride.skin;
  if (def.slot === "primary") {
    // 这条命捡来的枪用**它自己带进来的**皮肤。按 id 比对是必需的：捡来的枪型与背包
    // 那把常常不同（捡了敌人的 M4 而背包 1 是 AK），不比对就会把 AK 的皮肤套到 M4 上。
    if (lifePickup.primary && lifePickup.primary.id === id) return lifePickup.primary.skin;
    return BACKPACKS[curBp].skin;
  }
  if (def.slot === "secondary")
    return lifePickup.secondary?.id === id ? lifePickup.secondary.skin : (BACKPACKS[curBp].secondarySkin || GEAR_SKIN[id]);
  if (id === "knife") return BACKPACKS[curBp].meleeSkin || GEAR_SKIN.knife;
  return null;
}

// M4 的炫金雷神是独立枪身轮廓，但运行时仍沿用 m4 武器 ID；图标层在这里按当前
// 皮肤选用专属剪影。其余枪直接使用自身 ID，避免把视觉选择混进伤害/弹药逻辑。
function weaponIconId(id, skinId = activeSkinId(id)) {
  if (id === "m4" && skinId === "ironbeastgold") return "ironbeast";
  if (id === "knife" && skinId === "dragon") return "kukri";
  return id;
}

// HUD、击杀信息、阵亡面板和结算页共用同一份枪模剪影缓存。这样显示的不只是同类
// “步枪图标”，而是当前枪与皮肤的真实侧面轮廓；资源尚未就绪时才回退到专属 SVG。
function combatWeaponIcon(id, cls, skinId = null) {
  const safeId = WEAPON_DEFS[id] ? id : 'ak';
  const resolvedSkin = skinId || (safeId === currentId ? activeSkinId(safeId) : null);
  const iconId = weaponIconId(safeId, resolvedSkin);
  try {
    const source = weaponUiPreviewSource(safeId, resolvedSkin);
    const type = WEAPON_DEFS[safeId]?.type;
    const url = weaponPreview(renderer, source,
      `combat-icon:${safeId}:${resolvedSkin || 'default'}`, scene.environment,
      type === 'grenade' || type === 'melee');
    if (url) {
      // 所有长枪都以世界模型的标准正侧面出图：枪托在左、枪口朝右。
      // KN-57 不再单独绕到反面，避免护木、机匣和弹匣结构与原枪相反。
      const previewSource = source?.userData?.previewSource || 'world-model';
      return `<img class="${cls} weapon-model-icon" data-preview-side="default" data-preview-source="${previewSource}" src="${url}" alt="" aria-hidden="true">`;
    }
  } catch (error) {
    console.warn('战斗武器剪影生成失败', safeId, error);
  }
  return weaponIconSvg(iconId, cls);
}

const IRONBEAST_MAG_SIZE = WEAPON_TUNING.ironbeast.stats.magSize;
const IRONBEAST_RESERVE_SIZE = WEAPON_TUNING.ironbeast.stats.reserve;
// 炫金雷神使用已确认的独立弹匣与备弹配置。
// 生化模式继续沿用本项目的备用弹药加倍规则；AK 仍是明确的 30 / 270 例外。
function startingReserve(id, stats, skinId = activeSkinId(id)) {
  const reserve = id === "m4" && skinId === "ironbeastgold"
    ? IRONBEAST_RESERVE_SIZE : (stats.reserve ?? 0);
  return bioMatch() ? (id === "ak" ? 270 : reserve * 2) : reserve;
}
function magazineSizeFor(id, skinId = activeSkinId(id)) {
  if (id === "m4" && skinId === "ironbeastgold") return IRONBEAST_MAG_SIZE;
  return WEAPON_DEFS[id]?.stats.magSize ?? 0;
}
function syncMagazineCapacity(id, skinId = activeSkinId(id), freshLoadout = false) {
  const st = owned[id]?.state;
  if (!st || WEAPON_DEFS[id]?.type === "grenade" || WEAPON_DEFS[id]?.type === "melee") return;
  const nextSize = magazineSizeFor(id, skinId);
  st.magSize = nextSize;
  if (freshLoadout) {
    st.mag = nextSize;
    st.reserve = startingReserve(id, WEAPON_DEFS[id].stats, skinId);
  } else if (st.mag > nextSize) {
    st.reserve += st.mag - nextSize;
    st.mag = nextSize;
  }
}

// 换主武器时用：wantedSkin 属于这把枪就沿用它，否则回退到这把枪的默认皮肤。
// 不做这层校验就会出现「M4 挂着 AK 的 skin id」—— findSkin 找不到会按原厂处理
// （枪是黑的），可菜单却高亮着一个不存在的项，看起来像皮肤丢了。
function skinForGun(gunId, wantedSkin) {
  const list = skinsFor(gunId);
  if (list.some((s) => s.id === wantedSkin)) return wantedSkin;
  return DEFAULT_SKIN[gunId] || STOCK;
}

// 「AWM-紫电」这种带皮肤的显示名（CF 的英雄级武器就是这么印在 HUD 上的），
// 原厂只写枪名。HUD、拾取/丢弃 toast、击杀信息条、死亡面板四处共用这一份 ——
// 以前这段三元表达式只写在 updateAmmoHud 里，别处各自硬编码，改一处就漏三处。
function gunDisplayName(id, skinId) {
  const def = WEAPON_DEFS[id];
  if (!def) return "枪械";
  const sid = skinId === undefined ? activeSkinId(id) : skinId;
  const selectedSkin = sid ? findSkin(id, sid) : null;
  if (selectedSkin?.displayName) return selectedSkin.displayName;
  if (sid && isSkinned(id, sid)) return def.name + "-" + skinLabel(id, sid);
  return def.name;
}

// 把一款皮肤刷到**当前玩家手上的**这把武器上。
// 上漆的逻辑本体在 skins.js 的 paintSkin()（世界模型目录也要用同一份，见 guncatalog.js），
// 这里只负责把它挂到 owned 上，并补上枪口焰这个单例的颜色。
// 每次都从 userData.baseMat 还原、再叠覆盖项 —— 原厂与任意皮肤之间可以来回切，
// 不会出现「上一款皮肤刷过的字段残留在这一款没覆盖到的部位上」（金色残留到下一款的
// 冷色上，就是这种 bug 的典型样子）。这一条现在由 paintSkin 统一保证。
function applySkinTo(id, skinId) {
  const entry = owned[id];
  if (!entry) return;
  const skin = findSkin(id, skinId);
  // 皮肤表里没有这把武器（投掷物）→ 直接不碰材质。它们的颜色是 def.tint 刷上去的，
  // 强行还原 base 反而会把 tint 抹掉，三件套就再也分不出来了。
  if (!skin) return;
  entry.glowMats = paintSkin(entry.group, id, skinId) || [];
  // 枪口焰是**单例**（muzzleShot/muzzleLight 由 attachMuzzleTo 在切枪时重新挂载），
  // 所以这里只改颜色，不重建、不重新挂载。
  const mz = skin.muzzle;
  muzzleShot.material.color.setHex(mz !== undefined ? mz : DEFAULT_MUZZLE.sprite);
  muzzleLight.color.setHex(mz !== undefined ? mz : DEFAULT_MUZZLE.light);
}

// ---------- 模型皮肤：懒加载 + 换模型 ----------
// 一款皮肤可以自带一棵 GLB（`skin.model`，见 skins.js）。挂上去的那棵树放在 `owned[id].gun`
// 里，而 `owned[id].baseGun` 是**永不替换**的出厂低模 —— 世界枪械目录可从它派生回退变体。
//
// 为什么懒加载：六个模型合计 ≈11.6 MiB（贴图占大头），进战场就全下会在开局卡出一个
// 明显的空窗，而绝大多数对局根本不会碰其中任何一款。所以选中模型皮肤时**先保持 baseGun 挂着**、
// 后台去拉，到了再换 —— 拉过一次就一直命中缓存，之后切进切出是瞬时的。
// 这也意味着「按 G 丢枪」这类路径永远看到的是基础模型，不需要任何额外的异步分支。

// 当前该用哪张手臂锚点表：模型皮肤各有一张自己的（`ARM_ANCHORS[anchorKey]`），
// 没有 `model` 或没有 `anchorKey` 就用武器 id 自己那张。
// 单独抽出来是因为它有两个调用点（switchWeapon / 模型加载完成），必须同源。
function armAnchorKey(id) {
  const m = modelOf(id, activeSkinId(id));
  return m && m.anchorKey ? m.anchorKey : id;
}

// 按当前皮肤把模型树挂好（幂等）。**只动 `gun` 这一个子节点**：
// 组本身（viewArms.root 与 muzzleShot 的挂载关系）、`group.visible` 一概不碰 ——
// 可见性有三个写者（switchWeapon / applyScope / animateWeapon），这里插一脚就会出现
// 「开镜后手臂浮在镜筒上」那一类 bug。
function applyMountedModel(id) {
  const entry = owned[id];
  if (!entry) return;
  const skinId = activeSkinId(id);
  const want = entry.models[skinId] || entry.baseGun;
  if (entry.gun !== want) {
    entry.group.remove(entry.gun);
    entry.group.add(want);
    entry.gun = want;
  }
  // 枪口锚点跟着模型走：不同模型的包围盒 min.z 差得多（镜子、消音器都会把它推前推后）
  entry.muzzleLocal.copy(skinId && entry.modelMuzzles[skinId] ? entry.modelMuzzles[skinId] : entry.baseMuzzle);
}

// 请求挂上 id 的 skinId。返回 true 表示**此刻已经是**模型皮肤（无需等待），
// false 表示要么不是模型皮肤、要么模型还在路上（此时手里仍是 baseGun）。
function mountGunModel(id, skinId) {
  const entry = owned[id];
  if (!entry) return false;
  const mdl = modelOf(id, skinId);
  if (!mdl) { applyMountedModel(id); return false; }
  if (entry.models[skinId]) { applyMountedModel(id); return true; }

  // 去重：连按两下 `]` 会发出两个请求，晚到的那个会把早到的结果盖掉（挂错皮肤）。
  if (!entry.modelLoads[skinId]) {
    entry.modelLoads[skinId] = new Promise((resolve) => {
      makeGLTFLoader().load(
        mdl.file,
        (gltf) => {
          const gun = gltf.scene;
          // 与基础枪**同一条**处理链路。不走这一步，模型会缺 `DoubleSide`/`frustumCulled`
          // （视模通道里整片闪没），也没有 `matName`/`baseMat`（上漆与还原都会失真）。
          // `keepMap: true` 给每个网格打标，paintSkin 才不会把模型自带的烘焙贴图抹掉。
          prepareGunMeshes(gun, { keepMap: true });
          entry.modelMuzzles[skinId] = fitGunModel(gun, mdl);
          entry.models[skinId] = gun;
          resolve(true);
        },
        undefined,
        () => {
          // 失败要把缓存清掉，否则这一款皮肤永远不再重试
          delete entry.modelLoads[skinId];
          if (id === currentId) showToast("皮肤模型加载失败：" + skinLabel(id, skinId), true);
          resolve(false);
        }
      );
    }).then((ok) => {
      // 解析时的**双重守卫，缺一不可**：
      //   ① `id === currentId` —— 这把枪可能已经不在手上了；
      //   ② 此刻为 id 解析出的皮肤**仍然**是这一款 —— 用户完全可以在模型飞行途中把它切走。
      // 只判 ① 是这类代码的经典坑：`attachMuzzleTo` 是**单例搬运工**（把 `muzzleShot` 从旧父节点
      // 摘下来挂进 c.group），`applySkinTo` 又无条件改 `muzzleShot.material.color`，
      // 于是一个过期的解析会把**手上这把枪**的枪口火光搬进一个隐藏组、再改掉它的颜色。
      // `gameStart()` 里 `resetLoadout()` 跑在 `switchWeapon` 之前，正是这条竞态的现成触发路径。
      if (ok && id === currentId && activeSkinId(id) === skinId) {
        applyMountedModel(id);
        applySkinTo(id, skinId);
        attachMuzzleTo(id);
        viewArms.configure(armAnchorKey(id));
      }
      return ok;
    });
  }
  return false;
}

// 每帧的发光呼吸。**必须在 animateWeapon 里那个 `if (scoped) return` 之前调用** ——
// 那个提前 return 是为了开镜时藏枪模，写在它后面会让发光一开镜就停跳。
// 只推进**屏幕上那把**（vizId，默认就是 currentId）：其余武器组 visible=false，
// 更新了也看不见。切枪的收枪段里两者不同 —— 那半秒里亮的必须是画面里那把枪。
const glowT0 = performance.now();
function updateSkinGlow(vid) {
  const entry = owned[vid || currentId];
  if (!entry || !entry.glowMats || !entry.glowMats.length) return;
  const t = (performance.now() - glowT0) / 1000;
  const g = entry.glowMats;
  for (let i = 0; i < g.length; i++) {
    const it = g[i];
    // 相位按材质下标错开，免得同枪多个发光件完全同步地一起闪
    const phase = i * 1.7;
    it.mat.emissiveIntensity = it.base + it.amp * (0.5 + 0.5 * Math.sin(t * it.speed + phase));
  }
}

// 团队竞技的换背包限制与 CF 一致：只能在己方复活点安全区内、且本回合未开火/未投掷/
// 未挥刀时。经典生化单独按回合阶段判定：感染倒计时（phase=prepare）内任意位置都能换，
// 即使已经开枪也不锁；第一只幽灵出现、phase 进入 live 后立即锁定。
// 生化准备期换包不会补弹，武器仍沿用 owned[id].state 中已经消耗的弹药，避免靠来回换包
// 在倒计时内无限补给；正式开战后状态又会锁定，因此不需要把弹药拆成四套背包状态。
// 安全圈半径 9m。地图缩到 40×68m 后，11m 的圈会盖掉近 1/3 的甲板
// （复活点在 (0, hl-6) = (0, 27.35)，圈顶已经顶到 z=38.35 > bounds.hl），
// 「本回合未行动才能换背包」的判定范围必须跟着地图收。
const SPAWN_SAFE_R = 9;
let actedThisLife = false;
let lastPlayerSpawnZone = null;
let lifeSpawnOrigin = null;
function selectPlayerSpawnIndex(opponents = enemyManager.enemies) {
  const points=mapData?.spawns?.player;
  if(!points?.length)return -1;
  return mapData.distributedSpawns ? chooseDistributedSpawnIndex(
    points,opponents,lastPlayerSpawnZone,Math.random,mapData.spawnSafeDistance??11) :
    Math.floor(Math.random()*points.length);
}
function rememberPlayerSpawn(index) {
  lastPlayerSpawnZone=mapData?.distributedSpawns ? mapData.spawns.player[index]?.[3]??null : null;
  lifeSpawnOrigin=mapData?.spawnZoneRadius ? player.pos.clone() : null;
}
function inSpawnZone() {
  if(mapData?.spawnZoneRadius&&lifeSpawnOrigin)return (
    Math.hypot(player.pos.x-lifeSpawnOrigin.x,player.pos.z-lifeSpawnOrigin.z)
      <=mapData.spawnZoneRadius&&Math.abs(player.pos.y-lifeSpawnOrigin.y)<2.2);
  // 原图有多个出生点；用其包围矩形覆盖整间出生舱，避免边缘出生时不能换背包。
  const spawns = mapData.spawns?.player;
  if (spawns?.length) {
    const xs=spawns.map(p=>p[0]), zs=spawns.map(p=>p[2]);
    return player.pos.x>=Math.min(...xs)-2 && player.pos.x<=Math.max(...xs)+2
      && player.pos.z>=Math.min(...zs)-2 && player.pos.z<=Math.max(...zs)+2;
  }
  return Math.hypot(player.pos.x, player.pos.z - (bounds.hl - 6)) <= SPAWN_SAFE_R;
}
function canSwapBackpack() {
  if (state !== "playing" || dead) return false;
  if (trainingMatch()) return true;
  if (bioMatch()) return bioMode?.phase === "prepare";
  return inSpawnZone() && !actedThisLife;
}
// 被拦的原因要分开说 —— 阵亡中既没开火也可能仍站在复活点，用「已开火」那套文案
// 会把原因说错（建议倒是对的）。两处调用点（switchBackpack 的 toast 与
// updateBackpack 的面板提示）共用这一份，免得文案各自演化后互相矛盾。
function swapBlockReason() {
  if (dead) return "阵亡中，复活后才能换背包";
  if (trainingMatch()) return "训练模式可在任意位置更换背包";
  if (bioMatch()) return "僵尸已出现，无法更换背包";
  if (actedThisLife) return "本回合已开火，需复活后才能换背包";
  return "只能在复活点安全区内换背包";
}

// ---------- 切枪：目标武器直接出枪 ----------
// `currentId` / 弹药 HUD / 退镜仍在 switchWeapon 里即时更新；画面也在同一帧切到目标武器，
// 原创 HBR-7 用单独的收枪段，把枪交给背带后再挂目标武器。
// 普通切换在目标武器出枪完成前继续封锁开火与开镜；出生/复活的 `{ draw:true }` 仍沿用
// 缩短时长且不封锁开火的既有例外。
const SWITCH_DEPLOY = { rifle: 0.34, sniper: 0.46, pistol: 0.26, melee: 0.24, grenade: 0.20 };
// 炫金雷神的切枪上膛完整写在 320 帧、400fps 的 select.smd 里；不能压进
// 通用步枪的 .34 秒，否则第 120～190 帧的手部/枪机动作会短到几乎看不见。
const IRONBEAST_SELECT_DURATION = 319 / 400;
// 巴雷特 select 源片段是 49 帧、1.371429 秒；压进通用狙击枪 0.46 秒会让拉栓一闪而过。
const BARRETT_SELECT_DURATION = 1.371429;
// Festa CFS 2019 斧的 select 是源模型里的 110 帧 / 100fps 完整拔出动作。
const AXE_SELECT_DURATION = 1.09;
const KUKRI_SELECT_DURATION = 76 / 110;
// Festa CFS 2019 AK MDL: select is 300 frames at 375 fps and dispatches the
// original AK47_RELOAD.WAV event at frame 77. The WAV itself has an authored
// 80ms lead-in, placing its mechanical transient on the charging-handle travel.
const AK_SELECT_EVENT_AT = 77 / 375;
// Keep the imported Barrett rig at its authored gun/hand proportions, then fit
// the complete rig to the supplied in-game CF reference.  At 75° FOV the
// final values below are the user's live-tuned fit. Roll stays zero so the
// scope turrets and receiver remain upright; uniform scale preserves the source
// mesh, hand proportions and every authored hand/bolt animation.
const BARRETT_VIEW_POSE = Object.freeze({
  ...WEAPON_TUNING.barrett.pose,
});
const VIEWMODEL_TUNER_FIELDS = Object.freeze([
  { key: "x", label: "左右 X", min: -2, max: 2, step: .001, digits: 3 },
  { key: "y", label: "上下 Y", min: -2, max: 2, step: .001, digits: 3 },
  { key: "z", label: "远近 Z", min: -2, max: .5, step: .001, digits: 3 },
  { key: "pitch", label: "俯仰 Pitch", min: -3.14, max: 3.14, step: .01, digits: 2 },
  { key: "yaw", label: "朝向 Yaw", min: -6.28, max: 6.28, step: .01, digits: 2 },
  { key: "roll", label: "侧倾 Roll", min: -3.14, max: 3.14, step: .01, digits: 2 },
  { key: "scale", label: "大小 Scale", min: .001, max: 5, step: .001, digits: 3 },
]);
const VIEWMODEL_TUNER_ITEMS = Object.freeze([
  ...(!PUBLIC_DEPLOY ? [{ id:'cfv_m4a1', label:'M4A1（普通 · 新导入）', weapon:'cfv_m4a1', backpack:0 }] : []),
  ...(!PUBLIC_DEPLOY ? [{ id:'cfv_awp', label:'AWM（原厂）', weapon:'cfv_awp', backpack:0 }] : []),
  { id: "ak", label: "AK-47", weapon: "ak", backpack: 0 },
  { id: "m4", label: "M4A1", weapon: "m4", backpack: 1 },
  { id: "barrett", label: "巴雷特 M82A1", weapon: "barrett", backpack: 2 },
  { id: "ironbeast", label: "炫金雷神", weapon: "m4", backpack: 3 },
  { id: "scar", label: "SCAR Light 白虎", weapon: "scar", backpack: 4 },
  { id: "m200", label: "M200-幻神", weapon: "m200", backpack: 5 },
  { id: "akgold", label: "炫金无影", weapon: "akgold", backpack: 6 },
  { id: "kn57", label: "KN-57", weapon: "kn57", backpack: 7 },
  { id: "awm_nature", label: "AWM 雷神", weapon: "awm_nature", backpack: 8 },
  { id: "deagle", label: "沙漠之鹰", weapon: "deagle", backpack: 0 },
  { id: "knife", label: "CFS 2019 凤凰斧", weapon: "knife", backpack: 0 },
  { id: "kukri", label: "屠龙", weapon: "knife", backpack: 2 },
]);
const VIEWMODEL_POSE_DEFAULTS = Object.freeze({
  ...CF_VANILLA_POSES,
  cfv_awp: WEAPON_TUNING.cfv_awp.pose,
  ak: WEAPON_TUNING.ak.pose,
  m4: WEAPON_TUNING.m4.pose,
  barrett: BARRETT_VIEW_POSE,
  ironbeast: WEAPON_TUNING.ironbeast.pose,
  scar: WEAPON_TUNING.scar.pose,
  m200: WEAPON_TUNING.m200.pose,
  akgold: WEAPON_TUNING.akgold.pose,
  kn57: WEAPON_TUNING.kn57.pose,
  awm_nature: WEAPON_TUNING.awm_nature.pose,
  // Festa MDL 已在导入时校正为米制、枪口朝相机 -Z；以下为用户在实时调节器中确认的构图。
  deagle: WEAPON_TUNING.deagle.pose,
  knife: WEAPON_TUNING.knife.pose,
  // The Source v44 viewmodel is authored directly around the first-person
  // camera.  Its importer keeps that origin and converts Source +X to camera
  // -Z, so no compensating offset/rotation/scale belongs here.
  kukri: WEAPON_TUNING.kukri.pose,
});
const viewmodelTunerQuery = new URLSearchParams(location.search);
const VIEWMODEL_TUNER_ACTIVE = viewmodelTunerQuery.has("viewmodelTuner") || viewmodelTunerQuery.has("barrettTuner");
// Draft values only exist in the isolated tuner iframe; live gameplay defaults
// to the approved per-weapon configuration and never reads browser drafts.
const playerTracerPreviewOverrides = Object.create(null);
function playerTracerEnabled(weaponId, skinId) {
  const key = weaponId === 'm4' && skinId === 'ironbeastgold' ? 'ironbeast' : weaponId;
  return (VIEWMODEL_TUNER_ACTIVE ? playerTracerPreviewOverrides[key] : undefined) ?? WEAPON_TUNING[key]?.effects?.tracer ?? false;
}
const KUKRI_SPEED_FIELDS = Object.freeze([
  { key: "light", label: "轻击速度", min: .4, max: 2, step: .01, digits: 2 },
  { key: "heavy", label: "重击速度", min: .1, max: 2, step: .01, digits: 2 },
]);
const KUKRI_ATTACK_SPEED_DEFAULTS = Object.freeze({ light: .87, heavy: .36 });
const kukriAttackSpeedLive = { ...KUKRI_ATTACK_SPEED_DEFAULTS };
for (const field of KUKRI_SPEED_FIELDS) {
  const queryKey = `vtKukri${field.key[0].toUpperCase()}${field.key.slice(1)}Speed`;
  const value = Number(viewmodelTunerQuery.get(queryKey));
  if (VIEWMODEL_TUNER_ACTIVE && viewmodelTunerQuery.has(queryKey) && Number.isFinite(value))
    kukriAttackSpeedLive[field.key] = Math.min(field.max, Math.max(field.min, value));
}
const KUKRI_TIMING_FIELDS = Object.freeze([
  { key: "heavyHitAt", label: "重击伤害判定", min: .2, max: 1.3, step: .01, digits: 3, suffix: "s" },
]);
const KUKRI_TIMING_DEFAULTS = Object.freeze({ heavyHitAt: .67 });
const kukriTimingLive = { ...KUKRI_TIMING_DEFAULTS };
for (const field of KUKRI_TIMING_FIELDS) {
  const queryKey = `vtKukri${field.key[0].toUpperCase()}${field.key.slice(1)}`;
  const value = Number(viewmodelTunerQuery.get(queryKey));
  if (VIEWMODEL_TUNER_ACTIVE && viewmodelTunerQuery.has(queryKey) && Number.isFinite(value))
    kukriTimingLive[field.key] = Math.min(field.max, Math.max(field.min, value));
}
const KUKRI_COMBAT_FIELDS = Object.freeze([
  { key: "range", label: "攻击距离", min: .5, max: 3, step: .05, digits: 2, suffix: "m" },
  { key: "lightDmg", label: "轻击身体", min: 1, max: 300, step: 1, digits: 0, suffix: "" },
  { key: "lightHead", label: "轻击爆头", min: 1, max: 500, step: 1, digits: 0, suffix: "" },
  { key: "lightBack", label: "轻击背刺", min: 1, max: 500, step: 1, digits: 0, suffix: "" },
  { key: "lightAngle", label: "轻击范围", min: 2, max: 120, step: 1, digits: 0, suffix: "°", urlDigits: 3 },
  { key: "heavyDmg", label: "重击身体", min: 1, max: 500, step: 1, digits: 0, suffix: "" },
  { key: "heavyHead", label: "重击爆头", min: 1, max: 1000, step: 1, digits: 0, suffix: "" },
  { key: "heavyBack", label: "重击背刺", min: 1, max: 1000, step: 1, digits: 0, suffix: "" },
  { key: "heavyAngle", label: "重击范围", min: 2, max: 120, step: 1, digits: 0, suffix: "°", urlDigits: 3 },
]);
const KUKRI_COMBAT_DEFAULTS = Object.freeze({
  range: 1.45,
  lightDmg: 60, lightHead: 100, lightBack: 60,
  lightAngle: 30,
  heavyDmg: 130, heavyHead: 180, heavyBack: 180,
  heavyAngle: 105,
});
const kukriCombatLive = { ...KUKRI_COMBAT_DEFAULTS };
for (const field of KUKRI_COMBAT_FIELDS) {
  const queryKey = `vtKukri${field.key[0].toUpperCase()}${field.key.slice(1)}`;
  const value = Number(viewmodelTunerQuery.get(queryKey));
  if (VIEWMODEL_TUNER_ACTIVE && viewmodelTunerQuery.has(queryKey) && Number.isFinite(value))
    kukriCombatLive[field.key] = Math.min(field.max, Math.max(field.min, value));
}
const KUKRI_TARGET_FIELDS = Object.freeze([
  { key: "distance", label: "距离", min: .3, max: 3, step: .05, digits: 2, suffix: "m" },
  { key: "angle", label: "左右角度", min: -90, max: 90, step: 1, digits: 0, suffix: "°" },
]);
const KUKRI_TARGET_DEFAULTS = Object.freeze([
  Object.freeze({ distance: 1.65, angle: -30 }),
  Object.freeze({ distance: 1.35, angle: 18 }),
  Object.freeze({ distance: 1.8, angle: 35 }),
]);
const kukriTargetsLive = KUKRI_TARGET_DEFAULTS.map((target) => ({ ...target }));
for (let index = 0; index < kukriTargetsLive.length; index++) {
  const packed = viewmodelTunerQuery.get(`vtKukriTarget${index + 1}`)?.split(",").map(Number);
  if (!VIEWMODEL_TUNER_ACTIVE || packed?.length !== KUKRI_TARGET_FIELDS.length || packed.some((value) => !Number.isFinite(value))) continue;
  KUKRI_TARGET_FIELDS.forEach((field, fieldIndex) => {
    kukriTargetsLive[index][field.key] = Math.min(field.max, Math.max(field.min, packed[fieldIndex]));
  });
}
const KUKRI_TARGET_COLORS = Object.freeze([0x45dfff, 0xffad45, 0xc58aff]);
const kukriTrainingTargets = [];
const kukriTrainingTargetMeshes = [];
let kukriHitPreviewCanvas = null, kukriTargetSummary = null;
const viewmodelPoseLive = Object.fromEntries(Object.entries(VIEWMODEL_POSE_DEFAULTS)
  .map(([id, pose]) => [id, { ...pose }]));
for (const item of VIEWMODEL_TUNER_ITEMS) {
  const packed = viewmodelTunerQuery.get(`vt_${item.id}`)?.split(",").map(Number);
  if (!VIEWMODEL_TUNER_ACTIVE || packed?.length !== VIEWMODEL_TUNER_FIELDS.length || packed.some((n) => !Number.isFinite(n))) continue;
  VIEWMODEL_TUNER_FIELDS.forEach((field, index) => {
    viewmodelPoseLive[item.id][field.key] = Math.min(field.max, Math.max(field.min, packed[index]));
  });
}
if (viewmodelTunerQuery.has("barrettTuner") && !viewmodelTunerQuery.has("vt_barrett")) {
  for (const field of VIEWMODEL_TUNER_FIELDS) {
    const legacyKey = `bv${field.key[0].toUpperCase()}${field.key.slice(1)}`;
    const value = Number(viewmodelTunerQuery.get(legacyKey));
    if (viewmodelTunerQuery.has(legacyKey) && Number.isFinite(value)) viewmodelPoseLive.barrett[field.key] = value;
  }
}
let viewmodelTunerItem = VIEWMODEL_TUNER_ITEMS.some((item) => item.id === viewmodelTunerQuery.get("vtWeapon"))
  ? viewmodelTunerQuery.get("vtWeapon") : viewmodelTunerQuery.has("barrettTuner") ? "barrett" : "ak";
function selectViewmodelTunerItem(id) {
  const item = VIEWMODEL_TUNER_ITEMS.find((entry) => entry.id === id);
  if (!item) return;
  viewmodelTunerItem = item.id;
  viewmodelTunerSkinOverride = {id:item.weapon,skin:item.id==='ironbeast'?'ironbeastgold':
    item.id==='kukri'?'dragon':item.id==='knife'?STOCK:DEFAULT_SKIN[item.weapon] || STOCK};
  curBp = item.backpack;
  lifePickup.primary = null;
  lifePickup.secondary = null;
  syncMagazineCapacity(item.weapon, activeSkinId(item.weapon), true);
  emptySlot.primary = false;
  emptySlot.secondary = false;
  switchWeapon(item.weapon, true, { draw: true, rememberPrevious: false });
  updateBackpack();
}
function mountViewmodelTuner() {
  if (!VIEWMODEL_TUNER_ACTIVE || document.getElementById("viewmodelTuner")) return;
  window.__weaponTuningPreview = {
    setTracer(id, enabled) { if (typeof enabled === 'boolean' && VIEWMODEL_TUNER_ITEMS.some(item => item.id === id)) playerTracerPreviewOverrides[id] = enabled; },
    setFov(id, value) { if (id === 'awm_nature' && Number.isFinite(value)) viewmodelPoseLive.awm_nature.fov = Math.max(40, Math.min(90, value)); },
    state() { return { weapon: currentId, fov: vmCamera.fov, visible: !!owned[currentId]?.group.visible }; },
    fire() { fire(); },
    reload() { startReload(); },
    tracerState() { return {enabled:playerTracerEnabled(currentId,activeSkinId(currentId)), cursor:impactVfx.tracerCursor}; },
  };
  const panel = document.createElement("section");
  panel.id = "viewmodelTuner";
  panel.setAttribute("aria-label", "武器视模实时调节器");
  panel.innerHTML = '<div class="bvt-head"><strong>武器视模调节</strong><span>实时预览</span></div>' +
    '<label class="bvt-picker"><span>预览武器</span><select></select></label>' +
    '<div class="bvt-fields"></div>' +
    '<section class="bvt-kukri-speed" hidden><h4>屠龙动作速度</h4>' +
    '<div class="bvt-speed-fields"></div><div class="bvt-preview-actions">' +
    '<button type="button" data-preview="light">预览轻击（交替）</button>' +
    '<button type="button" data-preview="heavy">预览重击</button></div>' +
    '<output class="bvt-timing"></output><div class="bvt-speed-fields bvt-timing-fields"></div>' +
    '<p>速度会同步缩放动画与攻击间隔；重击伤害判定可单独后移，stab 音效会跟随该节点。</p>' +
    '<h4 class="bvt-combat-title">屠龙伤害与判定范围</h4><div class="bvt-combat-fields"></div>' +
    '<canvas class="bvt-hit-preview" width="640" height="280" aria-label="屠龙攻击范围实时预览"></canvas>' +
    '<output class="bvt-combat-summary"></output><p>俯视图中蓝色为轻击、橙色为重击；扇形就是实战射线扫掠范围。</p>' +
    '<h4 class="bvt-target-title">可移动训练靶</h4><div class="bvt-target-fields"></div>' +
    '<output class="bvt-target-summary">点击攻击预览以测试命中</output>' +
    '<p>可拖动俯视图中的 A/B/C 靶点，或用滑块精确调整距离和左右角度。</p></section>' +
    '<output class="bvt-output"></output>' +
    '<div class="bvt-actions"><button type="button" data-action="reset">恢复当前正式参数</button>' +
    '<button type="button" data-action="copy">复制全部参数</button></div>' +
    '<p>每把武器分别保存。全部调好后告诉我“调好了”，当前网址包含全部数值。</p>';
  const fields = panel.querySelector(".bvt-fields");
  const output = panel.querySelector(".bvt-output");
  const kukriSection = panel.querySelector(".bvt-kukri-speed");
  const speedFields = panel.querySelector(".bvt-speed-fields");
  const timingFields = panel.querySelector(".bvt-timing-fields");
  const timingOutput = panel.querySelector(".bvt-timing");
  const combatFields = panel.querySelector(".bvt-combat-fields");
  const hitPreview = panel.querySelector(".bvt-hit-preview");
  const combatSummary = panel.querySelector(".bvt-combat-summary");
  const targetFields = panel.querySelector(".bvt-target-fields");
  kukriHitPreviewCanvas = hitPreview;
  kukriTargetSummary = panel.querySelector(".bvt-target-summary");
  const picker = panel.querySelector("select");
  for (const item of VIEWMODEL_TUNER_ITEMS) picker.add(new Option(item.label, item.id));
  picker.value = viewmodelTunerItem;
  const currentPose = () => viewmodelPoseLive[viewmodelTunerItem];
  const packed = (id) => VIEWMODEL_TUNER_FIELDS.map(({ key, digits }) => viewmodelPoseLive[id][key].toFixed(digits)).join(",");
  const packedKukriSpeed = () => KUKRI_SPEED_FIELDS.map(({ key, digits }) =>
    `${key}=${kukriAttackSpeedLive[key].toFixed(digits)}`).join("  ");
  const packedKukriTiming = () => KUKRI_TIMING_FIELDS.map(({ key, digits }) =>
    `${key}=${kukriTimingLive[key].toFixed(digits)}`).join("  ");
  const packedKukriCombat = () => KUKRI_COMBAT_FIELDS.map(({ key, digits, urlDigits }) =>
    `${key}=${kukriCombatLive[key].toFixed(urlDigits ?? digits)}`).join("  ");
  const packedKukriTargets = () => kukriTargetsLive.map((target, index) =>
    `${String.fromCharCode(65 + index)}=${target.distance.toFixed(2)},${target.angle.toFixed(0)}`).join("  ");
  const format = () => `${VIEWMODEL_TUNER_ITEMS.find((item) => item.id === viewmodelTunerItem).label}: ` +
    VIEWMODEL_TUNER_FIELDS.map(({ key, digits }) => `${key}=${currentPose()[key].toFixed(digits)}`).join("  ") +
    (viewmodelTunerItem === "kukri" ? `  ${packedKukriSpeed()}  ${packedKukriTiming()}  ${packedKukriCombat()}  ${packedKukriTargets()}` : "");
  const sync = (writeUrl = true) => {
    panel.querySelectorAll("input[data-key]").forEach((input) => {
      const value = currentPose()[input.dataset.key];
      input.value = String(value);
      const field = VIEWMODEL_TUNER_FIELDS.find(({ key }) => key === input.dataset.key);
      input.parentElement.querySelector(".bvt-value").textContent = value.toFixed(field.digits);
    });
    kukriSection.hidden = viewmodelTunerItem !== "kukri";
    speedFields.querySelectorAll("input[data-speed-key]").forEach((input) => {
      const field = KUKRI_SPEED_FIELDS.find(({ key }) => key === input.dataset.speedKey);
      input.value = String(kukriAttackSpeedLive[field.key]);
      input.parentElement.querySelector(".bvt-value").textContent = `${kukriAttackSpeedLive[field.key].toFixed(field.digits)}×`;
    });
    timingFields.querySelectorAll("input[data-timing-key]").forEach((input) => {
      const field = KUKRI_TIMING_FIELDS.find(({ key }) => key === input.dataset.timingKey);
      input.value = String(kukriTimingLive[field.key]);
      input.parentElement.querySelector(".bvt-value").textContent =
        `${kukriTimingLive[field.key].toFixed(field.digits)}${field.suffix}`;
    });
    if (viewmodelTunerItem === "kukri") {
      const timing = kukriAttackTiming();
      timingOutput.textContent = `轻击 ${timing.lightDuration.toFixed(3)}s｜重击 ${timing.heavyDuration.toFixed(3)}s｜` +
        `slash2 ${timing.heavySlashAt.toFixed(3)}s｜stab ${timing.heavyStabAt.toFixed(3)}s`;
      combatFields.querySelectorAll("input[data-combat-key]").forEach((input) => {
        const field = KUKRI_COMBAT_FIELDS.find(({ key }) => key === input.dataset.combatKey);
        input.value = String(kukriCombatLive[field.key]);
        input.parentElement.querySelector(".bvt-value").textContent =
          `${kukriCombatLive[field.key].toFixed(field.digits)}${field.suffix}`;
      });
      combatSummary.textContent = `轻击：身体 ${kukriCombatLive.lightDmg} / 爆头 ${kukriCombatLive.lightHead} / 背刺 ${kukriCombatLive.lightBack}｜` +
        `重击：身体 ${kukriCombatLive.heavyDmg} / 爆头 ${kukriCombatLive.heavyHead} / 背刺 ${kukriCombatLive.heavyBack}｜` +
        `距离 ${kukriCombatLive.range.toFixed(2)}m`;
      targetFields.querySelectorAll("input[data-target-index]").forEach((input) => {
        const index = Number(input.dataset.targetIndex);
        const field = KUKRI_TARGET_FIELDS.find(({ key }) => key === input.dataset.targetKey);
        const value = kukriTargetsLive[index][field.key];
        input.value = String(value);
        input.parentElement.querySelector(".bvt-value").textContent = `${value.toFixed(field.digits)}${field.suffix}`;
      });
      updateKukriTrainingTargets();
      drawKukriHitPreview(hitPreview);
    }
    output.textContent = format();
    if (writeUrl) {
      const url = new URL(location.href);
      url.searchParams.delete("barrettTuner");
      for (const field of VIEWMODEL_TUNER_FIELDS) url.searchParams.delete(`bv${field.key[0].toUpperCase()}${field.key.slice(1)}`);
      url.searchParams.set("viewmodelTuner", "1");
      url.searchParams.set("vtWeapon", viewmodelTunerItem);
      for (const item of VIEWMODEL_TUNER_ITEMS) url.searchParams.set(`vt_${item.id}`, packed(item.id));
      for (const field of KUKRI_SPEED_FIELDS)
        url.searchParams.set(`vtKukri${field.key[0].toUpperCase()}${field.key.slice(1)}Speed`,
          kukriAttackSpeedLive[field.key].toFixed(field.digits));
      for (const field of KUKRI_TIMING_FIELDS)
        url.searchParams.set(`vtKukri${field.key[0].toUpperCase()}${field.key.slice(1)}`,
          kukriTimingLive[field.key].toFixed(field.digits));
      for (const field of KUKRI_COMBAT_FIELDS)
        url.searchParams.set(`vtKukri${field.key[0].toUpperCase()}${field.key.slice(1)}`,
          kukriCombatLive[field.key].toFixed(field.urlDigits ?? field.digits));
      for (let index = 0; index < kukriTargetsLive.length; index++) {
        const target = kukriTargetsLive[index];
        url.searchParams.set(`vtKukriTarget${index + 1}`, `${target.distance.toFixed(2)},${target.angle.toFixed(0)}`);
      }
      history.replaceState(null, "", url);
    }
  };
  for (const field of VIEWMODEL_TUNER_FIELDS) {
    const row = document.createElement("label");
    row.innerHTML = `<span>${field.label}</span><input data-key="${field.key}" type="range" min="${field.min}" max="${field.max}" step="${field.step}"><b class="bvt-value"></b>`;
    row.querySelector("input").addEventListener("input", (event) => {
      currentPose()[field.key] = Number(event.currentTarget.value);
      sync();
    });
    fields.append(row);
  }
  for (const field of KUKRI_SPEED_FIELDS) {
    const row = document.createElement("label");
    row.innerHTML = `<span>${field.label}</span><input data-speed-key="${field.key}" type="range" min="${field.min}" max="${field.max}" step="${field.step}"><b class="bvt-value"></b>`;
    row.querySelector("input").addEventListener("input", (event) => {
      kukriAttackSpeedLive[field.key] = Number(event.currentTarget.value);
      sync();
    });
    speedFields.append(row);
  }
  for (const field of KUKRI_TIMING_FIELDS) {
    const row = document.createElement("label");
    row.innerHTML = `<span>${field.label}</span><input data-timing-key="${field.key}" type="range" min="${field.min}" max="${field.max}" step="${field.step}"><b class="bvt-value"></b>`;
    row.querySelector("input").addEventListener("input", (event) => {
      kukriTimingLive[field.key] = Number(event.currentTarget.value);
      sync();
    });
    timingFields.append(row);
  }
  for (const field of KUKRI_COMBAT_FIELDS) {
    const row = document.createElement("label");
    row.innerHTML = `<span>${field.label}</span><input data-combat-key="${field.key}" type="range" min="${field.min}" max="${field.max}" step="${field.step}"><b class="bvt-value"></b>`;
    row.querySelector("input").addEventListener("input", (event) => {
      kukriCombatLive[field.key] = Number(event.currentTarget.value);
      sync();
    });
    combatFields.append(row);
  }
  for (let index = 0; index < kukriTargetsLive.length; index++) {
    const card = document.createElement("section");
    card.className = "bvt-target-card";
    card.innerHTML = `<strong style="--target-color:#${KUKRI_TARGET_COLORS[index].toString(16).padStart(6, "0")}">训练靶 ${String.fromCharCode(65 + index)}</strong>`;
    for (const field of KUKRI_TARGET_FIELDS) {
      const row = document.createElement("label");
      row.innerHTML = `<span>${field.label}</span><input data-target-index="${index}" data-target-key="${field.key}" type="range" min="${field.min}" max="${field.max}" step="${field.step}"><b class="bvt-value"></b>`;
      row.querySelector("input").addEventListener("input", (event) => {
        kukriTargetsLive[index][field.key] = Number(event.currentTarget.value);
        if (kukriTargetSummary) kukriTargetSummary.textContent = "点击攻击预览以测试命中";
        sync();
      });
      card.append(row);
    }
    targetFields.append(card);
  }
  let draggedTarget = -1;
  const targetFromPointer = (event) => {
    const rect = hitPreview.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * hitPreview.width / rect.width,
      y: (event.clientY - rect.top) * hitPreview.height / rect.height };
  };
  hitPreview.addEventListener("pointerdown", (event) => {
    const pointer = targetFromPointer(event);
    let best = -1, bestDistance = 36 * hitPreview.width / hitPreview.clientWidth;
    kukriTargetsLive.forEach((target, index) => {
      const point = kukriTargetCanvasPoint(hitPreview, target);
      const distance = Math.hypot(pointer.x - point.x, pointer.y - point.y);
      if (distance < bestDistance) { best = index; bestDistance = distance; }
    });
    if (best < 0) return;
    draggedTarget = best;
    hitPreview.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  hitPreview.addEventListener("pointermove", (event) => {
    if (draggedTarget < 0) return;
    const pointer = targetFromPointer(event), metrics = kukriTargetCanvasMetrics(hitPreview);
    const dx = pointer.x - metrics.ox, dz = metrics.oy - pointer.y;
    const distanceField = KUKRI_TARGET_FIELDS[0], angleField = KUKRI_TARGET_FIELDS[1];
    kukriTargetsLive[draggedTarget].distance = Math.min(distanceField.max,
      Math.max(distanceField.min, Math.hypot(dx, dz) / metrics.pixelsPerMeter));
    kukriTargetsLive[draggedTarget].angle = Math.min(angleField.max,
      Math.max(angleField.min, THREE.MathUtils.radToDeg(Math.atan2(dx, dz))));
    if (kukriTargetSummary) kukriTargetSummary.textContent = "点击攻击预览以测试命中";
    sync();
  });
  const stopTargetDrag = () => { draggedTarget = -1; };
  hitPreview.addEventListener("pointerup", stopTargetDrag);
  hitPreview.addEventListener("pointercancel", stopTargetDrag);
  panel.querySelector('[data-preview="light"]').addEventListener("click", () => previewKukriAttack("light"));
  panel.querySelector('[data-preview="heavy"]').addEventListener("click", () => previewKukriAttack("heavy"));
  picker.addEventListener("change", () => {
    selectViewmodelTunerItem(picker.value);
    sync();
  });
  panel.querySelector('[data-action="reset"]').addEventListener("click", () => {
    Object.assign(currentPose(), VIEWMODEL_POSE_DEFAULTS[viewmodelTunerItem]);
    if (viewmodelTunerItem === "kukri") {
      Object.assign(kukriAttackSpeedLive, KUKRI_ATTACK_SPEED_DEFAULTS);
      Object.assign(kukriTimingLive, KUKRI_TIMING_DEFAULTS);
      Object.assign(kukriCombatLive, KUKRI_COMBAT_DEFAULTS);
      kukriTargetsLive.forEach((target, index) => Object.assign(target, KUKRI_TARGET_DEFAULTS[index]));
      if (kukriTargetSummary) kukriTargetSummary.textContent = "点击攻击预览以测试命中";
    }
    sync();
  });
  panel.querySelector('[data-action="copy"]').addEventListener("click", async (event) => {
    try {
      await navigator.clipboard.writeText(VIEWMODEL_TUNER_ITEMS.map((item) => `${item.label}: ${packed(item.id)}`).join("\n") +
        `\n屠龙动作速度: ${packedKukriSpeed()}\n屠龙判定时间: ${packedKukriTiming()}\n屠龙伤害判定: ${packedKukriCombat()}\n屠龙训练靶: ${packedKukriTargets()}`);
      event.currentTarget.textContent = "已复制";
      setTimeout(() => { event.currentTarget.textContent = "复制全部参数"; }, 1200);
    } catch {
      output.focus?.();
    }
  });
  panel.addEventListener("pointerdown", (event) => event.stopPropagation());
  panel.addEventListener("keydown", (event) => event.stopPropagation());
  document.body.append(panel);
  selectViewmodelTunerItem(viewmodelTunerItem);
  sync(true);
}
// Keep the first 0.20s shot/recoil snap at source speed, then stretch only the
// heavy bolt-return portion.  Scope lock, refire lock, animation sampling and
// the QC bolt-sound event all use these two inverse timeline mappings.
const BARRETT_FIRE_LEAD = .20;
const BARRETT_BOLT_SLOWDOWN = 1.20;
function barrettFireElapsedAt(sourceTime) {
  return sourceTime <= BARRETT_FIRE_LEAD ? sourceTime
    : BARRETT_FIRE_LEAD + (sourceTime - BARRETT_FIRE_LEAD) * BARRETT_BOLT_SLOWDOWN;
}
function barrettFireSourceAt(elapsed) {
  return elapsed <= BARRETT_FIRE_LEAD ? elapsed
    : BARRETT_FIRE_LEAD + (elapsed - BARRETT_FIRE_LEAD) / BARRETT_BOLT_SLOWDOWN;
}
function barrettBoltCycleDuration() {
  const sourceDuration = barrettView?.duration("fire");
  return Number.isFinite(sourceDuration) && sourceDuration > 0
    ? barrettFireElapsedAt(sourceDuration) : WEAPON_DEFS.barrett.stats.boltTime;
}
function switchDeployDuration(id) {
  if (id === 'hbr7') return HARBOR_ACTION_SECONDS.draw;
  const type = WEAPON_DEFS[id]?.type ?? "rifle";
  if (id === "ak" && usesClassicAk()) return classicView?.duration('select') ?? .854286;
  if (id === "m4" && activeSkinId(id) === "classic") return m4cView?.duration('select') ?? 1;
  if (id === "scar") return SCAR_LIGHT_SELECT_DURATION;
  if (ADMITTED_GAMEBANANA[id]) return ADMITTED_GAMEBANANA[id].selectDuration;
  if (id === "barrett") return BARRETT_SELECT_DURATION;
  if (id === "knife") return activeSkinId(id)==="dragon"
    ? (kukriView?.duration("select") ?? KUKRI_SELECT_DURATION) : AXE_SELECT_DURATION;
  if (id === "deagle") return deagleFestaView?.duration('select') ?? .79;
  if (id === "m4" && activeSkinId(id) === "ironbeastgold") return IRONBEAST_SELECT_DURATION;
  return SWITCH_DEPLOY[type] ?? SWITCH_DEPLOY.rifle;
}
// 姿态幅度。方向与换弹**相反**：换弹是「抬起来」（那是投影几何逼出来的，见 animateWeapon
// 里那段注释），切枪是「沉下去 + 往回收」，两者即使落在同一帧也不会互相抵消。
// rot/roll/yaw 是绕 x/z/y 的弧度，符号统一在 switchPoseAt 里定成「枪口下压、向外翻」。
//
// **幅度是量出来的，不是调出来的**（`/tmp/cfswsweep.mjs`：逐顶点投影，数每档 p 有多少
// 顶点落在画框内）。`dip`/`back` 两个位移量合起来决定「整把枪出画」的那个 q 阈值，而
// 「完全出画」的时长 = q 高于该阈值的那段时间，对幅度**非常敏感**：初值 dip 0.36 /
// back 0.30 时枪在 21 档里有 8 档全无（≈0.20s / 12 帧），读起来是「枪闪没了」而不是
// 「收枪再出枪」。收到现在这组之后出画窗口缩到 ~0.10s（见该脚本最新读数）。
// 别再往上加 —— 加幅度的收益（更快出画）已经被窗口变宽抵掉了。
const SWITCH_POSE = { dip: 0.28, back: 0.22, rot: 0.95, roll: 0.45, yaw: 0.30 };
const SWITCH_DRAW_SCALE = 0.55; // 出生/复活「凭空出枪」的时长系数

let switchState = null;    // { from, to, kind, holster, dur, t, committed } during a switch
let switchVisible = null;  // 屏幕上此刻真正挂着的那把枪
let switchHoldP = null;    // 调试定格，对齐换弹的 reloadHoldP

// 屏幕上那把枪 / 它的 id。animateWeapon 一律走这两个口子读武器与 def。
function vizId() { return switchVisible && owned[switchVisible] ? switchVisible : currentId; }
function vizWeapon() { return owned[vizId()]; }

// 出枪期间封锁开火（出生/复活那一次 draw 不算）。三个开火入口各判一次 ——
// `meleeAttack` 必须**在函数内部**也判：右键重击那条路是**直调** `meleeAttack(true)`，
// 只堵 fire() 会漏掉它。
function switchBlocking() {
  return switchState !== null && (switchState.kind !== "draw" || switchState.to === "hbr7");
}

// 把「屏幕上挂着哪把枪」落到实处：可见性 + 模型 + 枪口火光 + 手臂 + 上漆。
// 旧 switchWeapon 里这五步是连着的；现在切枪开始时仍只调用**恰好一次**。
function commitWeaponVisual(id) {
  if (!owned[id]) return;
  for (const k in owned) owned[k].group.visible = k === id;
  // 先把「该挂哪棵树」定下来（模型皮肤可能还在路上，那就先挂着基础低模、后台去拉），
  // 后面三步读的都是此刻挂着的那棵树。
  mountGunModel(id, activeSkinId(id));
  attachMuzzleTo(id);
  // 手臂重挂进新武器的组，并按这把枪的握持锚点摆位（顺带把换弹相位清干净）。
  // 挂在 group 之下是有意的：开镜/阵亡时 animateWeapon 把 group 藏起来，手臂自动跟着藏，
  // 不会出现「镜筒上浮着一只手」。
  // 第二个参数是**锚点 key**（模型皮肤各有一张表），不是武器 id。
  if (id !== "hbr7") viewArms.attach(owned[id].group, armAnchorKey(id));
  // 上漆。挂在这里而不是各个调用点：切枪/换背包/复活/开局全都经这一处，全覆盖。
  applySkinTo(id, activeSkinId(id));
  switchVisible = id;
  const ironbeastSkin=id==='m4'&&activeSkinId(id)==='ironbeastgold';
  const m4cSkin=id==='m4'&&activeSkinId(id)==='classic';
  const meleeSkin=id==='knife'?activeSkinId(id):undefined;
  sfx.deploy(WEAPON_DEFS[id]&&WEAPON_DEFS[id].type,{
    skin:ironbeastSkin?'ironbeastgold':undefined,
    m4c:m4cSkin,
    weaponId:id,
    meleeSkin,
    selectDur:switchState?Math.max(0,switchState.dur-switchState.holster):0,
    awmSelectPhase:awmDrawTimePhase(56/89),
    selectBoltAt:id==='barrett'?barrettView?.eventTime('select','Weapon_AWP.Bolt'):undefined,
    axeSelectAt:id==='knife'&&meleeSkin!=="dragon"?axeView?.eventTime('select','SND/AXE/AXE_KNIFE_PUT_UP.WAV'):undefined,
    deagleSelectAt:id==='deagle'?deagleFestaView?.eventTime('select',
      'SND/Desert Eagle-Silence/DesertEagleSilence_Select.WAV'):undefined,
    akSelectAt:id==='ak'?AK_SELECT_EVENT_AT:undefined,
    m4cSelectAt:m4cSkin?m4cView?.eventTime('select','Weapon_M4A1.Boltpull'):undefined,
  });
}

// 清掉时间线并把可见性对齐逻辑枪。respawn / gameStart / endTDM 共用。
// **不调 commitWeaponVisual** —— 那会把手臂/枪口火光重新搬一遍，而调用方紧接着的
// switchWeapon(…, {draw:true}) 本来就要完整挂一次，重复只是浪费。
function resetSwitchState() {
  cancelMelee();cancelGrenade();classicFireT=Infinity;ironbeastFireT=Infinity;barrettFireT=Infinity;scarLightFireT=Infinity;
  admittedFireT.m200=Infinity;admittedFireT.akgold=Infinity;admittedFireT.kn57=Infinity;admittedFireT.awm_nature=Infinity;
  for (const spec of CF_VANILLA) admittedFireT[spec.id]=Infinity;
  switchState = null;
  switchHoldP = null;
  if (owned.hbr7) owned.hbr7.state.harborReloadQueued = false;
  sfx.cancelPendingDeploy();
  // 时间线被整体丢弃 ⇒ 任何还挂在未来时刻的换弹/拉栓 foley 也一并作废
  // （respawn / gameStart / endTDM 都从这里过，一处覆盖三个入口）。
  sfx.cancelReload();
  sfx.cancelBolt();
  if (owned[currentId]) {
    for (const k in owned) owned[k].group.visible = k === currentId;
    switchVisible = currentId;
  }
}

const _swEase = (t) => t * t * (3 - 2 * t); // smoothstep
// 纯函数：给当前出枪时间线在 t 时刻的姿态偏移。q 从 1↓0，目标武器由画面外回到静止位。
function switchPoseAt(t) {
  const s = switchState;
  if (!s) return null;
  const drawProgress = (t - s.holster) / Math.max(1e-6, s.dur - s.holster);
  const q = 1 - _swEase(Math.max(0, Math.min(1, drawProgress)));
  const out = {
    dy: -SWITCH_POSE.dip * q,
    dz: SWITCH_POSE.back * q,
    // 绕 x：**负向** = 枪口下压（+x 是抬枪口，见 triggerKick 那段的方向约定）
    rx: -SWITCH_POSE.rot * q,
    rz: SWITCH_POSE.roll * q,
    ry: -SWITCH_POSE.yaw * q,
    q,
  };
  // 狙击出枪时叠一个单峰（sin）的拉栓/上膛 —— 首尾都是 0，所以 p=0 / p=1 仍然精确落在静止位。
  if (s.kind === "draw" && s.to !== "barrett" && s.to !== "awm_nature" && WEAPON_DEFS[s.to] && WEAPON_DEFS[s.to].type === "sniper") {
    const k = Math.sin(Math.PI * Math.min(1, t / Math.max(1e-6, s.dur)));
    out.dy += 0.055 * k;
    out.dz -= 0.045 * k;
    out.rx += 0.30 * k;
  }
  return out;
}

// 时间线推进。**dt 驱动，绝不用 setTimeout** —— 这样 pause()（只停 RAF）才能把它一起
// 冻住，无头测试也才能对定步长快进的结果做断言。
function updateSwitch(dt) {
  const s = switchState;
  if (!s) return;
  if (switchHoldP !== null) {
    // 调试定格：不推进、也不结束（对齐换弹的 reloadHoldP 那套）。
    s.t = Math.max(0, Math.min(0.999, switchHoldP)) * s.dur;
  } else {
    s.t += dt;
  }
  if (!s.committed && s.t >= s.holster) {
    s.committed = true;
    if (!dead) commitWeaponVisual(s.to);
  }
  if (switchHoldP === null && s.t >= s.dur) switchState = null;
}

// 放弃一条尚未完成的换弹时间线：只清状态与声音，绝不在这里结算弹药。
// 切枪和炫金雷神枪托共用这一入口，避免其中一条漏掉已经排到未来的弹匣声。
function cancelWeaponReload(weaponState) {
  if (!weaponState?.reloading) return false;
  weaponState.reloading = false;
  weaponState.reloadT = 0;
  showToast("");
  sfx.cancelReload();
  if(weaponState===WEAPON_STATE) updateAmmoHud();
  return true;
}

// 每帧给小地图喂一份数据。**只喂数据、不做任何判定** —— 可见性（距离/视野锥/视线/
// 交火暴露）全部在 scripts/minimap.js 里，那边是纯函数、可单测。
// `colliders` 直接给引用（静态，构建后不再变），不要每帧 slice。
function updateMinimap(dt) {
  if (!minimap) return;
  mmView.px = player.pos.x;
  mmView.py = player.pos.y;
  mmView.pz = player.pos.z;
  mmView.yaw = player.yaw;
  mmView.time = time;
  mmView.colliders = colliders;
  mmView.smokeBlocks = smokeBlocks;
  mmFeedEnemies();
  minimap.update(dt, mmView);
}

// force=true：即使 id 已经是当前武器也重做一遍显示与挂载。
// 开局/复活必须走 force —— 否则 currentId 恰好就是目标枪时会提前 return，
// 武器组可见性与枪口火光挂载都不会刷新（枪口火光会留在世界原点）。
// opts.draw=true：出生/复活的「凭空出枪」（无收枪段、时长短、不封锁开火）。
// 注意：这里**不写** BACKPACKS[curBp].primary —— 配装只在开始菜单改，
// 否则 debug 钩子 switchWeapon("m4") 这类调用会悄悄改掉玩家的背包。
function switchWeapon(id, force, opts) {
  if (browseMatch() && state === "playing") return;
  if (!owned[id] || (id === currentId && !force)) return;
  kn57InspectT = null;
  // The outgoing weapon's authored draw/select clip ends here. Cancel only
  // deploy sounds whose event frame has not been reached; an event that already
  // happened belongs to a visible action and is allowed to finish naturally.

  cancelMelee();cancelGrenade();
  const draw = !!(opts && opts.draw);
  const previousId = currentId;
  const from = vizId();
  const continuingHolster = !draw && !force && from === 'hbr7' && id !== from && switchState?.committed === false;
  const outgoingElapsed = continuingHolster ? switchState.t : 0;
  if (!continuingHolster) sfx.cancelPendingDeploy();
  const prev = owned[currentId];
  if (previousId === 'hbr7') prev.state.harborReloadQueued = false;
  // The fire clip owns the visible bolt cycle. Once Barrett is switched away,
  // discard its interrupted timeline as well as its gameplay bolt state;
  // otherwise it resumes after the next select animation finishes.
  if (previousId === "barrett") barrettFireT = Infinity;
  if (previousId === "awm_nature") admittedFireT.awm_nature = Infinity;
  if (id !== currentId && !(opts && opts.rememberPrevious === false)) lastWeaponId = currentId;
  if(WEAPON_DEFS[currentId].type!=="grenade")grenadeReturnId=currentId;
  // ---- 逻辑层：与拆分之前逐字一致（curId / 弹药 HUD / 退镜都是即时的）----
  currentId = id;
  WEAPON_STATE = owned[id].state;
  syncMagazineCapacity(id);
  // 后坐偏移是**当前武器 aimPunch 的派生量**，切枪必须立刻重算 —— 否则会带着上一把枪的
  // 抬枪角去瞄（AWM 打一枪切 AK，AK 的准星会莫名其妙地高 3°）。见 syncRecoil 的注释。
  syncRecoil();
  // 换枪一律退镜，避免端着镜子换到没镜的枪。
  // **必须走 applyScope(0)，不能退回「只写 scoped = false」那三行**：`fov` 与鼠标灵敏度
  // 读的都是 `scopeStage`（updateCamera 的 `scopeStage === 2 ? SCOPE_FOV2 : scoped ? …`、
  // mousemove 的 `scopeStage === 2 ? 10/90 : scoped ? 40/90 : 1`），只清布尔量会让二级镜的
  // 7.5° 与 10/90 灵敏度**跟着玩家走到下一把枪上** —— 实测切到手枪/AK 后 `fov` 仍停在 7.5、
  // `scopeStage` 仍是 2，画面上就是「切了枪人还在开镜」（准星与镜筒 overlay 倒是没了，
  // 所以只剩「世界被放大 + 鼠标变慢」这两个症状，很容易被当成别的问题）。
  // applyScope(0) 把 scopeStage 一起归零，并照常补回准星/镜筒 overlay 与枪模可见性。
  applyScope(0, previousId);
  // 切枪打断换弹（与 CF 一致：切开就等于放弃这次换弹，切回来要重新按 R）。
  // **必须打断「旧枪」那一把**，避免其换弹计时和预排程音效留到新武器出现之后。
  // 只清 reloading/reloadT、**不补子弹**：`updateReload()` 的结算段（把 mag 补满、
  // reserve 扣掉）只在 reloadT 走满 reloadDur 时才跑，清掉计时器等于这次换弹作废。
  // 音频那一侧也一起取消：换弹的后续 foley 是预排程在未来的；不取消就会留到新动作里。
  if (prev) cancelWeaponReload(prev.state);
  // 快切取消拉栓（CF 的经典技巧）：栓动狙打完一枪正在拉栓时换枪 = 主动放弃这次拉栓。
  // 三件事一起做，缺一件这个技巧就不成立：
  //   ① `boltT = 0` —— 拉栓没了，切回来不用再等它走完（`fire()` 与 `applyScope()` 都门在它上面）；
  //   ② `reScope = false` —— 否则拉栓走完还会**自动回镜**，等于切回来又端起了镜子
  //      （与上面「切枪一律退镜」直接冲突）；
  //   ③ `nextFireAt = 0` —— 放开射速闸门（两把栓动狙的 `interval` 都比 `boltTime`
  //      长，不放它的话快切省下来的时间会被射击间隔全部吃掉，快切等于白做）。
  // 只在「拉栓真的在走」时生效：拉栓已完成、单纯在等 `interval` 的那种等待不给捷径，
  // 免得「打一枪切一下枪」变成绕开射速限制的万能解。
  if (prev && prev.state.boltT > 0) {
    prev.state.boltT = 0;
    prev.state.reScope = false;
    prev.state.nextFireAt = 0;
    sfx.cancelBolt();   // 拉栓声同理：快切把它取消掉，否则切走之后还在响
  }
  updateAmmoHud();
  // Barrett's supplied draw.smd is already a complete 49-frame animation.
  // Do not compress it with the generic spawn draw multiplier.
  const authoredDraw = id === "hbr7" || id === "barrett" || id === "knife" || id === "deagle" || id === "scar" ||
    !!ADMITTED_GAMEBANANA[id] ||
    (id === "ak" && usesClassicAk());
  const deploy = switchDeployDuration(id) * (draw && !authoredDraw ? SWITCH_DRAW_SCALE : 1) *
    playerSkills.combatProfile().switchScale;
  const holster = !draw && !force && from === 'hbr7' && from !== id ? HARBOR_ACTION_SECONDS.holster : 0;
  switchState = { from, to: id, kind: draw ? "draw" : "swap", holster, dur: holster + deploy,
    t: holster ? outgoingElapsed : 0, committed: !holster };
  if (!holster) commitWeaponVisual(id);
  else if (!continuingHolster) sfx.holster(WEAPON_DEFS[from].type, {weaponId:from, duration:holster});
}
function switchTimes(id) {
  return { holster: vizId() === 'hbr7' && id !== 'hbr7' ? HARBOR_ACTION_SECONDS.holster : 0, deploy: switchDeployDuration(id) * playerSkills.combatProfile().switchScale };
}
function canQuickSwitchTo(id) {
  const def = WEAPON_DEFS[id];
  if (!def || id === currentId || !owned[id]) return false;
  if (def.type === "grenade") return trainingMatch() || owned[id].state.count > 0;
  if (def.slot === "primary" || def.slot === "secondary") return slotWeapon(def.slot) === id;
  return def.type === "melee";
}
function quickSwitch() {
  const previous = lastWeaponId;
  if (canQuickSwitchTo(previous)) {
    switchWeapon(previous);
    return;
  }
  // 尚无有效切换历史时沿用原主/副武器互切，空槽或已用完的投掷物不会成为死目标。
  const to = WEAPON_DEFS[currentId].slot === "secondary" ? "primary" : "secondary";
  const id = slotWeapon(to);
  if (!id) { slotEmptyHint(to); return; }
  switchWeapon(id);
}

// Very fast sniper shot -> Q sequences can arrive from the OS in the opposite
// order even when the mouse was pressed first. Only defer Q while switching
// *away* from a sniper; switching any other weapon back to a sniper remains
// immediate. If a primary click arrives inside the window, settle that shot
// synchronously before committing the queued switch.
const SNIPER_QUICK_SWITCH_GRACE_MS = 50;
let pendingSniperQuickSwitch = null;
function clearPendingSniperQuickSwitch() {
  if (!pendingSniperQuickSwitch) return;
  clearTimeout(pendingSniperQuickSwitch.timer);
  pendingSniperQuickSwitch = null;
}
function quickSwitchFromInput() {
  if (WEAPON_DEFS[currentId]?.type !== "sniper") {
    clearPendingSniperQuickSwitch();
    quickSwitch();
    return;
  }
  if (pendingSniperQuickSwitch) return;
  const sniperId = currentId;
  const timer = setTimeout(() => {
    const pending = pendingSniperQuickSwitch;
    pendingSniperQuickSwitch = null;
    if (pending?.sniperId === sniperId && currentId === sniperId && state === "playing" && !dead) quickSwitch();
  }, SNIPER_QUICK_SWITCH_GRACE_MS);
  pendingSniperQuickSwitch = { sniperId, timer };
}
function primaryFireFromInput() {
  fireEnabled = true;
  const pending = pendingSniperQuickSwitch;
  if (!pending || pending.sniperId !== currentId) {
    fire();
    return;
  }
  clearPendingSniperQuickSwitch();
  fire();
  // fire() is synchronous: ammo, hit and damage are already settled here.
  // The normal sniper switch path may now cancel the post-shot bolt cycle.
  if (currentId === pending.sniperId) quickSwitch();
}
// 当前手上该是哪把主武器。**这条命捡来的枪优先** —— 它只活到死，
// 复活时 lifePickup 已被清空（见 respawnPlayer），于是自动回到背包配的那把。
// 防御性回退到 AK：switchWeapon 对未加载的 id 是静默 no-op，
// 会让 currentId / 可见性 / 枪口火光全部停在旧状态。
function equippedPrimary() {
  const id = lifePickup.primary ? lifePickup.primary.id : BACKPACKS[curBp].primary;
  return owned[id] ? id : "ak";
}
// 数字键 1：切到「当前背包的主武器」。
// 这里**不能**再按 PRIMARY_IDS 轮换，否则刚选择的背包会在按 1 时被换成另一把主武器。
// 已经拿着这把枪时 switchWeapon 因 id === currentId 直接 return，按 1 无副作用。
function switchToPrimary() {
  const id = slotWeapon("primary");
  if (!id) { slotEmptyHint("primary"); return; }
  switchWeapon(id);
}
// 数字键 2：取当前背包的副武器，或这条命捡来的副武器。
function switchToSecondary() {
  const id = slotWeapon("secondary");
  if (!id) { slotEmptyHint("secondary"); return; }
  switchWeapon(id);
}
// B + 数字键（或点击面板）切换背包。不可切换时给出具体原因，不要静默失败。
// **它只管数据，不碰面板的显隐** —— 鼠标与数字键由 confirmBackpack 统一确认并关闭。
// 收在这儿的话 `__tactical.switchBackpack`
// 这个程序化入口也会顺手把面板收掉，而它在测试里是拿来改状态的、不该带 UI 副作用。
function switchBackpack(i) {
  if (!BACKPACKS[i]) return false;
  if (!canSwapBackpack()) {
    sfx.empty();
    showToast(swapBlockReason());
    return false;
  }
  // 确认一个背包 = 从这个背包里再取一把枪 ⇒ 这条命捡来的那把作废（见 lifePickup）。
  // **这一句必须排在 `i === curBp` 的早退之前**：端着捡来的 M4 时按 B+1，面板上写着
  // 背包 1 是 AK，那一下就该真的换回 AK。排在后面的话，玩家最常按的那个编号
  // （自己正在用的背包）会是个空操作，「按 B 换回背包配枪」这条路等于不存在。
  const hadPickup = lifePickup.primary !== null || lifePickup.secondary !== null;
  const hadEmptySlot = emptySlot.primary || emptySlot.secondary;
  lifePickup.primary = null;
  lifePickup.secondary = null;
  const same = i === curBp;
  // 纯粹的「按了一下自己正在用的背包」、手上也没有捡来的枪：无副作用，照旧收起面板
  if (same && !hadPickup && !hadEmptySlot) return true;
  curBp = i;
  // 换背包顺手把「主武器已丢空」的标记清掉。
  // 不清的话会出现「按 G 丢了 AK，再 B+2 切到背包 2，手上还是空的」—— 面板明明写着
  // 背包 2 是 M4 却拿不到，看着像坏了。放这里也没有被滥用的余地：能换背包就意味着
  // 站在复活点且本回合没开过火，而那种状态下本来就可以直接选任意一个背包。
  emptySlot.primary = false;
  emptySlot.secondary = false;
  syncMagazineCapacity(equippedPrimary(), activeSkinId(equippedPrimary()), !actedThisLife);
  // force=true：换包后即使主武器恰好是同一把，也要刷新可见性与枪口火光
  switchWeapon(equippedPrimary(), true);
  updateBackpack();
  // 同一个编号那一下也要出声：玩家按它是为了「放下捡来的枪、换回配枪」，
  // 静默的话看不出到底发生了什么。
  showToast(same ? "已换回背包 " + (i + 1) + " 的配枪" : "切换至背包 " + (i + 1));
  return true;
}
// 数字键 4：在手雷 / 闪光弹 / 烟雾弹之间循环（CF 的投掷物槽行为）
function switchNade() {
  const avail = NADE_IDS.filter((id) => owned[id] && (trainingMatch() || owned[id].state.count > 0));
  const list = avail.length ? avail : NADE_IDS;
  const idx = list.indexOf(currentId);
  switchWeapon(list[(idx + 1) % list.length] || list[0]);
}
// Preview is independent of the equipped backpack. Unlocking for this overlay
// must not take the normal Escape → lobby path.
let previewBp = 0;
let backpackUnlockPending = false;
let backpackResumePending = false;
function clearBackpackInput() {
  player.jumpBuf = 0;
  for (const k in keys) keys[k] = false;
  fireEnabled = false;
  cancelMelee(); cancelGrenade(); showScoreboard(false); chat.cancel();
}
function toggleBackpack() {
  if (browseMatch()) return;
  if (closeBackpack(true)) { showToast(""); return; }
  if (state !== "playing" || dead || !locked) return;
  previewBp = curBp;
  document.getElementById("backpack").classList.remove("hidden");
  clearBackpackInput();
  sfx.ui("open");
  updateBackpack();
  showToast(canSwapBackpack() ? (PUBLIC_DEPLOY ? "悬停编号预览 · 点击或按 1–8 确认" : "悬停编号预览 · 点击或按对应快捷键确认") : "");
  backpackUnlockPending = true;
  releasePointerLock('backpack');
}
// System cleanup never requests a new pointer lock. Only a user confirmation
// or B/Escape cancellation passes resume=true, preserving browser activation.
function closeBackpack(resume = false) {
  const b = document.getElementById("backpack");
  if (!b || b.classList.contains("hidden")) return false;
  b.classList.add("hidden");
  document.activeElement?.blur();
  previewBp = curBp;
  clearBackpackInput();
  sfx.ui("close");
  updateBackpack();
  if (resume && state === "playing") {
    if (backpackUnlockPending) backpackResumePending = true;
    else requestLock();
  }
  return true;
}
function confirmBackpack(i) {
  if (!backpackOpen()) return;
  sfx.ui("click");
  if (switchBackpack(i)) closeBackpack(true);
  else updateBpHint();
}
// 面板底部那行状态。「手上拿着什么」与「背包里配了什么」现在是两件事 —— 捡来的枪只活到死
// （见 lifePickup），而面板列的是**背包配装**。不点明的话，端着捡来的 M4 打开面板看到
// 「背包 1 · AK-47」会以为是坏的。没有拾取时输出与改动前逐字一致。
function bpStatusText(base) {
  const held = lifePickup.primary;
  return held ? base + " · 手持拾取 " + gunDisplayName(held.id, held.skin) : base;
}
function previewBackpack(i) {
  if (!backpackOpen() || !BACKPACKS[i]) return;
  previewBp = i;
  for (const row of document.getElementById("bpList").children) {
    const n = Number(row.dataset.bp);
    row.classList.toggle("active", n === previewBp);
    row.classList.toggle("equipped", n === curBp);
  }
  document.getElementById("bpCurrent").textContent = bpStatusText("查看背包 " + (previewBp + 1) + " · 已装备 " + (curBp + 1));
  updateBackpackLoadout();
}
function backpackOpen() {
  const b = document.getElementById("backpack");
  return !!b && !b.classList.contains("hidden");
}
// ---- 皮肤：**已经没有用户可见的入口** ----
// 面板里那一行皮肤按钮与 `[` / `]` 快捷键已按用户要求取消，于是 `selectSkin()` /
// `cycleSkin()` / `canSwapSkin()` 一并删除 —— 它们三个的调用点全部只在这条 UI 路径上
// （面板按钮、方括号、`__tactical.selectSkin` / `skinCycle`）。留一个「零调用点的换皮肤
// 函数」只会让人以为还有入口（同 `stats.recoil` 那条死数据的先例）。
// **皮肤机制本身一个字没动**：`BACKPACKS[i].skin` / `GEAR_SKIN` / `activeSkinId()` /
// `applySkinTo()` / `skinForGun()` 全部照旧，五个背包的预设外观照常挂上、
// 捡到的枪也照常带着敌人的皮肤。程序化入口只剩 `__tactical.setSkin`（它本来就不写
// `LOADOUT_DEFAULT`，与「捡来的枪只活一条命」的边界一致）。
// 面板是「查看 + 切换」用的，改配装在开始菜单里（等价于 CF 在仓库里配好再进战场）。
// 悬停只更新预览；鼠标与数字键共用 confirmBackpack 确认。
function updateBackpack() {
  const list = document.getElementById("bpList");
  if (!list) return;
  list.replaceChildren();
  BACKPACKS.forEach((bp, i) => {
    const row = document.createElement("button");
    row.className = "bp-item" + (i === previewBp ? " active" : "") + (i === curBp ? " equipped" : "");
    row.dataset.bp = String(i);
    row.type = "button";
    row.textContent = String(i + 1);
    row.disabled = false;
    row.title = "背包 " + (i + 1) + " · " + gunDisplayName(bp.primary, bp.skin);
    if (i === 9) row.title += " · 数字键 0";
    row.setAttribute("aria-label", row.title);
    row.setAttribute("aria-pressed", String(i === curBp));
    row.setAttribute("aria-controls", "bpLoadout");
    row.onmouseenter = () => previewBackpack(i);
    row.onfocus = () => previewBackpack(i);
    row.onclick = () => confirmBackpack(i);
    list.appendChild(row);
  });
  document.getElementById("bpCurrent").textContent = bpStatusText("当前背包 " + (curBp + 1));
  // Preview generation is lazy: closing the panel must not render thumbnails.
  if (backpackOpen()) previewBackpack(previewBp);
  updateBpHint();
}

// 背包卡片不能直接照抄 `owned[id].state`：普通 M4A1-C 与炫金雷神共用武器 id `m4`，
// 但弹匣/备用弹药分别是 30/90 与 35/105。预览未装备背包时，按“现在确认这个背包后”
// 会得到的状态计算；当前背包则继续显示实时消耗值。这样 UI 与 switchBackpack() 的
// freshLoadout / 容量收缩规则逐项一致，不会再把普通 M4 的 30/90 印到炫金雷神卡片上。
function backpackAmmoState(bpIndex,id,skin,slot) {
  const st=owned[id]?.state,def=WEAPON_DEFS[id];
  if(!st||!def||def.type==="grenade"||def.type==="melee")return null;
  if(slot!=="primary"||bpIndex===curBp)return {mag:st.mag,reserve:st.reserve};
  const magSize=magazineSizeFor(id,skin);
  if(!actedThisLife)return {mag:magSize,reserve:startingReserve(id,def.stats,skin)};
  const excess=Math.max(0,st.mag-magSize);
  return {mag:Math.min(st.mag,magSize),reserve:st.reserve+excess};
}

function updateBackpackLoadout() {
  const grid = document.getElementById("bpLoadout");
  if (!grid) return;
  grid.classList.remove("sniper-match");
  grid.replaceChildren();
  const bp = BACKPACKS[previewBp];
  const slots = [
    ["主武器", bp.primary, bp.skin, "primary"],
    ["副武器", bp.secondary, bp.secondarySkin || GEAR_SKIN[bp.secondary], "secondary"],
    ["近身武器", "knife", bp.meleeSkin, "melee"],
    ["投掷武器", "frag", null, "throwable"],
    ["战术装备", "flash", null, "throwable"],
    ["战术装备", "smoke", null, "throwable"],
  ];
  for (const [label, id, skin, slot] of slots) {
    const st = owned[id]?.state;
    const ammo = backpackAmmoState(previewBp,id,skin,slot);
    const absent = (!!emptySlot[slot] && (slot !== "primary" || previewBp === curBp)) ||
      (WEAPON_DEFS[id].type === "grenade" && !trainingMatch() && !(st?.count > 0));
    const card = document.createElement("div");
    card.className = "bp-weapon-card bp-slot-" + slot + (absent ? " is-empty" : "");
    card.dataset.weapon = id;
    const type = document.createElement("div");type.className = "bp-slot-label";type.textContent = label;
    const name = document.createElement("div");name.className = "bp-weapon-name";
    name.textContent = absent ? (slot === "throwable" ? "已使用" : "未装备") : gunDisplayName(id, skin);
    card.append(type, name);
    if (!absent) {
      const picture = document.createElement("div");picture.className = "bp-weapon-picture";
      try {
        const source = weaponUiPreviewSource(id, skin);
        const previewSource = source?.userData?.previewSource || 'world-model';
        const url = weaponPreview(renderer, source, previewSource + ":" + id + ":" + (skin || "default"), scene.environment,
          slot === "throwable" || slot === "melee");
        if (url) {
          const img = document.createElement("img");img.src = url;img.alt = gunDisplayName(id, skin);
          img.dataset.previewSide = "default";
          img.dataset.previewSource = previewSource;
          picture.append(img);
        } else picture.innerHTML = weaponIconSvg(weaponIconId(id, skin), "bp-weapon-fallback");
      } catch (error) {
        // A thumbnail must never prevent opening/closing the inventory.
        picture.innerHTML = weaponIconSvg(weaponIconId(id, skin), "bp-weapon-fallback");
        console.warn("背包武器预览失败", id, error);
      }
      card.append(picture);
      const detail = document.createElement("span");detail.className = "bp-weapon-detail";
      detail.textContent = slot === "throwable" ? "× " + (trainingMatch() ? "∞" : st.count) :
        slot === "melee" ? "近战" : ammo ? ammo.mag + " / " + (trainingMatch() ? "∞" : ammo.reserve) : "";
      card.append(detail);
    }
    grid.append(card);
  }
}
// 面板底下那行提示。**单独拆出来**是因为它会随时间自己变（走出安全区、开一枪都会改
// 那道闸门），而背包列表不会 —— 主循环按 0.25s 节流只重算这一行，不重建整个列表。
//
// **键名一律做成 <kbd> 键帽，绝不写成纯文本。** 这条是「按 `/` 换皮肤」那次误读留下的：
// `[` `]` 在 11px 灰字里只有 6.6px 宽、笔画细到几乎看不见，而前面又刚好有三个真斜杠，
// 于是整句被读成「按 `/` 换皮肤」（用户实测报的正是这条）。那两条提示已随选皮肤功能删除，
// 键帽样式留给 `1` `2` `3` —— 面板里现在只剩这一项操作，它更需要读得准。
let bpHintKey = ""; // 上一次渲染的闸门状态，用来跳过无变化的重建
function updateBpHint() {
  const hint = document.getElementById("bpHint");
  if (!hint) return;
  const canBp = canSwapBackpack();
  // 主循环每 0.25s 调一次，状态没变就别反复 createElement
  const stateKey = canBp ? "ok" : swapBlockReason();
  if (stateKey === bpHintKey) return;
  bpHintKey = stateKey;

  hint.textContent = "";
  const keysLine = document.createElement("div");
  keysLine.className = "bp-hint-keys";
  hint.appendChild(keysLine);

  // 一段「键帽 + 说明」。`keys` 为空表示这段是被拦原因，只有文字、没有键。
  const item = (keys, text, warn) => {
    const box = document.createElement("span");
    box.className = "bp-hint-item" + (warn ? " warn" : "");
    for (const k of keys) {
      const kbd = document.createElement("kbd");
      kbd.textContent = k;
      box.appendChild(kbd);
    }
    box.appendChild(document.createTextNode(text));
    return box;
  };

  if (canBp) keysLine.appendChild(item(BACKPACKS.map((_, i) => String((i + 1) % 10)),
    " 或点击编号确认 · 悬停预览"));
  else keysLine.appendChild(item([], swapBlockReason(), true));

  // Slots are shown as actual equipment cards above; no duplicate text legend.
}
// ---------- 地面掉落武器（敌人掉的枪 / 玩家按 G 丢的枪）----------
// 数据形状：{ id, skin, slotKind, root, t, baseY, armed, x, z, mag, reserve }
// `mag`/`reserve` 是**这把枪自己**的子弹数快照，捡起来时写回武器状态 —— 见 spawnGroundGun。
// `slotKind` 决定捡起来进哪个槽位 —— 敌人掉的永远是 primary，玩家丢手枪才产生 secondary。
const groundItems = [];
// 「这个槽位被丢空了」。**必须独立于 BACKPACKS 记账**：主武器槽的配置在 BACKPACKS[curBp].primary
// 里，丢枪不该把它抹掉（那等于丢了配装），但按 1 / Q 又不能切到一把已经不存在的枪上。
// 所以用一对布尔量标记「空槽」，复活/开局一起清掉 —— 那正是「复活恢复完整配装」的实现。
const emptySlot = { primary: false, secondary: false };
// 地上同时最多留 10 把。多了从最旧的开始收 —— 这一上限同时覆盖敌人掉枪和
// 玩家主动丢枪，避免 20 秒敌枪生命周期在高击杀频率下堆积过多世界模型。
const GROUND_MAX = 10;
const ENEMY_DROP_LIFETIME = 20;
const PLAYER_DROP_FORWARD = 1.35;
const PLAYER_DROP_FLIGHT_TIME = .52;
const GROUND_PICKUP_RADIUS = 1.15;

// 某个槽位此刻装着哪把枪；空槽返回 null。
function slotWeapon(slot) {
  if (slot === "primary") return emptySlot.primary ? null : equippedPrimary();
  if (slot === "secondary")
    return emptySlot.secondary ? null : (lifePickup.secondary?.id || BACKPACKS[curBp].secondary);
  return null;
}
function slotEmptyHint(slot) {
  sfx.empty();
  showToast(slot === "primary" ? "主武器已丢弃，去地上捡一把" : "副武器已丢弃，去地上捡一把", true);
}

// 在地上生成一把枪。
//   armed —— 是否立即可拾取。当前敌人掉枪与玩家主动丢枪都传 true；玩家枪放在
//   拾取半径之外，靠近时即可直接捡回，不再要求先离开 2.2m 再折返。
//   ammo  —— 可选 `{ mag, reserve }`：这把枪**自己**的子弹数快照，捡起来时按它写回
//   武器状态。不传就是满弹。**这一项是「敌人掉的枪有几发就是几发、与玩家手上同型号那把
//   无关」的实现** —— 武器的弹药记在 `owned[id].state` 里、是**按枪型**一份的，玩家若
//   本来就有同型号的枪（它掉在地上、或被丢过），捡起来会直接沿用玩家那串数字。
//    两类掉落物的口径不同，两边都有理由：
//      · 敌人掉的：敌人本身不记弹药（它有无限子弹、只按节奏点射），所以给它一把**满弹**
//        的枪才是「这是一把新枪」的语义；
//      · 玩家按 G 丢的：必须把**丢的那一刻**的 mag/reserve 传进来，否则「丢枪 → 原地
//        捡回来」就成了一次免费补弹（本作唯一的补弹途径必须还是 R）。
function spawnGroundGun(id, skin, slotKind, x, z, deckY, armed, ammo, lifecycle = null) {
  const tpl = worldModel(id, skin);
  if (!tpl) return null;
  const d = WEAPON_DEFS[id];
  // 没给快照就满弹（见上面的口径）。`count`（投掷物）不走这条路 —— 掉落物只有枪，
  // 刀与投掷物没有「地上的枪」这个表示（见 dropWeapon 的槽位守卫）。
  const mag = ammo && Number.isFinite(ammo.mag) ? ammo.mag : magazineSizeFor(id, skin);
  const reserve = ammo && Number.isFinite(ammo.reserve) ? ammo.reserve : (d.stats.reserve ?? 0);
  // 三层容器，缺一层都不行：
  //   root —— 世界位置（玩家掉枪每帧自转；敌人掉枪保持死亡时朝向）
  //   tier —— 侧躺
  //   模型
  // **侧躺必须放在外层**：模型归一化后枪管沿 ±z（rotY 摆好了），所以绕 **z** 轴滚 90°
  // 正好把它放倒（z 轴是旋转轴、枪管方向不变，y 方向的高度换成枪的厚度）。
  // 若改模型自己的 rotation.z，那是在「枪管还没被 rotY 转到 z 上」之前先绕自己的 z 转，
  // 结果是把枪竖起来 —— 默认的 XYZ 顺序就是这个坑。
  const root = new THREE.Group();
  const tier = new THREE.Group();
  tier.rotation.z = Math.PI / 2;
  // clone(true) 与目录**共享材质** —— 所以回收只能 scene.remove()，绝不能 dispose
  // （见 guncatalog.js 顶部那段；手雷世界模型同样共享缓存几何与材质）。
  tier.add(tpl.clone(true));
  root.add(tier);
  // 落点高度：贴着甲板面 + 「躺倒后的半高」。**量一次包围盒**而不是写死常数 ——
  // 三把枪的粗细差得多（AWM 还带个镜子），写死总有一把会陷进甲板或浮在空中。
  tier.updateWorldMatrix(false, true);
  const box = new THREE.Box3().setFromObject(tier);
  const half = (box.max.y - box.min.y) / 2;
  const baseY = deckY + half + 0.012;
  root.position.set(x, baseY, z);

  // 贴地假影让枪真正压在甲板上。玩家主动掉枪仍会浮动/自转，因此 updateGroundItems
  // 每帧反向补掉起伏；敌人阵亡掉枪完全静止，影子也固定在 deckY + 2cm。
  const blob = makeBlobShadow(1.15, 0.62, 0);
  const blobBaseY = deckY + 0.02 - baseY;
  blob.position.y = blobBaseY;
  root.add(blob);

  scene.add(root);

  const item = {
    id, skin, slotKind, root, blob, blobBaseY, t: Math.random() * 6.283, baseY,
    armed: !!armed, x, z,
    enemyDrop: lifecycle?.enemyDrop === true,
    age: 0,
    lifetime: Number.isFinite(lifecycle?.lifetime) ? Math.max(.1, lifecycle.lifetime) : Infinity,
    mag, reserve,   // 自带弹药（见函数头）；pickUpItem 按它写回 owned[id].state
  };
  // 玩家主动丢枪先从第一人称右手附近沿短弧线抛向既定落点。世界模型仍只用枪体，
  // 飞行结束后才进入原有的贴地自转/起伏和拾取状态；敌人阵亡掉枪绝不走此分支。
  const playerThrow = !item.enemyDrop ? lifecycle?.playerThrow : null;
  if (playerThrow?.start?.length === 3) {
    const start = new THREE.Vector3().fromArray(playerThrow.start);
    const end = new THREE.Vector3(x, baseY, z);
    const control = start.clone().lerp(end, .48);
    control.y = Math.max(start.y, end.y) + .28;
    item.throwMotion = { age: 0, duration: PLAYER_DROP_FLIGHT_TIME, start, control, end,
      startYaw: Number.isFinite(playerThrow.yaw) ? playerThrow.yaw : 0 };
    root.position.copy(start);
    root.rotation.y = item.throwMotion.startYaw;
    blob.visible = false;
  }
  // 敌人阵亡掉枪保持它倒下瞬间的朝向；之后不再旋转、漂浮。
  if (item.enemyDrop && Number.isFinite(lifecycle?.restYaw)) root.rotation.y = lifecycle.restYaw;
  groundItems.push(item);
  while (groundItems.length > GROUND_MAX) scene.remove(groundItems.shift().root);
  return item;
}

// 玩家按 G 丢枪。只接受主武器/副武器（刀与投掷物没有「地上的枪」这个表示）。
// **不置 actedThisLife** —— 丢枪不算「行动」，与换弹一致（背包切换的限制不受影响）。
function dropWeapon() {
  const slot = WEAPON_DEFS[currentId].slot;
  if (slot !== "primary" && slot !== "secondary") {
    sfx.empty();
    showToast("只能丢弃主武器或副武器", true);
    return false;
  }
  const id = currentId;
  const skin = activeSkinId(id);
  // 丢下去的枪带走**此刻**的子弹数（见 spawnGroundGun 的 ammo 那条）：
  // 否则「丢 → 捡」就是免费补弹。
  const st = owned[id].state;
  const ammo = { mag: st.mag, reserve: st.reserve };
  // 落点 = 玩家正前方 1.35m（与射击同源的 yaw 约定：前向量 = (-sin, -cos)）。
  // 它刚好在 1.15m 拾取半径之外，因此不会在 G 键后下一帧自动捡回；玩家一旦靠近，
  // 因为 armed=true 会立即拾取，没有旧版「先走出 2.2m 再回来」的空间冷却。
  // 贴着集装箱/箱堆时（blockedBy 非空）退回自己脚下，免得枪掉进掩体里再也走不到。
  let px = player.pos.x - Math.sin(player.yaw) * PLAYER_DROP_FORWARD;
  let pz = player.pos.z - Math.cos(player.yaw) * PLAYER_DROP_FORWARD;
  px = Math.max(-bounds.hw, Math.min(bounds.hw, px));
  pz = Math.max(-bounds.hl, Math.min(bounds.hl, pz));
  if (blockedBy(px, pz, player.pos.y)) { px = player.pos.x; pz = player.pos.z; }
  // 生成失败就**什么都别动** —— 置了 emptySlot 却地上没枪，等于凭空把枪弄丢了
  // （`slotWeapon()` 会一直返回 null，按 1 / Q 都是空槽提示，那把枪再也回不来）。
  // 今天目录对每一款可持有的皮肤都非 null，所以这条是防御性的；但它必须在这里，
  // 因为 `spawnGroundGun` 的 null 分支一旦被走到就是**静默**的。
  const dropForward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const dropRight = new THREE.Vector3(-dropForward.z, 0, dropForward.x);
  const dropStart = player.pos.clone().addScaledVector(dropForward, .38).addScaledVector(dropRight, .18);
  dropStart.y += (player.crouching ? CROUCH_EYE : player.eyeH) - .32;
  if (!spawnGroundGun(id, skin, slot, px, pz, supportAt(px, pz, player.pos.y), true, ammo, {
    playerThrow: { start: dropStart.toArray(), yaw: player.yaw },
  })) {
    sfx.empty();
    showToast("暂时无法丢下这把枪", true);
    return false;
  }
  emptySlot[slot] = true;
  // 枪已经不在手上了，「这条命捡来的那把」随之作废 —— 不清的话 equippedPrimary()
  // 还会指着那把已经躺在地上的枪（平时被 emptySlot 挡着看不出来，但按 B 切背包时
  // 会拿它去 `switchWeapon`，等于把丢掉的那把又装回手上）。
  lifePickup[slot] = null;
  sfx.empty(id); // The handling cue follows the weapon being removed.
  showToast("已丢弃 " + gunDisplayName(id, skin));
  // 切到另一个槽位；两个都空就掏刀（拿刀时按 G 是被上面挡掉的，不会空转）
  const next = slotWeapon(slot === "primary" ? "secondary" : "primary");
  switchWeapon(next || "knife", true);
  return true;
}

// 真正把一把地上的枪装到手上。拾取记录、槽位标记、弹药快照、场景移除四处必须一起改。
function pickUpItem(it, idx) {
  emptySlot[it.slotKind] = false;
  // 捡到的枪记进「这条命捡来的枪」，**不改写 BACKPACKS / GEAR_SKIN**（那是玩家的配装）。
  // 于是它只活到死：复活时 lifePickup 被清空，手上自动回到背包里配的那把。
  // 皮肤在这里就过一遍 `skinForGun` —— 存进去的一定是这把枪自己的合法 skin id，
  // 免得 `activeSkinId` 把别的枪的皮肤套到它身上（`findSkin` 找不到会按原厂处理，枪变黑）。
  lifePickup[it.slotKind] = { id: it.id, skin: skinForGun(it.id, it.skin) };
  // 弹药按**这把掉落的枪自带的那份**写回武器状态（见 spawnGroundGun 的 ammo 那条）。
  // 少了这一步，捡到的枪会沿用玩家手上同型号那把的剩弹 —— 也就是「敌人掉的枪有几发，
  // 取决于我自己那把还剩几发」。换弹/拉栓/射速闸门一起清掉：捡起来的是一把**新枪**，
  // 不该背着上一任的换弹中途或拉栓计时（后坐与准星一并归零，理由同 respawnPlayer 的循环）。
  const st = owned[it.id].state;
  st.mag = it.mag;
  st.reserve = it.reserve;
  st.reloading = false;
  st.reloadT = 0;
  st.boltT = 0;
  st.nextFireAt = 0;
  resetFiringState(st);
  groundItems.splice(idx, 1);
  scene.remove(it.root); // 只移出场景，不 dispose（共享材质，见 spawnGroundGun）
  // force=true 必须传：currentId 恰好就是这把枪时（同型号同皮肤再捡一把的情况）
  // 不 force 会提前 return，可见性与枪口火光都不刷新。
  switchWeapon(it.id, true);
  showToast("拾取 " + gunDisplayName(it.id, it.skin));
  chat.taunt("pickup", {});
  return it;
}

// 每帧：自转 + 起伏 + 拾取判定。敌人阵亡掉枪走静止并 20 秒清理的独立分支。
// 玩家死亡时拾取必须挡住：update() 的死亡分支会继续执行，不挡的话死亡倒计时内仍可能
// 捡枪。展示和短时清理继续推进，避免掉落物的生命周期被玩家死亡状态暂停。
function updateGroundItems(dt) {
  if (!groundItems.length) return;
  const canPick = !dead;
  for (let i = groundItems.length - 1; i >= 0; i--) {
    const it = groundItems[i];
    it.t += dt;
    if (it.enemyDrop) {
      it.age += dt;
      if (it.age >= it.lifetime) {
        groundItems.splice(i, 1);
        scene.remove(it.root);
        continue;
      }
      it.root.position.y = it.baseY;
      it.blob.position.y = it.blobBaseY;
    } else if (it.throwMotion) {
      const motion = it.throwMotion;
      motion.age = Math.min(motion.duration, motion.age + dt);
      const p = motion.age / motion.duration, q = 1 - p;
      it.root.position.set(
        q * q * motion.start.x + 2 * q * p * motion.control.x + p * p * motion.end.x,
        q * q * motion.start.y + 2 * q * p * motion.control.y + p * p * motion.end.y,
        q * q * motion.start.z + 2 * q * p * motion.control.z + p * p * motion.end.z,
      );
      it.root.rotation.y = motion.startYaw + p * Math.PI * 1.15;
      it.root.rotation.x = Math.sin(p * Math.PI) * .34;
      it.root.rotation.z = Math.sin(p * Math.PI * 2) * .11;
      if (p >= 1) {
        it.root.position.copy(motion.end);
        it.root.rotation.x = 0; it.root.rotation.z = 0;
        it.t = it.root.rotation.y / .9;
        it.blob.visible = true;
        it.blob.position.y = it.blobBaseY;
        it.throwMotion = null;
      }
      // 飞行帧内不允许拾取；落地后的下一帧才恢复原有拾取判定。
      continue;
    } else {
      it.root.rotation.y = it.t * 0.9;                                // 玩家掉枪缓慢自转
      it.root.position.y = it.baseY + Math.sin(it.t * 1.7) * 0.02;    // 轻微起伏
      // 把上面的起伏从假影里减掉：影子必须钉在甲板上，不能跟着枪一起飘（见 spawnGroundGun）
      it.blob.position.y = it.blobBaseY - (it.root.position.y - it.baseY);
    }
    if (!canPick) continue;
    const d = Math.hypot(player.pos.x - it.x, player.pos.z - it.z);
    // ① 只有**对应槽位为空**时才捡（手上有枪时走过去什么也不发生，必须先用 G 丢掉）
    if (!it.armed) continue;
    if (!emptySlot[it.slotKind]) continue;
    // ② 距离。竖直那条挡住「在屋顶捡到甲板下的枪」
    if (d >= GROUND_PICKUP_RADIUS || Math.abs(it.baseY - player.pos.y) > 1.6) continue;
    pickUpItem(it, i);
  }
}

function clearGroundItems() {
  for (const it of groundItems) scene.remove(it.root); // 同上：不 dispose
  groundItems.length = 0;
}

// 敌人阵亡掉枪。位置取敌人的**世界坐标** group.position（不是 e.root.position ——
// 那是内层模型，见 enemies.js 的四层结构）。枪型/皮肤就是它活着时端在手里的那一把，
// 所以「掉下来的枪」与「敌人手里的枪」永远对得上。
function dropEnemyGun(e) {
  if (!e || !e.gunId) return;
  const p = e.group.position;
  // 可能死在集装箱顶/舷侧走道上，落点高度按脚下实际台面取（不能抄 player.groundY）
  // **不传 ammo** ⇒ 掉下来的是一把满弹的枪（敌人不记弹药，见 spawnGroundGun）。
  spawnGroundGun(e.gunId, e.gunSkin, "primary", p.x, p.z,
    supportAt(p.x, p.z, p.y), true, undefined, {
      enemyDrop: true,
      lifetime: ENEMY_DROP_LIFETIME,
      restYaw: e.group.rotation.y,
    });
}

// 敌人手里的枪名。每局随机（见 guncatalog.js），敌人对象池复用时由 reset() 重写 ——
// 所以这里**现读**。旧版那个写死的 `ENEMY_WEAPON = "步枪"` 常量已经删掉了。
function enemyWeaponName(e) {
  return (e && e.weaponName) || "步枪";
}

// 开始菜单里**只有对局设置**（敌人数 + 难度），没有键位表、也没有背包/皮肤配装。
// 背包与皮肤改用预设值：BACKPACKS（AK / M4 / 巴雷特 / 炫金雷神各占一个背包）
// 与 GEAR_SKIN（沙鹰和凤凰斧都是原厂外观，见 skins.js）。
// 七个背包在游戏内可用 B + 数字键切换；配装在代码里预设好，菜单不提供入口。
//
// `skinForGun()` 保留着：皮肤归属校验的那条不变式（「M4 不许挂着 AK 的 skin id」）依然成立，
// 只是现在唯一的触发点是 `__tactical.setSkin` 这类程序化改动。删掉它会让那条不变式重新变成
// 「靠调用方自觉」（见文件上方 skins 一节的说明）。
function buildMenuMatch() {
  const val = document.getElementById("enemyCountVal");
  if (val) val.textContent = String(trainingMatch() ? 0 : bioMatch() ? BIO_NPC_COUNT : enemyTarget);
  // 大厅顶栏那个「8 人 · 普通」徽章。挂在这里是因为 `buildMenuMatch()` 是
  // `enemyTarget` / `difficultyId` 的**唯一既有汇总点** —— init 的首句、步进器、
  // `__tactical.setEnemyTarget`、`setDifficulty` 四处都会调它，挂这儿就不会漏。
  // ⚠️ 必须排在下面 `if (!box) return;` **之前**，否则 `#mlDiff` 缺失时徽章不更新。
  if (lobby) {
    const d = findDifficulty(difficultyId);
    lobby.setMatch({ browsing: browseMatch(), enemies: onlineMatch() ? 1 : trainingMatch() ? 0 : bioMatch() ? BIO_NPC_COUNT : enemyTarget,
      difficulty: onlineMatch() ? '真人 1V1' : trainingMatch() ? '自由训练' : bioMatch() ? '生化' : (d && d.name) || "普通" });
  }
  const box = document.getElementById("mlDiff");
  if (!box) return;
  if (!box.childElementCount) {
    for (const d of DIFFICULTIES) {
      const btn = document.createElement("button");
      btn.className = "ml-seg-btn";
      btn.dataset.diff = d.id;
      btn.textContent = d.name;
      btn.onclick = () => { sfx.ui("click"); difficultyId = d.id; buildMenuMatch(); };
      box.appendChild(btn);
    }
  }
  for (const btn of box.children) {
    btn.classList.toggle("active", btn.dataset.diff === difficultyId);
  }
}

function updateMapChoiceUi() {
  const name = MAP_META[selectedMapId]?.name || "运输船";
  document.querySelectorAll("#mapSelect [data-map]").forEach((button) => {
    button.hidden = !MAP_META[button.dataset.map] || (button.dataset.map === "lingyin" && !browseMatch());
    const available = mapAvailableForMode(button.dataset.map);
    button.disabled = !available || state === "playing";
    button.classList.toggle("active", button.dataset.map === selectedMapId);
    button.setAttribute("aria-pressed", button.dataset.map === selectedMapId ? "true" : "false");
  });
  document.querySelectorAll('#modeSelect [data-mode]').forEach(button => {
    const available = button.dataset.mode !== 'bio' || !!MAP_META.bio;
    button.hidden = !available;
    button.disabled = !available;
    button.classList.toggle('active', button.dataset.mode === selectedModeId);
    button.setAttribute('aria-pressed', String(button.dataset.mode === selectedModeId));
  });
  menu.classList.toggle("browse-room", browseMatch());
  document.getElementById("startBtn").textContent = browseMatch() ? "开始浏览" : "开始游戏";
  const label = document.getElementById("lobbyMapName");
  if (label) label.textContent = name;
  const eyebrow = document.getElementById('lobbyMapEyebrow');
  if (eyebrow) eyebrow.textContent = name + (onlineMatch() ? ' / PUBLIC ROOM' : ' / LOCAL MATCH');
  const chip = document.getElementById("lobbyMapChip");
  const modeLabel = browseMatch() ? '浏览模式' : onlineMatch() ? '公网 1V1' : trainingMatch() ? '训练模式' : bioMatch() ? '经典生化' : '团队竞技';
  if (chip) chip.textContent = name + ' · ' + modeLabel;
  const poster = document.getElementById('lobbyMapPoster');
  if (poster && MAP_META[selectedMapId]?.poster) {
    poster.src = MAP_META[selectedMapId].poster;
    poster.alt = name + '地图';
  }
  const posterTitle = document.getElementById('classicMapPosterTitle');
  if (posterTitle) posterTitle.textContent = name;
  const hudSession = document.getElementById('hudSession');
  if (hudSession) hudSession.textContent = `${onlineMatch() ? `房间 ${multiplayer.room}` : '本地'} · ${modeLabel}`;
  document.getElementById('lobbyMode').textContent = modeLabel;
  const roomLocal = document.querySelector('.room-local');
  if (roomLocal) roomLocal.textContent = browseMatch() ? '单人参观' : onlineMatch() ? `公网房间 ${multiplayer.room}` : '本地训练房间';
  document.getElementById('lobbyGoal').innerHTML = browseMatch() ? '自由参观' : onlineMatch() ? '<b>40</b> 杀' : trainingMatch() ? '自由练枪 / 伤害测试' :
    bioMatch() ? '生存 / 感染' : '<b id="lobbyLimit">40</b> 杀';
  document.getElementById('lobbyTime').textContent = (browseMatch() || trainingMatch()) ? '不限时' : bioMatch() ? '03:00' : '10:00';
  document.querySelector('.ml-row .ml-label').textContent = trainingMatch() ? '初始靶数' : bioMatch() ? '佣兵人数' : '电脑人数';
  document.getElementById('enemyCountVal').textContent = onlineMatch() ? '1' : trainingMatch() ? '0' : bioMatch() ? String(BIO_NPC_COUNT) : String(enemyTarget);
  document.getElementById('enemyMinus').disabled = !tdmMatch();
  document.getElementById('enemyPlus').disabled = !tdmMatch();
  document.getElementById('mlDiff').closest('.ml-row').style.display = tdmMatch() ? '' : 'none';
  document.querySelector('.room-team-title.room-bl h2').textContent = trainingMatch() ? '训练靶' : bioMatch() ? '待命队员' : '潜伏者';
  document.querySelector('.room-team-title.room-gr h2').textContent = trainingMatch() ? '练习者' : bioMatch() ? '作战者' : '保卫者';
  document.querySelector('.room-team-title.room-bl small').textContent = trainingMatch() ? 'TARGETS' : bioMatch() ? 'MERCENARIES' : 'BLACK LIST';
  document.querySelector('.room-team-title.room-gr small').textContent = trainingMatch() ? 'PLAYER' : bioMatch() ? 'PLAYER' : 'GLOBAL RISK';
  document.querySelector('.room-versus').textContent = bioMatch() ? '+' : trainingMatch() ? '／' : 'VS';
  document.querySelector('.room-team.room-bl').setAttribute('aria-label', trainingMatch() ? '训练靶' : bioMatch() ? '待命佣兵队员' : '潜伏者电脑队伍');
  document.querySelector('.room-team.room-gr').setAttribute('aria-label', trainingMatch() ? '练习者' : bioMatch() ? '玩家' : '保卫者队伍');
  const radar = document.getElementById("minimap");
  if (radar) radar.dataset.mapLabel = name + " · 战术地图";
  const scoreboardMap = document.querySelector('.sb-sub');
  if (scoreboardMap) scoreboardMap.textContent =
    name.toUpperCase() +
    ` · ${modeLabel}`;
}

document.addEventListener('visibilitychange',()=>{
  if (document.hidden) mapData?.weatherAudio?.(sfx,camera.position,false);
});

function activateMap(id) {
  if (state === "playing" || !mapCatalog[id] || !mapAvailableForMode(id)) return false;
  impactVfx.clear(); editions?.clear(); sfx.cancelFlybys();
  selectedMapId = id;
  if (!bioMatch() && !browseMatch()) lastArenaMapId = id;
  if (mapData && mapData !== mapCatalog[id]) mapData.setActive?.(false);
  mapData = mapCatalog[id];
  impactVfx.transportCombat = id === "transport";
  impactVfx.markLighting = impactVfx.transportCombat ? mapData : null;
  if (id!=='transport') setTransportHandSurfaces(false);
  enemyManager.transportMotion = id === 'transport';
  enemyManager.lightCharacterMaterial = mapData.lightCharacterMaterial;
  mapData.setActive?.(true);
  mapData.setRayReflections?.(rayReflectionEnabled);
  mapData.setRayLighting?.(rayLightingEnabled);
  for (const [key, entry] of Object.entries(mapCatalog))
    for (const visual of entry.visuals || []) visual.visible = key === id;
  renderer.shadowMap.needsUpdate = true;
  scene.background = mapData.background;
  scene.fog = mapData.fog || null;
  const renderLook = mapData.renderLook;
  vmLastProbePosition.set(Infinity,Infinity,Infinity);
  vmLightProbeTime=0;
  vmSunVisibility=1;
  vmAmbientVisibility=1;
  vmSun.color.setHex(0xfff4e0);
  vmSun.intensity=2.6;
  vmRoomLight=vmRoomLightTarget=0;
  vmCargoBounce.setRGB(0,0,0);
  vmCargoBounceTarget.setRGB(0,0,0);
  vmHemi.groundColor.copy(vmGroundColor);
  vmHemi.color.copy(vmSkyColor);
  vmHemi.intensity=1.1;
  vmFill.intensity=.55;
  vmRim.intensity=.7;
  // Fit the cached directional shadow to the hull and both raised crane platforms.
  const shadowCamera = sun.shadow.camera;
  const shipShadows = id === 'transport';
  const closeShadows = shipShadows || id === 'ruins';
  const shadowSize = closeShadows ? Math.min(4096, renderer.capabilities.maxTextureSize) : 2048;
  if (sun.shadow.mapSize.x !== shadowSize) {
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    renderer.shadowMap.needsUpdate = true;
  }
  shadowCamera.left = shipShadows ? -55 : -90;
  shadowCamera.right = shipShadows ? 55 : 90;
  shadowCamera.top = shipShadows ? 49 : 90;
  shadowCamera.bottom = shipShadows ? -28 : -90;
  if (id === 'ruins') Object.assign(shadowCamera, { left:-50, right:50, top:48, bottom:-38 });
  shadowCamera.updateProjectionMatrix();
  sun.shadow.normalBias = closeShadows ? .025 : 0;
  // At this low sun angle a PCF footprint spans several depths on the same plate.
  sun.shadow.bias = shipShadows ? -.0014 : -.0004;
  worldHemi.color.setHex(renderLook?.hemiSky ?? 0xe0dcd2);
  worldHemi.groundColor.setHex(renderLook?.hemiGround ?? 0x726a5a);
  worldHemi.intensity = renderLook?.hemiIntensity ?? (id === 'lingyin' ? 1.22 : 1.25);
  sun.position.set(id === 'lingyin' ? 100 : -34, id === 'lingyin' ? 39 : 78,
    id === 'lingyin' ? 52 : 30);
  sun.color.setHex(id === 'lingyin' ? 0xffd8ae : 0xfff4e0);
  sun.intensity = id === "lingyin" ? 2.45 : id === 'bio' ? 1.5 : id === 'blacktown' ? 1.9 : 3.05;
  renderer.toneMappingExposure = id === "lingyin" ? 1.1 : id === 'bio' ? 1.4 : id === 'blacktown' ? 1.1 : 1.18;
  if (renderLook) {
    sun.position.fromArray(renderLook.sunPosition);
    sun.color.setHex(renderLook.sunColor);
    sun.intensity=renderLook.sunIntensity;
    renderer.toneMappingExposure=renderLook.exposure;
  }
  scene.environment = Object.hasOwn(mapData, 'environment') ? mapData.environment :
    (mapData.background?.isTexture ? mapData.background : mapCatalog.transport?.environment);
  colliders = mapData.colliders;
  playerColliders = colliders.filter(collider => !collider.dynamicCover);
  // Filtering creates a new array, so it cannot use the NPC grid keyed
  // by the original list. Only the fixed temple opts in here.
  if (mapData.source === 'ruins') indexStaticBrushes(playerColliders, mapData.bounds);
  playerSkills.bindColliders(colliders);
  obstacleMeshes = mapData.obstacles;
  obstacleFlat = [];
  for (const o of obstacleMeshes) {
    if (o.isMesh) obstacleFlat.push(o);
    else o.traverse((m) => { if (m.isMesh) obstacleFlat.push(m); });
  }
  solidSurfaces = obstacleFlat;
  if (mapData.wards) obstacleFlat = [...solidSurfaces, mapData.wards.obstacle];
  bounds = mapData.bounds;
  enemyManager.spawnPoints = mapData.spawns?.enemy || null;
  enemyManager.entryPatrols = mapData.entryPatrols || null;
  enemyManager.distributedSpawns = !!mapData.distributedSpawns;
  enemyManager.spawnSafeDistance = mapData.spawnSafeDistance;
  enemyManager.lastSpawnZone = null;
  if (mapData.source && !mapData.navigation)
    mapData.navigation = new GroundNavigation(colliders, bounds,
      { maxHeight: mapData.navigationMaxHeight, step: mapData.navigationStep,
        climb: mapData.stepHeight, linkClimb:mapData.navigationLinkClimb, surfaceAt: mapData.surfaceAt,
        surfacesAt: mapData.surfacesAt, blockerAt: mapData.blockerAt });
  enemyManager.navigation = mapData.navigation || null;
  if (!bioMatch() && id === 'bio' && mapData.navigation) {
    const map = mapData, base = map.navigation;
    enemyManager.navigation = { ...base,
      heightAt(x,z,y) { const h=map.surfaceAt(x,z,y+(map.stepHeight ?? .46)+.035); return Number.isFinite(h) ? h : y; },
      nearest(x,z,y) { const h=map.surfaceAt(x,z,y+(map.stepHeight ?? .46)+.035); return Number.isFinite(h) && Math.abs(h-y)<1 ? 0 : -1; },
      canOccupy(x,z,y) { return !map.canTraverse || map.canTraverse(x,z,y,map.stepHeight ?? .46); },
      canMoveSegment(x0,z0,x1,z1,y,radius,height) { return !map.canMoveSegment || map.canMoveSegment(x0,z0,x1,z1,y,map.stepHeight ?? .46,height,radius,true); },
    };
  }
  if (minimap) {
    minimap.setSourceOverview(mapData.radarOverview || null);
    minimap.setLayout(mapData.topdown, bounds);
  }
  updateMapChoiceUi();
  if (lobby) lobby.refresh();
  return true;
}

function selectMode(id) {
  if (state === 'playing' || mapLoading || !['tdm', 'bio', 'training', 'browse'].includes(id)) return false;
  if (id === 'bio' && !MAP_META.bio) return false;
  if (multiplayer.active()) leaveOnlineRoom(true);
  if (!bioMatch() && !browseMatch()) lastArenaMapId = selectedMapId;
  selectedModeId = id;
  if (id === 'bio') selectedMapId = 'bio';
  else if (id !== 'browse') selectedMapId = lastArenaMapId;
  updateMapChoiceUi();
  buildMenuMatch();
  if (lobby) lobby.refresh();
  return true;
}

// ---------- 大厅数据（喂给 scripts/lobby.js）----------
// 这一节是**唯一**把游戏数据翻译成大厅文案的地方：`lobby.js` 只负责排版、一个数字都不重算，
// 所以「武器库里印着 36、`WEAPON_DEFS` 里改成 40」这类漂移在结构上不可能发生。
//
// 数据是**每次渲染现调**的（不是构造时快照一份）：`BACKPACKS` / `GEAR_SKIN` 会被
// `__tactical.setSkin` 就地改写 —— 快照会让「个人仓库」一直停留在打开页面那一刻。
// （对局中捡到的枪**不进**这张表：它只活一条命、记在 `lifePickup` 里，不是玩家的配装。）
const LOBBY_KIND = { rifle: "步枪", sniper: "狙击枪", pistol: "手枪", melee: "近战", grenade: "投掷物" };

function lobbyArsenalRows() {
  const rows = [];
  for (const id of Object.keys(WEAPON_DEFS)) {
    const def = WEAPON_DEFS[id];
    if (def.slot === 'primary' && !PRIMARY_IDS.includes(id)) continue;
    const st = def.stats || {};
    // 不适用的格子一律写「—」而不是空串：这几列是等宽数字列，留空会让整行的基线跳一格。
    const row = {
      name: def.name,
      kind: LOBBY_KIND[def.type] || def.type,
      dmg: "—", mag: "—", res: "—", reload: "—",
      skins: String(skinsFor(id).length),
    };
    if (def.type === "grenade") {
      // 投掷物没有弹匣与备弹，借用这两列放「携带量」与「引信」。伤害列写各自真正的作用量
      // —— 手雷是伤害、闪光弹是致盲秒数、烟雾弹是烟幕持续，比硬凑一个「伤害 0」有用。
      // 皮肤列写「—」而不是 `skinsFor()` 那个真实的 **0**：投掷物**故意不做皮肤**
      // （三件套纯靠 def.tint 配色区分，见 AGENTS.md），一个 0 读起来像「这一项缺了」，
      // 而「不适用」才是实话。
      row.skins = "—";
      row.mag = st.count + " 枚";
      if (id === "frag") row.dmg = String(st.dmg);
      else if (id === "flash") row.dmg = "致盲 " + st.blind + "s";
      else row.dmg = "烟幕 " + st.life + "s";
      row.reload = "引信 " + st.fuse + "s";
    } else if (def.type === "melee") {
      row.dmg = "轻 " + st.light.dmg + " / 重 " + st.heavy.dmg;
      row.res = st.range + "m";   // 备弹列借来放攻击距离（表头写的是「备弹/射程」）
      row.reload = st.light.interval + "s / " + st.heavy.interval + "s";
    } else {
      row.dmg = String(st.dmg);
      row.mag = String(st.magSize);
      row.res = String(st.reserve);
      row.reload = st.reload.toFixed(2) + "s";
    }
    rows.push(row);
  }
  return rows;
}

function lobbyStorageRows() {
  const card = (slot, gunId, skinId, cur) => {
    const def = WEAPON_DEFS[gunId];
    const skin = findSkin(gunId, skinId);
    return {
      slot,
      gun: (skin && skin.displayName) || (def && def.name) || "—",
      // `skinLabel` 对原厂返回「原厂」、对皮肤返回它的中文名，与右下角 HUD 的
      // `gunDisplayName`（「AK-47-老兵」）是同一份数据的两种排版，不会打架。
      skin: skinLabel(gunId, skinId),
      // 「模型」徽章的判据是 `modelOf` 有没有值，**不是**「skinId ≠ stock」——
      // 原厂也是 stock，但原厂确实有对应的 GLB（见 AGENTS.md「原厂必须留着」）。
      model: !!modelOf(gunId, skinId),
      skined: isSkinned(gunId, skinId),
      cur,
    };
  };
  const rows = BACKPACKS.map((bp, i) => card("背包 " + (i + 1), bp.primary, bp.skin, i === curBp));
  rows.push(card("副武器", BACKPACKS[curBp].secondary,
    BACKPACKS[curBp].secondarySkin || GEAR_SKIN[BACKPACKS[curBp].secondary], false));
  rows.push(card("近战", "knife", BACKPACKS[curBp].meleeSkin, false));
  return rows;
}

function lobbyInventoryData() {
  const describe=(id,skin)=>{
    let image=null;
    try {
      const source=weaponUiPreviewSource(id,skin);
      if(source) image=weaponPreview(renderer,source,
        (source.userData?.previewSource || 'world-model')+':'+id+':'+skin,
        scene.environment,id==='knife');
    } catch { /* Names still allow equipping while models load. */ }
    return {id,skin,name:gunDisplayName(id,skin),image};
  };
  return {
    current:curBp,
    editable:state !== 'playing',
    packs:BACKPACKS.map(b=>({primary:describe(b.primary,b.skin),
      secondary:describe(b.secondary,b.secondarySkin || STOCK),melee:describe('knife',b.meleeSkin)})),
    choices:Object.fromEntries(Object.entries(loadoutChoices).map(([slot,items])=>
      [slot,items.map(({id,skin})=>describe(id,skin))])),
  };
}

function lobbyData() {
  const roomEnemyCount = (browseMatch() || trainingMatch()) ? 0 : bioMatch() ? BIO_NPC_COUNT : enemyTarget;
  const net = onlineMatch() ? multiplayer.players : null;
  return {
    room: net ? {
      enemies: net.filter(p => p.team === 'b').map(p => ({ name: p.name, role: '真人', status: onlineReady ? '已就绪' : '等待' })),
      players: net.filter(p => p.team === 'a').map(p => ({ name: p.name, role: p.id === multiplayer.id && multiplayer.host ? '房主' : '真人', status: onlineReady ? '已就绪' : '等待' })),
    } : {
      enemies: Array.from({ length: roomEnemyCount }, (_, i) => {
        const name = roster[i]?.name || lobbyNpcNames[i] || createNpcNamePool(1)[0];
        const rank = npcRankForDifficulty(difficultyId, name, i);
        return {
          name,
          rank,
          role: rank.name,
          status: state === "playing" ? "对局中" : "准备",
        };
      }),
      players: [{ name: PLAYER_NAME, role: "房主", status: state === "playing" ? "对局中" : "准备" }],
    },
    ticker: browseMatch() ? '自由参观 · 单人 · 不限时' : onlineMatch() ? `公网 1V1 · 房间 ${multiplayer.room} · 运输船 · 服务器统一结算命中与复活` : trainingMatch()
      ? `训练模式 · ${MAP_META[selectedMapId].name} · 按 N 在准心落点放置不死 NPC · 按 B 随时更换背包 · 右侧面板记录伤害`
      : bioMatch()
      ? `经典生化 · 黑色城镇（雨夜） · ${BIO_NPC_COUNT} 名 NPC / ${BIO_INITIAL_ZOMBIES} 名初始幽灵 · 坚守 3 分钟 · 按 Enter 打开战场聊天`
      : "团队竞技 · " + MAP_META[selectedMapId].name + " · 先到 " + TDM_LIMIT + " 击杀获胜 · 回合时限 " +
        Math.round(TDM_TIME / 60) + " 分钟 · 按 Enter 打开战场聊天",
    arsenal: lobbyArsenalRows(),
    storage: lobbyStorageRows(),
    get inventory() { return lobbyInventoryData(); },
  };
}

// ---------- 开镜（栓动狙 + SCAR Light 白虎）----------
// 两把狙击枪：右键 → 一级镜 → 二级镜 → 退镜；白虎是单级 1.35× 反射瞄具。
// 用 scopeStage 记 0/1/2，scoped 只是它的布尔视图，别处照旧读 scoped。
let scopeStage = 0;
function applyScope(stage, audioWeaponId = currentId) {
  const def = WEAPON_DEFS[currentId];
  if (stage > 0 && !(def.stats && def.stats.zoom)) stage = 0;
  if (currentId === 'scar' && stage > 0) stage = 1;
  // 拉栓中不许开镜（AWM 的栓动循环）。退镜（stage 0）永远允许，否则拉栓开始时
  // 那次强制退镜会被自己挡掉 —— 那不是「开镜」而是「离开镜」，两回事。
  if (stage > 0 && WEAPON_STATE && WEAPON_STATE.boltT > 0) stage = 0;
  // 换弹期间不能端起狙击镜；stage 0 仍须放行，让换弹开始时能主动退镜。
  if (stage > 0 && WEAPON_STATE && WEAPON_STATE.reloading) stage = 0;
  // 收/出枪期间不许开镜（CF 同此：出枪没完端不起镜）。退镜（stage 0）永远放行 ——
  // switchWeapon 开头那次强制退镜正是走这条路，被自己挡掉就麻烦了。
  if (stage > 0 && switchBlocking()) stage = 0;
  const previousStage = scopeStage;
  scopeStage = stage;
  scoped = stage > 0;
  const scarReflex = scoped && currentId === 'scar';
  scopeEl.classList.toggle("hidden", !scoped || scarReflex);
  scopeEl.classList.toggle("x2", !scarReflex && stage === 2); // 二级镜：镜筒更窄、分划更密
  // 白虎遮罩的显隐由 animateWeapon 的同一条 0..1 缓动驱动；开镜只负责把元素放进场，
  // 退镜不能立刻 display:none，否则枪在回落、准星层却会先一帧消失。
  if (scarReflex) scarScopeEl.classList.remove("hidden");
  else if (scoped) { scarScopeBlend = 0; scarScopeEl.classList.add("hidden"); }
  syncCrosshairVisibility();
  // 用**屏幕上那把**而不是 cur()：切枪收枪段里开镜（本作已挡住，但 setScoped 还能从别处
  // 进来）时若去改逻辑枪的 visible，会把还没提交的新枪提前点亮。
  const c = vizWeapon();
  if (c) c.group.visible = !scoped || scarReflex;
  // 每一次真正升倍率都响一声，包括一级 → 二级；被拉栓/换弹/切枪挡下的输入没有声音。
  if (stage > previousStage) sfx.scopeIn(audioWeaponId, stage);
  else if (stage === 0 && previousStage > 0) sfx.scopeOut(audioWeaponId);
}
// 兼容既有调用点（换枪 / 复活 / 失焦 / 开火后）——一律按「进一级镜 / 退镜」处理
function setScoped(v) { applyScope(v ? (scopeStage > 0 ? scopeStage : 1) : 0); }
// 白虎只在开/关之间切换；栓动狙仍是退镜 → 一级镜 → 二级镜 → 退镜。
function cycleScope() {
  if (currentId === 'scar') applyScope(scoped ? 0 : 1);
  else applyScope(scoped ? (scopeStage >= 2 ? 0 : 2) : 1);
}

// ---------- 手雷 / 闪光弹 / 烟雾弹 ----------
const grenadePool = [];
const classicNades={};
let grenadeAction=null;
let grenadeReturnId='ak';
function cancelGrenade(){grenadeAction=null;}
function primeGrenade(){
  const c=cur();
  if(grenadeAction||WEAPON_DEFS[currentId].type!=='grenade'||dead||state!=='playing'||switchBlocking()||c.state.throwCd>0)return;
  if(!trainingMatch()&&c.state.count<=0){sfx.empty();return;}
  grenadeAction={id:currentId,t:0,releaseAt:Infinity,thrown:false,pinSound:false};
}
function releaseGrenade(){
  if(grenadeAction&&!Number.isFinite(grenadeAction.releaseAt))grenadeAction.releaseAt=Math.max(GRENADE.prime,grenadeAction.t)+GRENADE.release;
}
function updateGrenadeAction(dt){
  const a=grenadeAction;if(!a)return;
  if(dead||state!=='playing'||chat.isTyping()||currentId!==a.id){cancelGrenade();return;}
  a.t+=dt;
  if(!a.pinSound&&a.t>=.3){sfx.grenadePin();a.pinSound=true;}
  if(!a.thrown&&a.t>=a.releaseAt){
    const g=throwGrenade();if(g)g.firstDelay=Math.max(0,a.releaseAt-(a.t-dt));a.thrown=true;
  }
  if(a.t>=a.releaseAt+GRENADE.recover){
    cancelGrenade();
    const next=owned[grenadeReturnId]&&!emptySlot[WEAPON_DEFS[grenadeReturnId].slot]?grenadeReturnId:(slotWeapon('primary')||slotWeapon('secondary')||'knife');
    switchWeapon(next||'deagle');
  }
}

// Same world geometry blocks both flash exposure and explosive damage.
function grenadeExposure(from,to){
  // Resolve the whole segment before applying the masonry clearance below.
  if(mapData?.wards?.blocks(from,to))return false;
  const d=from.distanceTo(to);if(d<.02)return true;
  raycaster.set(from,new THREE.Vector3().subVectors(to,from).divideScalar(d));raycaster.far=Math.max(0,d-.03);
  return raycaster.intersectObjects(solidSurfaces,false).length===0;
}
const smokes = [];
const SMOKE_PUFFS = 28;
const smokePool = [];

function smokeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(236,238,240,0.9)");
  g.addColorStop(0.45, "rgba(214,218,222,0.55)");
  g.addColorStop(1, "rgba(200,205,210,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const smokeTex = smokeTexture();

function acquirePuff() {
  let s = smokePool.pop();
  if (!s) {
    s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: smokeTex,
      transparent: true,
      depthWrite: false,   // 但要 depthTest，让集装箱能自然切开烟团
      depthTest: true,
      opacity: 0,
      blending: THREE.NormalBlending, // 烟是减光的，不能用 Additive
    }));
    s.renderOrder = 10;
    s.userData = {};
    scene.add(s);
  }
  s.visible = true;
  return s;
}

function spawnSmoke(p, radius, life) {
  const cloud = { pos: p.clone(), radius: 0.4, target: radius, t: 0, life, sprites: [] };
  for (let i = 0; i < SMOKE_PUFFS; i++) {
    const s = acquirePuff();
    s.userData.off = new THREE.Vector3(
      (Math.random() - 0.5) * 1.4,
      Math.random() * 0.7,
      (Math.random() - 0.5) * 1.4
    );
    s.userData.seed = Math.random() * 10;
    s.userData.baseScale = 1.5 + Math.random() * 1.5;
    cloud.sprites.push(s);
  }
  smokes.push(cloud);
}

function updateSmokes(dt) {
  for (let i = smokes.length - 1; i >= 0; i--) {
    const c = smokes[i];
    c.t += dt;
    // 0.4s 淡入 → 2.5s 膨胀到目标半径 → 最后 2.5s 淡出
    const grow = Math.min(1, Math.max(0, (c.t - 0.1) / 2.5));
    c.radius = c.target * (0.35 + 0.65 * grow);
    const a = Math.min(Math.min(1, c.t / 0.4), Math.min(1, Math.max(0, (c.life - c.t) / 2.5)));
    for (const s of c.sprites) {
      const off = s.userData.off;
      s.position.set(
        c.pos.x + off.x * c.radius,
        c.pos.y + 0.9 + off.y * c.radius * 0.8 + Math.sin(c.t * 0.7 + s.userData.seed) * 0.12,
        c.pos.z + off.z * c.radius
      );
      const sc = s.userData.baseScale * (0.45 + (c.radius / c.target) * 0.85);
      s.scale.set(sc, sc, 1);
      s.material.opacity = 0.48 * a;
    }
    if (c.t >= c.life) {
      for (const s of c.sprites) { s.visible = false; smokePool.push(s); }
      smokes.splice(i, 1);
    }
  }
}

// 线段-球相交：射线被烟团挡住就返回 true。每帧最多 8 敌人 × 3 团，成本可忽略
const _seg = new THREE.Vector3();
const _mz = new THREE.Vector3();   // 敌人枪口（_seg 被 smokeBlocks 占用，别混用）
const _whiz = new THREE.Vector3(); // 打偏的弹道掠耳点（enemiesShoot 专用）
const _enemyShotDir = new THREE.Vector3();
const _enemyTraceEnd = new THREE.Vector3();
const _playerTraceStart = new THREE.Vector3();
const _playerTraceEnd = new THREE.Vector3();
const _playerMuzzleCamera = new THREE.Vector3();
const _playerTraceLaunchDir = new THREE.Vector3();
const _playerShotEuler = new THREE.Euler(0,0,0,'YXZ');
let playerMuzzleKey = null;
function cachePlayerMuzzle(point,key){
  if(!key)return;
  _playerMuzzleCamera.copy(point);playerMuzzleKey=key;
}
function smokeBlocks(ax, ay, az, bx, by, bz) {
  if (!smokes.length) return false;
  _seg.set(bx - ax, by - ay, bz - az);
  const a = _seg.lengthSq();
  if (a < 1e-6) return false;
  for (const c of smokes) {
    if (c.radius < 0.6) continue;
    const cx = c.pos.x - ax, cy = c.pos.y + 0.9 - ay, cz = c.pos.z - az;
    let t = (cx * _seg.x + cy * _seg.y + cz * _seg.z) / a;
    t = Math.max(0, Math.min(1, t));
    const px = _seg.x * t - cx, py = _seg.y * t - cy, pz = _seg.z * t - cz;
    if (px * px + py * py + pz * pz < c.radius * c.radius) return true;
  }
  return false;
}

function applyFlashEffect(intensity,duration) {
  flashIntensity = Math.max(flashIntensity, Math.min(1, intensity));
  flashDur = duration??(2.2 + 3.4 * flashIntensity);
  flashT = 0;
}

function updateFlash(dt) {
  if (flashIntensity <= 0) return;
  flashT += dt;
  const p = flashT / flashDur;
  if (p >= 1) {
    flashIntensity = 0;
    flashOverlay.style.opacity = "0";
    return;
  }
  // 前段死白 + 长尾，才是 CF 那种「糊了半天」的观感
  const vis = p < 0.12 ? 1 : Math.pow(1 - (p - 0.12) / 0.88, 2.2);
  flashOverlay.style.opacity = (vis * flashIntensity).toFixed(3);
}

function clearFlash() {
  flashIntensity = 0;
  flashT = 0;
  flashOverlay.style.opacity = "0";
  sfx.muffle(0.01, 20000);
}

function detonateFlash(p) {
  let exposureDuration=0;
  const eye = new THREE.Vector3(player.pos.x, player.pos.y + player.eyeH, player.pos.z);
  const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
  const dist = Math.hypot(dx, dy, dz);
  const R = WEAPON_DEFS.flash.stats.radius;
  if (dist < R && dist > 1e-3) {
    // 隔着集装箱不该被闪到
    const dir = new THREE.Vector3(dx, dy, dz).divideScalar(dist);
    raycaster.set(eye, dir);
    raycaster.far = dist;
    if (raycaster.intersectObjects(obstacleFlat, false).length === 0) {
      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.yaw, 0, "YXZ"));
      const facing = Math.max(0, (dx * fwd.x + dy * fwd.y + dz * fwd.z) / dist);
      const intensity = Math.max(0, 1 - dist / R) * (0.35 + 0.65 * facing);
      if (intensity > 0.05) {
        exposureDuration=WEAPON_DEFS.flash.stats.blind*(1-dist/R)*(.12+.88*facing);
        applyFlashEffect(intensity,exposureDuration);
      }
    }
  }
  // 敌人也会被闪瞎
  for(const e of enemyManager.enemies){
    if(e.dead)continue;
    const eye=e.group.position.clone().add(new THREE.Vector3(0,1.55,0)),dist=eye.distanceTo(p);
    if(dist<R&&grenadeExposure(p,eye))e.blind(WEAPON_DEFS.flash.stats.blind*(1-dist/R)+.35);
  }
  mapData?.deckImpulse?.(p,6,.68,time);
  sfx.flashbang(exposureDuration,p);
  emit(p, 0xffffff, true);
}

function updateGrenades(dt) {
  for (let i = grenadePool.length - 1; i >= 0; i--) {
    const g = grenadePool[i];
    advanceGrenade(g,Math.max(0,dt-(g.firstDelay||0)),colliders,(p,speed)=>sfx.grenadeBounce(p,speed),mapData?.floorY??0,mapData?.wards);g.firstDelay=0;
    grenadeVfx.sample(g);
    if (g.t < g.fuse) continue;

    const p = g.mesh.position.clone();
    // Keep the actual detonation height, including airbursts and box tops.

    if (g.kind === "frag") {
      mapData?.deckImpulse?.(p,11,1.35,time);
      mapData?.siteEvents?.blast(p,time);
      grenadeVfx.explode(p);
      spawnImpact(p, false);
      emit(new THREE.Vector3(p.x, p.y + 0.3, p.z), 0xffaa44, true);
      emit(new THREE.Vector3(p.x, p.y + 0.8, p.z), 0x766451, true);
      sfx.explosion(p);
      const eff = WEAPON_DEFS.frag.stats;
      mapData?.wards?.blast(p,eff.radius,solidSurfaces);
      for (const e of bioMatch() ? (bioMode?.zombies || []) : enemyManager.enemies) {
        if (e.dead) continue;
        const target=e.group.position.clone().add(new THREE.Vector3(0,.9,0));
        const dist = target.distanceTo(p);
        if (dist < eff.radius && grenadeExposure(p,target)) {
          const dmg = Math.round(eff.dmg * (1 - dist / eff.radius));
          // 挨了打也是暴露：小地图上无视视野锥与掩体、1.5s 内亮一个红点（同开火那条）。
          e.combatAt = time;
          if (damageEnemyByPlayer(e, dmg, false, { x: target.x - p.x, z: target.z - p.z }))
            onEnemyDeath(e, false, "手雷", false, { grenade: true });
        }
      }
      const playerTarget=player.pos.clone().add(new THREE.Vector3(0,.9,0));
      const pdist = playerTarget.distanceTo(p);
      if (pdist < eff.radius * 0.75 && grenadeExposure(p,playerTarget)) {
        const coverScale = playerSkills.explosiveScale(p, playerTarget);
        damagePlayer(Math.round(eff.dmg * 0.35 * (1 - pdist / eff.radius) * coverScale), false);
      }
    } else if (g.kind === "flash") {
      detonateFlash(p);
    } else {
      spawnSmoke(p, WEAPON_DEFS.smoke.stats.radius, WEAPON_DEFS.smoke.stats.life);
      sfx.smokeHiss(p.x, p.y, p.z);
    }

    grenadeVfx.finish(g);
    scene.remove(g.mesh);
    // Projectile clones share cached weapon geometry/materials; do not dispose them.
    grenadePool.splice(i, 1);
  }
}

function throwGrenade() {
  const def = WEAPON_DEFS[currentId];
  const st = def.stats;
  if (state !== "playing" || dead || switchBlocking() || cur().state.throwCd > 0) return;
  if (!trainingMatch() && cur().state.count <= 0) { sfx.empty(); return; }
  // 自由训练只保留投掷冷却与完整动作，不消耗手雷、闪光弹或烟雾弹。
  if (!trainingMatch()) cur().state.count--;
  actedThisLife = true; // 本回合已行动 → 锁定背包切换（CF 规则）
  cur().state.throwCd = st.throwCooldown;
  sfx.throwGrenade();
  // 「Fire in the hole!」——**就在出手这一帧喊**（用户指定的时机）。这一行在这里是刻意的：
  // 本函数只在实体真正建出来那一帧被 `updateGrenadeAction()` 调到（判据是 `a.t >= a.releaseAt`），
  // 所以它天然就是「丢出时」；而拉环那一声在更早的 `grenadePin()`（`a.t >= .3`），**不是这里**。
  //
  // **只有手雷喊**（用户 2026-10-10 定；这句台词本来也只是手雷的喊话）。判据取 `def.nade`
  // 而不是 `currentId`：它就是下面 `grenadePool.push({ kind: def.nade })` 灌进去的那个字段，
  // 也正是 `updateGrenades()` 里 `g.kind === "frag"` 用来分流爆炸的**同一个依据** ——
  // 于是「喊」与「炸」不可能分叉（不会出现喊了手雷台词、炸出来的却是闪光）。
  //
  // 闪光 / 烟雾**故意留空**：这一条是给用户之后各自补素材的挂点，要加就照着上面那句再写一行
  // `if (def.nade === "flash") sfx.xxx();`，**不必动投掷状态机**。`sfx.throwGrenade()` 只保留
  // 调用边界，不再借用近战的合成挥风声。
  if (def.nade === "frag") sfx.fireInTheHole();
  triggerKick(currentId); // 甩手投掷的后坐视感

  const origin = new THREE.Vector3();
  camera.getWorldPosition(origin);
  origin.y -= 0.15;
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(
    new THREE.Euler(player.pitch + recoilPitch, player.yaw + recoilYaw, 0, "YXZ")
  );
  const mesh=classicNades[currentId]?classicNades[currentId].projectile():cur().gun.clone(true);
  mesh.visible=true;
  // Launch from the hand side, but sweep the offset so a close wall cannot
  // spawn the projectile behind cover.
  const offset=new THREE.Vector3(.16,-.13,-.24).applyEuler(camera.rotation);
  const proposed=origin.clone().add(offset),blocked=sweepGrenade(origin,proposed,colliders,GRENADE.radius,mapData?.floorY??0,mapData?.wards);
  if(blocked)origin.lerp(proposed,Math.max(0,blocked.t-.02));else origin.copy(proposed);
  mesh.position.copy(origin);
  mesh.rotation.set(0,player.yaw,0);
  scene.add(mesh);
  grenadePool.push({
    mesh, kind: def.nade, t: 0,
    vel: dir.multiplyScalar(GRENADE.speed).add(new THREE.Vector3(0,GRENADE.lift,0)).addScaledVector(player.vel,.55),
    fuse: st.fuse,
  });
  grenadeVfx.track(grenadePool[grenadePool.length-1]);
  updateAmmoHud();
  return grenadePool[grenadePool.length-1];
}

// ---------- 近战：前摇 → 有效刀刃窗口 → 收刀 ----------
const AXE_CLIP_BY_ATTACK = Object.freeze({ light: "combo_1", thrust: "combo_2", heavy: "bigshot" });
const KUKRI_CLIP_BY_ATTACK = Object.freeze({ light: "midslash1", thrust: "midslash2", heavy: "stab" });
const KUKRI_MELEE = Object.freeze({
  range: KNIFE.range,
  light: Object.freeze({ ...KNIFE.light, interval: 74/150, hitStart: (74/150)*.275, hitEnd: (74/150)*.50 }),
  thrust: Object.freeze({ ...KNIFE.thrust, interval: 74/150, hitStart: (74/150)*.30, hitEnd: (74/150)*.46 }),
  heavy: Object.freeze({ ...KNIFE.heavy, interval: 162/300, hitStart: (162/300)*.38, hitEnd: (162/300)*.48 }),
});
const KUKRI_ACTION_SOUND_AT = .01;
function kukriSpeedFor(kind) {
  return kukriAttackSpeedLive[kind === "heavy" ? "heavy" : "light"];
}
function scaledKukriMode(kind) {
  const source = KUKRI_MELEE[kind], speed = kukriSpeedFor(kind);
  const heavy = kind === "heavy";
  const interval = source.interval / speed;
  const scaledHitStart = source.hitStart / speed;
  const hitDuration = (source.hitEnd - source.hitStart) / speed;
  const hitStart = heavy ? Math.min(kukriTimingLive.heavyHitAt, interval - hitDuration) : scaledHitStart;
  return { ...source,
    dmg: kukriCombatLive[heavy ? "heavyDmg" : "lightDmg"],
    head: kukriCombatLive[heavy ? "heavyHead" : "lightHead"],
    backstab: kukriCombatLive[heavy ? "heavyBack" : "lightBack"],
    arc: THREE.MathUtils.degToRad(kukriCombatLive[heavy ? "heavyAngle" : "lightAngle"]) / 2,
    interval,
    hitStart, hitEnd: hitStart + hitDuration };
}
function drawKukriHitPreview(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
  const { ox, oy, pixelsPerMeter } = kukriTargetCanvasMetrics(canvas);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#061019"; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#355466"; ctx.lineWidth = 2;
  ctx.fillStyle = "#83a9bc"; ctx.font = "20px system-ui"; ctx.textAlign = "left";
  for (let meters = .5; meters <= 3; meters += .5) {
    ctx.beginPath(); ctx.arc(ox, oy, meters * pixelsPerMeter, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.fillText(`${meters.toFixed(1)}m`, ox + 8, oy - meters * pixelsPerMeter + 18);
  }
  const sector = (range, angle, fill, stroke) => {
    const half = THREE.MathUtils.degToRad(angle) / 2, radius = range * pixelsPerMeter;
    ctx.beginPath(); ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, radius, -Math.PI / 2 - half, -Math.PI / 2 + half);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 4; ctx.stroke();
  };
  sector(kukriCombatLive.range, kukriCombatLive.lightAngle, "#45dfff32", "#45dfff");
  sector(kukriCombatLive.range, kukriCombatLive.heavyAngle, "#ffad4538", "#ffad45");
  ctx.fillStyle = "#eaf8ff"; ctx.beginPath(); ctx.arc(ox, oy, 9, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = "center"; ctx.font = "bold 22px system-ui";
  ctx.fillStyle = "#45dfff"; ctx.fillText(`轻击 ${kukriCombatLive.lightAngle.toFixed(0)}°`, ox - 115, 27);
  ctx.fillStyle = "#ffad45"; ctx.fillText(`重击 ${kukriCombatLive.heavyAngle.toFixed(0)}°`, ox + 115, 27);
  kukriTargetsLive.forEach((target, index) => {
    const point = kukriTargetCanvasPoint(canvas, target), hit = kukriTrainingTargets[index]?.userData.hitUntil > time;
    ctx.beginPath(); ctx.arc(point.x, point.y, 17, 0, Math.PI * 2);
    ctx.fillStyle = hit ? "#ff4455" : `#${KUKRI_TARGET_COLORS[index].toString(16).padStart(6, "0")}`;
    ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#07111b"; ctx.font = "bold 20px system-ui"; ctx.textAlign = "center";
    ctx.fillText(String.fromCharCode(65 + index), point.x, point.y + 7);
  });
}
function kukriTargetCanvasMetrics(canvas) {
  return { ox: canvas.width / 2, oy: canvas.height - 30, pixelsPerMeter: (canvas.height - 58) / 3 };
}
function kukriTargetCanvasPoint(canvas, target) {
  const { ox, oy, pixelsPerMeter } = kukriTargetCanvasMetrics(canvas);
  const angle = THREE.MathUtils.degToRad(target.angle), radius = target.distance * pixelsPerMeter;
  return { x: ox + Math.sin(angle) * radius, y: oy - Math.cos(angle) * radius };
}
function ensureKukriTrainingTargets() {
  if (kukriTrainingTargets.length || !VIEWMODEL_TUNER_ACTIVE) return;
  for (let index = 0; index < kukriTargetsLive.length; index++) {
    const group = new THREE.Group(), materials = [];
    const material = (color, opacity = .42) => {
      const created = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity, depthWrite: false });
      materials.push(created); return created;
    };
    const baseColor = KUKRI_TARGET_COLORS[index];
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, .06, 20), material(0x26343d, .7));
    base.position.y = .04;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.08, .05), material(0x7f929d, .65));
    pole.position.y = .57;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(.36, .52, .07), material(baseColor));
    torso.position.y = 1.36;
    const head = new THREE.Mesh(new THREE.SphereGeometry(.14, 18, 12), material(baseColor));
    head.position.y = 1.75;
    for (const mesh of [base, pole, torso, head]) {
      mesh.userData.trainingTarget = index;
      group.add(mesh); kukriTrainingTargetMeshes.push(mesh);
    }
    group.userData.materials = materials;
    group.userData.hitUntil = -Infinity;
    group.userData.baseColor = baseColor;
    scene.add(group); kukriTrainingTargets.push(group);
  }
}
function updateKukriTrainingTargets() {
  ensureKukriTrainingTargets();
  const visible = VIEWMODEL_TUNER_ACTIVE && viewmodelTunerItem === "kukri" && state === "playing";
  kukriTrainingTargets.forEach((group, index) => {
    group.visible = visible;
    if (!visible) return;
    const target = kukriTargetsLive[index];
    const yaw = player.yaw - THREE.MathUtils.degToRad(target.angle);
    const x = player.pos.x - Math.sin(yaw) * target.distance;
    const z = player.pos.z - Math.cos(yaw) * target.distance;
    group.position.set(x, supportAt(x, z, player.pos.y), z);
    group.rotation.y = player.yaw;
    const hit = group.userData.hitUntil > time;
    group.userData.materials.forEach((material, materialIndex) => {
      material.color.setHex(hit ? 0xff4455 : materialIndex < 2 ? (materialIndex ? 0x7f929d : 0x26343d) : group.userData.baseColor);
    });
  });
  if (visible) drawKukriHitPreview(kukriHitPreviewCanvas);
}
function previewKukriTargetHits(kind, mode) {
  updateKukriTrainingTargets();
  scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  const origin = camera.getWorldPosition(new THREE.Vector3()), hits = new Set();
  const targetsAndWalls = [...kukriTrainingTargetMeshes, ...obstacleFlat];
  const steps = 48;
  for (let index = 0; index <= steps; index++) {
    const u = index / steps;
    const yaw = player.yaw + mode.arc * mode.sweepSign * (1 - 2 * u);
    const pitch = player.pitch + mode.pitchArc * (1 - 2 * u);
    const direction = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(pitch, yaw, 0, "YXZ"));
    raycaster.set(origin, direction); raycaster.far = kukriCombatLive.range;
    const hit = raycaster.intersectObjects(targetsAndWalls, false)[0];
    if (Number.isInteger(hit?.object?.userData?.trainingTarget)) hits.add(hit.object.userData.trainingTarget);
  }
  kukriTrainingTargets.forEach((target, index) => { target.userData.hitUntil = hits.has(index) ? time + .8 : -Infinity; });
  if (kukriTargetSummary) kukriTargetSummary.textContent = hits.size
    ? `${kind === "heavy" ? "重击" : "轻击"}命中：${[...hits].map((index) => `训练靶 ${String.fromCharCode(65 + index)}`).join("、")}`
    : `${kind === "heavy" ? "重击" : "轻击"}未命中任何训练靶`;
  drawKukriHitPreview(kukriHitPreviewCanvas);
  return hits.size > 0;
}
function kukriAttackTiming() {
  const light = scaledKukriMode("light"), heavy = scaledKukriMode("heavy");
  return { lightDuration: light.interval, heavyDuration: heavy.interval,
    heavySlashAt: KUKRI_ACTION_SOUND_AT / kukriSpeedFor("heavy"), heavyStabAt: heavy.hitStart };
}
const AXE_EVENT_BY_ATTACK = Object.freeze({
  light: "SND/AXE/AXE_KNIFE_ATTACK_1.WAV",
  thrust: "SND/AXE/AXE_KNIFE_ATTACK_2.WAV",
  heavy: "SND/AXE/AXE_KNIFE_ATTACK_3.WAV",
});
function axeAttackSoundAt(kind, mode) {
  if(activeSkinId("knife")==="dragon")return KUKRI_ACTION_SOUND_AT/kukriSpeedFor(kind);
  const clip = AXE_CLIP_BY_ATTACK[kind];
  const sourceAt = axeView?.eventTime(clip, AXE_EVENT_BY_ATTACK[kind]);
  const sourceDuration = axeView?.duration(clip);
  return Number.isFinite(sourceAt) && sourceDuration > 0
    ? sourceAt / sourceDuration * mode.interval : mode.hitStart * .65;
}
function meleeMode(kind){return activeSkinId("knife")==="dragon"?scaledKukriMode(kind):KNIFE[kind];}
let kukriPreviewLightAlt = false;
function previewKukriAttack(requestedKind) {
  if (viewmodelTunerItem !== "kukri") return;
  cancelMelee();
  const kind = requestedKind === "heavy" ? "heavy" : (kukriPreviewLightAlt ? "thrust" : "light");
  if (requestedKind !== "heavy") kukriPreviewLightAlt = !kukriPreviewLightAlt;
  meleeState={kind,t:0,hit:false,damageResolved:false,sounded:false,heavyStabSounded:false,previewOnly:true,previewTargetChecked:false,
    sourceClip:kind==="heavy"?"stab_miss":null};
}
function cancelMelee() {
  meleeState=null;meleeHold=null;ironbeastMeleeState=null;
  knifeHeavyHeld=false;knifeChain=0;knifeLastSwingAt=-Infinity;
}
function meleeAttack(heavy=false) {
  if (currentId!=="knife" || state!=="playing" || dead || switchBlocking() || meleeState || cur().state.cooldown>0) return;
  if (!heavy && time-knifeLastSwingAt>.9) knifeChain=0;
  const kind=heavy?'heavy':knifeChain%2?'thrust':'light';
  const mode=meleeMode(kind);
  meleeState={kind,t:0,hit:false,damageResolved:false,sounded:false,heavyStabSounded:false,
    sourceClip:activeSkinId("knife")==="dragon"&&kind==="heavy"?"stab_miss":null};
  knifeChain=heavy?0:knifeChain+1;
  knifeLastSwingAt=heavy?-Infinity:time;
  cur().state.cooldown=mode.interval;
  actedThisLife=true;
}
function updateMelee(dt) {
  if(!meleeState)return;
  if(currentId!=="knife"||dead||state!=="playing"||switchBlocking()){cancelMelee();cancelGrenade();return;}
  const a=meleeState,mode=meleeMode(a.kind),before=a.t;a.t+=dt;
  const meleeSkin=activeSkinId("knife"),dragonHeavy=meleeSkin==="dragon"&&a.kind==="heavy";
  if(!a.sounded&&a.t>=axeAttackSoundAt(a.kind,mode)){
    sfx.melee(a.kind,meleeSkin,dragonHeavy?"windup":"swing");a.sounded=true;
  }
  if(dragonHeavy&&!a.heavyStabSounded&&a.t>=mode.hitStart){
    sfx.melee(a.kind,meleeSkin,"strike");a.heavyStabSounded=true;
  }
  if(a.previewOnly&&!a.previewTargetChecked&&a.t>=mode.hitStart){
    if(previewKukriTargetHits(a.kind,mode)&&dragonHeavy)a.sourceClip="stab";
    a.previewTargetChecked=true;
  }
  if(!a.previewOnly&&!a.damageResolved&&a.t>=mode.hitStart&&before<=mode.hitEnd)resolveMeleeSweep(a,mode,meleeSkin);
  if(a.t>=mode.interval)meleeState=null;
}

// 近战扇形先用 O(敌人数) 的平面数学判定做 broad phase，再只对候选敌人各发一条
// 精确命中射线和一条墙体遮挡射线。旧版在伤害节点同一帧发 65 条射线，每条都遍历
// 全部人物网格与地图障碍，屠龙 105° 重击因此会产生明显主线程尖峰。
const MELEE_TARGET_RADIUS=.45;
function meleeCandidateRay(origin,target,playerYaw,playerPitch,mode,range) {
  const dx=target.x-origin.x,dz=target.z-origin.z;
  const distance=Math.hypot(dx,dz);
  if(distance-MELEE_TARGET_RADIUS>range)return null;
  const targetYaw=Math.atan2(-dx,-dz);
  const delta=Math.atan2(Math.sin(targetYaw-playerYaw),Math.cos(targetYaw-playerYaw));
  const angularRadius=Math.asin(Math.min(1,MELEE_TARGET_RADIUS/Math.max(distance,MELEE_TARGET_RADIUS)));
  if(Math.abs(delta)>mode.arc+angularRadius)return null;
  // 圆柱中心略在扇形边缘外时，刀刃仍可能擦到人物外沿；用边界射线复核，而不是
  // 直接把整个人判进来。sweepSign 只改变动作扫动方向，不改变最终扇形范围。
  const rayDelta=Math.max(-mode.arc,Math.min(mode.arc,delta));
  const signedArc=mode.arc*mode.sweepSign;
  const u=Math.abs(signedArc)>1e-6?(1-rayDelta/signedArc)/2:.5;
  return {yaw:playerYaw+rayDelta,pitch:playerPitch+mode.pitchArc*(1-2*u)};
}
function meleeHitIsVisible(enemyHit,wallHit) {
  if(wallHit?.wardId)return !!enemyHit&&enemyHit.distance<wallHit.distance;
  return !!enemyHit&&(!wallHit||enemyHit.distance<=wallHit.distance+1e-4);
}
function meleeWallImpact(origin,mode,range) {
  let nearest=null;
  const samples=6;
  for(let i=0;i<=samples;i++) {
    const u=i/samples;
    const yaw=player.yaw+mode.arc*mode.sweepSign*(1-2*u);
    const pitch=player.pitch+mode.pitchArc*(1-2*u);
    const direction=new THREE.Vector3(0,0,-1).applyEuler(new THREE.Euler(pitch,yaw,0,"YXZ"));
    raycaster.set(origin,direction);raycaster.far=range;
    const hit=raycaster.intersectObjects(obstacleFlat,false)[0];
    if(hit&&(!nearest||hit.distance<nearest.hit.distance))nearest={hit,direction};
  }
  return nearest;
}
function resolveMeleeSweep(action,mode,meleeSkin) {
  // 只更新相机和少数近身候选人的矩阵，不能为一次挥刀强制遍历整张 scene graph。
  camera.updateWorldMatrix(true,false);
  const origin=camera.getWorldPosition(new THREE.Vector3());
  const range=meleeSkin==="dragon"?kukriCombatLive.range:KNIFE.range;
  const enemies=bioMatch()?(bioMode?.zombies||[]):enemyManager.enemies;
  let enemyHitCount=0;
  let wallImpact=null;
  for(const enemy of enemies) {
    if(enemy.dead)continue;
    const sample=meleeCandidateRay(origin,enemy.group.position,player.yaw,player.pitch,mode,range);
    if(!sample)continue;
    enemy.group.updateWorldMatrix(true,true);
    const direction=new THREE.Vector3(0,0,-1)
      .applyEuler(new THREE.Euler(sample.pitch,sample.yaw,0,"YXZ"));
    raycaster.set(origin,direction);raycaster.far=range;
    // 只射当前候选人的 meshes：人物不会替同一直线上的下一名敌人挡刀。
    const enemyHit=raycaster.intersectObjects(enemy.meshes,false)[0];
    if(!enemyHit)continue;
    const wallHit=raycaster.intersectObjects(obstacleFlat,false)[0];
    if(!meleeHitIsVisible(enemyHit,wallHit)) {
      if(wallHit&&(!wallImpact||wallHit.distance<wallImpact.hit.distance))wallImpact={hit:wallHit,direction};
      continue;
    }
    resolveKnifeHit(enemyHit,direction,mode);
    enemyHitCount++;
  }
  // 没有候选敌人时仍保留墙面火花/源命中声，但只用 7 条稀疏射线，不再做 65 次全场扫描。
  if(enemyHitCount===0&&!wallImpact)wallImpact=meleeWallImpact(origin,mode,range);
  if(enemyHitCount===0&&wallImpact)resolveKnifeHit(wallImpact.hit,wallImpact.direction,mode);
  action.hit=enemyHitCount>0||!!wallImpact;
  action.damageResolved=true;
  if(enemyHitCount>0&&meleeSkin==="dragon"&&action.kind==="heavy")action.sourceClip="stab";
}
function resolveKnifeHit(h,dir,mode) {
  if(h.wardId){mapData.wards.impact(h,'melee');return;}
  const enemy=h.object.userData.enemy;
  const meleeSkin=activeSkinId("knife"),silentEnemyImpact=meleeSkin==="dragon";
  if(enemy&&!enemy.dead) {
    const head=isHeadshotIntersection(h);
    const ef=new THREE.Vector3(Math.sin(enemy.group.rotation.y),0,Math.cos(enemy.group.rotation.y));
    const backstab=ef.dot(dir)>.5,golden=head&&enemy.health>=enemy.maxHealth;
    const dmg=head?mode.head:backstab?mode.backstab:mode.dmg;
    enemy.combatAt=time;spawnBlood(h.point,dir);
    flashCrosshairHit();
    if(head&&!silentEnemyImpact)sfx.headshot();
    if(damageEnemyByPlayer(enemy,dmg,head,dir)){
      if(head)spawnHeadshotBurst(h.point,dir);
      onEnemyDeath(enemy,head,gunDisplayName("knife"),golden,{sourceId:'knife',sourceSkin:meleeSkin});
    }
    else {addHitMark(head?"head":"hit",{golden});if(!head&&!silentEnemyImpact)sfx.hit();enemy.setFlash();}
    if(!silentEnemyImpact)sfx.impact(h.point,"knife_flesh",meleeSkin);
  } else if(!enemy){impactVfx.surface(h,false,dir);sfx.impact(h.point,"knife_wall",activeSkinId("knife"));}
}

// 炫金雷神源 MDL 的第七段动作名就是 `knife-attack`，并带自己的 5004 音效事件。
// 这里只给这款皮肤接右键近战；普通 M4A1-C 仍没有右键枪托。动作本身驱动完整枪和双手，
// 因此不能再叠程序化摆动。命中采用与斧头相同的“人物与最近障碍一起射线排序”规则：
// 墙在前就只打墙，不会隔墙伤人。
function ironbeastMeleeAttack() {
  const interruptingReload = !!WEAPON_STATE.reloading;
  if (currentId!=="m4" || activeSkinId("m4")!=="ironbeastgold" || state!=="playing" || dead ||
      switchBlocking() || ironbeastMeleeState || WEAPON_STATE.boltT>0 ||
      (!interruptingReload && WEAPON_STATE.cooldown>0)) return false;
  // 枪托优先于换弹：动作开始前取消换弹，未完成的弹匣不补入，后续换弹声也立即停止。
  if (interruptingReload) cancelWeaponReload(WEAPON_STATE);
  ironbeastMeleeState={t:0,hit:false};
  WEAPON_STATE.cooldown=IRONBEAST_MELEE.duration;
  ironbeastFireT=Infinity;
  actedThisLife=true;
  const eventAt=ironbeastView?.eventTime('knife-attack','weapons/m4a1-s-beast_knifeattack.wav');
  sfx.ironbeastMelee(Number.isFinite(eventAt)?eventAt:1/500);
  return true;
}
function updateIronbeastMelee(dt) {
  const action=ironbeastMeleeState;
  if(!action)return;
  if(currentId!=="m4"||activeSkinId("m4")!=="ironbeastgold"||dead||state!=="playing") {
    ironbeastMeleeState=null;
    return;
  }
  const before=action.t;
  action.t=Math.min(IRONBEAST_MELEE.duration,action.t+dt);
  if(!action.hit&&action.t>=IRONBEAST_MELEE.hitStart&&before<=IRONBEAST_MELEE.hitEnd) {
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    const origin=camera.getWorldPosition(new THREE.Vector3());
    const dir=new THREE.Vector3(0,0,-1).applyEuler(
      new THREE.Euler(player.pitch+recoilPitch,player.yaw+recoilYaw,0,"YXZ"));
    raycaster.set(origin,dir);raycaster.far=IRONBEAST_MELEE.range;
    const h=raycaster.intersectObjects(flatTargets(),false)[0];
    if(h) {
      action.hit=true;
      const enemy=h.object.userData.enemy;
      if(enemy&&!enemy.dead) {
        const head=isHeadshotIntersection(h);
        const golden=head&&enemy.health>=enemy.maxHealth;
        enemy.combatAt=time;spawnBlood(h.point,dir);flashCrosshairHit();
        if(head)sfx.headshot();
        if(damageEnemyByPlayer(enemy,head?IRONBEAST_MELEE.head:IRONBEAST_MELEE.dmg,head,dir)) {
          if(head)spawnHeadshotBurst(h.point,dir);
          onEnemyDeath(enemy,head,"炫金雷神",golden);
        } else {
          addHitMark(head?"head":"hit",{golden});
          if(!head)sfx.hit();
          enemy.setFlash();
        }
        sfx.impact(h.point,"knife_flesh");
      } else if(!enemy) {
        if(h.wardId)mapData.wards.impact(h,'melee');
        else {impactVfx.surface(h,false,dir);sfx.impact(h.point,"knife_wall");}
      }
    }
  }
  if(action.t>=IRONBEAST_MELEE.duration)ironbeastMeleeState=null;
}

// ---------- 射击 ----------
// 敌人(存活) + 障碍拍平成纯 Mesh 列表做非递归 intersectObjects。
// 尸体不进这个列表，所以既挡不了子弹也不挡视线；血条已移除，也无需担心 Sprite 递归。
function flatTargets() {
  const meshes = [];
  for (const e of bioMatch() ? (bioMode?.zombies || []) : enemyManager.enemies) {
    if (e.dead) continue;
    for (const m of e.meshes) meshes.push(m);
  }
  if (onlineMatch() && onlinePeer && !onlinePeer.dead)
    for (const m of onlinePeer.meshes) meshes.push(m);
  for (const m of obstacleFlat) meshes.push(m);
  return meshes;
}

// Raycaster 会为同一名敌人的多个蒙皮网格、以及同一封闭木箱的进/出面分别返回交点。
// 所有主/副武器都能继续穿过标成 wood 的箱面；同一木箱的入口只衰减一次，出口不重复
// 扣伤害。运输船把许多木箱合在同一个 Mesh 里，因此不能用「每个对象只扣一次」；按同一
// Mesh 的交点奇偶配对，才能让一条射线连续穿两只箱子时衰减两次。共面三角形的重复交点
// 用距离去重。非木障碍仍是硬终点；普通枪命中第一名敌人即停，巴雷特才继续穿人。
// hits 已由 THREE.Raycaster 按距离升序排列。返回值保留 Intersection 字段，并附加
// damageMultiplier / woodEntry / penetratedWood，调用方无需重新查找原交点。
function bulletImpactSequence(hits, options = {}) {
  const penetratesEnemies = !!options.penetratesEnemies;
  const woodDamageMultiplier = Math.max(0, Math.min(1,
    Number(options.woodDamageMultiplier) || 0));
  const impacts = [];
  const seenEnemies = new Set();
  const insideWood = new Map();
  const lastWoodDistance = new Map();
  let damageMultiplier = 1;
  let penetratedWood = false;
  for (const hit of hits) {
    const enemy = hit.object?.userData?.enemy;
    if (enemy) {
      if (enemy.dead || seenEnemies.has(enemy)) continue;
      seenEnemies.add(enemy);
      impacts.push({ ...hit, damageMultiplier, penetratedWood });
      if (!penetratesEnemies) break;
      continue;
    }

    const wood = hit.object?.userData?.bulletMaterial === "wood";
    if (wood && woodDamageMultiplier > 0) {
      const object = hit.object;
      const lastDistance = lastWoodDistance.get(object);
      if (lastDistance !== undefined && Math.abs(hit.distance - lastDistance) < 1e-4)
        continue;
      lastWoodDistance.set(object, hit.distance);
      const exiting = insideWood.get(object) === true;
      insideWood.set(object, !exiting);
      if (!exiting) {
        impacts.push({ ...hit, damageMultiplier, woodEntry: true });
        damageMultiplier *= woodDamageMultiplier;
        penetratedWood = true;
      }
      continue;
    }

    impacts.push({ ...hit, damageMultiplier });
    break;
  }
  return impacts;
}

// 不开镜狙击枪在相机局部平面取均匀圆环：中心留空，远处不能靠盲射稳定命中准心目标。
// 最小/最大偏角约 2.6°/6.8°；贴脸仍有一定盲射命中机会。
const SNIPER_HIP_SPREAD_MIN = 0.045;
const SNIPER_HIP_SPREAD_MAX = 0.12;

function fire() {
  if (browseMatch()) return;
  if (bioMatch() && bioMode?.playerZombie) {
    if (state !== 'playing' || gameMenuOpen() || !locked) return;
    const attackBefore = bioMode._playerAttack;
    const hit = bioMode.attackAsZombie(player);
    // Damage remains owned by BioMode. Only an accepted attack starts the
    // approved Source animation; cooldown-rejected clicks cannot restart it.
    if (attackBefore <= 0 && bioMode._playerAttack > 0) bioGhostView?.playAttack({ hit });
    if (hit) flashCrosshairHit();
    return;
  }
  const def = activeWeaponDef(currentId);
  // dead 是兜底闸门：死亡视角期间左键、自动连发（走这条）、__tactical.forceFire 全部到此为止
  if (state !== "playing" || dead) return;
  // 收/出枪期间不许开火（CF 同此）。放在守卫之后、actedThisLife 之前 ——
  // 被动画挡下的这一发不该把本回合的背包切换锁掉。出生/复活那次是 kind==="draw"，
  // switchBlocking() 对它返回 false，所以开局第一枪不会被吃掉。
  if (switchBlocking()) return;
  if (def.type === "melee") { meleeAttack(); return; }
  if (def.type === "grenade") { primeGrenade(); return; }

  if (ironbeastMeleeState || WEAPON_STATE.reloading || WEAPON_STATE.cooldown > 0) return;
  // 拉栓中不许开火（巴雷特 / M200）。门放在这里而不是 `nextFireAt` 上：`nextFireAt` 只管射速节奏，
  // 而拉栓是「这一发之后的额外动作」，两者正交 —— 拉栓 1.2s 比射击间隔 1.4548s 短，
  // 合并成一个计时器会让「拉栓中切枪再切回来」丢掉拉栓状态。
  if (WEAPON_STATE.boltT > 0) return;
  const now = performance.now();
  if (now < WEAPON_STATE.nextFireAt) return;

  const skillCombat = playerSkills.combatProfile();
  if (WEAPON_STATE.mag <= 0 && !skillCombat.infiniteAmmo) { sfx.empty(currentId); startReload(); return; }
  if (WEAPON_STATE.mag <= 0 && skillCombat.infiniteAmmo) WEAPON_STATE.mag = WEAPON_STATE.magSize;
  if (currentId === 'kn57' || currentId === 'awm_nature') kn57InspectT = null;
  WEAPON_STATE.nextFireAt = now + WEAPON_STATE.fireInterval * 1000;
  if (!skillCombat.infiniteAmmo) WEAPON_STATE.mag--;
  actedThisLife = true; // 本回合已行动 → 锁定背包切换（CF 规则）
  WEAPON_STATE.cooldown = 0.07;
  // 第二个参数是**武器 id**：`def.type` 对 AK 与 M4 都是 "rifle"，只有 id 能区分两者
  // （AK 与 M4A1-C 各播自己的原速采样，见 audio.js 的 GUN 表）。
  sfx.shoot(def.type, def.id, activeSkinId(def.id));
  if (bioMatch()) bioMode?.onPlayerNoise(player.pos, 'shot');
  else enemyManager.hearPlayer(player.pos, def.type === 'sniper' ? 52 : 36);

  if (currentId === 'hbr7') {
    WEAPON_STATE.harborAction = 'firebolt';
    WEAPON_STATE.harborEject = true;
    WEAPON_STATE.harborShots = (WEAPON_STATE.harborShots || 0) + 1;
  }
  if(currentId==='ak')classicFireT=0;
  if(currentId==='scar'){
    scarLightFireT=0;
    scarLightShotN=(scarLightShotN+1)%SCAR_LIGHT_FIRE_CLIPS.length;
  }
  if(ADMITTED_GAMEBANANA[currentId]){
    admittedFireT[currentId]=0;
    const clips=ADMITTED_GAMEBANANA[currentId].fireClips;
    admittedShotN[currentId]=(admittedShotN[currentId]+1)%clips.length;
  }
  if(currentId==='m4'&&activeSkinId('m4')==='classic'){
    m4cFireT=0;
    m4cShotN=(m4cShotN+1)%M4C_FIRE_CLIPS.length;
  }
  if(currentId==='m4'&&activeSkinId('m4')==='ironbeastgold'){
    ironbeastFireT=0;
    ironbeastShotN=(ironbeastShotN+1)%IRONBEAST_FIRE_CLIPS.length;
  }
  if(currentId==='barrett')barrettFireT=0;
  if(currentId==='deagle'){deagleFireT=0;deagleShotN=(deagleShotN+1)%3;}
  // 枪口焰：只在这里「触发」，涨消由 animateWeapon 每帧推进（见 updateMuzzleFlash）。
  // 旧写法是 `setTimeout(..., 55)` —— 既不受 pause() 影响、又与帧率脱钩：60fps 下正好
  // 一帧多就没了，掉一帧就整发不显示；连发时多个定时器还会互相踩着关灯。
  triggerMuzzleFlash(def);

  // 移动/跳跃时所有枪械都在准心周围真实散布；不开镜狙击枪另外保留腰射圆环。
  // `syncRecoil()` 在这里显式再同步一次：`recoilPitch/Yaw` 是 `aimPunch` 的派生量，
  // 而 `aimPunch` 可能刚被这一帧的 `decayPunch()` 改过 —— 保证相机与射线读的是同一份。
  syncRecoil();
  const hipShot = def.type === "sniper" && !scoped;
  const spreadRadius = nextShotSpread(def, skillCombat);
  for (let pellet = 0; pellet < (def.pellets || 1); pellet++) {
  const offset = sampleShotOffset(spreadRadius,
    hipShot ? SNIPER_HIP_SPREAD_MIN : 0, hipShot ? SNIPER_HIP_SPREAD_MAX : 0);
  const localShotDir = new THREE.Vector3(offset.x, offset.y, -1).normalize();
  _playerShotEuler.set(player.pitch + recoilPitch, player.yaw + recoilYaw, 0);
  const dir = localShotDir.clone().applyEuler(_playerShotEuler);
  const origin = new THREE.Vector3();
  camera.getWorldPosition(origin);
  if(!pellet)mapData?.siteEvents?.shot(origin,time);
  raycaster.set(origin, dir);
  raycaster.far = 300;

  const hits = raycaster.intersectObjects(flatTargets(), false);
  const impacts = bulletImpactSequence(hits, {
    penetratesEnemies: !!def.penetratesEnemies,
    woodDamageMultiplier: def.woodPenetration,
  });
  // 曳光段只负责表现，终点严格取本发已经算出的真实命中序列；不会再采样一次散布。
  // 可穿透目标/木箱且后方没有实体时继续飞向远处，其余情况停在实际碰撞点。
  const terminalImpact = impacts[impacts.length - 1];
  if (onlineMatch()) multiplayer.shoot(origin.toArray(), dir.toArray(), currentId,
    terminalImpact ? terminalImpact.distance : 300);
  const continuesAfterImpact = terminalImpact &&
    (terminalImpact.woodEntry || (terminalImpact.object.userData.enemy && def.penetratesEnemies));
  if (terminalImpact && !continuesAfterImpact) _playerTraceEnd.copy(terminalImpact.point);
  else _playerTraceEnd.copy(origin).addScaledVector(dir, 90);
  const tracerKey=tracerMuzzleKey(currentId,activeSkinId(currentId));
  const tracerProfile=tracerMuzzleProfile(currentId,activeSkinId(currentId));
  if((tracerProfile&&playerMuzzleKey===tracerKey)||
    (["scar","m200","akgold","kn57"].includes(currentId)&&playerMuzzleKey===currentId)||
    (!scoped && currentId==='hbr7' && playerMuzzleKey===currentId)){
    camera.updateMatrixWorld();
    _playerTraceStart.copy(_playerMuzzleCamera);
    if (currentId === 'hbr7') {
      const scale = vmCamera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[5];
      _playerTraceStart.x *= scale;
      _playerTraceStart.y *= scale;
    }
    _playerTraceStart.x+=tracerProfile?.offset.x||0;
    _playerTraceStart.y+=tracerProfile?.offset.y||0;
    _playerTraceStart.z+=tracerProfile?.offset.z||0;
    _playerTraceStart.applyMatrix4(camera.matrixWorld);
  } else if (scoped) _playerTraceStart.copy(origin).addScaledVector(dir, .28);
  else {
    camera.updateMatrixWorld();
    _playerTraceStart.set(.18, -.18, -.52).applyMatrix4(camera.matrixWorld);
  }
  applyTracerLaunchCorrection(localShotDir,tracerProfile,_playerTraceLaunchDir).applyEuler(_playerShotEuler);
  if (pellet === 0 && impactVfx.transportCombat) {
    // Match the screen projection of the authored muzzle even when the two
    // cameras use different FOVs. The smoke detaches into world space.
    const muzzle=impactVfx.smokeOrigin;
    if (!scoped && muzzleShot.parent===owned[currentId].group) {
      // The BO4 rig's Source compatibility attachment sits below the
      // viewport. Its animated tag_flash is on the visible barrel crown.
      const anchor=(currentId==='kn57' && admittedViews.kn57?.smokeMuzzle) ||
        (currentId==='hbr7' && harborView?.muzzle) || muzzleShot;
      anchor.getWorldPosition(muzzle);
      const scale=vmCamera.projectionMatrix.elements[5]/camera.projectionMatrix.elements[5];
      muzzle.x*=scale; muzzle.y*=scale;
      camera.updateMatrixWorld();
      muzzle.applyMatrix4(camera.matrixWorld);
    } else muzzle.copy(_playerTraceStart);
    impactVfx.muzzleSmoke(muzzle,dir);
  }
  const wardHit=terminalImpact?.wardId;
  if (wardHit && mapData.wards.blocks(origin,_playerTraceStart)) _playerTraceStart.copy(origin);
  if (pellet === 0 && !(wardHit && terminalImpact.distance===0) && playerTracerEnabled(currentId,activeSkinId(currentId)))
    impactVfx.tracer(_playerTraceStart,_playerTraceEnd,"player",{launchDirection:_playerTraceLaunchDir});
  for (const h of impacts) {
    if(h.wardId){mapData.wards.impact(h,'bullet');continue;}
    if (h.object.userData.enemy) {
      const enemy = h.object.userData.enemy;
      // Public-room hits are authoritative on the server; this ray only drives local tracer visuals.
      if (enemy.onlineRemote) continue;
      if (!enemy.dead) {
        const head = isHeadshotIntersection(h);
        // 穿箱命中只有伤害、血效和声音，不把准心染红；直接命中仍保留 0.11s 红闪。
        if (!h.penetratedWood) flashCrosshairHit();
        // 普通枪身体伤害继续按距离衰减；巴雷特身体伤害与四枪爆头走各自的 ±10% 随机区间。
        // 「击杀前满血」**必须在 takeDamage() 之前**取（那一句之后 health 就是 0 了）。
        const golden = head && enemy.health >= enemy.maxHealth;
        const baseDamage = head ? headshotDamage(def) : bodyshotDamage(def, h.distance);
        const dmg = Math.max(1, Math.round(baseDamage * (h.damageMultiplier ?? 1)));
        enemy.combatAt = time;   // 挨打即暴露（小地图），见 enemiesShoot 那条
        spawnBlood(h.point,dir);
        // 子弹入肉的闷响。与 `sfx.hit()/headshot()` 那两声音调**并存**：音调是奖励反馈、
        // 采样是世界反馈，CF 的手感正是这两层叠出来的（见 audio.js 的 hit() 注释）。
        sfx.impact(h.point, "flesh");
        if(head)sfx.headshot();
        if (damageEnemyByPlayer(enemy,dmg,head,dir)) {
          if(head)spawnHeadshotBurst(h.point,dir);
          onEnemyDeath(enemy, head, gunDisplayName(def.id), golden,
            { penetratedWood:h.penetratedWood,sourceId:def.id,sourceSkin:activeSkinId(def.id) });
        }
        else {
          addHitMark(head ? "head" : "hit", { golden: golden });
          if(!head)sfx.hit();
        }
      }
    } else {
      mapData?.siteEvents?.hit(h,time);
      const contact=impactVfx.surface(h,true,dir);
      if(contact) sfx.shipImpact(contact);
      else sfx.impact(h.point,'wall');
    }
  }
  }

  // Commit once per trigger pull, after all pellets and hit events have used
  // the pre-shot state. Even a miss produces the same kick and bloom.
  WEAPON_STATE.inaccPenalty = bloomAfterShot(def, WEAPON_STATE.inaccPenalty);
  const supportScale = !player.onGround ? 1.10 : player.crouching ? .88 : 1;
  const scopeScale = scoped && currentId === 'scar' ? SCAR_SCOPE_RECOIL_SCALE : 1;
  const recoilScale = supportScale * scopeScale * skillCombat.recoilScale;
  const lateral = applyShotRecoil(WEAPON_STATE, def, recoilScale);
  syncRecoil();
  triggerKick(currentId, -Math.tanh(lateral / .32), recoilScale);
  triggerShotShake(shotShake, currentId, scoped, shotShakeSequence++);

  // 栓动狙：退镜 → 完整播放拉栓循环 → 自动回镜。巴雷特直接读取导入的
  // fire.smd 时长，不能把第 50 帧的拉栓声音事件误当成动作终点。
  if (def.type === "sniper" && def.stats.boltTime > 0) {
    const authoredBoltTime = def.id === "barrett" ? barrettBoltCycleDuration() : 0;
    WEAPON_STATE.boltT = Number.isFinite(authoredBoltTime) && authoredBoltTime > 0
      ? authoredBoltTime : def.stats.boltTime;
    WEAPON_STATE.reScope = scoped; // 本来在镜里 → 拉完自动回镜（CS 的手感）
    if (scoped) setScoped(false);
    // 枪声先起、拉栓声随后叠入。两把枪各用自己的拉栓采样；快切可取消排程。
    sfx.bolt(def.id, def.id === "barrett"
      ? { delay: barrettFireElapsedAt(50 / 35) }
      : def.id === 'awm_nature' ? {delays:[awmBoltElapsedAt(28/30),awmBoltElapsedAt(34/30)]} : undefined);
  }

  updateAmmoHud();
  if (WEAPON_STATE.mag <= 0) startReload();
}

// 黄金爆头（本作口径）：**爆头 && 击杀前该敌人满血** —— 也就是「一枪爆头带走一个满血的人」。
// `golden` 由三条伤害路径（子弹 / 近战 / 手雷）各自在 `takeDamage()` **之前**取好传进来，
// 因为那一刻之后 health 已经被扣到 0，「满血」这个条件就问不出来了。
// 手雷那条的 head 恒为 false，所以永远不可能是黄金爆头，符合直觉。
//
// **口径来源要写清楚**：这就是 CF 社区对「黄金爆头」的一般理解，但本仓库无从考据它的
// 精确规则（是否还要求「未被队友先打伤」「是否含背刺」都不可知），所以按**本作口径**记 ——
// 与 `WEAPON_DEFS` 里 M4/USP 那两张「本作自配」的弹道表同性质，别在文档里写成「与 CF 一致」。
function onKill(headshot, enemyName, weaponName, golden, killDetails = {}) {
  kills++;
  matchNotice("ELIMINATED", enemyName || "敌人");
  const coverHealthBefore = playerSkills.cover.health;
  playerSkills.onKill();
  if (playerSkills.cover.active && playerSkills.cover.health > coverHealthBefore)
    sfx.skill('coverRepair', playerSkills.cover.group.position);
  // 距上一杀超过窗口就归零，然后从这一发重新起算（见 STREAK_WINDOW 的注释）。
  // 这里**必须**再判一次过期，不能只依赖主循环里那次归零：`__tactical.onKill` 是直接调
  // 本函数的（绕过 update），而 pause() 期间 update 根本不跑。
  if (time - lastKillAt > STREAK_WINDOW) streakCount = 0;
  streakCount++;
  lastKillAt = time;
  // 敌人的反应。三档互斥，按「连杀 > 爆头 > 普通击杀」只挑一档入场 ——
  // chat 的优先级队列本来也能合并，但在这里先选一次更省，也让意图更直白。
  chat.taunt(streakCount >= 2 ? "multikill" : headshot ? "headshot" : "kill", { name: enemyName });
  addHitMark("kill", { golden: golden });
  if (streakCount === 1) hideStreakCallout();
  showKillIcon(headshot, golden, killDetails);
  // 每次击杀都给一声参考视频里的确认音；爆头/连杀时音量稍低，英文播报仅在 2～8 杀播放。
  sfx.kill(!!headshot, streakCount >= 2);
  // 爆头击杀的确认音**只在「这一杀没有续上连杀」时播**（用户定的口径）。判据落在
  // `streakCount === 1` 上：它在上面 `streakCount++` 之后，等于 1 就意味着**这一杀计时器
  // 是刚起算的**（上一串已经断了、或本局第一杀）—— 也就是「不处于连杀判定中」。到了
  // 2 以上交给人声播报，额外的爆头长音会抢开头；通用确认音则每杀都保留。
  // 注意它与 `sfx.headshot()`（命中头就响、含没打死的那些）是两件事，这一枪上两声音都会响。
  if (headshot && streakCount === 1) sfx.headshotKill();
  pushKillFeed("你", weaponName || WEAPON_DEFS[currentId].name, enemyName || "敌人",
               !!headshot, false, currentId, activeSkinId(currentId));
  if (streakCount >= 2) showStreak(streakCount);
  updateScoreHud();
  if (tdmMatch() && state === "playing" && kills >= TDM_LIMIT) endTDM("win");
}

function refillEnemies() {
  if (state !== "playing" || !tdmMatch()) return;
  const alive = enemyManager.aliveCount();
  if (alive >= enemyTarget) return;
  const before = enemyManager.enemies.length;
  enemyManager.spawnGroup(enemyTarget - alive, bounds, dead ? null : player, colliders);
  // spawnGroup 只会往 enemies 尾部追加，所以 [before, length) 就是这次新上场的人
  for (let i = before; i < enemyManager.enemies.length; i++) bindRoster(enemyManager.enemies[i]);
}

// 敌人数在 HUD（#enemyNumVal）与菜单步进器（#enemyCountVal）上的显示同步。
// 只在「人数变了 / 新开一局」时写 —— 不做每帧更新，免得又踩 renderScoreboard()
// 那种「面板隐藏就早退」的坑。两个位置一起写：对局里按 +/- 的结果，回到菜单看得见。
function refreshEnemyCountUi() {
  const count = trainingMatch() ? trainingTargets.length : bioMatch() ? BIO_NPC_COUNT : enemyTarget;
  const hud = document.getElementById("enemyNumVal");
  if (hud) hud.textContent = String(count);
  const menu = document.getElementById("enemyCountVal");
  if (menu) menu.textContent = String(count);
}

// 改「场上敌人数」。**一个原子操作：变量、在场实例、名册三处必须一起改**，
// 只改 enemyTarget 会留下两种不一致 ——
//   调大：refillEnemies 会补人，但名册没条目 → bindRoster 走到最后的 `|| roster[0]`，
//         两个敌人共用一条 → 阵亡时战绩互相覆盖；
//   调小：refillEnemies 的 `alive >= enemyTarget` 恒成立、直接 return，多出来的人永远不下线。
function setEnemyTarget(n) {
  // 训练靶只允许由 N / 删除键管理；调试用的敌人数入口不得把不死靶回收到对象池。
  if (state === "playing" && !tdmMatch()) { refreshEnemyCountUi(); return enemyTarget; }
  const want = Math.max(ENEMY_MIN, Math.min(ENEMY_MAX, Math.round(Number(n) || ENEMY_MIN)));
  if (want === enemyTarget) { refreshEnemyCountUi(); return enemyTarget; }
  enemyTarget = want;

  if (state === "playing") {
    // ① 减员：把超编的存活敌人「离场」。
    //    **绝不能设 e.dead = true** —— 下一帧 enemyManager.update() 会把它转入 corpses、
    //    播一遍倒地动画，并经 onEnemyDeath 记一次阵亡：语义就变成了「被打死」。
    //    这里只解绑名册 + release() 回对象池（release 只负责移出场景与入池）。
    const list = enemyManager.enemies;
    if (list.length > enemyTarget) {
      const doomed = list.slice(enemyTarget);
      const drop = new Set(doomed);
      enemyManager.enemies = list.filter((e) => !drop.has(e));
      for (const e of doomed) {
        if (e.roster) { e.roster.enemy = null; e.roster = null; }  // 不记 deaths++：下线不等于阵亡
        enemyManager.release(e);
      }
    }
    // ② 名册先跟到新长度（此时超编敌人的条目已解绑，能被干净地裁掉）
    resizeRoster(enemyTarget);
    // ③ 加人：立即补，不等 2.4s 的补员节拍
    if (enemyManager.enemies.length < enemyTarget) refillEnemies();
  }
  // 菜单里改（state !== "playing"）时不用碰名册与实例：下一局的 gameStart() 会
  // 用 initRoster() 按新的 enemyTarget 全量重建，refillEnemies() 再按它刷人。
  refreshEnemyCountUi();
  return enemyTarget;
}

// ---------- 换弹 ----------
function rackHarborRifle() {
  if (currentId !== 'hbr7' || switchState || WEAPON_STATE.reloading || WEAPON_STATE.boltT > 0) return;
  WEAPON_STATE.harborAction = 'rack';
  WEAPON_STATE.harborEject = WEAPON_STATE.mag > 0;
  WEAPON_STATE.boltT = HARBOR_ACTION_SECONDS.rack;
  WEAPON_STATE.reScope = scoped;
  if (scoped) setScoped(false);
  sfx.bolt('hbr7', {eject: WEAPON_STATE.harborEject});
}

function startReload() {
  if (playerSkills.combatProfile().infiniteAmmo || ironbeastMeleeState || WEAPON_STATE.reloading || WEAPON_STATE.mag === WEAPON_STATE.magSize ||
      (!trainingMatch() && WEAPON_STATE.reserve <= 0)) return;
  if (switchState && (currentId === 'hbr7' || !switchState.committed)) return;
  if (currentId === 'hbr7' && WEAPON_STATE.boltT > 0) {
    WEAPON_STATE.harborReloadQueued = true;
    return;
  }
  WEAPON_STATE.reloading = true;
  updateAmmoHud();
  if (currentId === 'kn57' || currentId === 'awm_nature') kn57InspectT = null;
  WEAPON_STATE.reloadT = 0;
  if (WEAPON_DEFS[currentId].type === 'shotgun' && admittedViews[currentId]) {
    WEAPON_STATE.shellReload = { phase:'reload_0', elapsed:0 };
    sfx.cfEvents(currentId, admittedViews[currentId].events.reload_0 || [], 'reload');
  } else WEAPON_STATE.shellReload = null;
  if (WEAPON_DEFS[currentId].stats.zoom) {
    // 已在镜中换弹要立刻退镜；若上一枪还在拉栓，也不能让它稍后自动回镜。
    WEAPON_STATE.reScope = false;
    if (scoped) setScoped(false);
  }
  // 三段 foley（弹匣出 / 入 / 拉栓）按 `reloadDur` **等比排程** —— 绝不拉伸采样
  // （0.7 s 的段落拉到 2.4 s 就是 0.29× 慢放，像卡带）。AK 2.43s → 0.39/1.41/1.94。
  if (!WEAPON_STATE.shellReload) sfx.reload({ id: currentId, dur: WEAPON_STATE.reloadDur, skin: activeSkinId(currentId), empty: WEAPON_STATE.mag === 0 });
  showToast("");
}
function updateReload(dt) {
  if (!WEAPON_STATE.reloading) return;
  const shell = WEAPON_STATE.shellReload;
  if (shell) {
    const view=admittedViews[currentId];
    shell.elapsed += dt;
    while (shell.elapsed >= view.duration(shell.phase)) {
      shell.elapsed -= view.duration(shell.phase);
      if (shell.phase === 'reload_1') {
        WEAPON_STATE.mag++;
        if (!trainingMatch()) WEAPON_STATE.reserve--;
        updateAmmoHud();
      }
      if (shell.phase === 'reload_2') {
        WEAPON_STATE.reloading=false; WEAPON_STATE.shellReload=null; updateAmmoHud(); showToast(''); return;
      }
      shell.phase = WEAPON_STATE.mag < WEAPON_STATE.magSize && (trainingMatch() || WEAPON_STATE.reserve > 0) ? 'reload_1' : 'reload_2';
      sfx.cfEvents(currentId, view.events[shell.phase] || [], 'reload');
    }
    return;
  }
  WEAPON_STATE.reloadT += dt;
  if (WEAPON_STATE.reloadT >= WEAPON_STATE.reloadDur) {
    // 训练模式的备用弹匣是规则层面的无限量：仍完整播放换弹动作，但不扣持久状态中的备用弹药。
    const take = trainingMatch() ? WEAPON_STATE.magSize - WEAPON_STATE.mag :
      Math.min(WEAPON_STATE.magSize - WEAPON_STATE.mag, WEAPON_STATE.reserve);
    WEAPON_STATE.mag += take;
    if (!trainingMatch()) WEAPON_STATE.reserve -= take;
    WEAPON_STATE.reloading = false;
    showToast("");
    updateAmmoHud();
  }
}

// ---------- 粒子池（爆炸 / 闪光）与材质命中特效 ----------
const impactVfx = new ImpactVfx(scene, camera);
const grenadeVfx = new GrenadeVfx(scene, camera);
const pool = [];
function makePool(n) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })
    );
    m.visible = false;
    scene.add(m);
    pool.push({ m, life: 0.2, t: 1, base: 0.2, vel: null, grav: 0 });
  }
}
// 血雾和表面碎屑已有独立池；此池只服务手雷与闪光的短促效果。
makePool(32);

function emit(point, hex, big, vel, grav, life) {
  const o = pool.find((p) => p.t >= p.life);
  if (!o) return;
  o.m.position.copy(point);
  o.m.material.color.setHex(hex);
  o.base = big ? 0.35 : 0.18;
  o.life = life || 0.2;
  o.t = 0;
  o.vel = vel || null;
  o.grav = grav || 0;
  o.m.visible = true;
}

function spawnBlood(p, dir) { impactVfx.blood(p, dir); }
function spawnHeadshotBurst(p, dir) { impactVfx.headshot(p, dir); }
function spawnImpact(p, solid) { emit(p, solid ? 0xffffff : 0xfff0b0, true); }

function updatePool(dt) {
  impactVfx.update(dt);
  editions?.update(time,camera);
  grenadeVfx.update(dt);
  for (const o of pool) {
    if (o.t >= o.life) continue;
    o.t += dt;
    if (o.vel) {
      o.vel.y -= o.grav * dt;
      o.m.position.addScaledVector(o.vel, dt);
    }
    o.m.scale.setScalar(Math.max(0.01, o.base * (1 - o.t / o.life) * 3));
    o.m.material.opacity = 1 - o.t / o.life;
    if (o.t >= o.life) o.m.visible = false;
  }
}

// Projectile presentation shares its clipped path with near-pass audio.
const enemyFlybyRay=new THREE.Raycaster(),enemyEar=new THREE.Vector3();
const enemyPassPoint=new THREE.Vector3(),enemyPassDirection=new THREE.Vector3();
let enemyFlybyBlocked=0,enemyFlybyPlayed=0;
function listenerEye(){return enemyEar.set(player.pos.x,
  player.pos.y+player.eyeH+player.landingView+player.stepLift,player.pos.z);}
function passOccluded(point,ear){
  enemyPassPoint.set(point.x,point.y,point.z);
  enemyPassDirection.copy(ear).sub(enemyPassPoint).normalize();
  enemyFlybyRay.set(enemyPassPoint,enemyPassDirection);
  enemyFlybyRay.near=.015;enemyFlybyRay.far=Math.max(.015,point.distance-.02);
  return playerSkills.occludesSound(enemyPassPoint,ear)||enemyFlybyRay.intersectObjects(obstacleFlat,false).length>0;
}
function emitEnemyRound(start,end,weaponId,{hit=false}={}){
  mapData?.siteEvents?.shot(start,time);
  const profile=enemyRoundProfile(weaponId);
  const tracer=impactVfx.tracer(start,end,'enemy',{weaponId,speed:profile.speed});
  if(hit || dead || state!=='playing')return tracer;
  const ear=listenerEye(),pass=closestBulletPass(start,end,ear,profile.speed);
  if(!pass)return tracer;
  if(passOccluded(pass,ear)){enemyFlybyBlocked++;return tracer;}
  // At the edge of cover the upstream snap can be hidden even when the
  // crossing itself is clear. Only the exposed wake should reach the ears.
  if(pass.shock&&passOccluded(pass.shock,ear))pass.shock=null;
  if(sfx.bulletFlyby(pass))enemyFlybyPlayed++;
  return tracer;
}
function queueEnemyImpact(hit,direction,tracer){
  // The analytical surface has no triangle face, so surfaceAtArrival
  // schedules the reaction without stamping a decal or scattering chips.
  impactVfx.surfaceAtArrival(hit,true,direction,tracer?.arrivalTime ?? 0,
    contact=>{
      if(hit.wardId){mapData?.wards?.impact(hit,'bullet');return;}
      mapData?.siteEvents?.hit(hit,time);
      if(contact)sfx.shipImpact(contact);
      else sfx.impact(hit.point,'wall');
    });
}

// ---------- 敌人感知与开火 ----------
const enemySightRay = new THREE.Raycaster();
const enemySightOrigin = new THREE.Vector3();
const enemySightDirection = new THREE.Vector3();
function enemySeesPlayer(e) {
  const from = e.group.position, to = player.pos;
  const dx = to.x - from.x, dz = to.z - from.z;
  const horizontal = Math.hypot(dx, dz);
  if (horizontal > (e.fireRange || (e.sniperCadence ? 76 : 58)) + 6 ||
      Math.abs(to.y - from.y) > 5) return false;
  // Close contact is audible/visible from any side. At range a bot has a
  // forward field of view, widened while already alert, rather than radar.
  const facing = (Math.sin(e.group.rotation.y) * dx + Math.cos(e.group.rotation.y) * dz) /
    Math.max(.01, horizontal);
  if (horizontal > 2.8 && facing < (e.awareness.memory > 0 ? -.15 : .28)) return false;
  const eyeHeight = e.crouching ? 1.22 : 1.65;
  enemySightOrigin.set(from.x, from.y + eyeHeight, from.z);
  enemySightDirection.set(dx, to.y + EYE - enemySightOrigin.y, dz);
  const distance = enemySightDirection.length();
  enemySightDirection.multiplyScalar(1 / Math.max(distance, .001));
  enemySightRay.set(enemySightOrigin, enemySightDirection);
  enemySightRay.far = distance;
  if (enemySightRay.intersectObjects(obstacleFlat, false).length) return false;
  return !smokeBlocks(from.x, from.y + eyeHeight, from.z,
    to.x, to.y + EYE, to.z);
}
function enemiesShoot() {
  if (dead || state !== "playing" || !enemyManager.enemies.length) return;
  const eye = listenerEye().clone();
  const losMeshes = obstacleFlat;
  const pSpeed = Math.hypot(player.vel.x, player.vel.z);

  for (const e of enemyManager.enemies) {
    // 本轮循环里上一具敌人可能刚打出致命一枪。
    if (dead || state !== "playing") break;
    if (!e.wantShoot || e.dead || e.blindT > 0) continue;
    const from = e.eyeline;
    const dx = eye.x - from.x, dy = eye.y - from.y, dz = eye.z - from.z;
    const dist = Math.hypot(dx, dy, dz) || 1e-3;
    const dir = new THREE.Vector3(dx / dist, dy / dist, dz / dist);

    raycaster.set(from, dir);
    raycaster.far = dist;
    if (raycaster.intersectObjects(losMeshes, false).length > 0) continue;
    // 烟雾弹真的挡视线（否则烟雾只是好看）
    if (smokeBlocks(from.x, from.y, from.z, eye.x, eye.y, eye.z)) continue;
    if (!e.onShot()) continue;

    // 枪口火光打在手里的枪管前端（不再是胸口下方的近似位），看着才是「他在开枪」
    e.recoil();   // 同帧更新枪身/手臂，再从新枪口取火光位置
    const mz = e.muzzleWorld(_mz);
    // 开火即暴露：小地图上无视视野锥与掩体、1.5s 内亮一个红点（枪口火光暴露位置）。
    e.combatAt = time;
    sfx.enemyShoot(mz.x, mz.y, mz.z, e.gunId, e.gunSkin);

    // 走位能躲枪：玩家移动时敌人命中率下降。难度只缩这一处 —— 伤害在 Enemy.reset
    // 里按 ENEMY_TUNING.dmg 定，不在命中后再乘（免得同一个乘数算两遍）。
    const baseHit = e.sniperCadence
      ? Math.max(0.16, 0.62 - dist / 95)
      : Math.max(0.12, 0.72 - dist / 46);
    const shooterStability = e.crouching ? 1.06 : Math.max(.62,
      1 - (e.motionSpeed || 0) * .075);
    const focus = .78 + Math.max(0, Math.min(1, e.aimFocus || 0)) * .22;
    const hitProb = Math.max(0.05, Math.min(0.95,
      baseHit * shooterStability * focus *
      Math.max(0.5, 1 - pSpeed * 0.05) * ENEMY_TUNING.acc));
    const direct=Math.random()<hitProb;
    if(!direct){
      // Offset in the horizontal plane even on a steep staircase.
      const off=(Math.random()<.5?-1:1)*(Math.random()<.7?.25+Math.random()*1.25:1.8+Math.random()*2);
      const lateral=off/Math.max(.001,Math.hypot(dx,dz));
      _whiz.set(eye.x-dz*lateral,eye.y+(Math.random()-.5)*.5,eye.z+dx*lateral);
    }

    // Check the short segment INSIDE the rig first. A barrel poking through
    // a thin wall or cage must not shoot out of it. At point-blank range
    // avoid firing backwards from a muzzle already past the target.
    const aim=direct?eye:_whiz;
    let start=mz,obstruction=null,coverHit=null;
    if(_enemyShotDir.subVectors(aim,mz).dot(dir)<=0)start=from;
    const reach=_enemyShotDir.subVectors(start,from).length();
    if(reach>.0001){
      _enemyShotDir.multiplyScalar(1/reach);
      raycaster.set(from,_enemyShotDir);raycaster.far=reach;
      obstruction=raycaster.intersectObjects(losMeshes,false)[0];
      coverHit=playerSkills.interceptEnemyShot(from,obstruction?.point||mz,e.damage);
      if(obstruction||coverHit)start=from;
    }

    // The visible round, its closest pass and the impact all use this ray.
    // Only a blocked or overextended gun falls back to the body origin.
    if(!obstruction&&!coverHit){
      const range=_enemyShotDir.subVectors(aim,start).length();
      _enemyShotDir.multiplyScalar(1/Math.max(.0001,range));
      raycaster.set(start,_enemyShotDir);raycaster.far=direct?range:140;
      obstruction=raycaster.intersectObjects(losMeshes,false)[0];
      if(!obstruction&&!direct)_enemyTraceEnd.copy(start).addScaledVector(_enemyShotDir,90);
      coverHit=playerSkills.interceptEnemyShot(start,obstruction?.point||(direct?eye:_enemyTraceEnd),e.damage);
    }
    const end=coverHit||obstruction?.point||(direct?eye:_enemyTraceEnd);
    const hit=direct&&!coverHit&&!obstruction;
    const tracer=emitEnemyRound(start,end,e.gunId,{hit});
    if(coverHit){
      sfx.skill(playerSkills.lastInterceptKind==='cage'?'cageHit':'coverHit',coverHit);
    }else if(obstruction){
      queueEnemyImpact(obstruction,_enemyShotDir,tracer);
    }else if(hit){
      damagePlayer(e.damage,true,e);
    }
  }
}

// ---------- 玩家受击 ----------
function damagePlayer(amount, byEnemy = true, killer = null) {
  if (state !== "playing") return;
  // 死亡视角期间不重复计伤；敌人停火另由 loseTarget 和 enemiesShoot 的守卫保证。
  if (dead) return;
  if (player.invuln > 0) return;
  player.hp -= amount;
  damageOverlay();
  sfx.hurt();
  if (killer) showHitDir(killer.group.position.x, killer.group.position.z);
  updateHpHud();
  if (player.hp <= 0) {
    player.hp = 0;
    if (bioMatch()) {
      if (bioMode.playerZombie) {
        bioMode.killPlayerZombie(player);
        return;
      }
      bioMode.playerOut = true;
      bioMode._end(bioMode.playerZombie ? 'human' : 'zombie');
      return;
    }
    playerDeaths++; // 自伤手雷同样记一次阵亡（CF 里自杀也算）
    lastKiller = byEnemy ? killer : null;
    if (byEnemy) {
      enemyScore++;
      if (killer && killer.roster) killer.roster.kills++; // 记到名册条目上，不是记在池化的敌人对象上
      // `killer` 可能是 null（这条路径只在 byEnemy 为真时才走，但 killer 本身仍可能缺），
      // 所以第 6 参用 `killer && killer.gunId`：缺了就回退成步枪剪影，不会抛。
      pushKillFeed(killer ? killer.name : "敌人", enemyWeaponName(killer), "你", false, true,
                   killer && killer.gunId, killer && killer.gunSkin);
      updateScoreHud();
      if (enemyScore >= TDM_LIMIT) { endTDM("lose"); return; }
    }
    beginDeath(killer, byEnemy);
  }
}

// 最短弧的角度归一：+190° 要当成 -170° 转，否则镜头会绕远路甩一大圈
function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// 进入死亡视角：**不再当帧瞬移**。先把镜头交给击杀者，DEATH_DELAY 秒后才真正复活。
function beginDeath(killer, byEnemy = true) {
  sfx.cancelFlybys();
  kn57InspectT = null;
  cancelMelee();cancelGrenade();
  cancelAllSkillPreviews();
  playerSkills.cancelTransient(player);
  hideStreakCallout();
  dead = true;
  matchNotice("YOU WERE KILLED","RESPAWNING…",1400);
  // 当帧清掉待发射，同时把击杀者和其队友送入短暂的战后转移：击杀者换位/找掩体，
  // 其他人继续巡逻搜索。不得把玩家尸体的实时坐标继续当成活目标。
  enemyManager.loseTarget(killer, player.pos);
  // 阵亡一并终结连杀（用户 2026-10-10 定的规则：死亡立刻清空）。
  // 这一行补的是**窗口自然过期管不到**的那个漏洞：3 秒死亡视角期间 `time` 照常走，
  // 但「每杀一人把窗口从这一发重新起算」的语义会让快速复活把两段连杀接成一条 ——
  // 0s 击杀 → 0.2s 阵亡 → 3.2s 复活 → 4s 再击杀会播「双杀!」，中间明明死过一次。
  // 与 gameStart() 里那两行同源，两处都是「明确的段落边界」；窗口过期（onKill 与
  // 主循环各一处）是**时间**上的边界，这两处是**事件**上的边界，互不替代。
  // 已在播放的击杀确认音与连杀播报不因阵亡被截断；这里只重置连杀状态。
  streakCount = 0;
  lastKillAt = -Infinity;
  // 当帧就收起进度条：`updateStreakHud()` 在 update() 里排在敌人开枪**之前**
  // （见主循环顺序），靠它自己下一帧才刷新会留一帧残影。dead 已置上 ⇒ active 为假 ⇒ 直接收。
  updateStreakHud();
  // 击杀者的嘲讽。自雷（killer === null）没有发言人，退化成系统播报一句。
  // 这里**不收聊天输入框** —— CF 允许死后继续打字，死亡视角只有 3 秒，
  // 而且 chat.handleKey 排在各处 dead 守卫之前，功能上天然可用。
  if (killer && killer.name) chat.taunt("death", { speaker: killer.name });
  else chat.taunt("death", { speaker: "战地广播", kind: "system" });
  deathT = DEATH_DELAY;
  fireEnabled = false; // 握着左键被打死时 mouseup 不一定来，别让它复活后自己续火
  setScoped(false);    // 死亡一律退镜（狙击镜筒会挡住「谁杀了我」）
  clearFlash();
  // 死在换弹/拉栓中途：那两串是预排程的未来 foley，尸体会带着它们继续响。
  // 复活走 respawnPlayer → resetSwitchState 也会清一遍，但那是 3 秒之后 —— 这里必须也堵一次。
  sfx.cancelReload();
  sfx.cancelBolt();
  sfx.cancelPendingDeploy();

  // 转向目标：以死亡瞬间的朝向为起点，最短弧转到击杀者方向
  const eye = new THREE.Vector3(player.pos.x, player.pos.y + player.eyeH, player.pos.z);
  let toYaw = player.yaw, toPitch = player.pitch;
  if (killer && killer.group) {
    const p = killer.group.position;   // 世界坐标在 group.position（别读 e.root.position）
    const dx = p.x - eye.x, dz = p.z - eye.z;
    const flat = Math.hypot(dx, dz) || 1e-3;
    // 与 showHitDir 同一套朝向约定：前向量 = (-sin yaw, -cos yaw)
    toYaw = Math.atan2(-dx, -dz);
    toPitch = Math.atan2(p.y + 1.4 - eye.y, flat); // 瞄胸口，不盯着脚下
  }
  // 自杀（手雷自伤）没有 killer → 差值为 0，退化成「镜头停住」，不做无意义的转动
  deathCam.dYaw = normAngle(toYaw - player.yaw);
  // 俯仰按 mousemove 的同一上限收一下，否则「仰头阵亡、凶手在脚下」会把相机顶得翻过去
  const lim = Math.PI / 2 - 0.05;
  deathCam.dPitch = Math.max(-lim, Math.min(lim, toPitch)) - player.pitch;
  deathCam.t = 0;
  deathCam.yawOff = 0;
  deathCam.pitchOff = 0;
  deathCam.active = true;

  showDeathPanel(
    byEnemy ? (killer ? killer.name : "敌人") : "自己的手雷",
    byEnemy ? enemyWeaponName(killer) : "手雷",
    { killer, byEnemy }
  );

  // 兜底：正常的死亡倒计时走主循环的 deathT，但万一主循环那头出问题
  // （比如某处在死亡块之前每帧抛异常），这里保证「永远卡在死亡态」不可能发生。
  // 判据是**帧号有没有推进**，不是墙上时钟：低帧率机器上倒计时本来就会慢于真实时间
  // （实测 1.2fps 下 3 秒要走 6.4 秒墙上时钟），只看秒数会把好机器误判成卡死。
  armDeathWatchdog();
}

function armDeathWatchdog() {
  clearTimeout(deathWatchdog);
  let lastFrame = frameCount;
  const tick = () => {
    if (!dead) return;
    if (frameCount !== lastFrame) {          // 主循环还活着，交给它，继续观察
      lastFrame = frameCount;
      deathWatchdog = setTimeout(tick, 1500);
      return;
    }
    // 整整 1.5 秒一帧都没推进：主循环那头真出问题了，直接复活解围
    try {
      respawnPlayer();
    } catch (err) {
      noteLoopError(err, "死亡兜底");
      cancelDeath();
    }
  };
  deathWatchdog = setTimeout(tick, 1500);
}

// 每帧推进死亡视角（由 update() 调用，走 dt —— 与 __tactical.pause() 语义一致）
function stepDeathCam(dt) {
  if (!deathCam.active) return;
  deathCam.t = Math.min(1, deathCam.t + dt / DEATH_TURN);
  const e = 1 - Math.pow(1 - deathCam.t, 3); // easeOutCubic：起步快、收尾稳
  deathCam.yawOff = deathCam.dYaw * e;
  deathCam.pitchOff = deathCam.dPitch * e;
}

// 清掉一切死亡态。重开一局、回合结束都要调，否则死亡中结算会在结算画面上
// 跳出瞬移与「已复活」toast。
function cancelDeath() {
  clearTimeout(deathWatchdog);
  dead = false;
  deathT = 0;
  deathCam.active = false;
  deathCam.t = 0;
  deathCam.dYaw = 0;
  deathCam.dPitch = 0;
  deathCam.yawOff = 0;
  deathCam.pitchOff = 0;
  hideDeathPanel();
}

function respawnPlayer() {
  clearFlash();
  playerSkills.cancelTransient(player);
  setScoped(false);
  player.hp = 100;
  const spawnIndex = selectPlayerSpawnIndex();
  const spawn=mapData.spawns?.player?.[spawnIndex];
  if (spawn) player.pos.fromArray(spawn);
  else player.pos.set((Math.random() - 0.5) * 10, 0, bounds.hl - 6);
  placePlayerAtClearSpawn();
  rememberPlayerSpawn(spawnIndex);
  actedThisLife = false; // 复活回到安全区，重新开放背包切换（CF 规则）
  // 复活恢复**完整配装**：丢枪留下的空槽与「这条命捡来的枪」一起清掉。
  // 清 lifePickup 是这一节的重点 —— 复活后手上应该是**上一条命选的背包**里配的那把，
  // 而不是那条命在地上捡的（CF 规则：捡来的枪死了就没了）。`equippedPrimary()` 与
  // `activeSkinId()` 都读它，所以清完下面那次 switchWeapon 自然挂回背包那把枪与它的皮肤。
  // 地上的枪不动 —— 它们留在原地等人捡（包括自己刚丢的那把）。
  emptySlot.primary = false;
  emptySlot.secondary = false;
  lifePickup.primary = null;
  lifePickup.secondary = null;
  player.vel.set(0, 0, 0);
  player.yaw = mapData.spawnYaws?.player?.[spawnIndex] ?? 0;
  player.pitch = 0;
  // 后坐归零的**权威**是下面那个逐把枪的重置循环（清 `aimPunch`），
  // 然后由末尾的 `switchWeapon → syncRecoil()` 把派生量刷成 0。这两行只是把
  // 「重置循环跑之前」的那一帧也摆正，免得中间任何一处读到一个陈旧的抬枪角。
  recoilPitch = 0;
  recoilYaw = 0;
  resetShotShake(shotShake);
  player.viewDip = 0;
  player.landingView = player.landingViewVelocity = 0;
  player.stepLift = 0;
  // groundY 必须一起清零：它现在由 supportAt() 每帧重算，若上一帧死在集装箱顶
  // （groundY=2.43）而不清，复活到 y=0 的甲板上会被 `pos.y <= groundY` 直接弹回箱顶。
  player.groundY = 0;
  player.lastSafeGround = null;
  player.invuln = TDM_RESPAWN;
  const respawnPrimary = equippedPrimary();
  for (const k in owned) {
    const d = owned[k].def.stats;
    const magSize = k === respawnPrimary ? magazineSizeFor(k, activeSkinId(k)) : (d.magSize ?? 0);
    owned[k].state.magSize = magSize;
    owned[k].state.mag = magSize;
    owned[k].state.reserve = startingReserve(k, d);
    owned[k].state.count = d.count ?? 0;
    owned[k].state.reloading = false;
    owned[k].state.reloadT = 0; // 与 reloading 一起清 —— 只清前者会让手臂卡在换弹中途
    resetKick(owned[k].state);
    owned[k].state.cooldown = 0;
    owned[k].state.nextFireAt = 0;
    owned[k].state.throwCd = 0;
    // CS 后坐/准星的每把枪状态一并归零（含 AWM 的拉栓）。
    resetFiringState(owned[k].state);
    owned[k].state.boltT = 0;
    owned[k].state.reScope = false;
  }
  // 复活装备「当前背包」的主武器。这里历史上硬编码 "ak"，而 AK 的 slot 是 primary，
  // 旧版 switchWeapon 会顺手把「已选主武器」也改成 "ak" —— 于是「选了 AWM，死一次再按 1
  // 就跳回 AK」，症状看起来像 1 键轮换，真正的触发点却是死亡。force=true 见 switchWeapon 注释。
  // 复活走「凭空出枪」：清掉可能还在飞的收枪时间线，再挂一次（draw 无收枪段、不封锁开火）。
  resetSwitchState();
  lastWeaponId = null;
  switchWeapon(equippedPrimary(), true, { draw: true, rememberPrevious: false });
  updateHpHud();
  updateAmmoHud();
  updateScoreHud();
  showToast("已复活");
  // 死亡态在这里结束（原来是个没有 clearTimeout 的 setTimeout，重开一局/连续死亡会残留）。
  // 计时改由主循环的 deathT 驱动，见 update()。
  cancelDeath();
}

// ---------- 控制 ----------
//
// ⚠️ **改键位时要同时改 `scripts/lobby.js` 顶上那张 `KEYBINDS` 表**（大厅「作战手册」页
// 展示的就是它）。那张表是**手写的、故意不自动生成** —— 这里的键位是一堆带状态守卫的
// `if (e.code === …)` 分支，同一个物理键在不同状态下语义不同（`Digit1` 在背包面板开着时
// 是「选第几个背包」、否则是「切到主武器」；`Space` 与方向键
// 在死亡态被吞掉），照代码生成出来的必然是一张会撒谎的表。
const fullscreenKeyboard=createFullscreenKeyboardGuard(document,navigator);
const browserShortcutGuard=installBrowserShortcutGuard(window,
  ()=>state==='playing'&&locked&&!gameMenuOpen()&&!backpackOpen(),()=>chat.isTyping());
document.addEventListener("keydown", (e) => {
  // Chrome normally delivers Escape before pointerlockchange. Record it at the first possible
  // point so an explicit request to show the cursor is never mistaken for a browser lock glitch.
  if (e.code === "Escape" && locked) {
    pointerLastEscapeAt = performance.now();
    pointerUnlockIntent ||= 'escape';
  }
  // 背包光标模式与聊天输入态都在 keys 写入之前短路：
  //  · 排在后面的话，打出的 w/a/s/d 会同时驱动 movePlayer；
  //  · 也不能只挡几个键，下面还有 +/-(改敌人数)、G(丢枪)、1/2/3/4、B 等分支；
  //  · 提前 return 会让 handler 末尾那两处 Space/方向键的 preventDefault **不执行**，
  //    空格才打得进输入框（这正是「必须放在最前」的第二个理由）。
  if (gameMenuOpen()) {
    if (e.code === "Escape") {
      e.preventDefault();
      if (!e.repeat) {
        if (!document.getElementById("gameMenuSettings").classList.contains("hidden")) showGameMenuHome();
        else resumeFromGameMenu();
      }
    }
    if (e.code === "Tab") {
      e.preventDefault();
      const buttons = [...document.querySelectorAll("#gameMenu button, #gameMenu input, #gameMenu select")]
        .filter(button => !button.disabled && button.getClientRects().length > 0);
      const index = buttons.indexOf(document.activeElement);
      buttons[(index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
    }
    return;
  }
  if (e.code === "Escape" && state === "playing" && !backpackOpen()) {
    e.preventDefault(); if (!e.repeat) openGameMenu(); return;
  }
  if (backpackOpen()) {
    e.preventDefault();
    if (e.repeat) return;
    if (/^Digit[1-9]$/.test(e.code)) confirmBackpack(Number(e.code[5]) - 1);
    else if (e.code === 'Digit0' && BACKPACKS[9]) confirmBackpack(9);
    else if (e.code === "KeyB" || e.code === "Escape") { closeBackpack(true); showToast(""); }
    return;
  }
  if (state === "playing" && browseMatch()) {
    if (!locked) return;
    e.preventDefault();
    if (e.code === "KeyF" && !keys.KeyF && !e.repeat) toggleBrowseFlight();
    keys[e.code] = true;
    return;
  }
  if (chat.handleKey(e)) return;
  if (e.repeat && /^Digit[1234]$/.test(e.code)) return;
  if (state === "playing" && !locked) return;
  if (e.code === 'Space' && !keys.Space && !e.repeat && state === 'playing' &&
      !dead && !browseMatch() && !playerSkills.flight.active) player.jumpBuf = JUMP_BUFFER;
  keys[e.code] = true;
  // Tab 是浏览器的焦点切换键，不管在不在游戏里都要挡掉，否则按住会把焦点移走
  if (e.code === "Tab") {
    e.preventDefault();
    if (state === "playing") {
      // 这是**按住不放**显示的战绩面板（keyup 那条才收），所以按住期间系统会持续补发
      // keydown。判据只能用**状态跃迁**（此刻是关着的才算「刚打开」）——
      // `e.repeat` 不可靠：CDP/合成输入下它恒为 false（见 Ctrl 那一段同一条教训）。
      // 反面约束：**三条收起路径（keyup / blur / pointerlockchange）都不发声**——
      // 它们不是玩家主动的动作，跟着响只会变成噪声。
      if (scoreboardEl.classList.contains("hidden")) sfx.ui("open");
      showScoreboard(true);
    }
    return;
  }
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") keys[IS_SNEAK] = true;
  if (e.code === "ControlLeft" || e.code === "ControlRight") {
    keys[IS_CROUCH] = true;
  }
  if (state !== "playing") return;
  if (trainingMatch() && !e.repeat) {
    if (e.code === "KeyN") { e.preventDefault(); addTrainingTargetAtCrosshair(); return; }
    if (e.code === "Delete") {
      e.preventDefault();
      if (e.shiftKey) clearTrainingTargets();
      else removeAimedTrainingTarget();
      return;
    }
    if (e.code === "F8") {
      e.preventDefault(); resetTrainingStats(); showToast("伤害统计已清空"); return;
    }
  }
  // 对局中增减敌人数量（1~8）。放在 dead 之前是有意的：死亡视角那 3 秒里也能调。
  // 用 e.code 而不是 e.key —— `+` 在不同布局/输入法下 e.key 不一样，而 Shift+Equal 与
  // 小键盘加号都是稳定的物理键。Shift 会顺带置一次 IS_SNEAK，抬手即清，无副作用。
  if (tdmMatch() && (e.code === "Equal" || e.code === "NumpadAdd")) { e.preventDefault(); setEnemyTarget(enemyTarget + 1); return; }
  if (tdmMatch() && (e.code === "Minus" || e.code === "NumpadSubtract")) { e.preventDefault(); setEnemyTarget(enemyTarget - 1); return; }
  // 死亡视角期间不换弹、不切枪、不开背包面板（枪模都藏起来了，换枪没有意义）。
  // Tab 战绩面板在上面已经处理过，不受这里影响。
  if (dead) {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    return;
  }
  if (bioMatch() && e.code === 'KeyE' && !e.repeat) {
    const reward = bioMode?.tryInteract(player);
    if (!reward) showToast('附近没有可开启的补给箱');
    return;
  }
  if (bioMatch() && bioMode?.playerZombie) {
    if (e.code === 'KeyB') showToast('幽灵形态无法更换背包');
    return;
  }
  if (bioMatch() && e.code === 'KeyB' && bioMode?.phase !== 'prepare') {
    showToast('僵尸已出现，无法更换背包');
    return;
  }
  if (!e.repeat && e.code === 'KeyZ') { e.preventDefault(); togglePlayerFlight(); return; }
  if (!e.repeat && e.code === 'KeyX') { e.preventDefault(); beginFoldingCoverPreview(); return; }
  if (!e.repeat && e.code === 'KeyC') { e.preventDefault(); beginSkyCagePreview(); return; }
  if (!e.repeat && e.code === "KeyF") rackHarborRifle();
  if (e.code === "KeyR") startReload();
  // G = 丢弃当前的主武器/副武器（掉在脚前的地上，走远再回来可以捡）
  if (e.code === "KeyG") dropWeapon();
  if (e.code === "Digit1") switchToPrimary();
  if (e.code === "Digit2") switchToSecondary();
  if (e.code === "Digit3") switchWeapon("knife");
  if (e.code === "Digit4") switchNade();
  if (e.code === "KeyQ" && !e.repeat) quickSwitchFromInput();
  if (e.code === "KeyB" && !e.repeat) toggleBackpack();
  // （`[` / `]` 那条「面板打开时循环皮肤」的分支已随选皮肤功能一起删除，
  //   背包与聊天输入态都在写入移动键之前整体短路。）
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
});
document.addEventListener("keyup", (e) => {
  keys[e.code] = false;
  if (browseMatch()) return;
  if (e.code === "Tab") { showScoreboard(false); return; }
  if (e.code === "KeyX") { e.preventDefault(); releaseFoldingCoverPreview(); return; }
  if (e.code === "KeyC") { e.preventDefault(); releaseSkyCagePreview(); return; }
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") keys[IS_SNEAK] = false;
  if (e.code === "ControlLeft" || e.code === "ControlRight") {
    keys[IS_CROUCH] = false;
  }
});
// 切走窗口时 keyup 收不到，战绩面板会一直挂着，所以失焦也要收起来。
// 聊天同理：失焦后 keyup 收不到、输入框也丢了焦点，typing 会一直挂着。
window.addEventListener("blur", () => {
  cancelAllSkillPreviews();
  clearBackpackInput();
  if (closeBackpack()) {
    backpackResumePending = false;
    showUnlockedMenu();
  }
});

// ---------- Esc 对局菜单 ----------
function gameMenuOpen() {
  return !document.getElementById("gameMenu").classList.contains("hidden");
}
function updateGameMenu() {
  const pauseButton = document.getElementById("hudPauseBtn");
  pauseButton.setAttribute("aria-pressed", String(matchPaused));
  pauseButton.setAttribute("aria-label", matchPaused ? "继续游戏" : "暂停游戏");
  pauseButton.title = matchPaused ? "继续游戏" : "暂停游戏";
  pauseButton.textContent = matchPaused ? "▶" : "Ⅱ";
  const status = document.getElementById("gameMenuStatus");
  const message = browseMatch() ? (matchPaused ? '参观已暂停' : '第三人称参观 · 鼠标环顾 · F 切换步行与飞行') : matchPaused ? "游戏已暂停 · 计时与战场均已停止" : "对局进行中 · 可选择暂停游戏";
  if (status.textContent !== message) status.textContent = message;
  document.getElementById("gameMenuPause").textContent = matchPaused ? "继续游戏" : "暂停游戏";
  document.getElementById("gameMenuReset").disabled = dead;
  if (!document.getElementById("gameMenuSettings").classList.contains("hidden")) {
    syncRayReflectionSetting();
    syncRayLightingSetting();
  }
}
bindMouseSensitivity(document.getElementById('gameMenuSettings'),mouseSensitivity);
const rayReflectionToggle=document.getElementById('rayReflectionToggle');
const rayReflectionStatus=document.getElementById('rayReflectionStatus');
let rayReflectionEnabled=false;
try { rayReflectionEnabled=!graphicsRecoveryBoot && localStorage.getItem('cf.transportRayReflections')==='true'; }
catch { /* Keep the default when storage is unavailable. */ }
function syncRayReflectionSetting() {
  const effect=mapData?.rayReflectionStatus?.();
  const label=!rayReflectionEnabled?'关闭':effect?.reason?'已回退':'开启';
  const message=!rayReflectionEnabled?'湿甲板使用平面反射。':
    !effect?'进入运输船后生效。':
    effect.reason==='performance'?'性能不足，已切回平面反射。':
    effect.reason?'设备不支持，已切回平面反射。':
    effect.active?(effect.reduced?'运输船湿甲板正在使用低分辨率光追，仅反射船体和货物。':
      '运输船湿甲板正在使用光追，可反射船体、货物和近处角色。'):'在运输船湿甲板视角使用光追。';
  rayReflectionToggle.setAttribute('aria-pressed',String(rayReflectionEnabled));
  const indicator=rayReflectionToggle.querySelector('strong');
  if(indicator.textContent!==label)indicator.textContent=label;
  if(rayReflectionStatus.textContent!==message)rayReflectionStatus.textContent=message;
}
rayReflectionToggle.addEventListener('click',()=>{
  rayReflectionEnabled=!rayReflectionEnabled;
  try { localStorage.setItem('cf.transportRayReflections',String(rayReflectionEnabled)); }
  catch { /* Keep the selection for this session. */ }
  mapData?.setRayReflections?.(rayReflectionEnabled);
  syncRayReflectionSetting();
});
const rayLightingToggle=document.getElementById('rayLightingToggle');
const rayLightingStatus=document.getElementById('rayLightingStatus');
let rayLightingEnabled=false;
try { rayLightingEnabled=!graphicsRecoveryBoot && localStorage.getItem('cf.transportRayLighting')==='true'; }
catch { /* Keep the default when storage is unavailable. */ }
function syncRayLightingSetting() {
  const effect=mapData?.rayLightingStatus?.();
  const bounce=effect?.active ? mapData.dynamicBounceStatus?.() : null;
  const label=!rayLightingEnabled?'关闭':effect?.reason?'已回退':'开启';
  const message=!rayLightingEnabled?'使用常规阴影和预计算间接光。':
    !effect?'进入运输船后生效。':
    effect.reason==='performance'?'性能不足，已恢复常规阴影和预计算间接光。':
    effect.reason?'设备不支持，已恢复常规阴影和预计算间接光。':
    !effect.active?'等待光追光照启动。':
    bounce?.reason==='performance'?'舱门间接光计算超出预算，已恢复预计算回光。光追阳光仍然开启。':
    bounce?.reason?'光追阳光已开启，舱门使用预计算间接光。':
    bounce?.active?'光追阳光已开启，附近舱门和甲板正在追踪漫反射回光。':
    '光追阳光已开启，靠近舱门时追踪漫反射回光。';
  rayLightingToggle.setAttribute('aria-pressed',String(rayLightingEnabled));
  const indicator=rayLightingToggle.querySelector('strong');
  if (indicator.textContent!==label) indicator.textContent=label;
  if (rayLightingStatus.textContent!==message) rayLightingStatus.textContent=message;
}
rayLightingToggle.addEventListener('click',()=>{
  rayLightingEnabled=!rayLightingEnabled;
  try { localStorage.setItem('cf.transportRayLighting',String(rayLightingEnabled)); }
  catch { /* Keep the selection for this session. */ }
  mapData?.setRayLighting?.(rayLightingEnabled);
  syncRayLightingSetting();
});
function showGameMenuSettings() {
  document.getElementById("gameMenuHome").classList.add("hidden");
  document.getElementById("gameMenuSettings").classList.remove("hidden");
  syncRayReflectionSetting();
  syncRayLightingSetting();
  document.getElementById("mouseSensitivityNormal").focus();
}
function showGameMenuHome() {
  document.getElementById("gameMenuSettings").classList.add("hidden");
  document.getElementById("gameMenuHome").classList.remove("hidden");
  document.getElementById(browseMatch() ? "gameMenuResume" : "gameMenuSettingsOpen").focus();
}
function openGameMenu() {
  if (state !== "playing") return;
  sfx.cancelFlybys();
  cancelAllSkillPreviews();
  const wasOpen = gameMenuOpen();
  closeBackpack();
  backpackResumePending = false;
  clearBackpackInput();
  hud.classList.remove("hidden");
  menu.classList.add("hidden");
  gameover.classList.add("hidden");
  document.getElementById("gameMenu").classList.remove("hidden");
  // The real controls must join the modal and its keyboard focus loop.
  // A z-index inside #hud cannot escape the HUD's lower stacking context.
  document.getElementById("gameMenu").appendChild(document.getElementById("hudUtility"));
  showGameMenuHome();
  updateGameMenu();
  if (!wasOpen) document.getElementById("gameMenuResume").focus();
  releasePointerLock('menu');
}
function closeGameMenu() {
  if (gameMenuOpen()) document.activeElement?.blur();
  document.getElementById("gameMenu").classList.add("hidden");
  hud.appendChild(document.getElementById("hudUtility"));
  updateGameMenu();
}
function resumeFromGameMenu() {
  if (state !== "playing") return;
  clearBackpackInput();
  // Keep the dialog and pause until lock succeeds, so denial is recoverable.
  requestLock();
}
function toggleMatchPause() {
  if (state !== "playing" || !gameMenuOpen()) return;
  if (matchPaused) { resumeFromGameMenu(); return; }
  matchPaused = true;
  clearBackpackInput();
  sfx.cancelStreak(); sfx.cancelFlybys();
  updateGameMenu();
}
function refreshPlayerPosition() {
  if (state !== "playing" || dead || !gameMenuOpen()) return;
  const spawns = mapData.spawns?.player;
  const spawnIndex = browseMatch() ? browseSpawnIndex() : selectPlayerSpawnIndex();
  if (browseMatch()) resetBrowseWalk();
  if (spawns?.length) player.pos.fromArray(spawns[spawnIndex]);
  else player.pos.set(0, 0, bounds.hl - 6);
  placePlayerAtClearSpawn();
  rememberPlayerSpawn(spawnIndex);
  player.vel.set(0, 0, 0);
  player.yaw = mapData.spawnYaws?.player?.[spawnIndex] ?? 0; player.pitch = 0;
  player.viewDip = 0;
  player.landingView = player.landingViewVelocity = 0; player.stepLift = 0; player.groundY = player.pos.y;
  player.lastSafeGround = null;
  // This is relocation, not respawn: preserve HP, ammo, score and actedThisLife.
  setScoped(false);
  showToast("已返回复活点");
  resumeFromGameMenu();
}
function quitMatchToLobby() {
  if (state !== "playing" && state !== "over") return;
  const wasOnline = onlineMatch();
  if (browseVisitor) browseVisitor.root.visible = false;
  bioMode?.clear();
  clearTrainingTargets(true);
  document.body.classList.remove('bio-playing', 'bio-mutant', 'training-playing', 'browse-playing');
  state = "menu";
  mapData?.siteEvents?.reset();
  mapData?.wards?.reset();
  updateMapChoiceUi();
  lockRequestCancelled = true;
  matchPaused = false;
  backpackResumePending = false;
  closeBackpack(); closeGameMenu(); clearBackpackInput();
  cancelDeath(); setScoped(false); clearFlash(); resetSwitchState();
  sfx.cancelStreak(); sfx.cancelFlybys();
  for (const e of enemyManager.enemies) enemyManager.release(e);
  for (const c of enemyManager.corpses) enemyManager.release(c);
  enemyManager.enemies = []; enemyManager.corpses = [];
  grenadePool.forEach(g => scene.remove(g.mesh)); grenadePool.length = 0;
  grenadeVfx.clear();
  clearGroundItems();
  for (const cloud of smokes) for (const sprite of cloud.sprites) { sprite.visible = false; smokePool.push(sprite); }
  smokes.length = 0;
  chat.clear();
  renderTrainingPanel();
  hud.classList.add("hidden"); gameover.classList.add("hidden");
  menu.classList.remove("hidden"); viewport.classList.remove("active");
  viewport.style.visibility = 'hidden';
  if (lobby) { lobby.setResume(false); lobby.refresh(); }
  releasePointerLock('lobby');
  if (wasOnline) leaveOnlineRoom(true);
}
document.getElementById("gameMenuResume").addEventListener("click", resumeFromGameMenu);
document.getElementById("gameMenuPause").addEventListener("click", toggleMatchPause);
document.getElementById("gameMenuReset").addEventListener("click", refreshPlayerPosition);
document.getElementById("gameMenuEnd").addEventListener("click", quitMatchToLobby);
document.getElementById("gameMenuSettingsOpen").addEventListener("click", showGameMenuSettings);
document.getElementById("gameMenuSettingsBack").addEventListener("click", showGameMenuHome);

function releasePointerLock(reason) {
  fullscreenKeyboard.release();
  if (document.pointerLockElement !== viewport) return false;
  pointerUnlockIntent = reason || 'intentional';
  pointerRecoveryPending = false;
  document.exitPointerLock();
  return true;
}
function failPointerRecovery() {
  pointerRecoveryPending = false;
  if (!locked && !backpackOpen()) showUnlockedMenu();
}
function requestLock() {
  lockRequestCancelled = false;
  const protection=fullscreenKeyboard.prepare();
  if(protection){protection.then(()=>{if(!lockRequestCancelled)requestLockDirect();});return;}
  requestLockDirect();
}
function requestLockDirect() {
  if(lockRequestCancelled)return;
  try {
    const request = viewport.requestPointerLock();
    request?.catch(() => {
      if (pendingMapStart) {
        if (mapPreparedForStart) waitForMapEntryLock();
        return;
      }
      if (pointerRecoveryPending) { failPointerRecovery(); return; }
      if (!locked && !backpackOpen()) showUnlockedMenu();
    });
  } catch (error) {
    if (pendingMapStart) {
      if (mapPreparedForStart) waitForMapEntryLock();
      return;
    }
    if (pointerRecoveryPending) { failPointerRecovery(); return; }
    if (!locked && !backpackOpen()) showUnlockedMenu();
  }
}
// A denied re-lock leaves the battle dialog available for another click.
document.addEventListener("pointerlockerror", () => {
  if (pendingMapStart) {
    if (mapPreparedForStart) waitForMapEntryLock();
    return;
  }
  if (pointerRecoveryPending) { failPointerRecovery(); return; }
  if (!locked && !backpackOpen()) showUnlockedMenu();
});
document.getElementById("startBtn").addEventListener("click", async () => {
  sfx.ensure(); sfx.ui("click");
  if (selectedModeId === 'online' && !onlineReady) { showToast('等待好友加入房间', true); return; }
  await fullscreenKeyboard.prepare();
  if (mapData === mapCatalog[selectedMapId] && mapData) {
    viewport.style.visibility = 'visible';
    mapData.resumeAudio?.();
    requestLock();
  }
  else startSelectedMap();
});
document.getElementById('mapLoadRetry')?.addEventListener('click', () => {
  mapLoadScreen.classList.add('hidden');
  document.getElementById('mapLoadRetry').hidden = true;
  startSelectedMap();
});
mapLoadEnter?.addEventListener('click', () => {
  if (!pendingMapStart || !mapPreparedForStart) return;
  mapLoadEnter.hidden = true;
  mapLoadProgress(1, '正在进入地图', '正在锁定鼠标');
  requestLock();
});
document.getElementById("restartBtn").addEventListener("click", () => {
  sfx.ensure(); sfx.ui("click"); mapData?.resumeAudio?.(); requestLock();
});
document.getElementById("goLobbyBtn").addEventListener("click", () => { sfx.ui("click"); quitMatchToLobby(); });

function bindHudAction(id, handler) {
  const button = document.getElementById(id);
  if (!button) return null;
  // Prevent HUD chrome clicks from leaking into the global fire/secondary-fire handlers.
  for (const type of ["pointerdown", "mousedown", "mouseup"]) {
    button.addEventListener(type, (event) => event.stopPropagation());
  }
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    handler(button);
  });
  return button;
}

bindHudAction("hudBackpackBtn", () => toggleBackpack());
bindHudAction("hudChatBtn", () => chat.open());
bindHudAction("hudPauseBtn", () => {
  if (state !== "playing") return;
  openGameMenu();
  toggleMatchPause();
});
const hudMuteButton = bindHudAction("hudMuteBtn", (button) => {
  const muted = sfx.setMuted(!sfx.muted);
  button.setAttribute("aria-pressed", String(muted));
  button.textContent = muted ? "×" : "◖";
  button.title = muted ? "恢复声音" : "静音";
  button.setAttribute("aria-label", button.title);
});
const hudFullscreenButton = bindHudAction("hudFullscreenBtn", async (button) => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (error) {
    console.warn("无法切换全屏", error);
    showToast("浏览器未允许切换全屏", true);
  }
  button.setAttribute("aria-pressed", String(!!document.fullscreenElement));
});
document.addEventListener("fullscreenchange", () => {
  hudFullscreenButton?.setAttribute("aria-pressed", String(!!document.fullscreenElement));
});
if (hudMuteButton) hudMuteButton.setAttribute("aria-pressed", String(!!sfx.muted));

function showUnlockedMenu() {
  clearBackpackInput();
  viewport.classList.remove("active");
  if (state === "playing") openGameMenu();
  else {
    hud.classList.add("hidden");
    if (state === 'menu' && !mapLoading) viewport.style.visibility = 'hidden';
  }
}

document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === viewport;
  if (locked && lockRequestCancelled) { releasePointerLock('stale-lock'); return; }
  if (locked) {
    if (pointerRecoveryPending) pointerLockDiagnostics.recoverySuccesses++;
    pointerRecoveryPending = false;
    pointerUnlockIntent = null;
    pointerLookIgnoreUntil = performance.now() + 160;
    pointerLockClientX = null;
    pointerLockClientY = null;
    backpackUnlockPending = false;
    backpackResumePending = false;
    matchPaused = false;
    closeGameMenu();
    closeBackpack();
    hud.classList.remove("hidden");
    menu.classList.add("hidden");
    gameover.classList.add("hidden");
    viewport.classList.add("active");
    if (pendingMapStart) {
      finishPreparedMapStart();
      return;
    }
    if (state !== "playing") gameStart();
    if (lobby) lobby.setResume(false);
    return;
  }
  fullscreenKeyboard.release();
  const unlockIntent = pointerUnlockIntent;
  pointerUnlockIntent = null;
  pointerLockClientX = null;
  pointerLockClientY = null;
  cancelAllSkillPreviews();
  // 首次进图时，锁定请求与地图构建并行。浏览器若在加载过程中短暂解锁，继续停留在
  // 加载遮罩；只有地图与锁定都确认完成后才显示战场，避免刚进图就弹出系统鼠标。
  if (pendingMapStart) {
    viewport.classList.remove("active");
    if (mapPreparedForStart) waitForMapEntryLock();
    return;
  }
  // Chrome/macOS can occasionally drop Pointer Lock without an application request. The old
  // guard only covered the first 1.5s after entering a map, so a later transient loss permanently
  // opened the menu and exposed the system cursor. Recover one focused, visible, non-Escape loss
  // anywhere in the match. A second loss inside 750ms is not retried, preventing denial loops and
  // preserving a reliable way out if the browser suppresses the Escape key event.
  const lossNow = performance.now();
  const entryRecoveryAvailable = lossNow < mapEntryLockGuardUntil && !mapEntryRelockAttempted;
  const stableRecoveryAvailable = lossNow - pointerRecoveryLastAttemptAt >= 750;
  const recentEscape = lossNow - pointerLastEscapeAt < 500;
  const canRecoverUnexpectedLoss = !unlockIntent && !recentEscape && state === 'playing' &&
    !backpackOpen() && !gameMenuOpen() && document.visibilityState !== 'hidden' &&
    document.hasFocus?.() !== false && (entryRecoveryAvailable || stableRecoveryAvailable);
  if (canRecoverUnexpectedLoss) {
    if (entryRecoveryAvailable) mapEntryRelockAttempted = true;
    pointerRecoveryPending = true;
    pointerRecoveryLastAttemptAt = lossNow;
    pointerLockDiagnostics.unexpectedLosses++;
    pointerLockDiagnostics.recoveryAttempts++;
    pointerLockDiagnostics.lastLossReason = 'browser-unexpected';
    pointerLockDiagnostics.lastLossAt = lossNow;
    clearBackpackInput();
    viewport.classList.remove('active');
    pointerLookIgnoreUntil = lossNow + 300;
    requestAnimationFrame(() => {
      if (pointerRecoveryPending && state === 'playing' && !backpackOpen() && !gameMenuOpen() &&
          document.pointerLockElement !== viewport && document.visibilityState !== 'hidden' &&
          document.hasFocus?.() !== false) requestLock();
      else pointerRecoveryPending = false;
    });
    return;
  }
  pointerRecoveryPending = false;
  pointerLockDiagnostics.lastLossReason = unlockIntent || recentEscape ? (unlockIntent || 'escape') :
    document.visibilityState === 'hidden' || document.hasFocus?.() === false ? 'focus-loss' : 'unrecovered';
  pointerLockDiagnostics.lastLossAt = lossNow;
  if (backpackUnlockPending || backpackOpen()) {
    backpackUnlockPending = false;
    clearBackpackInput();
    viewport.classList.remove("active");
    if (state === "playing" && backpackOpen()) {
      // Intentional cursor mode: keep the battlefield/HUD visible, no lobby.
      hud.classList.remove("hidden");
      menu.classList.add("hidden");
      return;
    }
    if (backpackResumePending && state === "playing") {
      backpackResumePending = false;
      requestLock();
      return;
    }
  }
  backpackResumePending = false;
  showUnlockedMenu();
});
document.addEventListener("mousemove", (e) => {
  // 死亡期间不能转头：镜头归死亡视角接管（否则玩家一甩鼠标就压过转向击杀者的插值）。
  // 聊天打字期间同理 —— 指针锁还在，movementX/Y 照来，不挡就是边打字边乱转镜头。
  if (!locked || backpackOpen() || gameMenuOpen() || state !== "playing" || dead ||
      (bioMatch() && bioMode?.playerOut) || chat.isTyping()) return;
  // Pointer Lock 刚建立时，Chrome/macOS 可能把系统光标从原位置归中，并补发一帧数百像素
  // 的 movementY；失锁前也可能先送到这一帧。它不是玩家输入，直接使用会把镜头猛甩向天。
  if (performance.now() < pointerLookIgnoreUntil) return;
  if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
    if (pointerLockClientX === null) {
      pointerLockClientX = e.clientX;
      pointerLockClientY = e.clientY;
    } else if (Math.abs(e.clientX - pointerLockClientX) > 2 || Math.abs(e.clientY - pointerLockClientY) > 2) {
      return;
    }
  }
  const rawX = Number.isFinite(e.movementX) ? e.movementX : 0;
  const rawY = Number.isFinite(e.movementY) ? e.movementY : 0;
  if (Math.abs(rawX) > 240 || Math.abs(rawY) > 240) return;
  const moveX = Math.max(-160, Math.min(160, rawX));
  const moveY = Math.max(-160, Math.min(160, rawY));
  // 开镜灵敏度照抄 CS 的 `zoomSens: [40/90, 10/90]`（CS 的 zoom_sensitivity_ratio = 1），
  // 即按 FOV 等比缩放：一级 0.444、二级 0.111（原值 0.35 / 0.22 是拍脑袋定的）。
  const zoomScale = scopeStage === 2 ? 10 / 90
    : scoped && currentId === 'scar' ? SCAR_SCOPE_FOV / BASE_FOV
    : scoped ? 40 / 90 : 1;
  const sens = mouseSensitivity.radiansPerPixel(scoped && WEAPON_DEFS[currentId]?.type==='sniper',zoomScale);
  player.yaw -= moveX * sens;
  player.pitch -= moveY * sens;
  // CF 风格的轻量视模惯性只作用于手和枪；开镜时视模不可见，不积累退镜跳动。
  if (!browseMatch() && !scoped) pushLookInertia(viewmodelLookInertia, moveX, moveY);
  const lim = Math.PI / 2 - 0.05;
  player.pitch = Math.max(-lim, Math.min(lim, player.pitch));
});
// 战斗中只认浏览器报告的真实右键。macOS 的 Ctrl+左键与「Ctrl 蹲下开火」
// 在事件层无法可靠区分，因此不再把 ctrlKey + button:0 转换为右键。
function isSecondaryClick(e) {
  return e.button === 2;
}
document.addEventListener("mousedown", (e) => {
  if (browseMatch()) return;
  // 死亡期间整体不响应：既不能开镜，也不能把 fireEnabled 置 true
  // （按住不放的话，复活那一刻全自动枪会立刻续火）。
  // 聊天打字期间同理 —— 输入框上按左键不该同时开一枪。
  if (!locked || backpackOpen() || gameMenuOpen() || state !== "playing" || dead ||
      (bioMatch() && bioMode?.playerOut) || chat.isTyping()) return;
  if (bioMatch() && bioMode?.playerZombie) {
    if (e.button === 0) { e.preventDefault(); fireEnabled = false; fire(); }
    return;
  }
  if (isSecondaryClick(e)) {
    e.preventDefault();
    // 刀出鞘时右键 = **重击**（举刀下刺）。这一句必须问在 `cycleScope()` 之前：
    // 只有真右键（`button === 2`）能走到这里，所以刀的重击不会与 Ctrl 蹲下开火冲突。
    if (WEAPON_DEFS[currentId].type === "melee") { knifeHeavyHeld=true;fireEnabled=false;meleeAttack(true);return; }
    if (currentId==="m4" && activeSkinId("m4")==="ironbeastgold") {
      fireEnabled=false;ironbeastMeleeAttack();return;
    }
    cycleScope();
    return;
  }
  if (e.button === 0) { knifeHeavyHeld=false;primaryFireFromInput(); }
});
document.addEventListener("mouseup", (e) => {
  if (browseMatch()) return;
  if (e.button === 0 || e.which === 1) {fireEnabled = false;releaseGrenade();}
  if (e.button === 2) knifeHeavyHeld=false;
});
// pointer lock 下右键仍会冒泡出右键菜单。这里不再只看 locked：
// 只要已经进了战场就挡掉，避免「锁掉了 → 菜单弹出 → 右键像没反应」。
document.addEventListener("contextmenu", (e) => {
  if (locked || state === "playing") e.preventDefault();
});
// 键盘兜底：V 也能开镜（鼠标右键万一被系统/驱动吃掉时仍有路可走）
document.addEventListener("keydown", (e) => {
  // 聊天打字时不许切镜：这一处**最容易漏** —— 它没有 dead / 面板守卫，
  // 打一句 "very good" 会顺手把 AWM 的倍镜切一档。
  if (chat.isTyping() || backpackOpen() || gameMenuOpen()) return;
  if (browseMatch() || e.code !== "KeyV" || state !== "playing" || !locked) return;
  if (currentId === 'kn57' || currentId === 'awm_nature') {
    const inspectId=currentId,inspectView=admittedViews[inspectId];
    if (e.repeat || dead || matchPaused || bioMode?.playerZombie || switchBlocking() ||
        (switchState?.to===inspectId && switchState.committed && switchState.t<switchState.dur) ||
        WEAPON_STATE.reloading || WEAPON_STATE.boltT>0 || scoped || fireEnabled || !inspectView ||
        admittedFireT[inspectId] < inspectView.duration(ADMITTED_GAMEBANANA[inspectId].fireClips[Math.max(0,admittedShotN[inspectId])])) return;
    e.preventDefault();
    kn57InspectT = 0;
    return;
  }
  if (!(WEAPON_DEFS[currentId].stats || {}).zoom) return;
  e.preventDefault();
  cycleScope();
});

// ---------- 开始 / 结束 ----------
function gameStart() {
  mapData?.siteEvents?.reset(true);
  mapData?.wards?.reset();
  if (!mapAvailableForMode(selectedMapId)) throw new Error("当前模式不支持这张地图");
  cancelAllSkillPreviews();
  if (!mapData) throw new Error('地图尚未加载，无法开始对局');
  viewport.style.visibility = 'visible';
  bioMode?.clear();
  clearTrainingTargets(true);
  resetTrainingStats();
  document.body.classList.toggle('browse-playing', browseMatch());
  document.body.classList.toggle('bio-playing', bioMatch());
  document.body.classList.remove('bio-mutant');
  if (!bioMatch()) {
    document.querySelector('.rb-side.rb-a .rb-team').textContent = trainingMatch() ? '练习者' : 'BLUE';
    document.querySelector('.rb-side.rb-b .rb-team').textContent = trainingMatch() ? '训练靶' : 'RED';
    document.getElementById('limitVal').textContent = trainingMatch() ? '训练' : TDM_LIMIT;
    document.querySelector('.hud-match-details').firstChild.textContent = trainingMatch() ? '训练靶 ' : '敌人数 ';
  }
  matchPaused = false;
  closeGameMenu();
  closeBackpack();
  sfx.cancelStreak(); sfx.cancelFlybys();
  hideStreakCallout();
  state = "playing";
  playerSkills.resetMatch();
  document.getElementById('skillHud').hidden = !playerSkillsRuntimeEnabled();
  impactVfx.clear(); editions?.clear(); sfx.cancelFlybys();
  updateMapChoiceUi();
  kills = 0;
  enemyScore = 0;
  // 死亡中重开一局：必须连死亡计时一起清掉，否则新一局会继承上一局的倒计时
  // 而自己「复活」一次（面板残留 + 无端瞬移 + 冒出一句「已复活」）
  cancelDeath();
  // 新一局：收起输入框并清空聊天记录（与 killfeed 一起归零，免得上一局的台词串过来）。
  // clear() 还会把「冷场计时」重置成较短的 firstIdle —— 开局几秒内就会有人说话。
  chat.cancel();
  chat.clear();
  spawnAcc = 0;
  timeLeft = TDM_TIME;
  streakCount = 0;
  lastKillAt = -Infinity;
  updateStreakHud();   // 立刻收掉倒计时条（别等下一帧；新一局可以是暂停中开的）
  player.hp = 100;
  player.invuln = tdmMatch()&&mapData.distributedSpawns ? TDM_RESPAWN : 0;
  lastPlayerSpawnZone=null;
  const initialSpawnIndex = browseMatch() ? browseSpawnIndex() : selectPlayerSpawnIndex([]);
  if (initialSpawnIndex>=0) player.pos.fromArray(mapData.spawns.player[initialSpawnIndex]);
  else player.pos.set(0, 0, bounds.hl - 6);
  rememberPlayerSpawn(initialSpawnIndex);
  actedThisLife = false;
  emptySlot.primary = false;   // 新一局恢复完整配装（同 respawnPlayer）
  emptySlot.secondary = false;
  lifePickup.primary = null;   // 新一局不继承上一条命的拾取（同 respawnPlayer）
  lifePickup.secondary = null;
  resetLoadout();              // 上一条命留下的 setSkin 不进下一局（见 LOADOUT_DEFAULT）
  player.vel.set(0, 0, 0);
  player.yaw = mapData.spawnYaws?.player?.[initialSpawnIndex] ?? 0;
  player.pitch = 0;
  player.viewDip = 0;
  player.landingView = player.landingViewVelocity = 0;
  player.stepLift = 0;
  player.groundY = 0;   // 同 respawnPlayer：动态 groundY 不清会把玩家弹回上一局的箱顶
  player.lastSafeGround = null;
  player.eyeH = EYE;
  // 后坐归零的**权威**是下面那个逐把枪的重置循环（清 `aimPunch`），
  // 然后由末尾的 `switchWeapon → syncRecoil()` 把派生量刷成 0。这两行只是把
  // 「重置循环跑之前」的那一帧也摆正，免得中间任何一处读到一个陈旧的抬枪角。
  recoilPitch = 0;
  recoilYaw = 0;
  resetShotShake(shotShake);
  camera.rotation.set(0, 0, 0);
  curFov = BASE_FOV;
  camera.fov = BASE_FOV;
  setScoped(false);
  clearFlash();
  grenadePool.forEach((g) => scene.remove(g.mesh));
  grenadePool.length = 0;
  grenadeVfx.clear();
  // 地上的枪同理清空。**注意只 scene.remove**，不 dispose —— 几何/材质是目录里的
  // 共享对象（见 guncatalog.js 顶部）。手雷也共享素材缓存，只移除场景实例；
  // 掉落物不是。
  clearGroundItems();
  for (const c of smokes) for (const s of c.sprites) { s.visible = false; smokePool.push(s); }
  smokes.length = 0;
  // 判空：gameStart() 一旦在这里抛异常，整局会毁在「state 已置 playing、但
  // initRoster()/refillEnemies() 都没跑」的半截状态里（同 #deathScreen 那次事故，
  // 见死亡流程那节的注释）。旧 index.html 被缓存时这里就是 null。
  if (killfeed) killfeed.innerHTML = "";
  const startingPrimary = equippedPrimary();
  for (const k in owned) {
    const d = owned[k].def.stats;
    const magSize = k === startingPrimary ? magazineSizeFor(k, activeSkinId(k)) : (d.magSize ?? 0);
    owned[k].state.magSize = magSize;
    owned[k].state.mag = magSize;
    owned[k].state.reserve = startingReserve(k, d);
    owned[k].state.count = d.count ?? 0;
    owned[k].state.reloading = false;
    owned[k].state.reloadT = 0;
    resetKick(owned[k].state);
    owned[k].state.cooldown = 0;
    owned[k].state.nextFireAt = 0;
    owned[k].state.throwCd = 0;
    // CS 后坐/准星的每把枪状态一并归零（含 AWM 的拉栓）。
    resetFiringState(owned[k].state);
    owned[k].state.boltT = 0;
    owned[k].state.reScope = false;
  }
  // 新一局沿用玩家选的背包主武器（CF 也是开局带自己的背包）。
  // force=true 保证即使 currentId 已经是它，可见性与枪口火光挂载也会重做，
  // 否则第一条命的枪口火光会留在世界原点。
  // { draw: true }：开局只走出枪、且不封锁开火（见 switchWeapon 那段）。
  resetSwitchState();
  lastWeaponId = null;
  if (browseMatch()) {
    if (!browseVisitor) {
      browseVisitor = new BrowseCharacter(cloneFoxForVisit());
      scene.add(browseVisitor.root);
    }
    browseVisitor.root.traverse(mesh=>setTransportFoxSurface(mesh,selectedMapId==='transport',mapData.lightCharacterMaterial));
    browseCamera.reset(mapData, solidSurfaces);
    browseVisitor.reset(player);
    resetBrowseWalk();
    hideHumanWeaponViewmodels();
    zone13Presentation.reset();
    for (const particle of pool) {
      particle.t = particle.life;
      particle.m.visible = false;
    }
  } else switchWeapon(equippedPrimary(), true, { draw: true, rememberPrevious: false });
  // 本局的难度与敌人数：难度必须在刷人之前灌进去（Enemy.reset 会现读它定伤害/移速），
  // 敌人数必须在 initRoster() 之前定下来（名册长度 = enemyTarget）。
  applyDifficulty();
  // 旧敌人必须 release 回对象池：只清数组的话，上一局那批人的 group 还留在场景里，
  // 变成一堆不会动也不会消失的雕塑（restart 后能看到）。两个数组互不重叠。
  for (const e of enemyManager.enemies) enemyManager.release(e);
  for (const c of enemyManager.corpses) enemyManager.release(c);
  enemyManager.enemies = [];
  enemyManager.corpses = [];
  enemyManager.wave = 0;
  enemyManager.resetNamePool();
  if (browseMatch() || bioMatch() || trainingMatch() || onlineMatch()) roster = [];
  else initRoster();
  refreshEnemyCountUi();
  showScoreboard(false);
  document.getElementById("gameover").classList.add("hidden");
  menu.classList.add("hidden");
  if(tdmMatch()) matchNotice('NEW ROUND', 'FIRST TO '+TDM_LIMIT+' · '+roundTimeEl.textContent, 1500);
  hud.classList.remove("hidden");
  updateHpHud();
  updateAmmoHud();
  updateScoreHud();
  updateTimerHud();
  if (!browseMatch()) showToast(onlineMatch() ? `公网房间 ${multiplayer.room} · 1V1 开始` : trainingMatch() ? '训练模式 · 按 N 在准心位置放置 NPC' :
    bioMatch() ? '经典生化 · 感染即将开始' : '团队竞技开始');
  // 开局这里**故意没有音效**：曾有一记 `sfx.roundStart()`（船笛，`match_start` 采样），
  // 那是一段 0.97s / 基频 ≈150Hz 的持续低鸣，用户听起来就是「水牛的叫声」，已整个删除。
  // 按钮那一下仍有 `ui("click")`，所以「进入战场」不是无声的。**别再往这里加音效。**
  if (bioMatch()) {
    zone13Presentation.reset();
    bioMode.start(mapData, player);
    timeLeft = bioMode.timer;
    updateBioHud();
  } else if (tdmMatch()) refillEnemies();
  else if (onlineMatch()) beginOnlineRound();
  renderTrainingPanel();
}

// result: "win" | "lose" | "draw"
function endTDM(result) {
  sfx.cancelStreak(); sfx.cancelFlybys();
  if (result === true) result = "win";
  if (result === false) result = "lose";
  if (result === "draw" && kills !== enemyScore) result = kills > enemyScore ? "win" : "lose";
  state = "over";
  mapData?.siteEvents?.reset();
  mapData?.wards?.reset();
  cancelAllSkillPreviews();
  playerSkills.endMatch(player);
  matchPaused = false;
  closeGameMenu();
  closeBackpack();
  backpackResumePending = false;
  // 死亡中时间到 / 比分到顶：必须掐掉死亡计时。否则 3 秒后 respawnPlayer() 照跑，
  // 会在结算画面上把玩家瞬移回出生点并弹一句「已复活」。
  cancelDeath();
  setScoped(false);
  // 中途结束的一局可能正卡在收枪/出枪半路上：清掉时间线并对齐到逻辑枪，免得结算画面上
  // 那把枪永远停在半收起的位置（HUD 虽然隐藏了，但下一局 gameStart 会重挂，早清早干净）。
  resetSwitchState();
  showScoreboard(false);
  // 必须收：本函数最后一行是 document.exitPointerLock()，不先收的话输入框会卡在
  // 「open」状态而 HUD 已经隐藏（跟着失锁再收一次也行，但那时输入框已经没意义了）。
  chat.cancel();
  chat.clear();
  // 结算只切换画面，不再播放旧版临时合成的四音符提示音。
  renderGameover(result);
  gameover.classList.remove("hidden");
  hud.classList.add("hidden");
  releasePointerLock('match-end');
}

// ---------- HUD ----------
function updateHpHud() {
  const hp = Math.max(0, player.hp);
  hpVal.textContent = Math.round(hp);
  hpVal.classList.toggle("low", hp <= 30);
  updateVitals(hp, bioMatch() && bioMode?.playerZombie ? bioMode.playerMaxHealth : 100);
}
function updateAmmoHud() {
  const def = WEAPON_DEFS[currentId];
  // 有皮肤就写「AWM-紫电」（CF 的英雄级武器就是这么印在 HUD 上的），原厂只写枪名。
  // 这段判断现在收进 gunDisplayName()，与拾取/丢弃 toast、击杀信息条共用一份。
  document.getElementById("weaponName").textContent = gunDisplayName(currentId);
  document.getElementById("manualBoltHint").hidden = currentId !== 'hbr7';
  const badge = document.getElementById("bpBadge");
  if (badge) { badge.textContent = curBp + 1; badge.title = "背包 " + (curBp + 1); }
  const iconId = weaponIconId(currentId);
  if (hudWeaponIcon.dataset.weapon !== iconId) {
    const skinId = activeSkinId(currentId);
    hudWeaponIcon.innerHTML = combatWeaponIcon(currentId, "hud-gun-icon", skinId);
    hudWeaponIcon.dataset.weapon = iconId;
  }
  if (def.type === "grenade") {
    ammoMag.textContent = trainingMatch() ? "∞" : cur().state.count;
    ammoReserve.textContent = trainingMatch() ? "∞" : "0";
    ammoVal.classList.toggle("low", !trainingMatch() && cur().state.count <= 0);
    ammoFill.style.width = trainingMatch() ? "100%" : Math.min(100, (cur().state.count / cur().state.maxCount) * 100) + "%";
    ammoFill.classList.toggle("low", !trainingMatch() && cur().state.count <= 1);
  } else if (def.type === "melee") {
    ammoMag.textContent = "--";
    ammoReserve.textContent = "--";
    ammoVal.classList.remove("low");
    ammoFill.style.width = "100%";
    ammoFill.classList.remove("low");
  } else {
    ammoMag.textContent = playerSkills.combatProfile().infiniteAmmo ? "∞" : WEAPON_STATE.mag;
    ammoReserve.textContent = trainingMatch() ? "∞" : WEAPON_STATE.reserve;
    ammoVal.classList.toggle("low", !playerSkills.combatProfile().infiniteAmmo && WEAPON_STATE.mag <= 6);
    ammoFill.style.width = (playerSkills.combatProfile().infiniteAmmo ? 1 : WEAPON_STATE.mag / WEAPON_STATE.magSize) * 100 + "%";
    ammoFill.classList.toggle("low", !playerSkills.combatProfile().infiniteAmmo && WEAPON_STATE.mag <= 6);
  }
  const capacity=def.type==='grenade' ? cur().state.maxCount : WEAPON_STATE?.magSize || 1;
  updateMagazine(ammoMag.textContent==='∞' ? Infinity : Number(ammoMag.textContent), capacity, def.type==='melee', WEAPON_STATE?.reloading, Number(ammoReserve.textContent));
  if(/^\d+$/.test(ammoMag.textContent)) ammoMag.textContent=ammoMag.textContent.padStart(2,"0");
  if(/^\d+$/.test(ammoReserve.textContent)) ammoReserve.textContent=ammoReserve.textContent.padStart(3,"0");
  if (backpackOpen()) updateBackpackLoadout();
  updateScoreHud();
}
function updateScoreHud() {
  if (bioMatch() && bioMode) { updateBioHud(); return; }
  if (trainingMatch()) {
    teamScoreVal.textContent = String(trainingStats.total);
    enemyScoreVal.textContent = String(trainingTargets.length);
    document.getElementById("enemyNumVal").textContent = String(trainingTargets.length);
    aceBadge.classList.remove("active");
    return;
  }
  teamScoreVal.textContent = kills;
  enemyScoreVal.textContent = enemyScore;
  aceBadge.classList.toggle("active", kills > 0 && kills >= Math.max(0, ...roster.map(r => r.kills)));
}
function updateBioHud() {
  if (!bioMatch() || !bioMode) {
    resetBioDamagePanel();
    bioCountdown.classList.add('hidden');
    lastBioCountdownSecond = null;
    return;
  }
  const s = bioMode.status();
  if (s.phase === 'prepare' || s.phase === 'off') resetBioDamagePanel();
  else if (bioDamagePanel) bioDamagePanel.querySelector('.bio-damage-score').textContent =
    `伤害 ${Math.floor(s.playerDamage).toLocaleString('zh-CN')} · 杀敌 ${s.scoreKills} · 加成 +${Math.round((s.humanDamageMultiplier - 1) * 100)}%`;
  const preparing = s.phase === 'prepare';
  const respawning = s.phase === 'live' && s.playerZombie && s.playerRespawnT > 0;
  bioCountdown.classList.toggle('hidden', !preparing && !respawning);
  if (preparing || respawning) {
    const second = Math.max(1, Math.ceil(respawning ? s.playerRespawnT : s.time));
    bioCountdownNumber.textContent = String(second).padStart(2, '0');
    bioCountdownFill.style.width = `${Math.max(0, (respawning ? s.playerRespawnT / 3 : s.time / 20)) * 100}%`;
    bioCountdownKicker.textContent = respawning ? 'MUTANT RESPAWN' : 'BIOHAZARD WARNING';
    bioCountdownLabel.textContent = respawning ? '幽灵重生倒计时' : '距离感染爆发';
    bioCountdownHint.textContent = respawning ? '等待重生 · 继续感染佣兵' : '寻找掩体 · 准备防守';
    bioCountdown.classList.toggle('urgent', preparing && second <= 5);
    if (preparing && second <= 10 && second >= 1 && lastBioCountdownSecond !== second)
      sfx.bio(`countdown_${second}`);
    lastBioCountdownSecond = preparing ? second : null;
  } else lastBioCountdownSecond = null;
  updateHpHud();
  document.body.classList.toggle('bio-low-health', !!s.lowHealth);
  if (s.playerZombie) document.getElementById('weaponName').textContent = '生化利爪';
  teamScoreVal.textContent = String(s.humans);
  enemyScoreVal.textContent = String(s.zombies);
  const blue = document.querySelector('.rb-side.rb-a .rb-team');
  const red = document.querySelector('.rb-side.rb-b .rb-team');
  if (blue) blue.textContent = '佣兵';
  if (red) red.textContent = '幽灵';
  const center = document.getElementById('limitVal');
  if (center) center.textContent = s.phase === 'prepare' ? '感染准备' : '生化模式';
  const count = document.getElementById('enemyNumVal');
  if (count) count.textContent = s.playerZombie ? '幽灵' : '佣兵';
  const detail = document.querySelector('.hud-match-details');
  if (detail?.firstChild) detail.firstChild.textContent = '当前阵营 ';
  aceBadge.classList.remove('active');
  timeLeft = s.time;
  updateTimerHud();
}
const _bioHealthWorld = new THREE.Vector3();
const _bioHealthView = new THREE.Vector3();
const _bioHealthRayDir = new THREE.Vector3();
const _bioHealthRay = new THREE.Raycaster();
function renderBioHealth() {
  const active = state === 'playing' && bioMatch() && bioMode?.phase === 'live' && !bioMode.playerZombie;
  if (!active) {
    for (const node of bioHealthNodes.values()) node.remove();
    bioHealthNodes.clear();
    return;
  }
  camera.updateMatrixWorld();
  const alive = new Set();
  for (const z of bioMode.zombies) {
    if (z.dead || !z.group.parent) continue;
    alive.add(z);
    let node = bioHealthNodes.get(z);
    if (!node) {
      node = document.createElement('div');
      node.className = `bio-health${z.mother ? ' mother' : ''}`;
      node.innerHTML = '<span class="bio-health-row"><b></b><b></b></span><span class="bio-health-track"><i></i></span>';
      bioHealthLayer.appendChild(node);
      bioHealthNodes.set(z, node);
    }
    _bioHealthWorld.copy(z.group.position);
    _bioHealthWorld.y += 2.13;
    const distance = _bioHealthWorld.distanceTo(camera.position);
    _bioHealthView.copy(_bioHealthWorld).project(camera);
    let visible = distance < 38 && _bioHealthView.z > -1 && _bioHealthView.z < 1 &&
      Math.abs(_bioHealthView.x) < 1 && Math.abs(_bioHealthView.y) < 1;
    if (visible && obstacleFlat.length) {
      _bioHealthRayDir.copy(_bioHealthWorld).sub(camera.position).normalize();
      _bioHealthRay.set(camera.position, _bioHealthRayDir);
      _bioHealthRay.near = 0;
      _bioHealthRay.far = Math.max(0, distance - .28);
      visible = _bioHealthRay.intersectObjects(obstacleFlat, false).length === 0;
    }
    node.style.display = visible ? '' : 'none';
    if (!visible) continue;
    node.style.left = `${(_bioHealthView.x + 1) * 50}%`;
    node.style.top = `${(1 - _bioHealthView.y) * 50}%`;
    node.querySelector('.bio-health-row b:first-child').textContent = z.mother ? '母体' : z.name;
    node.querySelector('.bio-health-row b:last-child').textContent = `${Math.ceil(z.health)}/${z.maxHealth}`;
    node.querySelector('.bio-health-track i').style.width = `${z.health / z.maxHealth * 100}%`;
    node.classList.toggle('low', !!z.lowHealth);
  }
  for (const [z, node] of bioHealthNodes) if (!alive.has(z)) {
    node.remove();
    bioHealthNodes.delete(z);
  }
}
function updateTimerHud() {
  if (trainingMatch()) {
    roundTimeEl.textContent = "自由训练";
    roundTimeEl.classList.remove("low");
    return;
  }
  const t = Math.max(0, Math.ceil(timeLeft));
  const mm = String(Math.floor(t / 60)).padStart(2, "0");
  const ss = String(t % 60).padStart(2, "0");
  roundTimeEl.textContent = mm + ":" + ss;
  roundTimeEl.classList.toggle("low", t <= 60);
}

// ---------- 碰撞 ----------
// 高度感知的两条规则。地图上每个碰撞体的竖直区间都是 [0, c.h]（没有一件东西是从半空
// 开始的），所以不需要真正的 AABB 求交，这两条就够 —— 关键是**读 c.h**。
// 以前 collideAt(x,z) 只比 XZ、从不读 c.h，于是人在 6m 高空横穿地上的木箱堆照样被挡住
// —— 那就是「空气墙」的本体。
//
// 挡不挡：(x,z) 落在某碰撞体的外扩矩形里，且它的顶面高过「脚底 + 一个台阶」。
// 脚底已经高过箱顶就不挡（站在箱顶上当然不该被这只箱子挡）；
// 矮于一个台阶的也不挡（0.4m 的舷侧走道是「迈上去」，不是「撞上去」）。
//
// 可选的 `y0`（底面高度）：碰撞体的竖直区间默认是 [0, h]，只有**悬空物**（天桥、
// 舱室屋顶）才需要写 y0 —— 那种东西的下方是要能走人的。少了这一条，一座 4.9m 高的
// 天桥会把桥下的整条通道堵死（碰撞模型里没有「从下面穿过去」这个概念）。
// 判据用「底面高过玩家头顶」而不是「高过脚底」：只要 y0 ≥ 脚底 + 身高，人就从底下过。
function blockedBy(x, z, feetY, stepHeight = mapData?.stepHeight ?? STEP_H,
    ignoreRisingSteps = false, actorHeight = player.crouching ? CROUCH_TOP : PLAYER_TOP) {
  for (const c of brushCandidates(playerColliders,x,z,PLAYER_RADIUS)) {
    if(ignoreRisingSteps && c.stepSurface)continue;
    if (intersectsBrush(c,x,z,feetY,PLAYER_RADIUS,stepHeight,actorHeight,playerColliders,
      mapData?.surfaceAt,mapData?.blockerAt)) return c;
  }
  return null;
}

// A vertical fall can make the capsule overlap the side of a crate even when
// its feet are not over the top face. Resolve that rare state immediately so
// the next horizontal frame never starts from inside the box.
function depenetratePlayerFromBrushes(stepHeight = 0) {
  const actorHeight = player.crouching ? CROUCH_TOP : PLAYER_TOP;
  const escape = brushClusterEscape(playerColliders, player.pos.x, player.pos.z,
    player.pos.y, PLAYER_RADIUS, stepHeight, actorHeight,
    mapData?.surfaceAt, mapData?.blockerAt);
  if (!escape) return false;
  const moveX = escape.x - player.pos.x, moveZ = escape.z - player.pos.z;
  player.pos.x = escape.x;
  player.pos.z = escape.z;
  if (Math.abs(moveX) > 1e-7) player.vel.x = 0;
  if (Math.abs(moveZ) > 1e-7) player.vel.z = 0;
  return true;
}

function liveActorBodies() {
  if (bioMatch()) return [
    ...(bioMode?.humans.filter(h => h.alive) || []),
    ...(bioMode?.zombies.filter(z => !z.dead) || []),
  ];
  const actors = enemyManager.enemies.filter(e => !e.dead);
  if (onlineMatch() && onlinePeer && !onlinePeer.dead) actors.push(onlinePeer);
  return actors;
}

function actorSupportAt(x, z, feetY, actors) {
  let top = -Infinity;
  for (const actor of actors) {
    const p = actor.group.position;
    const candidate = p.y + PLAYER_TOP;
    if (feetY < candidate - .02) continue;
    if ((x - p.x) ** 2 + (z - p.z) ** 2 < (PLAYER_RADIUS * 2) ** 2)
      top = Math.max(top, candidate);
  }
  return top;
}

function placePlayerAtClearSpawn() {
  player.airDuckLift = 0;
  const bodies = liveActorBodies();
  if (!bodies.length) return;
  const distanceFromEnemies = (x,z) => Math.min(...bodies.map(actor=>{
    const p=actor.group?.position||actor.pos||actor.position;
    return p?Math.hypot(x-p.x,z-p.z):Infinity;
  }));
  const spawnSafety=mapData?.distributedSpawns ?
    Math.min(8,Math.max(0,distanceFromEnemies(player.pos.x,player.pos.z)-2)) : 0;
  const alternatives=[...(mapData.spawns?.player || [])];
  if(mapData?.distributedSpawns)alternatives.sort((a,b)=>
    distanceFromEnemies(b[0],b[2])-distanceFromEnemies(a[0],a[2]));
  const points = [player.pos.toArray(), ...alternatives];
  const valid = (x, y, z) => Math.abs(x) <= bounds.hw - PLAYER_RADIUS &&
    Math.abs(z) <= bounds.hl - PLAYER_RADIUS && !blockedBy(x, z, y) &&
    (!mapData?.distributedSpawns||distanceFromEnemies(x,z)>=spawnSafety) &&
    Math.abs(supportAt(x, z, y) - y) <= (mapData?.stepHeight ?? STEP_H);
  for (const [x, y, z] of points) {
    const found = findActorSpawn(x, y, z, bodies, valid);
    if (found) { player.pos.fromArray(found); return; }
  }
}

// 脚底落在哪 = 当前位置能站上去的最高台面，经典图也包括甲板以下的地道。
// 默认只取中心支撑；运输船允许较窄的真实脚底接触区，窄楼梯保留既有脚掌采样。
// 只取够得着的（c.h <= 脚底 + 一个台阶）—— 2.43m 高的集装箱顶不该在当前帧接住你。
function supportAt(x, z, feetY, stepHeight = mapData?.stepHeight ?? STEP_H) {
  let top = mapData?.floorY ?? 0;
  if (mapData?.surfaceAt) {
    // Imported maps can have rendered walkable floors below their nominal
    // floorY (Black Town's lower passages are up to 1.95m below it). Do not
    // let the fallback plane override a real mesh surface under the feet.
    top = -Infinity;
    const maxFeet=feetY+stepHeight;
    const navSurface=mapData.surfaceAt(x,z,maxFeet);
    const detailSurface=mapData.supportSurfaceAt?.(x,z,maxFeet,PLAYER_RADIUS);
    const stairSurface=stepHeight>.1 ? mapData.stairSupportSurfaceAt?.(x,z,maxFeet,PLAYER_RADIUS) : -Infinity;
    if(Number.isFinite(navSurface))top=Math.max(top,navSurface);
    if(Number.isFinite(detailSurface))top=Math.max(top,detailSurface);
    if(Number.isFinite(stairSurface))top=Math.max(top,stairSurface);
    return Number.isFinite(top) ? top : (mapData?.floorY ?? 0);
  }
  for (const c of brushCandidates(playerColliders,x,z,PLAYER_RADIUS)) {
    const surface=brushSupport(c,x,z,mapData?.footSupportRadius??0,playerColliders);
    if (surface > feetY + stepHeight) continue;
    // 悬空物（y0 > 脚底 + 一个台阶）不可能被站在上面 —— 人在它下面，顶面够不着。
    if (c.y0 !== undefined && c.y0 > feetY + stepHeight) continue;
    if (c.localStep && !brushSupportIsExposed(playerColliders,c,x,z,surface)) continue;
    top = Math.max(top, surface);
  }
  return top;
}

// ---------- 单机玩家技能 ----------
let coverPreviewHeld = false;
let coverPreviewPlacement = null;
let cagePreviewHeld = false;
let cagePreviewPlacement = null;
let playerSkillsSettingEnabled = false;
try { playerSkillsSettingEnabled = localStorage.getItem('cf.playerSkillsEnabled') === 'true'; }
catch { /* Default to disabled when storage is unavailable. */ }
function playerSkillsRuntimeEnabled() {
  return playerSkillsSettingEnabled && state === 'playing' && !browseMatch() && !onlineMatch() &&
    !(bioMatch() && (bioMode?.playerZombie || bioMode?.playerOut));
}
function playerSkillsEnabled() {
  return playerSkillsRuntimeEnabled() && !dead && !gameMenuOpen() && !backpackOpen();
}
function applyPlayerSkillsSetting(enabled, persist = false) {
  playerSkillsSettingEnabled = !!enabled;
  const button = document.getElementById('skillSettingToggle');
  button.setAttribute('aria-pressed', String(playerSkillsSettingEnabled));
  button.querySelector('strong').textContent = playerSkillsSettingEnabled ? '开启' : '关闭';
  document.getElementById('skillHud').hidden = !playerSkillsRuntimeEnabled();
  if (!playerSkillsSettingEnabled) {
    cancelAllSkillPreviews();
    playerSkills.endMatch(player);
    playerSkills.drainEvents();
  }
  if (persist) {
    try { localStorage.setItem('cf.playerSkillsEnabled', String(playerSkillsSettingEnabled)); }
    catch { /* Keep the selection for this session. */ }
  }
}
applyPlayerSkillsSetting(playerSkillsSettingEnabled);
document.getElementById('skillSettingToggle').addEventListener('click', () =>
  applyPlayerSkillsSetting(!playerSkillsSettingEnabled, true));

function togglePlayerFlight() {
  if (!playerSkillsEnabled()) return false;
  const active=playerSkills.toggleFlight(player.onGround);
  player.vel.set(0,0,0);
  player.jumpBuf=player.coyote=player.stepLift=player.viewDip=0;
  player.landingView=player.landingViewVelocity=0;
  if(active){player.onGround=false;sfx.skill('dash');}
  showToast(active?'飞行已开启 · 空格上升 · Ctrl下降 · Shift加速 · Z关闭':'飞行已关闭 · 正常下落');
  return true;
}

function skillPlacementAtCrosshair(kind = 'cover') {
  const rule = kind === 'cage' ? PLAYER_SKILL_RULES.ultimate : PLAYER_SKILL_RULES.cover;
  const origin = new THREE.Vector3(player.pos.x,
    player.pos.y + (player.crouching ? CROUCH_EYE : player.eyeH), player.pos.z);
  const direction = new THREE.Vector3(0, 0, -1).applyEuler(
    new THREE.Euler(player.pitch + recoilPitch, player.yaw + recoilYaw, 0, 'YXZ'));
  raycaster.set(origin, direction); raycaster.far = 24;
  const worldHit = raycaster.intersectObjects(solidSurfaces, false)[0];
  const base = worldHit?.point?.clone() || origin.clone().addScaledVector(direction, 10);
  const horizontal = direction.clone().setY(0);
  if (horizontal.lengthSq() < 1e-6) horizontal.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  else horizontal.normalize();
  const yaw = Math.atan2(-horizontal.x, -horizontal.z);
  const right = new THREE.Vector3(-horizontal.z, 0, horizontal.x);
  const half = (kind === 'cage' ? rule.size : rule.width) / 2;
  const bodies = [player, ...liveActorBodies()];
  const candidate = base.clone();
  const insideBounds = Math.abs(candidate.x) <= bounds.hw - half && Math.abs(candidate.z) <= bounds.hl - half;
  // 支撑面按准心实际命中点查询，不再绑定玩家脚下高度；因此可从高台向下部署，也可瞄准
  // 可站立的上层平台。额外留 0.35m 只用于包容射线命中面与支撑面之间的浮点误差。
  const supportCeiling = Number.isFinite(base.y) ? base.y + .35 : player.pos.y + .7;
  const floor = insideBounds ? supportAt(candidate.x, candidate.z, supportCeiling, 0) : -Infinity;
  candidate.y = Number.isFinite(floor) ? floor : player.pos.y;
  let actorOverlap = false;
  if (Number.isFinite(floor)) {
    actorOverlap = bodies.some(actor => {
      const p = actor === player ? player.pos : actor.group?.position || actor.pos || actor.position;
      if (!p || Math.abs(p.y - floor) > rule.height) return false;
      const dx = p.x - candidate.x, dz = p.z - candidate.z;
      const localRight = dx * right.x + dz * right.z;
      const localForward = dx * horizontal.x + dz * horizontal.z;
      if (kind === 'cage') {
        const band = rule.depth / 2 + PLAYER_RADIUS;
        const onSideWall = Math.abs(Math.abs(localRight) - half) < band && Math.abs(localForward) < half + PLAYER_RADIUS;
        const onFrontWall = Math.abs(Math.abs(localForward) - half) < band && Math.abs(localRight) < half + PLAYER_RADIUS;
        return onSideWall || onFrontWall;
      }
      return Math.abs(localRight) < half + PLAYER_RADIUS &&
        Math.abs(localForward) < rule.depth / 2 + PLAYER_RADIUS;
    });
  }
  // 地图墙体、箱子和已有屏障都不参与部署排斥：屏障可以彼此交叉，也可以嵌入地图障碍。
  // 仅保留有效地面、地图边界与角色占位校验，避免生成在半空、场外或直接卡进角色身体。
  const valid = insideBounds && Number.isFinite(floor) && !actorOverlap;
  return { position: candidate, yaw, valid };
}

function foldingCoverPlacementAtCrosshair() { return skillPlacementAtCrosshair('cover'); }
function skyCagePlacementAtCrosshair() { return skillPlacementAtCrosshair('cage'); }

function commitFoldingCover(placement, showInvalidToast = true) {
  if (!placement?.valid) {
    if (showInvalidToast) showToast('准心位置无法展开掩体', true);
    return false;
  }
  if (!playerSkills.placeCover(placement.position, placement.yaw)) {
    showToast('折叠掩体展开失败', true);
    return false;
  }
  sfx.skill('coverDeploy', placement.position);
  showToast(`折叠掩体已展开 · ${playerSkills.covers.length}个`);
  return true;
}

function updateFoldingCoverPreview() {
  if (!coverPreviewHeld) return null;
  if (!playerSkillsEnabled()) {
    cancelFoldingCoverPreview();
    return null;
  }
  coverPreviewPlacement = foldingCoverPlacementAtCrosshair();
  playerSkills.setCoverPreview(coverPreviewPlacement.position, coverPreviewPlacement.yaw,
    coverPreviewPlacement.valid);
  return coverPreviewPlacement;
}

function beginFoldingCoverPreview() {
  if (!playerSkillsEnabled()) return false;
  coverPreviewHeld = true;
  updateFoldingCoverPreview();
  return true;
}

function cancelFoldingCoverPreview() {
  coverPreviewHeld = false;
  coverPreviewPlacement = null;
  playerSkills.hideCoverPreview();
}

function updateSkyCagePreview() {
  if (!cagePreviewHeld) return null;
  if (!playerSkillsEnabled()) { cancelSkyCagePreview(); return null; }
  cagePreviewPlacement = skyCagePlacementAtCrosshair();
  playerSkills.setCagePreview(cagePreviewPlacement.position, cagePreviewPlacement.yaw,
    cagePreviewPlacement.valid);
  return cagePreviewPlacement;
}

function beginSkyCagePreview() {
  if (!playerSkillsEnabled()) return false;
  cagePreviewHeld = true; updateSkyCagePreview();
  return true;
}

function cancelSkyCagePreview() {
  cagePreviewHeld = false; cagePreviewPlacement = null;
  playerSkills.hideCagePreview();
}

function cancelAllSkillPreviews() {
  cancelFoldingCoverPreview(); cancelSkyCagePreview();
}

function commitSkyCage(placement, showInvalidToast = true) {
  if (!placement?.valid) {
    if (showInvalidToast) showToast('准心位置无法投放禁闭笼', true);
    return false;
  }
  if (!playerSkills.placeCage(placement.position, placement.yaw)) {
    showToast('天降禁闭笼投放失败', true); return false;
  }
  sfx.skill('cageDrop', placement.position);
  showToast(`天降禁闭笼投放中 · ${playerSkills.cages.length}个`);
  return true;
}

function releaseSkyCagePreview() {
  if (!cagePreviewHeld) return false;
  const enabled = playerSkillsEnabled();
  const placement = enabled ? skyCagePlacementAtCrosshair() : null;
  cancelSkyCagePreview();
  return enabled ? commitSkyCage(placement) : false;
}

function releaseFoldingCoverPreview() {
  if (!coverPreviewHeld) return false;
  const enabled = playerSkillsEnabled();
  const placement = enabled ? foldingCoverPlacementAtCrosshair() : null;
  cancelFoldingCoverPreview();
  return enabled ? commitFoldingCover(placement) : false;
}

// 调试接口仍保留一次性部署，正式键盘输入只走“按住预览、松开确认”。
function triggerFoldingCover() {
  if (!playerSkillsEnabled()) return false;
  return commitFoldingCover(foldingCoverPlacementAtCrosshair());
}

function triggerSkyCage() {
  if (!playerSkillsEnabled()) return false;
  return commitSkyCage(skyCagePlacementAtCrosshair());
}

let browseVisitor = null;
const browseCamera = new BrowseCamera();
const browseVelocity = new THREE.Vector3();
const browseAnchor = new THREE.Vector3();
const browseMotion = new THREE.Vector3();
let browseFlying = false;
function browseSpawnIndex() {
  const points = mapData.spawns?.player;
  if (!points?.length) return -1;
  const gate = selectedMapId === 'lingyin' ? points.findIndex(p => p[3] === 'gate-hall') : -1;
  return Math.max(0, gate);
}
function resetBrowseWalk() {
  browseFlying = false;
  browseVelocity.set(0, 0, 0);
  player.crouching = player.sneaking = false;
  player.airDuckLift = 0;
  player.jumpBuf = player.coyote = player.stepLift = player.viewDip = 0;
  player.landingView = player.landingViewVelocity = 0;
  player.eyeH = EYE;
  player.onGround = true;
  player.vel.set(0, 0, 0);
  clearBackpackInput();
  document.getElementById('browseHint').textContent = 'WASD 步行 · 鼠标环绕人物 · F 自由飞行 · Esc 菜单';
}
function toggleBrowseFlight() {
  if (browseFlying) {
    player.pos.copy(browseAnchor);
    resetBrowseWalk();
    return;
  }
  browseFlying = true;
  browseAnchor.copy(player.pos);
  player.vel.set(0, 0, 0);
  player.stepLift = player.viewDip = 0;
  player.landingView = player.landingViewVelocity = 0;
  document.getElementById('browseHint').textContent = 'WASD 飞行 · 空格上升 · Ctrl 下降 · Shift 加速 · F 返回起飞处';
}
function updateBrowsePlayer(dt) {
  if (browseFlying) {
    browseMotion.set(0, 0, 0);
    if (locked && !gameMenuOpen()) {
      flightMotion(browseMotion,keys,player.yaw,player.pitch);
    }
    if (gameMenuOpen() || !locked) browseVelocity.set(0, 0, 0);
    else browseVelocity.lerp(browseMotion, 1 - Math.exp(-dt * 9));
    player.pos.addScaledVector(browseVelocity, dt);
  } else {
    movePlayer(dt);
    player.viewDip = Math.max(0, player.viewDip - dt * 5.5);
    const recovery = player.stepLift > 0 ? mapData.downhillViewRecovery : mapData.uphillViewRecovery;
    player.stepLift = decayGroundViewOffset(player.stepLift, dt * (recovery ?? 2.6));
  }
  browseVisitor.update(dt, player, browseFlying, browseFlying ? browseVelocity : player.vel);
  browseCamera.update(dt, camera, player, browseVisitor);
}

function movePlayer(dt) {
  const startX=player.pos.x,startZ=player.pos.z,startedGrounded=player.onGround;
  // 死亡视角：只保留重力与落地，一切输入都不接受 —— 但**不能整块跳过这个函数**，
  // 否则在空中被打死时尸体会挂在半空 3 秒。水平速度在这段时间里按加速度自然衰减停下。
  const canAct = !dead && !(bioMatch() && bioMode?.playerOut) && !backpackOpen() && !gameMenuOpen();
  if(playerSkills.flight.active && (!playerSkillsRuntimeEnabled()||dead))playerSkills.cancelTransient(player);
  const flying=playerSkills.flight.active;
  if(flying)player.onGround=false;
  if(player.onGround || flying || !mapData?.airDuck)player.airDuckLift=0;
  const actors = dead || (bioMatch() && bioMode?.playerOut) ? [] : liveActorBodies();
  // 前 = player.yaw（与渲染、射击同源，保证 W 始终朝准星正前方）
  const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const move = new THREE.Vector3();
  if (canAct) {
    if (keys["KeyW"]) move.add(fwd);
    if (keys["KeyS"]) move.sub(fwd);
    if (keys["KeyD"]) move.add(right);
    if (keys["KeyA"]) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();

    const wantsCrouch = !flying && !!keys[IS_CROUCH];
    if(mapData?.airDuck&&!flying){
      const duckPose=duckTransition(player,wantsCrouch,true,PLAYER_TOP,CROUCH_TOP);
      if(duckPose?.crouching)applyDuckTransition(player,duckPose);
      else if(duckPose){
        // Airborne uncrouching extends the legs down. Do not extend them into
        // a crate, floor or actor; after landing they can stand upwards.
        const floorClear=duckPose.feetY>=supportAt(player.pos.x,player.pos.z,player.pos.y,0)-.001;
        const brushesClear=!blockedBy(player.pos.x,player.pos.z,duckPose.feetY,0,false,PLAYER_TOP);
        const worldClear=!mapData?.hasVerticalClearance||mapData.hasVerticalClearance(
          player.pos.x,player.pos.z,duckPose.feetY,PLAYER_TOP,PLAYER_RADIUS);
        const actorsClear=!overlapsActors(player.pos.x,duckPose.feetY,player.pos.z,actors);
        if(floorClear&&brushesClear&&worldClear&&actorsClear)applyDuckTransition(player,duckPose);
      }
    }else if(wantsCrouch)player.crouching=true;
    else if(player.crouching){
      const brushesClear=!blockedBy(player.pos.x,player.pos.z,player.pos.y,0,false,PLAYER_TOP);
      const worldClear=!mapData?.hasVerticalClearance||mapData.hasVerticalClearance(
        player.pos.x,player.pos.z,player.pos.y,PLAYER_TOP,PLAYER_RADIUS);
      if(brushesClear&&worldClear)player.crouching=false;
    }
    // CF 没有冲刺键：Shift 是静步潜行（更慢，但没有脚步声）
    player.sneaking = !flying && !!keys[IS_SNEAK] && !player.crouching;
  }

  // Player movement uses one shared ruleset in every mode. A zombie carries no
  // firearm, so it uses the same 1.0 movement weight as the normal-mode knife;
  // the former bio-only 1.05 multiplier made the same player move faster merely
  // because the match mode changed. Human weapon weights remain unchanged.
  const playerMoveScale = browseMatch() || (bioMatch() && bioMode?.playerZombie) ? 1 : weaponMoveScale(currentId);
  let speed = (player.crouching ? CROUCH_SPEED : player.sneaking ? SNEAK_SPEED : RUN_SPEED)
    * playerMoveScale;
  if (scoped && currentId !== 'scar') speed *= 0.42; // 栓动狙开镜时明显拖慢；白虎不额外改移动规则

  if (browseMatch()) speed = 3;
  const hasMoveInput = move.lengthSq() > 0;
  const target = move.multiplyScalar(speed);
  // Ground input converges quickly. Air input can steer by a bounded amount;
  // releasing a direction retains the takeoff momentum.
  const k = 1 - Math.exp(-(player.onGround ? ACCEL_GROUND : ACCEL_AIR) * dt);
  if(!flying){
    if (player.onGround || !canAct) {
      player.vel.x += (target.x - player.vel.x) * k;
      player.vel.z += (target.z - player.vel.z) * k;
    } else if (hasMoveInput) {
      steerAirMovement(player.vel, target, dt, ACCEL_AIR);
    }
  }
  if(flying){
    const flight=playerSkills.flight,r=PLAYER_SKILL_RULES.flight;
    if(canAct && locked){
      flightMotion(_skillFlightVelocity,keys,player.yaw,player.pitch,r.speed,r.fastSpeed);
      player.vel.lerp(_skillFlightVelocity,1-Math.exp(-dt*9));
      if(flight.takeoffRemaining>0){
        if(keys.ControlLeft||keys.ControlRight)flight.takeoffRemaining=0;
        else player.vel.y=Math.max(player.vel.y,Math.min(2,flight.takeoffRemaining/Math.max(dt,.001)));
      }
    }else player.vel.set(0,0,0);
  }

  // Each fresh key press queues one jump. Holding Space cannot replenish the
  // buffer after landing; a late airborne press can still queue the next jump.
  player.jumpBuf = canAct && !flying && !browseMatch()
    ? Math.max(0, player.jumpBuf - dt) : 0;
  player.coyote = player.onGround ? COYOTE_TIME : Math.max(0, player.coyote - dt);

  const exactVertical=!flying && !!mapData?.exactJumpMotion;
  if(!flying && !exactVertical)player.vel.y -= GRAVITY * dt;
  if (canAct && !flying && player.jumpBuf > 0 && player.coyote > 0) {
    // 黑色城镇的三轴几何整体放大了 1.2 倍；速度乘 sqrt(1.2) 才会让跳跃高度
    // 同步放大 1.2 倍，保住原地图里能从地面跳上的 48-unit 木箱路线。
    player.vel.y = jumpVelocityForHeightScale(JUMP_VEL, mapData?.jumpHeightScale);
    player.onGround = false;
    player.jumpBuf = 0;
    player.coyote = 0;
    sfx.jump();
  }

  // 分轴移动 + 碰撞（高度感知）。爬阶容差只属于脚踏实地的移动；空中若仍把箱顶下方
  // 0.5m 当成“可迈上去”，跳跃擦到箱侧时会在脚底尚未越过箱顶前提前放行横移。
  const staticStepHeight = player.onGround ? (mapData?.stepHeight ?? STEP_H) : 0;
  const actorHeight = player.crouching ? CROUCH_TOP : PLAYER_TOP;
  const dx = sweepActorAxis(player.pos.x, player.vel.x * dt, player.pos.z,
    player.pos.y, actors, null, 'x');
  const nx = player.pos.x + dx;
  const nextXFloor = player.onGround ? Math.max(
    supportAt(nx, player.pos.z, player.pos.y),
    actorSupportAt(nx, player.pos.z, player.pos.y, actors)) : player.pos.y;
  if (canMoveThroughBrushes(playerColliders, player.pos.x, player.pos.z, nx, player.pos.z,
      player.pos.y, PLAYER_RADIUS, staticStepHeight, actorHeight, mapData?.surfaceAt,
      mapData?.blockerAt) &&
      (!player.onGround || !(mapData?.playerCanTraverse || mapData?.canTraverse) ||
        (mapData.playerCanTraverse || mapData.canTraverse)(nx, player.pos.z, player.pos.y, staticStepHeight)) &&
      (!mapData?.canMoveSegment ||
        mapData.canMoveSegment(player.pos.x, player.pos.z, nx, player.pos.z, player.pos.y,
          staticStepHeight, actorHeight, PLAYER_RADIUS, player.onGround)) &&
      !overlapsActors(nx, nextXFloor, player.pos.z, actors)) player.pos.x = nx;
  else player.vel.x = 0;
  if (Math.abs(dx - player.vel.x * dt) > 1e-5) player.vel.x = 0;

  const dz = sweepActorAxis(player.pos.z, player.vel.z * dt, player.pos.x,
    player.pos.y, actors, null, 'z');
  const nz = player.pos.z + dz;
  const nextZFloor = player.onGround ? Math.max(
    supportAt(player.pos.x, nz, player.pos.y),
    actorSupportAt(player.pos.x, nz, player.pos.y, actors)) : player.pos.y;
  if (canMoveThroughBrushes(playerColliders, player.pos.x, player.pos.z, player.pos.x, nz,
      player.pos.y, PLAYER_RADIUS, staticStepHeight, actorHeight, mapData?.surfaceAt,
      mapData?.blockerAt) &&
      (!player.onGround || !(mapData?.playerCanTraverse || mapData?.canTraverse) ||
        (mapData.playerCanTraverse || mapData.canTraverse)(player.pos.x, nz, player.pos.y, staticStepHeight)) &&
      (!mapData?.canMoveSegment ||
        mapData.canMoveSegment(player.pos.x, player.pos.z, player.pos.x, nz, player.pos.y,
          staticStepHeight, actorHeight, PLAYER_RADIUS, player.onGround)) &&
      !overlapsActors(player.pos.x, nextZFloor, nz, actors)) player.pos.z = nz;
  else player.vel.z = 0;
  if (Math.abs(dz - player.vel.z * dt) > 1e-5) player.vel.z = 0;

  player.pos.x = Math.max(-bounds.hw, Math.min(bounds.hw, player.pos.x));
  player.pos.z = Math.max(-bounds.hl, Math.min(bounds.hl, player.pos.z));

  // 垂直 / 落地。groundY 每帧按脚下实际台面重算，不再是常量 0 ——
  // 地图特意叠了双层集装箱当架枪高点，以前永远站不上去（groundY 写死 0）。
  const prevY = player.pos.y;
  // In flight, a tread ABOVE the previous feet is a side contact, not a floor.
  // Grounded walking keeps its normal step allowance. This opt-in also avoids
  // cancelling a rising jump by snapping onto a higher stair behind the feet.
  const supportStep = flying || (mapData?.strictAirborneSupport && !player.onGround) ?
    .001 : (mapData?.stepHeight ?? STEP_H);
  player.groundY = supportAt(player.pos.x, player.pos.z, player.pos.y, supportStep);
  const vyBefore = player.vel.y;
  const verticalDelta=exactVertical?ballisticDisplacement(vyBefore,GRAVITY,dt):vyBefore*dt;
  const peakRise=exactVertical?ballisticPeakRise(vyBefore,GRAVITY,dt):Math.max(0,verticalDelta);
  const verticalDescending=verticalDelta<=0;
  player.pos.y += verticalDelta;
  if(exactVertical)player.vel.y -= GRAVITY*dt;
  if(verticalDescending&&mapData?.landingSurfaceAt){
    const tread=mapData.landingSurfaceAt(player.pos.x,player.pos.z,prevY,PLAYER_RADIUS);
    if(Number.isFinite(tread))player.groundY=Math.max(player.groundY,tread);
  }
  // Landing on a live character is vertical contact, not permission to fall
  // through their torso from an upper deck.
  if (verticalDescending) {
    for (const actor of actors) {
      const p = actor.group.position;
      const top = p.y + PLAYER_TOP;
      const radius = PLAYER_RADIUS * 2;
      if (prevY >= top - .01 && player.pos.y <= top &&
          (player.pos.x - p.x) ** 2 + (player.pos.z - p.z) ** 2 < radius * radius)
        player.groundY = Math.max(player.groundY, top);
    }
  }
  if (vyBefore > 0) {
    const head = prevY + actorHeight;
    for (const c of brushCandidates(playerColliders,player.pos.x,player.pos.z,PLAYER_RADIUS)) {
      const ceiling = brushBottom(c, player.pos.x, player.pos.z, PLAYER_RADIUS);
      if (ceiling >= head - .001 && ceiling < prevY + peakRise + actorHeight) {
        player.pos.y = Math.min(player.pos.y,ceiling - actorHeight);
        player.vel.y = Math.min(0,player.vel.y);
      }
    }
    const worldCeiling = mapData?.ceilingSurfaceAt?.(player.pos.x, player.pos.z,
      head, prevY + peakRise + actorHeight, PLAYER_RADIUS);
    if (Number.isFinite(worldCeiling)) {
      player.pos.y = Math.min(player.pos.y, worldCeiling - actorHeight);
      player.vel.y = Math.min(0,player.vel.y);
    }
  }
  if(flying && playerSkills.flight.takeoffRemaining>0){
    playerSkills.flight.takeoffRemaining=Math.max(0,playerSkills.flight.takeoffRemaining-Math.max(0,player.pos.y-prevY));
    if(player.vel.y===0)playerSkills.flight.takeoffRemaining=0;
  }
  const landingOnSupport = verticalDescending && prevY >= player.groundY - .001 &&
    player.pos.y <= player.groundY;
  // Rising vertically cannot create a new horizontal overlap. Correcting it
  // here erased the forward momentum needed to clear a jumpable crate.
  if (!player.onGround && verticalDescending && !landingOnSupport &&
      depenetratePlayerFromBrushes(0)) {
    player.pos.x = Math.max(-bounds.hw, Math.min(bounds.hw, player.pos.x));
    player.pos.z = Math.max(-bounds.hl, Math.min(bounds.hl, player.pos.z));
    player.groundY = supportAt(player.pos.x, player.pos.z, player.pos.y, supportStep);
  }
  // 走下斜坡/楼梯时做经典 step-down：上一帧在地面、落差又不超过爬阶高度，
  // 就直接贴到新台面，而不是先变成空中状态、再靠重力落下一小截。
  const snapDown = !flying && shouldSnapDownToSupport(player.onGround, vyBefore, prevY,
    player.groundY, mapData?.groundSnap ?? 0);
  if (snapDown) player.pos.y = player.groundY;
  if (player.pos.y <= player.groundY) {
    const wasAir = !player.onGround;
    player.pos.y = player.groundY;
    if (wasAir) {
      const impact = Math.min(1, Math.abs(vyBefore) / 9);
      player.viewDip = impact;     // 落地缓冲，独立于 eyeH
      player.landingViewVelocity = -.9 * impact;
      if(impact>.25)mapData?.deckImpulse?.(player.pos,4.8,.9*impact,time);
      if (mapData?.footSurface) {
        if (impact>.17) sfx.shipStep(mapData.footSurface(player.pos.x,player.pos.y,player.pos.z),impact,true);
        mapData.resetDeckStride?.();
      } else {
        if(impact>.17)mapData?.siteEvents?.foot(player.pos.x,player.pos.y,player.pos.z,true);
        sfx.land(impact);
      }
    }
    player.vel.y = 0;
    player.onGround = true;
    player.airDuckLift = 0;
    if (mapData?.voidY !== undefined)
      player.lastSafeGround = player.pos.clone();
  } else {
    // 走出箱顶 / 走道边缘也要开始下落。以前只有起跳那一支会把 onGround 置 false，
    // 一旦 groundY 变成动态的，缺这一支就会变成「半空中漂着走」。
    player.onGround = false;
  }
  if (mapData?.voidY !== undefined && player.pos.y < mapData.voidY && player.lastSafeGround) {
    player.pos.copy(player.lastSafeGround);
    player.vel.set(0, 0, 0);
    player.groundY = player.pos.y;
    player.onGround = true;
  }
  // 台阶视觉平滑：上台阶用负偏移，下台阶用正偏移，抵消脚底的一帧高度跳变，
  // 再在后续帧追到真实眼高。下行只给显式开启的地图，避免改变其他地图手感。
  const rise = player.pos.y - prevY;
  // Only consecutive grounded contacts are steps. Jumping, falling and flight
  // already move the camera with the feet; applying step lag there suppresses
  // takeoff and adds a frame-rate-dependent second landing movement.
  if (startedGrounded && player.onGround && !flying) {
    if (rise > 0.02 && mapData?.smoothGroundTransitions)
      player.stepLift = preserveCameraAcrossGroundStep(player.stepLift, rise);
    else if (rise > 0.02) player.stepLift = Math.max(-0.5, -rise);
    else if (rise < -0.02 && mapData?.smoothGroundTransitions)
      player.stepLift = preserveCameraAcrossGroundStep(player.stepLift, rise);
  }

  // 脚步声：静步 / 空中都不出声，否则按步频触发
  const hSpeed = Math.hypot(player.vel.x, player.vel.z);
  if (mapData?.deckWalk) {
    if (canAct && startedGrounded && player.onGround && hSpeed>.1) {
      const dx=player.pos.x-startX,dz=player.pos.z-startZ;
      const weight=Math.min(1,Math.hypot(dx,dz)/Math.max(.001,dt*6));
      const length=player.crouching ? .72 : player.sneaking ? .82 : .90+.45*weight;
      const surface=mapData.deckWalk(player.pos,dx,dz,player.yaw,time,length);
      if(surface && !player.sneaking && hSpeed>1.4)sfx.shipStep(surface,weight,false);
    }
  } else if (player.onGround && !player.sneaking && hSpeed > 1.4) {
    strideAcc += hSpeed * dt;
    if (strideAcc >= 2.7) {
      strideAcc = 0;
      if(!mapData?.siteEvents?.foot(player.pos.x,player.pos.y,player.pos.z,true))sfx.footstep();
    }
  } else if (!player.onGround) {
    strideAcc = 2.5; // 落地后尽快踏出第一步
  }
}

// ---------- 武器视模动画 ----------
// 开火冲击：不用「衰减振荡」包络，改用**临界阻尼弹簧**。
//   · 旧的 exp(-rate·t)·sin(freq·t) 会穿过静止位再弹回来（欠阻尼），枪看着像橡皮筋；
//     而且横向那一路写成 `kickSeed*0.6 + ek*0.4`，前半截是个**常量**偏移——
//     AK 每 0.082s 重抽一次种子，枪就每秒瞬跳 12 次新角度，即所谓「发抖」。
//   · 临界阻尼峰值在 t=1/rate 处到达、**永不过冲**，且多个冲量天然叠加
//     → 连发时枪口稳定累积上抬，这才是 CF 的全自动手感。
// rate = 1/峰值时间。表里填的就是实际最大位移/转角（冲量按 amp·rate·e 反推）。
// 视模后坐幅值 **取自 CS 的 `kick{back, up, roll, yaw}`**（`WeaponDefs.js`），
// 但**阻尼比仍是我们自己的临界阻尼**。CS 用 zeta 0.8 的欠阻尼弹簧（ω 46 rad/s、峰值在 23ms），
// 而 AGENTS.md 记着那条路会「穿过静止位再弹回来、像橡皮筋」—— 那是本项目**已经修掉**的 bug，
// 不请回来。所以只取幅值、配我们的解析解（峰值恒等于表里填的数、出现在 1/rate 秒）。
//   · CS 的角度是度，这里是弧度：AK up 2.2° = 0.0384 / roll 0.6° = 0.0105 / yaw 0.4° = 0.0070；
//     AWP up 2.6° = 0.0454 / roll 1.2° = 0.0209 / yaw 0.6° = 0.0105。`back` 本身就是米，照抄。
//   · `up`（额外的**位移**抬升）CS 没有对应的量，按本表 back:up 的既有比例（约 2.8:1）折出来。
//   · `rate` 保留我们的值 —— CS 的 23ms 峰值在 60fps 下不足两帧，看不到。1/rate 才是峰值时刻。
//   · 手枪按步枪的形状等比（CS 那边没有手枪的 kick 表）；刀与投掷物不动（CS 无对应数据）。
const KICK = {
  rifle:   { rate: 16, back: 0.029, up: 0.010, pitch: 0.044, roll: 0.013, yaw: 0.008 },
  sniper:  { rate: 8,  back: 0.055, up: 0.021, pitch: 0.052, roll: 0.024, yaw: 0.013 },
  pistol:  { rate: 18, back: 0.025, up: 0.009, pitch: 0.048, roll: 0.013, yaw: 0.008 },
  melee:   { rate: 6,  back: 0.030, up: 0.012, pitch: 0.320, roll: 0.180, yaw: 0.080 },
  grenade: { rate: 12, back: 0.030, up: 0.014, pitch: 0.090, roll: 0.038, yaw: 0.018 },
};
const KICK_AXES = ["back", "up", "pitch", "roll", "yaw"];
// 每个轴一份状态：p=当前位移，v=速度，amp=该轴单发峰值（用来定连发上限）。
function makeKickSpring() {
  const s = {};
  for (const a of KICK_AXES) s[a] = { p: 0, v: 0, amp: 0 };
  return s;
}
function resetKick(st) {
  if (!st || !st.ks) return;
  for (const a of KICK_AXES) { const k = st.ks[a]; k.p = 0; k.v = 0; }
}
// Gunfire follows the signed recoil step. Thrown items supply no aim impulse.
function triggerKick(id, lateral = Math.random() * 2 - 1, recoilScale = playerSkills.combatProfile().recoilScale) {
  const st = owned[id] && owned[id].state;
  if (!st || !st.ks) return;
  const kk = KICK[WEAPON_DEFS[id].type] || KICK.rifle;
  const imp = (amp) => amp * recoilScale * kk.rate * Math.E; // 峰值 = v0/(rate·e)
  const add = (key, amp, dir) => { const a = st.ks[key]; a.amp = amp; a.v += imp(amp) * dir; };
  add("back", kk.back, 1);
  add("up", kk.up, 1);
  add("pitch", kk.pitch, 1);
  add("roll", kk.roll, lateral);
  add("yaw", kk.yaw, lateral);
}

let bobT = 0;
const viewmodelLookInertia = createLookInertiaState();
let lookInertiaCalibrations = new WeakMap();
// Public builds omit the local Akgold model. These measured 1600×900 idle
// responses preserve its screen swing there; local builds resample the actual
// model at boot and replace this fallback.
function fallbackAkgoldLookReference() {
  const height = window.innerHeight / 900;
  return { horizontal: { x: 11.963 * height, y: 1.700 * height },
    vertical: { x: -.889 * height, y: -11.705 * height } };
}
let akgoldLookResponse = fallbackAkgoldLookReference();
const _lookDepthPoint = new THREE.Vector3();

function viewmodelFovForWeapon(id) {
  if (id === 'hbr7' && !bioMode?.playerZombie) return 65;
  const scarBlend = id === 'scar' ? scarScopeBlend * scarScopeBlend * (3 - 2 * scarScopeBlend) : 0;
  return id === 'scar' && !bioMode?.playerZombie
    ? BASE_FOV + (SCAR_SCOPE_VIEWMODEL_FOV - BASE_FOV) * scarBlend
    : id === 'kn57' && !bioMode?.playerZombie ? 54
    : id === 'awm_nature' && !bioMode?.playerZombie
      ? (VIEWMODEL_TUNER_ACTIVE ? viewmodelPoseLive.awm_nature.fov : WEAPON_TUNING.awm_nature.pose.fov)
      : BASE_FOV;
}

function lookInertiaVisualRoot(id) {
  if (id === 'hbr7' && harborView) return harborView.root;
  if (classicNades[id]) return classicNades[id].root;
  if (id === 'ak' && usesClassicAk() && classicView) return classicView.root;
  if (id === 'scar' && scarLightView) return scarLightView.root;
  if (admittedViews[id]) return admittedViews[id].root;
  if (id === 'm4') {
    const skin = activeSkinId('m4');
    if (skin === 'ironbeastgold' && ironbeastView) return ironbeastView.root;
    if (skin === 'classic' && m4cView) return m4cView.root;
  }
  if (id === 'barrett' && barrettView) return barrettView.root;
  if (id === 'deagle' && deagleFestaView) return deagleFestaView.root;
  if (id === 'knife') {
    if (activeSkinId('knife') === 'dragon' && kukriView) return kukriView.root;
    if (axeView) return axeView.root;
  }
  return authoredViews?.[id]?.root || owned[id]?.group || null;
}

// A few visible vertices per mesh describe what actually moves on screen.
// Sampling once per equipped viewmodel avoids per-frame skinning or GPU reads.
function collectLookSamples(root, fov) {
  if (!root) return [];
  root.updateMatrixWorld(true);
  const samples = [];
  const tanHalf = Math.tan(fov * Math.PI / 360);
  const aspect = window.innerWidth / window.innerHeight;
  const focal = window.innerHeight / (2 * tanHalf);
  root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry?.attributes?.position) return;
    for (let parent = mesh.parent; parent && parent !== root.parent; parent = parent.parent)
      if (!parent.visible) return;
    const positions = mesh.geometry.attributes.position;
    const stride = Math.max(1, Math.ceil(positions.count / 300));
    for (let i = 0; i < positions.count; i += stride) {
      _lookDepthPoint.fromBufferAttribute(positions, i);
      if (mesh.isSkinnedMesh && mesh.skeleton) mesh.applyBoneTransform(i, _lookDepthPoint);
      _lookDepthPoint.applyMatrix4(mesh.matrixWorld);
      const depth = -_lookDepthPoint.z;
      if (depth <= vmCamera.near * 2 || depth >= vmCamera.far) continue;
      if (Math.abs(_lookDepthPoint.x / (depth * tanHalf * aspect)) > 1.05 ||
          Math.abs(_lookDepthPoint.y / (depth * tanHalf)) > 1.05) continue;
      samples.push({ mesh, index: i, depth, x: window.innerWidth / 2 + _lookDepthPoint.x / depth * focal,
        y: window.innerHeight / 2 - _lookDepthPoint.y / depth * focal });
    }
  });
  return samples;
}

function median(values) {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)] || 0;
}

function measureLookResponse(root, samples, fov, h, v, scale) {
  const x = root.position.x, y = root.position.y;
  const rx = root.rotation.x, ry = root.rotation.y, rz = root.rotation.z;
  root.position.x += h * scale.xx + v * scale.xy;
  root.position.y += h * scale.yx + v * scale.yy;
  root.rotation.x += v * .7 * scale.rotation;
  root.rotation.y -= h * .8 * scale.rotation;
  root.rotation.z -= h * .35 * scale.rotation;
  root.updateMatrixWorld(true);
  const focal = window.innerHeight / (2 * Math.tan(fov * Math.PI / 360));
  const dx = [], dy = [];
  for (const sample of samples) {
    _lookDepthPoint.fromBufferAttribute(sample.mesh.geometry.attributes.position, sample.index);
    if (sample.mesh.isSkinnedMesh && sample.mesh.skeleton)
      sample.mesh.applyBoneTransform(sample.index, _lookDepthPoint);
    _lookDepthPoint.applyMatrix4(sample.mesh.matrixWorld);
    const depth = -_lookDepthPoint.z;
    if (depth <= vmCamera.near * 2) continue;
    dx.push(window.innerWidth / 2 + _lookDepthPoint.x / depth * focal - sample.x);
    dy.push(window.innerHeight / 2 - _lookDepthPoint.y / depth * focal - sample.y);
  }
  root.position.set(x, y, root.position.z);
  root.rotation.set(rx, ry, rz);
  root.updateMatrixWorld(true);
  return { x: median(dx), y: median(dy) };
}

function prepareAkgoldLookReference() {
  const view = admittedViews.akgold;
  if (!view) return;
  const root = view.root, pose = viewmodelPoseLive.akgold;
  const previous = { position: root.position.clone(), rotation: root.rotation.clone(),
    scale: root.scale.clone(), visible: root.visible };
  view.sample('idle_0', 0);
  root.position.set(pose.x, pose.y, pose.z);
  root.rotation.set(pose.pitch, pose.yaw, pose.roll);
  root.scale.setScalar(pose.scale);
  root.visible = true;
  const samples = collectLookSamples(root, BASE_FOV);
  const identity = { xx: 1, xy: 0, yx: 0, yy: 1, rotation: 1 };
  if (samples.length) akgoldLookResponse = {
    horizontal: measureLookResponse(root, samples, BASE_FOV, .01, 0, identity),
    vertical: measureLookResponse(root, samples, BASE_FOV, 0, .01, identity),
  };
  root.position.copy(previous.position);
  root.rotation.copy(previous.rotation);
  root.scale.copy(previous.scale);
  root.visible = previous.visible;
  root.updateMatrixWorld(true);
}

function calibrateViewmodelLook(root, fov) {
  const samples = collectLookSamples(root, fov);
  if (!samples.length) return null;
  const depth = median(samples.map(sample => sample.depth));
  const fallback = lookInertiaScreenScale(depth, fov);
  const scale = { xx: fallback.translation, xy: 0, yx: 0,
    yy: fallback.translation, rotation: fallback.rotation };
  if (root === admittedViews.akgold?.root) return { depth, fov, scale };
  const rotationOnly = { xx: 0, xy: 0, yx: 0, yy: 0, rotation: scale.rotation };
  const hRotation = measureLookResponse(root, samples, fov, .01, 0, rotationOnly);
  const vRotation = measureLookResponse(root, samples, fov, 0, .01, rotationOnly);
  const xUnit = measureLookResponse(root, samples, fov, .01, 0,
    { xx: 1, xy: 0, yx: 0, yy: 0, rotation: 0 }).x;
  const yUnit = measureLookResponse(root, samples, fov, 0, .01,
    { xx: 0, xy: 0, yx: 0, yy: 1, rotation: 0 }).y;
  if (Math.abs(xUnit) < .01 || Math.abs(yUnit) < .01) return { depth, fov, scale };
  scale.xx = (akgoldLookResponse.horizontal.x - hRotation.x) / xUnit;
  scale.yx = (akgoldLookResponse.horizontal.y - hRotation.y) / yUnit;
  scale.xy = (akgoldLookResponse.vertical.x - vRotation.x) / xUnit;
  scale.yy = (akgoldLookResponse.vertical.y - vRotation.y) / yUnit;
  // A second projection pass accounts for the median of vertices at different
  // depths; that median is not exactly the sum of two separate medians.
  for (let pass = 0; pass < 2; pass++) {
    const h = measureLookResponse(root, samples, fov, .01, 0, scale);
    const v = measureLookResponse(root, samples, fov, 0, .01, scale);
    scale.xx += (akgoldLookResponse.horizontal.x - h.x) / xUnit;
    scale.yx += (akgoldLookResponse.horizontal.y - h.y) / yUnit;
    scale.xy += (akgoldLookResponse.vertical.x - v.x) / xUnit;
    scale.yy += (akgoldLookResponse.vertical.y - v.y) / yUnit;
  }
  for (const key of ['xx', 'xy', 'yx', 'yy']) scale[key] = Math.max(-5, Math.min(5, scale[key]));
  return { depth, fov, scale };
}

function activeLookScale(root, fov) {
  const calibration = root ? lookInertiaCalibrations.get(root) : null;
  if (!calibration) {
    const fallback = lookInertiaScreenScale(null, fov);
    return { xx: fallback.translation, xy: 0, yx: 0, yy: fallback.translation,
      rotation: fallback.rotation };
  }
  const lens = Math.tan(fov * Math.PI / 360) /
    Math.tan(calibration.fov * Math.PI / 360);
  const scale = calibration.scale;
  return { xx: scale.xx * lens, xy: scale.xy * lens,
    yx: scale.yx * lens, yy: scale.yy * lens, rotation: scale.rotation * lens };
}

// 生化幽灵与人类武器是两套互斥的第一人称视模。源武器视模并不都挂在
// `owned[id].group` 下（M4A1-C、炫金雷神、巴雷特、屠龙等都有独立 root），
// 所以不能只隐藏当前武器组。统一从这里关闭所有人类视模，避免新增武器时再次漏项。
function bioZombieWeaponViewSuppressed() {
  return state === 'playing' && bioMatch() && !!bioMode?.playerZombie;
}

function hideHumanWeaponViewmodels() {
  for (const entry of Object.values(owned)) entry.group.visible = false;
  viewArms.root.visible = false;
  for (const view of [harborView, classicView, m4cView, scarLightView, ...Object.values(admittedViews), ironbeastView, barrettView,
    axeView, kukriView, deagleFestaView]) {
    if (view) view.root.visible = false;
  }
  for (const view of Object.values(classicNades)) view.root.visible = false;
  for (const view of Object.values(authoredViews || {})) view.root.visible = false;
  // 感染可能发生在开枪同一帧；把尚未消退的枪口焰与世界点光一并清掉。
  muzzleT = Infinity;
  updateMuzzleFlash(0);
}

function updateScarScopeTransition(dt) {
  const target = scoped && currentId === 'scar' && !dead && !bioZombieWeaponViewSuppressed() ? 1 : 0;
  const duration = target > scarScopeBlend ? SCAR_SCOPE_ENTER_TIME : SCAR_SCOPE_EXIT_TIME;
  const step = duration > 0 ? Math.max(0, dt) / duration : 1;
  scarScopeBlend = target > scarScopeBlend
    ? Math.min(target, scarScopeBlend + step)
    : Math.max(target, scarScopeBlend - step);
  const eased = scarScopeBlend * scarScopeBlend * (3 - 2 * scarScopeBlend);
  scarScopeEl.style.opacity = eased.toFixed(4);
  if (target > 0 || scarScopeBlend > 1e-4) scarScopeEl.classList.remove('hidden');
  else scarScopeEl.classList.add('hidden');
  scarLightView?.setScopeLensFade?.(eased);
  return eased;
}

function animateWeapon(dt) {
  const scarAdsBlend = updateScarScopeTransition(dt);
  // update() 可能在本帧刚把玩家感染。必须在任何武器 root 被重新开启之前早退，
  // 而不是等渲染末尾再补救，否则独立源视模会与利爪重叠一帧。
  if (bioZombieWeaponViewSuppressed()) {
    hideHumanWeaponViewmodels();
    return;
  }
  // 一律读**屏幕上挂着的那把枪**（vizId / vizWeapon），不是 currentId ——
  // 切枪的收枪段里两者不同，读 currentId 会让手臂与枪口火光挂在 A 枪、而姿势驱动 B 枪。
  const vid = vizId();
  const c = owned[vid];
  const def = WEAPON_DEFS[vid];
  // 即使开镜隐藏视模也继续让惯性衰减，退镜时始终从接近中性的位置恢复。
  const inertiaRoot = lookInertiaVisualRoot(vid);
  const inertiaFov = viewmodelFovForWeapon(vid);
  const lookInertia = stepLookInertia(viewmodelLookInertia, dt,
    activeLookScale(inertiaRoot, inertiaFov));
  // 发光呼吸必须在开镜早退**之前**推进，否则端着 AWM 一开镜，紫电的呼吸就停了
  // —— 开镜时枪模虽然被藏起来，但退镜那一刻的亮度会卡在半路上，看着像坏了。
  updateSkinGlow(vid);
  if(harborView)harborView.root.visible=false;
  if(classicView)classicView.root.visible=false;
  if(m4cView)m4cView.root.visible=false;
  if(scarLightView)scarLightView.root.visible=false;
  for(const v of Object.values(admittedViews))if(v)v.root.visible=false;
  if(ironbeastView)ironbeastView.root.visible=false;
  if(barrettView)barrettView.root.visible=false;
  if(axeView)axeView.root.visible=false;
  if(kukriView)kukriView.root.visible=false;
  if(deagleFestaView)deagleFestaView.root.visible=false;
  for(const v of Object.values(classicNades))v.root.visible=false;
  if(authoredViews)for(const v of Object.values(authoredViews))v.root.visible=false;
  c.gun.visible=true;viewArms.root.visible=true;
  // 开镜 / 阵亡都不显示枪模。火光跟着一起收：Sprite 挂在武器组上，组虽然隐藏了，
  // 但 muzzleT 会停在半路（这个早退不推进它），退镜/复活时会补闪一下。
  if ((scoped && vid !== 'scar') || dead) {
    c.group.visible = false;
    muzzleT = Infinity;
    updateMuzzleFlash(0);
    return;
  }
  c.group.visible = true;

  // 后坐各轴：临界阻尼弹簧的**解析解**，随 dt 步进 ——
  //   x(t) = (p + (v + r·p)·t)·e^(-r·t),  v(t) = (v - r·(v + r·p)·t)·e^(-r·t)
  // 必须用解析解而不是显式欧拉：欧拉的阻尼项在 2·r·dt > 1 时会把速度一步推成负的，
  // r=16 时 dt>31ms（即 30fps 以下）后坐直接归零、dt=0.05 时甚至爆到 2.76。
  // 解析解与帧率完全无关（已用 144/60/30/20fps 逐档核对：峰值恒等于表里的值）。
  const st = c.state;   // 后坐弹簧是**每把枪一份**的：收枪段抖动的必须是屏幕上那把
  const kk = KICK[def.type] || KICK.rifle;
  const spring = (a) => {
    const r = kk.rate;
    const B = a.v + r * a.p;
    const e = Math.exp(-r * dt);
    a.p = (a.p + B * dt) * e;
    a.v = (a.v - r * B * dt) * e;
    // 连发时冲量会一直叠加，给个上限，免得长按扫射把枪折进肩膀里
    const cap = a.amp * 1.7;
    if (a.p > cap) { a.p = cap; a.v = 0; }
    else if (a.p < -cap) { a.p = -cap; a.v = 0; }
    if (Math.abs(a.p) < 1e-5 && Math.abs(a.v) < 1e-5) { a.p = 0; a.v = 0; }
    return a.p;
  };
  const ekBack = spring(st.ks.back);
  const ekUp = spring(st.ks.up);
  const ekPitch = spring(st.ks.pitch);
  const ekRoll = spring(st.ks.roll);
  const ekYaw = spring(st.ks.yaw);

  const hSpeed = Math.hypot(player.vel.x, player.vel.z);
  const bob = viewmodelBobProfile(hSpeed, player.onGround,
    player.crouching, player.sneaking, def.type, currentId);
  bobT += dt * bob.rate;
  // 投掷物的双手更靠近镜头：仅把行走摆幅降至 15%（原 30%，用户 2026-10-10 反馈
  // 「手持投掷物移动时手臂摆动过大」，再减一半），原拉环/投掷动画不缩放。
  // 在共用 bob 处处理，使经典视模与加载失败后的回退手臂保持一致 ——
  // 下面 `classicNades[vid]` 那条路也是读同一对 bobX/bobY，所以一处改动两边同时生效。
  const bobX = Math.sin(bobT * 2) * VIEWMODEL_BOB_DISTANCE * bob.amplitude;
  const bobY = Math.sin(bobT) * VIEWMODEL_BOB_DISTANCE * bob.amplitude +
    player.landingView * .35;

  // 位移：+z 是朝玩家（后坐把枪推向肩膀），+y 向上
  const kBack = ekBack;
  const kUp = ekUp;
  // 旋转：抬枪口 + 左右甩/翻滚。横向的两个弹簧已把方向折进位移里，直接取用即可。
  const kPitch = ekPitch;
  const kYaw = ekYaw;
  const kRoll = ekRoll;

  let rDip = 0, rRot = 0, rRoll = 0, rYaw = 0;
  let reloading = false, reloadP = 0;
  // reloadHoldP 是给调试用的「定格」：非 null 时换弹时间线**不读 reloadT**，直接用它。
  // 为什么需要它：暂停 RAF 之后切姿势是不会重绘的（pause 只停循环），而恢复循环又会让
  // reloadT 继续往前走 —— 想把某一张截图停在第 40% 相位根本做不到（实测被坑过一轮，
  // 一叠"换弹相位图"其实全是静止位）。有了这个变量，循环照常跑、姿势却钉死。
  if ((st.reloading || reloadHoldP !== null) && st.reloadDur > 0) {
    reloading = true;
    // 时间边界与 viewarms.js 的换弹关键帧同源：0–16% 沉下去，76–100% 抬回来，
    // 中间 60% 枪身**保持低位不动**（那段时间手正在取弹匣/插入/拍实）。
    // 旧写法是 0–40% 下沉、55–100% 抬起 —— 枪会在手臂刚下探时就急着抬回来，
    // 两边不同步，看着像「枪在换弹、手在忙别的」。
    const p = reloadP = reloadHoldP !== null
      ? reloadHoldP
      : Math.min(st.reloadT / st.reloadDur, 1);
    const ease = (t) => t * t * (3 - 2 * t);
    const out = p < 0.16 ? ease(p / 0.16) : 1;
    const back = p >= 0.76 ? ease((p - 0.76) / 0.24) : 0;
    const phase = out - back;
    rDip = phase; rRot = phase; rRoll = phase; rYaw = phase * 0.22;
  }

  // 静止位。**这几个数不是纯审美，是「手必须进画面」反推出来的**：
  // 手心的屏幕高度 ≈ 464.6 · (y/(-z))（75° FOV、713px 高），所以握把越靠下、越靠近相机，
  // 手就越容易掉出屏幕下缘。原来 by = -0.28 时扣扳机那只手落在 NDC y ≈ -1.25（屏幕外 90px），
  // 无论手臂怎么做都看不见 —— 用户抱怨的「枪凭空浮在右下角」正是这个几何事实。
  // 现在按各武器的握把实测位置（见 viewarms.js 的锚点表）分别定：步枪保持在右下、
  // 手枪握把更靠后所以**推远一点**（-0.5 → -0.56，手才落回画面内）、投掷物抬高拿在身前。
  let bx, by, bz;
  // 近战通用握点只是素材载入失败时的静态回退；凤凰斧正常走下方 axeView 的原双手视模。
  if (def.type === "melee") { bx = 0.29; by = -0.16; bz = -0.50; }
  else if (def.type === "grenade") { bx = 0.26; by = -0.14; bz = -0.52; }
  else if (def.type === "pistol") { bx = 0.35; by = -0.16; bz = -0.64; }
  else if (vid==='barrett') { bx=.29;by=-.19;bz=-.59; }
  else if (vid==='m4') { bx=.29;by=-.18;bz=-.56; }
  else { bx = 0.30; by = -0.18; bz = -0.55; }
  const standardPose = (vid === "ak" ||
    (vid === "m4" && activeSkinId("m4") !== "ironbeastgold")) ? viewmodelPoseLive[vid] : null;
  if (standardPose) { bx = standardPose.x; by = standardPose.y; bz = standardPose.z; }

  // 换弹时的枪身位移：**往上抬、不往下沉**。
  // 这条是投影几何逼出来的，不是手感取舍 —— 弹匣井在枪局部 y=-0.155（枪身最下缘），
  // 相机投影是 px_y = 356.5 + 464.6·(y/(-z))，两个方向都在把它往画面外推：
  // 往下沉 y 更负、往近处拉 -z 更小，**都会放大偏移**。静止位算下来弹匣井就已经在
  // px_y≈671（画面高 713），再沉 0.13 直接掉到 872 —— 整段「插弹匣」全在屏幕外，
  // 玩家只看到枪沉下去、手消失、枪又回来。抬起来才是唯一能让这个动作入画的解法。
  // 原来的 -0.85rad(49°) 俯仰同理收到 -0.22，否则枪口甩出画面、弹匣井翻转朝后。
  // 切枪姿态（收枪 / 出枪）：**加性偏移**，与上面的静止位、换弹位移并列。
  // 时间线只在 update() 里推进（updateSwitch），这里只按当前 t 取姿势。
  const sw = switchPoseAt(switchState ? switchState.t : 0);
  const swDx = lookInertia.x;
  const swDy = (sw ? sw.dy : 0) + lookInertia.y, swDz = sw ? sw.dz : 0;
  const swRx = (sw ? sw.rx : 0) + lookInertia.pitch;
  const swRz = (sw ? sw.rz : 0) + lookInertia.roll;
  const swRy = (sw ? sw.ry : 0) + lookInertia.yaw;

  const mp=def.type==='melee'?knifePose((meleeHold||meleeState)?.kind,(meleeHold||meleeState)?.t||0):def.type==='grenade'?grenadePose(grenadeAction):[0,0,0,0,0,0];
  const knifeFlip=def.type==='melee'&&(meleeHold||meleeState)?.kind==='heavy'?mp[5]*.88:0;
  if(def.type==='melee') {
    knifeBind ||= {p:c.gun.position.clone(),q:c.gun.quaternion.clone()};
    const pivot=new THREE.Vector3().fromArray(ARM_ANCHORS.knife.r);
    const flip=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),knifeFlip);
    // Share the small roll between blade and wrist without twisting the forearm.
    c.gun.position.copy(knifeBind.p).sub(pivot).applyQuaternion(flip).add(pivot);
    c.gun.quaternion.copy(flip).multiply(knifeBind.q);
  }
  c.group.scale.setScalar(standardPose?.scale || 1);
  c.group.position.set(
    bx + bobX + swDx + mp[0],
    by + bobY + kUp + rDip * 0.09 + swDy + mp[1],
    bz + kBack + rDip * 0.05 + swDz + mp[2]
  );
  c.group.rotation.set(
    (standardPose?.pitch || 0) + kPitch - rRot * 0.22 + swRx + mp[3],
    (standardPose?.yaw || 0) + bobX * 0.5 + kYaw - rYaw + swRy + mp[4],
    (standardPose?.roll || 0) + (def.type === "melee" ? -1.75 : 0) + bobX + kRoll + rRoll * 0.30 + swRz + mp[5] - knifeFlip
  );

  // 组矩阵先算好：手臂与枪口光都要用它。
  // 用 `matrix` 而不是 `matrixWorld` —— 后者要等 vmScene 更新过矩阵才有意义，而这一行跑在 render 之前。
  // vmCamera 是单位变换，所以组局部坐标 == 相机局部坐标，`matrix` 就是 局部→相机 的映射。
  c.group.updateMatrix();

  // 手臂：右腕永远在握把锚点上，左腕由换弹时间线驱动。**必须在组变换写完之后**再更新，
  // 否则手臂会差一帧（组已经动过、手还停在上一帧的位置）。
  // 传进组矩阵的逆：换弹时组会沉 0.22m、俯仰 -0.85rad，腰袋那个点得反向抵消掉这组变换，
  // 屏幕位置才钉得住（否则整段下探被甩到画面外，见 viewarms.js 里 POUCH 的注释）。
  _invGroup.copy(c.group.matrix).invert();
  if (vid !== 'hbr7') viewArms.update(reloading, reloadP, _invGroup);
  if(def.type==='grenade'){viewArms.poseGrenade(grenadeAction,_invGroup);c.gun.visible=!(grenadeAction?.thrown)&&(trainingMatch()||c.state.count>0);}
  _muzzleLocal.copy(c.muzzleLocal).applyMatrix4(c.group.matrix);
  cachePlayerMuzzle(_muzzleLocal,tracerMuzzleKey(vid,activeSkinId(vid)));
  muzzleLight.position.copy(_muzzleLocal);

  if(classicNades[vid]) {
    const v=classicNades[vid],a=grenadeAction?.id===vid?grenadeAction:null;
    c.gun.visible=false;viewArms.root.visible=false;v.root.visible=true;
    v.root.position.set(bobX+swDx,bobY+swDy,swDz);v.root.rotation.set(swRx,swRy,swRz);
    // Authored fire starts with the grenade already released. Keep the held
    // pose through the release delay, then start that clip with the projectile.
    const fireStart=a?a.releaseAt:Infinity;
    const clip=a?(a.t>=fireStart?'fire':'prefire'):'idle_0';
    v.sample(clip,a?(clip==='fire'?a.t-fireStart:a.t):time%v.duration('idle_0'));
    v.gun.visible=!a?.thrown&&(trainingMatch()||c.state.count>0);
  }
  if (vid === 'hbr7' && harborView) {
    c.gun.visible = false;
    viewArms.root.visible = false;
    harborView.root.visible = true;
    harborView.root.position.set(bobX + lookInertia.x, bobY + lookInertia.y, 0);
    harborView.root.rotation.set(lookInertia.pitch, lookInertia.yaw, lookInertia.roll);
    let action = 'idle', progress = 0;
    if (switchState && !switchState.committed) {
      action = 'holster';
      progress = switchState.t / switchState.holster;
    } else if (switchState?.to === vid) {
      action = 'draw';
      progress = (switchState.t - switchState.holster) / (switchState.dur - switchState.holster);
    } else if (reloading) {
      action = 'reload';
      progress = reloadP;
    } else if (st.boltT > 0) {
      action = st.harborAction;
      progress = 1 - st.boltT / HARBOR_ACTION_SECONDS[action];
    }
    harborView.sample(action, progress, {time, ammo: st.mag, empty: st.mag === 0,
      eject: st.harborEject, shotIndex: st.harborShots});
    harborView.muzzle.getWorldPosition(_muzzleLocal);
    cachePlayerMuzzle(_muzzleLocal, vid);
    muzzleLight.position.copy(_muzzleLocal);
  }
  classicFireT+=dt;
  if(classicView&&vid==='ak'&&usesClassicAk()) {
    c.gun.visible=false;viewArms.root.visible=false;
    classicView.root.visible=true;
    const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
    const pose=viewmodelPoseLive.ak;
    classicView.root.scale.setScalar(pose.scale);
    // select.smd already owns the complete draw and charging-handle motion.
    // Do not stack the generic switch dip/rotation over that authored clip.
    classicView.root.position.set(pose.x+bobX+swDx,
      pose.y+bobY+(deploy?0:swDy),pose.z+(deploy?0:swDz));
    classicView.root.rotation.set(pose.pitch+(deploy?0:swRx),
      pose.yaw+(deploy?0:swRy),pose.roll+(deploy?0:swRz));
    // Original reload/select contain their own gun and hand movement.
    const clip=reloading?'reload':deploy?'select':
      classicFireT<classicView.duration('fire')?'fire':'idle_0';
    const t=reloading?reloadP*classicView.duration('reload'):
      deploy?(switchState.t-switchState.holster)/(switchState.dur-switchState.holster)*classicView.duration('select'):
      clip==='fire'?classicFireT:time%classicView.duration('idle_0');
    classicView.sample(clip,t);
    classicView.muzzle(_muzzleLocal);cachePlayerMuzzle(_muzzleLocal,'ak');c.group.worldToLocal(_muzzleLocal);
    muzzleShot.position.copy(_muzzleLocal);
    muzzleLight.position.copy(_muzzleLocal).applyMatrix4(c.group.matrixWorld);
  }
  scarLightFireT+=dt;
  if(scarLightView&&vid==='scar') {
    const v=scarLightView,pose=viewmodelPoseLive.scar;
    const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
    c.gun.visible=false;viewArms.root.visible=false;v.root.visible=true;
    v.root.scale.setScalar(pose.scale*(1+(SCAR_SCOPE_VIEW_SCALE-1)*scarAdsBlend));
    const hipX=pose.x+bobX+swDx,hipY=pose.y+bobY+(deploy?0:swDy),hipZ=pose.z+(deploy?0:swDz);
    const hipPitch=pose.pitch+(deploy?0:swRx),hipYaw=pose.yaw+(deploy?0:swRy),hipRoll=pose.roll+(deploy?0:swRz);
    const mix=scarAdsBlend;
    const sleeve=v.partMeshes[1];
    if(sleeve?.material){
      // 这是白虎原生袖臂网格自身的淡出，不替换手、骨骼、动作或其他枪械手臂。
      // 完整手套位于 part 0，始终保持可见；退出 ADS 时本分支也会同步恢复袖臂。
      sleeve.material.transparent=true;
      sleeve.material.opacity=1-mix;
      sleeve.visible=sleeve.material.opacity>.002;
    }
    v.root.position.set(
      hipX+(SCAR_SCOPE_VIEW_POSE.x-hipX)*mix,
      hipY+(SCAR_SCOPE_VIEW_POSE.y-hipY)*mix,
      hipZ+(SCAR_SCOPE_VIEW_POSE.z-hipZ)*mix);
    v.root.rotation.set(
      hipPitch+(SCAR_SCOPE_VIEW_POSE.pitch-hipPitch)*mix,
      hipYaw+(SCAR_SCOPE_VIEW_POSE.yaw-hipYaw)*mix,
      hipRoll+(SCAR_SCOPE_VIEW_POSE.roll-hipRoll)*mix);
    const shot=SCAR_LIGHT_FIRE_CLIPS[Math.max(0,scarLightShotN)];
    const clip=reloading?'reload':deploy?'select':scarLightFireT<v.duration(shot)?shot:'idle_0';
    const t=reloading?reloadP*v.duration('reload'):deploy?switchState.t-switchState.holster:
      clip===shot?scarLightFireT:time%v.duration('idle_0');
    const fireBlend=1-mix*(1-SCAR_SCOPE_FIRE_ANIM_SCALE);
    if(clip===shot&&mix>1e-4)v.sampleBlended(clip,t,'idle_0',time%v.duration('idle_0'),fireBlend);
    else v.sample(clip,t);
    v.muzzle(_muzzleLocal);cachePlayerMuzzle(_muzzleLocal,'scar');c.group.worldToLocal(_muzzleLocal);
    muzzleShot.position.copy(_muzzleLocal);
    muzzleLight.position.copy(_muzzleLocal).applyMatrix4(c.group.matrixWorld);
  }
  for(const id of Object.keys(admittedViews))admittedFireT[id]+=dt;
  if(admittedViews[vid]&&ADMITTED_GAMEBANANA[vid]) {
    const v=admittedViews[vid],cfg=ADMITTED_GAMEBANANA[vid],pose=viewmodelPoseLive[vid];
    const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
    c.gun.visible=false;viewArms.root.visible=false;v.root.visible=true;
    v.root.scale.setScalar(pose.scale);
    v.root.position.set(pose.x+bobX+swDx,pose.y+bobY+(deploy?0:swDy),pose.z+(deploy?0:swDz));
    v.root.rotation.set(pose.pitch+(deploy?0:swRx),pose.yaw+(deploy?0:swRy),pose.roll+(deploy?0:swRz));
    const shot=cfg.fireClips[Math.max(0,admittedShotN[vid])];
    if ((vid==='kn57'||vid==='awm_nature') && kn57InspectT!==null) {
      kn57InspectT+=dt;
      if (kn57InspectT>=v.duration('inspect')) kn57InspectT=null;
    }
    const fireDuration=vid==='awm_nature'?AWM_BOLT_DURATION:v.duration(shot);
    const clip=reloading?(WEAPON_STATE.shellReload?.phase || 'reload'):deploy?'select':admittedFireT[vid]<fireDuration?shot:
      (vid==='kn57'||vid==='awm_nature')&&kn57InspectT!==null?'inspect':'idle_0';
    const t=reloading?(WEAPON_STATE.shellReload?.elapsed ?? reloadP*v.duration('reload')):deploy?(vid==='awm_nature'
      ?awmDrawSourcePhase((switchState.t-switchState.holster)/Math.max(1e-6,switchState.dur-switchState.holster))*v.duration('select')
      :switchState.t-switchState.holster):
      clip===shot?(vid==='awm_nature'?awmBoltSourceAt(admittedFireT[vid]):admittedFireT[vid]):clip==='inspect'?kn57InspectT:time%v.duration('idle_0');
    if(vid==='awm_nature' && deploy) {
      const phase=Math.max(0,Math.min(1,(switchState.t-switchState.holster)/Math.max(1e-6,switchState.dur-switchState.holster)));
      const q=Math.min(1,phase/AWM_DRAW_TIME_SPLIT),blend=q*q*(3-2*q);
      // The weapon rises together with both authored hands; no extra skeletal
      // or bolt animation is introduced during this entrance.
      v.root.position.y-=.6*(1-blend);
      v.root.rotation.x-=.15*(1-blend);
      v.sampleBlended(clip,t,'idle_0',time%v.duration('idle_0'),blend);
    } else v.sample(clip,t);
    v.muzzle(_muzzleLocal);cachePlayerMuzzle(_muzzleLocal,vid);c.group.worldToLocal(_muzzleLocal);
    muzzleShot.position.copy(_muzzleLocal);
    muzzleLight.position.copy(_muzzleLocal).applyMatrix4(c.group.matrixWorld);
  }
  m4cFireT+=dt;
  if(m4cView&&vid==='m4'&&activeSkinId('m4')==='classic') {
    c.gun.visible=false;viewArms.root.visible=false;m4cView.root.visible=true;
    const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
    const pose=viewmodelPoseLive.m4;
    m4cView.root.scale.setScalar(pose.scale);
    // Source already owns the rifle, magazine, bolt and both hands throughout
    // draw/reload/fire. Generic switch and reload transforms would double it.
    m4cView.root.position.set(pose.x+bobX+swDx,
      pose.y+bobY+(deploy?0:swDy),pose.z+(deploy?0:swDz));
    m4cView.root.rotation.set(pose.pitch+(deploy?0:swRx),
      pose.yaw+(deploy?0:swRy),pose.roll+(deploy?0:swRz));
    const shotClip=M4C_FIRE_CLIPS[Math.max(0,m4cShotN)];
    const clip=reloading?'reload':deploy?'select':
      m4cFireT<m4cView.duration(shotClip)?shotClip:'idle_0';
    const t=reloading?reloadP*m4cView.duration('reload'):
      deploy?(switchState.t-switchState.holster)/(switchState.dur-switchState.holster)*m4cView.duration('select'):
      M4C_FIRE_CLIPS.includes(clip)?m4cFireT:time%m4cView.duration('idle_0');
    m4cView.sample(clip,t);
    m4cView.muzzle(_muzzleLocal);cachePlayerMuzzle(_muzzleLocal,'m4');c.group.worldToLocal(_muzzleLocal);
    muzzleShot.position.copy(_muzzleLocal);
    muzzleLight.position.copy(_muzzleLocal).applyMatrix4(c.group.matrixWorld);
  }
  if(ironbeastView&&vid==='m4'&&activeSkinId('m4')==='ironbeastgold') {
    c.gun.visible=false;viewArms.root.visible=false;ironbeastView.root.visible=true;
    const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
    // Unlike the stock grip-point model, this authored rig is centered around
    // its weapon bounds. Keep the whole rifle in front of vmCamera (the old
    // z≈0 placement clipped its rear half at the camera plane). select.smd
    // already contains the complete draw and charging action, so do not cover
    // it with the generic switch dip/rotation while that source clip is active.
    const pose=viewmodelPoseLive.ironbeast;
    ironbeastView.root.scale.setScalar(pose.scale);
    ironbeastView.root.position.set(pose.x+bobX+swDx,
      pose.y+bobY+(deploy?0:swDy),pose.z+(deploy?0:swDz));
    ironbeastView.root.rotation.set(pose.pitch+(deploy?0:swRx),
      pose.yaw+(deploy?0:swRy),pose.roll+(deploy?0:swRz));
    ironbeastFireT+=dt;
    const melee=ironbeastMeleeState;
    for(const effect of ironbeastView.effects)effect.visible=!melee;
    const shotClip=IRONBEAST_FIRE_CLIPS[Math.max(0,ironbeastShotN)];
    const clip=melee?'knife-attack':reloading?'reload':deploy?'select':ironbeastFireT<ironbeastView.duration(shotClip)?shotClip:'idle_0';
    const t=melee?melee.t:reloading?reloadP*ironbeastView.duration('reload'):
      deploy?(switchState.t-switchState.holster)/(switchState.dur-switchState.holster)*ironbeastView.duration('select'):
      IRONBEAST_FIRE_CLIPS.includes(clip)?ironbeastFireT:time%ironbeastView.duration('idle_0');
    ironbeastView.sample(clip,t);
    ironbeastView.muzzle(_muzzleLocal);cachePlayerMuzzle(_muzzleLocal,'ironbeast');c.group.worldToLocal(_muzzleLocal);
    muzzleShot.position.copy(_muzzleLocal);muzzleLight.position.copy(_muzzleLocal).applyMatrix4(c.group.matrixWorld);
  }
  if(barrettView&&vid==='barrett') {
    c.gun.visible=false;viewArms.root.visible=false;barrettView.root.visible=true;
    // The source SMD is authored around the model origin. Present the long
    // rifle side-on in the lower-right CF viewmodel composition. The authored
    // full-size source pose is fit to the screen as a whole at load time.
    const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
    // draw.smd already contains the complete gun-and-hands deploy/bolt motion.
    // While it plays, do not layer the generic switch dip/rotation over it.
    const pose=viewmodelPoseLive.barrett;
    barrettView.root.scale.setScalar(pose.scale);
    barrettView.root.position.set(pose.x+bobX+swDx,
      pose.y+bobY+(deploy?0:swDy),pose.z+(deploy?0:swDz));
    barrettView.root.rotation.set(pose.pitch+(deploy?0:swRx),
      pose.yaw+(deploy?0:swRy),pose.roll+(deploy?0:swRz));
    barrettFireT+=dt;
    const clip=reloading?'reload':deploy?'select':barrettFireT<barrettBoltCycleDuration()?'fire':'idle_0';
    const t=reloading?reloadP*barrettView.duration('reload'):
      deploy?(switchState.t-switchState.holster)/(switchState.dur-switchState.holster)*barrettView.duration('select'):
      clip==='fire'?barrettFireSourceAt(barrettFireT):time%barrettView.duration('idle_0');
    barrettView.sample(clip,t);
    barrettView.muzzle(_muzzleLocal);cachePlayerMuzzle(_muzzleLocal,'barrett');c.group.worldToLocal(_muzzleLocal);
    muzzleShot.position.copy(_muzzleLocal);
    muzzleLight.position.copy(_muzzleLocal).applyMatrix4(c.group.matrixWorld);
  }
  if(deagleFestaView&&vid==='deagle') {
    c.gun.visible=false;viewArms.root.visible=false;deagleFestaView.root.visible=true;
    const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
    const pose=viewmodelPoseLive.deagle;
    deagleFestaView.root.scale.setScalar(pose.scale);
    deagleFestaView.root.position.set(pose.x+bobX+swDx,
      pose.y+bobY+(deploy?0:swDy),pose.z+(deploy?0:swDz));
    deagleFestaView.root.rotation.set(pose.pitch+(deploy?0:swRx),
      pose.yaw+(deploy?0:swRy),pose.roll+(deploy?0:swRz));
    deagleFireT+=dt;
    const shotClip=DEAGLE_FIRE_CLIPS[Math.max(0,deagleShotN)];
    const clip=reloading?'reload':deploy?'select':
      deagleFireT<deagleFestaView.duration(shotClip)?shotClip:'idle_0';
    const t=reloading?reloadP*deagleFestaView.duration('reload'):
      deploy?(switchState.t-switchState.holster)/(switchState.dur-switchState.holster)*deagleFestaView.duration('select'):
      DEAGLE_FIRE_CLIPS.includes(clip)?deagleFireT:time%deagleFestaView.duration('idle_0');
    deagleFestaView.sample(clip,t);
    deagleFestaView.muzzle(_muzzleLocal);cachePlayerMuzzle(_muzzleLocal,'deagle');c.group.worldToLocal(_muzzleLocal);
    muzzleShot.position.copy(_muzzleLocal);
    muzzleLight.position.copy(_muzzleLocal).applyMatrix4(c.group.matrixWorld);
  }
  if(kukriView&&vid==='knife'&&activeSkinId('knife')==='dragon') {
    c.gun.visible=false;viewArms.root.visible=false;kukriView.root.visible=true;
    const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
    const pose=viewmodelPoseLive.kukri;
    kukriView.root.scale.setScalar(pose.scale);
    kukriView.root.position.set(pose.x+bobX+swDx,pose.y+bobY+(deploy?0:swDy),pose.z+(deploy?0:swDz));
    kukriView.root.rotation.set(pose.pitch+(deploy?0:swRx),pose.yaw+(deploy?0:swRy),pose.roll+(deploy?0:swRz));
    const attack=meleeHold||meleeState,kind=attack?.kind;
    const clip=kind?(attack.sourceClip||KUKRI_CLIP_BY_ATTACK[kind]):deploy?'select':'idle_0';
    const interval=kind?meleeMode(kind).interval:kukriView.duration(clip);
    const t=attack?attack.t/interval*kukriView.duration(clip):deploy?
      (switchState.t-switchState.holster)/(switchState.dur-switchState.holster)*kukriView.duration('select'):
      time%kukriView.duration('idle_0');
    kukriView.sample(clip,t);
  }
  if(axeView&&vid==='knife') {
    if(activeSkinId('knife')!=='dragon') {
    c.gun.visible=false;viewArms.root.visible=false;axeView.root.visible=true;
    const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
    const pose=viewmodelPoseLive.knife;
    axeView.root.scale.setScalar(pose.scale);
    axeView.root.position.set(pose.x+bobX+swDx,
      pose.y+bobY+(deploy?0:swDy),pose.z+(deploy?0:swDz));
    axeView.root.rotation.set(pose.pitch+(deploy?0:swRx),
      pose.yaw+(deploy?0:swRy),pose.roll+(deploy?0:swRz));
    const attack=meleeHold||meleeState;
    const kind=attack?.kind;
    const clip=kind?AXE_CLIP_BY_ATTACK[kind]:deploy?'select':'idle_0';
    const interval=kind?KNIFE[kind].interval:axeView.duration(clip);
    const t=attack?attack.t/interval*axeView.duration(clip):deploy?
      (switchState.t-switchState.holster)/(switchState.dur-switchState.holster)*axeView.duration('select'):
      time%axeView.duration('idle_0');
    axeView.sample(clip,t);
    }
  }
  if(authoredViews && ((vid === 'deagle' && !deagleFestaView) ||
      (vid === 'knife' && activeSkinId('knife')==='dragon' && !kukriView) ||
      (vid === 'knife' && activeSkinId('knife')!=='dragon' && !axeView))) {
    const v=authoredViews[vid];
    c.gun.visible=false;
    if(vid==='knife')viewArms.root.visible=true;
    v.root.visible=true;
    if(vid==='knife') {
      const pose=viewmodelPoseLive.knife;
      v.root.scale.setScalar(pose.scale);
      v.root.position.set(pose.x+bobX+swDx,pose.y+bobY+swDy,pose.z+swDz);
      v.root.rotation.set(pose.pitch+swRx,pose.yaw+swRy,pose.roll+swRz);
      const attack=meleeHold||meleeState;
      const kind=attack?.kind;
      const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
      const name=kind==='light'||kind==='thrust'||kind==='heavy'?kind:deploy?'draw':'idle';
      const dur=KNIFE[kind]?.interval||v.duration(name);
      const t=attack?attack.t/dur*v.duration(name):deploy?
        (switchState.t-switchState.holster)/(switchState.dur-switchState.holster)*v.duration('draw'):
        time%v.duration('idle');
      v.sample(name,t);
      viewArms.followAuthoredKnifeHands(v.rightHandCamera(_authoredRight),
        v.leftHandCamera(_authoredLeft), _invGroup);
    } else {
      const pose=viewmodelPoseLive.deagle;
      v.root.scale.setScalar(pose.scale);
      v.root.position.set(pose.x+bobX+swDx,pose.y+bobY+swDy,pose.z+swDz);
      v.root.rotation.set(pose.pitch+swRx,pose.yaw+swRy,pose.roll+swRz);
      deagleFireT+=dt;
      const deploy=switchState?.to===vid&&switchState.committed&&switchState.t<switchState.dur;
      const shotClip=['shoot','shoot2','shoot3'][Math.max(0,deagleShotN)];
      const name=reloading?'reload':deploy?'draw':deagleFireT<.38?shotClip:moving?'walk':'idle';
      const t=name==='reload'?reloadP*v.duration('reload'):
        name==='draw'?(switchState.t-switchState.holster)/(switchState.dur-switchState.holster)*v.duration('draw'):
        name.startsWith('shoot')?deagleFireT/.38*v.duration(name):
        name==='walk'?time*8%v.duration('walk'):time%v.duration('idle');
      v.sample(name,t);
      viewArms.followAuthoredRightHand(v.rightHandCamera(_authoredRight),_invGroup);
      if(reloading)viewArms.followAuthoredReloadHand(v.leftHandCamera(_authoredLeft),_invGroup);
      if(v.muzzleCamera(_authoredMuzzle)) {
        cachePlayerMuzzle(_authoredMuzzle,tracerMuzzleKey(vid,activeSkinId(vid)));
        muzzleShot.position.copy(_authoredMuzzle).applyMatrix4(_invGroup);
        muzzleLight.position.copy(_authoredMuzzle);
      }
    }
  }
  if (inertiaRoot && !lookInertiaCalibrations.has(inertiaRoot) &&
      !switchState && !reloading && !scoped && !meleeState && !grenadeAction &&
      Math.abs(viewmodelLookInertia.x) < .001 && Math.abs(viewmodelLookInertia.y) < .001) {
    const calibration = calibrateViewmodelLook(inertiaRoot, inertiaFov);
    if (calibration) lookInertiaCalibrations.set(inertiaRoot, calibration);
  }
  // 枪口焰的涨消。放在最后：它不改枪/手的位姿，但要用本帧的 dt。
  if(editions){
    const action=vid==='knife' && (meleeHold||meleeState);
    editions.pose(vid,activeSkinId(vid),time,camera,action?KNIFE[action.kind].interval:0);
  }
  updateMuzzleFlash(dt);
}
const _muzzleLocal = new THREE.Vector3();
const _invGroup = new THREE.Matrix4(); // 武器组矩阵的逆（相机空间 → 组局部），换弹时手臂用
const _authoredLeft = new THREE.Vector3();
const _authoredRight = new THREE.Vector3();
const _authoredMuzzle = new THREE.Vector3();

// 换弹姿势定格（调试用，见 __tactical.poseReload）
let reloadHoldP = null;

// ---------- 主循环 ----------
function update(dt, rawDt) {
  if (bioMode?.playerZombie) kn57InspectT=null;
  if (state === "playing" && matchPaused) return;
  time += dt;
  cross.classList.toggle("hit", time < crosshairHitUntil);
  if (mapData && !mapLoading && menu.classList.contains('hidden') && mapData.update)
    mapData.update(time, dt, camera); // 大厅不推进已缓存地图的环境动画
  if (browseMatch() && state === "playing") {
    updateBrowsePlayer(dt);
    sfx.updateListener(camera.position, player.yaw);
    return;
  }
  updateSmokes(dt);
  updateFlash(dt);
  updatePool(dt);
  sfx.updateListener(listenerEye(), player.yaw);
  // 聊天：行寿命 / 限流冷却 / 应答延迟 / 冷场计时全部由 dt 推进（绝不用 setTimeout 或
  // CSS 动画 —— 那样跟不上 __tactical.pause()，也没法在无头测试里定步长快进）。
  // 放在下面那行 `state !== "playing"` 的 return **之前**：结算画面上已有的行也能淡完。
  // 训练靶不是实战队员：保留玩家手动聊天，但不让静止靶自动刷战术台词。
  if (!trainingMatch()) chat.update(dt);
  // 连杀窗口过期就把计数归零。**单靠 onKill 里那次过期判定是不够的**：那条只在「下一次
  // 击杀」时才跑，中间这几个秒里 `streak()` 读口会一直报一个早就该没了的数（调试和测试都
  // 会被它骗）。两条判定用的是同一个比较，不会互相打架。
  if (streakCount > 0 && time - lastKillAt > STREAK_WINDOW) streakCount = 0;
  // 连杀窗口倒计时条（每帧写 width，同死亡面板那条）。放在 `state !== "playing"` 的
  // return **之前**：结算的一瞬间它也得立刻收掉，而不是停在最后一帧。
  updateStreakHud();
  // 切枪时间线。放在 `state !== "playing"` 的 return **之前**：结算/菜单画面上也要能走完
  // （否则中途结束的一局会把枪永远钉在半收起的位置）。暂停（pause 只停 RAF）期间它自然冻住。
  updateSwitch(dt);
  // 小地图。放在 `state !== "playing"` 的 return **之前**：结算画面上它也照常刷新，
  // 且 `pause()` 期间自然冻住并保留最后一帧（便于 CDP 截图）。
  // 全部 DOM/2D-canvas，**零 WebGL 调用** —— 不进 renderer.info，
  // `renderStats().callsPerFrame` 不应因它变化。
  updateMinimap(dt);
  zone13Presentation.update(dt, bioMode?.status?.() || null, bioMatch());

  if (state !== "playing") return;

  // 回合计时：时间到按比分判胜负
  if (tdmMatch() || onlineMatch()) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateTimerHud();
      if (!onlineMatch()) endTDM(kills === enemyScore ? "draw" : kills > enemyScore ? "win" : "lose");
      return;
    }
    updateTimerHud();
  } else if (bioMatch()) {
    timeLeft = bioMode?.timer ?? 0;
    updateTimerHud();
  } else {
    updateTimerHud();
  }

  decayPunch(dt);
  updateBolt(dt);

  // 死亡视角与复活无敌都按**墙上时钟**推进（不用 setTimeout，才能跟着暂停一起冻结）。
  // 到点才真正复活 —— 原地不动地站满这 3 秒，正是「看自己怎么死的」那段时间。
  // 必须用 rawDt 而不是 dt：dt 被 clamp 到 0.05，低帧率下 3 秒会拉长成
  // 「20fps → 3 秒变 6 秒、软渲染 1.6fps → 37 秒」，看起来就是死机卡住（实测踩到）。
  // 上限 1 秒只是防标签页切回来时 rawDt 是个巨大的数、一帧就把死亡跳过。
  const ddt = Math.min(1, Number.isFinite(rawDt) && rawDt > 0 ? rawDt : dt);
  let respawnedThisFrame = false;
  if (dead) {
    deathT -= ddt;
    stepDeathCam(ddt);
    updateDeathBar(1 - Math.max(0, deathT) / DEATH_DELAY);
    if (deathT <= 0) {
      // 复活过程一旦抛异常，必须在这里兜住：update() 走不完 → renderer.render 永不执行
      // → 画面彻底冻住，而且 dead 永远为 true，下一帧再抛一次，永远出不来。
      // 这层兜底保证「无论复活里坏成什么样，死亡态一定会解除」。
      try {
        respawnPlayer();
        respawnedThisFrame = true;
      } catch (err) {
        console.error("[复活失败]", err);
        cancelDeath();
      }
    }
  }

  if (coverPreviewHeld) updateFoldingCoverPreview();
  if (cagePreviewHeld) updateSkyCagePreview();
  const coversBeforeUpdate = playerSkills.snapshot().cover.items;
  const skillsActive = playerSkillsRuntimeEnabled();
  document.getElementById('skillHud').hidden = !skillsActive;
  playerSkills.update(dt, player, skillsActive);
  for (const event of playerSkills.drainEvents()) {
    if (event.type === 'cageLanded') sfx.skill('cageImpact', event.position);
    else if (event.type === 'cageFaceBreak') sfx.skill('cageBreak', event.position);
  }
  const coversAfterUpdate = playerSkills.snapshot().cover.items;
  if (coversAfterUpdate.length < coversBeforeUpdate.length) {
    const remaining = new Set(coversAfterUpdate.map(item => item.position.join(',')));
    const removed = coversBeforeUpdate.find(item => !remaining.has(item.position.join(',')));
    sfx.skill('coverBreak', removed ? new THREE.Vector3(...removed.position) : undefined);
  }

  // Interpolate the displayed FOV. The firing cone is projected using this frame's camera.
  const skillCamera = playerSkills.cameraProfile(player.yaw);
  const baseTargetFov = scoped && currentId === 'scar' ? SCAR_SCOPE_FOV
    : scopeStage === 2 ? SCOPE_FOV2 : scoped ? SCOPE_FOV : BASE_FOV;
  const targetFov = baseTargetFov + (scoped ? 0 : skillCamera.fovBoost);
  curFov += (targetFov - curFov) * Math.min(1, 12 * dt);
  camera.fov = curFov;

  camera.rotation.order = "YXZ";
  const shotView = stepShotShake(shotShake, dt);
  // 死亡视角、开枪震动和 recoilPitch/recoilYaw 都只叠在最终相机，不写回瞄准数据源。
  camera.rotation.x = player.pitch + recoilPitch + deathCam.pitchOff + shotView.pitch;
  updateHeading(player.yaw);
  camera.rotation.y = player.yaw + recoilYaw + deathCam.yawOff + shotView.yaw;
  // 开镜呼吸与开枪 roll 都是显示层；射线不读取 camera.rotation。
  camera.rotation.z = (scoped && currentId !== 'scar' ? Math.sin(time * 1.6) * 0.006 : 0) + shotView.roll + skillCamera.roll;
  updateDeathKillerMarker();

  movePlayer(dt);
  stepLandingView(player, dt);
  updateKukriTrainingTargets();
  player.viewDip = Math.max(0, player.viewDip - dt * 5.5);
  // 台阶滞后从正负两侧都向 0 收。黑色城镇连续阶梯的下降速度更高，正偏移
  // 用更快恢复率，避免多级台阶把偏移累积到上限后重新出现一次跳变。
  const stepRecovery = player.stepLift > 0
    ? (mapData?.downhillViewRecovery ?? 2.6) : (mapData?.uphillViewRecovery ?? 2.6);
  player.stepLift = decayGroundViewOffset(player.stepLift, dt * stepRecovery);

  // 只有全自动武器按住才连发；AWM / USP 这类半自动必须重新扣扳机（CF 同此）。
  // `!chat.isTyping()` 是唯一一条**不经鼠标事件**的开火路径的闸门：mousedown 已经挡了，
  // 但 fireEnabled 若在开输入之前就被置位，这里不挡就会一边打字一边突突。
  // `!switchBlocking()` 是第二道：mousedown 那条路已经被 fire() 自己挡住了，但**自动连发
  // 是唯一不经鼠标事件的开火路径**，按住左键切枪时得在这里断掉，否则枪一升起来就续火。
  if (!backpackOpen() && fireEnabled && !bioMode?.playerZombie && WEAPON_DEFS[currentId].fullAuto && !WEAPON_STATE.reloading && !dead && !chat.isTyping() && !switchBlocking()) fire();
  if (player.invuln > 0 && !respawnedThisFrame)
    player.invuln = Math.max(0, player.invuln - ddt);
  if (WEAPON_STATE.cooldown > 0) WEAPON_STATE.cooldown -= dt;
  updateIronbeastMelee(dt);
  updateMelee(dt);
  if(currentId==='knife'&&!dead&&!chat.isTyping()&&!switchBlocking()) {
    if(knifeHeavyHeld)meleeAttack(true);
    else if(fireEnabled)meleeAttack(false);
  }
  if (WEAPON_STATE.throwCd > 0) WEAPON_STATE.throwCd -= dt;
  updateReload(dt);
  updateGrenadeAction(dt);
  updateGrenades(dt);
  // 地面掉落物：自转 + 起伏 + 拾取判定。这里**必须显式挡死亡** ——
  // update() 的死亡分支是往下穿透的（不会提前 return），不挡的话尸体飘过去也能捡枪。
  updateGroundItems(dt);

  // 以当前镜头投影显示下一发的散布范围。
  cross.style.setProperty("--gap", crosshairGap().toFixed(1) + "px");

  // 战绩面板开着的时候每 0.2s 刷一次（按住 Tab 期间别人还在打）
  sbAcc += dt;
  if (sbAcc >= 0.2) { sbAcc = 0; renderScoreboard(); }

  // 背包面板同理，但只刷**提示行**：那两道闸门会随走位与开火自己变（走出安全区 /
  // 打一枪都会改），不刷新的话提示会停在「打开面板那一刻」，告诉玩家一件已经不能做的事。
  bpAcc += dt;
  if (bpAcc >= 0.25) { bpAcc = 0; if (backpackOpen()) updateBpHint(); }

  if (bioMatch()) {
    bioMode?.update(dt, player, ddt);
    return;
  }
  if (trainingMatch()) {
    for (const target of trainingTargets) {
      target.wantShoot = false;
      target.update(dt, player, trainingTargets, false);
    }
    return;
  }
  if (onlineMatch()) {
    updateOnlineRound(dt);
    return;
  }
  spawnAcc += dt;
  if (spawnAcc >= TDM_SPAWN_INTERVAL) { spawnAcc = 0; refillEnemies(); }

  // bounds 与 colliders 一起灌给敌人：敌人现在走的是和玩家同一套分轴碰撞解算
  // （见 scripts/enemies.js 的 blockedAt / moveBy），少了边界这一项它会被绕行逻辑推出舷外。
  enemyManager.update(dt, player, colliders, bounds, !dead, enemySeesPlayer);
  sfx.updateListener(listenerEye(),player.yaw);
  enemiesShoot();
}

let lastT = performance.now();
let rid = 0;
let frameCount = 0;
// 调试暂停闸门（`__tactical.pause()` / `resume()`）。**必须是显式布尔量，不能只靠
// `cancelAnimationFrame(rid)`** —— `loop()` 的第一行就是 `rid = requestAnimationFrame(loop)`，
// 于是「已经派发到任务队列里的那一帧」在 `pause()` 之后照样会跑，并且**把链子重新接上**，
// 主循环就此复活。实测：pause() 之后 `frames()` 仍在慢慢涨，定步长快进的用例里混进一帧
// 真实 dt 的衰减，后坐轨迹差出 10% —— 而 `resume()` 在循环已经在跑时又会接出**第二条**链
// （每帧 update 两遍）。这个闸门把两个方向都关死：pause 之后连排队的那一帧也不续链，
// resume 只在真的停着时才起步（幂等）。
let loopPaused = false;
const graphicsRecovery=installGraphicsRecovery({canvas:renderer.domElement,storage:graphicsStorage,
  diagnostics:()=>({build:'edge-stability-1',map:selectedMapId,state,frame:frameCount,
    drawingBuffer:[renderer.domElement.width,renderer.domElement.height],
    resources:{...renderer.info.memory},budget:renderBudget.stats(),
    rayReflectionEnabled,rayLightingEnabled,userAgent:navigator.userAgent}),
  onLost:()=>{
    loopPaused=true;cancelAnimationFrame(rid);
    clearBackpackInput();cancelAllSkillPreviews();
    matchPaused=true;releasePointerLock('graphics-lost');
    sfx.setMusic(false);sfx.cancelFlybys();
    mapData?.weatherAudio?.(sfx,camera.position,false);
  },
});
// 视模通道真正画了几遍。**不能用 frameCount 或绘制调用数代替**：frameCount 在 loop 的
// 第一行就自增（哪怕后面每帧都抛异常它也照涨），绘制调用数则被世界通道撑满 ——
// 只有这个计数能证明「第二遍渲染确实在跑」（见 AGENTS.md 里「判卡死要看绘制」那条）。
let vmFrames = 0;
// 绘制统计的采样基准帧。`renderStats()` 每次读的时候按「距上次读过了多少帧」取平均，
// 再把累加器清零 —— 因为下面的 `renderer.info.autoReset = false` 让它一直累加。
let statsBaseFrame = 0;
// 各向异性过滤改写了多少张贴图（init 里设，调试读口给出来核对「真的设上了」）。
let anisoCountTotal = 0;
function loop(now) {
  // 必须在这两行**之前**：`pause()` 之后若有已经派发的帧跑进来，这一句拦住它、
  // 不让 `rid` 被重新赋值，链子才算真的断掉。
  if (loopPaused || graphicsRecovery.blocked()) return;
  rid = requestAnimationFrame(loop);
  frameCount++;
  // rawDt = 真实帧间隔；dt 被 clamp 到 0.05 是给物理/碰撞用的（低帧率下单帧位移不失控）。
  // 纯计时（死亡停顿与死亡镜头）必须用 rawDt —— 详情见 update() 里那段注释。
  const rawDt = (now - lastT) / 1000;
  const dt = Math.min(0.05, rawDt);
  lastT = now;
  // 眼高只由蹲伏驱动；落地缓冲走独立的 viewDip，两者互不干扰
  // 眼高只由蹲伏驱动；落地缓冲走独立的 viewDip、上台阶滞后走 stepLift，三者互不干扰
  const targetEye = player.crouching ? CROUCH_EYE : EYE;
  if (!matchPaused) player.eyeH += (targetEye - player.eyeH) * Math.min(1, 22 * dt);
  // 大厅不渲染地图；对局与结算沿用玩家视角。
  if (state !== "menu" && !browseMatch()) {
    camera.position.set(
      player.pos.x,
      player.pos.y + player.eyeH + player.landingView + player.stepLift,
      player.pos.z
    );
  }
  // update() / animateWeapon() 里的任何异常都只损失这一帧的逻辑，绝不能连累
  // renderer.render —— 少了它，画布会**永久**停在最后一帧，看起来就是死机，
  // 而且没有任何可见提示（用户实测踩到过：音频的字段名撞车在死亡路径上抛异常）。
  try {
    update(dt, rawDt);
    if (!browseMatch() && !matchPaused) animateWeapon(dt);
    if (gameMenuOpen()) updateGameMenu();
  } catch (err) {
    noteLoopError(err, "主循环");
  }
  // 渲染段也必须进 try。视模通道是每帧都跑的新代码路径，它一旦抛异常而这里没兜住，
  // `renderer.render` 会整个断掉（画布永久停在最后一帧），而它又**在 try 之外** ——
  // window.onerror 之外唯一能看见它的地方就是 loopErrors，测试契约恰恰断言
  // `loopErrors() === 0`：异常直接冒出去反而「看起来零报错」，是最难查的假绿。
  try {
    if (state !== "menu" && !browseMatch()) {
      camera.position.set(player.pos.x,
        player.pos.y + player.eyeH + player.landingView + player.stepLift, player.pos.z);
    }
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderBioHealth();
    // 视模相机只跟长宽比、**不跟世界 FOV**：开镜时相机的 fov 会掉到 22 / 11，
    // 视模若跟着缩，枪和手会被放大到糊满屏幕（镜筒里的枪是另一套 overlay，不靠视模）。
    // 但 Source 视模原本是按 CS:S 的 viewmodel_fov 54 做的；KN-57 若按 75 渲染，
    // 整枪和手会比原包/官网展示小一圈。这里只对 KN-57 回到 54，不是跟随开镜 FOV。
    const vmFov = viewmodelFovForWeapon(vizId());
    if (vmCamera.fov !== vmFov) vmCamera.fov = vmFov;
    vmCamera.aspect = camera.aspect;
    vmCamera.updateProjectionMatrix();
    if (!browseMatch()) syncVmLighting(dt);
    const bioZombieView = bioZombieWeaponViewSuppressed();
    const mutantView = bioZombieView && !bioMode.playerOut;
    bioClaws.visible = mutantView && !bioGhostView;
    bioGhostView?.update(dt, mutantView);
    if (bioZombieView) {
      // 暂停菜单会跳过 animateWeapon()，所以渲染前仍要复用同一套互斥规则。
      // playerOut 期间利爪隐藏，但人类枪械依旧不能在幽灵重生倒计时中出现。
      hideHumanWeaponViewmodels();
    }
    if (mutantView && !bioGhostView) {
      bioClaws.position.y = Math.sin(time * 9) * .012;
      bioClaws.rotation.x = bioMode._playerAttack > 0 ? -.18 * Math.sin((.8 - bioMode._playerAttack) / .8 * Math.PI) : 0;
    }
    // 显式清屏：renderer.autoClear 已关，而纹理背景走的是 boxMesh 路径
    // （depthWrite:false），它只重绘颜色、**不清深度**。不显式清，上一帧的深度会
    // 把这一帧挡住，画面看起来是凝固的。
    const lobbyCover = !!(menu && !menu.classList.contains("hidden"));
    if (!lobbyCover && !mapLoading) {
      const hasLocalBody=rayLightingEnabled && mapData?.dynamicBounceStatus && !dead && state==='playing';
      if (hasLocalBody) {
        localBounceBody.x=player.pos.x;
        localBounceBody.y=player.pos.y;
        localBounceBody.z=player.pos.z;
        localBounceBody.height=THREE.MathUtils.mapLinear(player.eyeH,CROUCH_EYE,EYE,CROUCH_TOP,PLAYER_TOP);
        localBounceBody.yaw=player.yaw;
      }
      mapData?.beforeRender?.(renderer,scene,camera,false,
        state==='playing'&&locked&&!matchPaused&&!document.hidden?rawDt*1000:undefined,
        onlineMatch() ? onlineShadowActors : trainingMatch() ? trainingTargets : enemyManager.enemies,
        hasLocalBody ? localBounceBody : null);
      renderer.clear();
      renderer.render(scene, camera);
    }
    // 清深度但**不清颜色**：视模从此在「深度归零」的画布上重画一遍，
    // 于是枪和手永远压在世界之上 —— 这就是防穿墙的全部机制。
    //
    // **大厅可见时整条视模通道跳过。** 这是「首页透出实景」的必然配套：枪和手挂在
    // `vmCamera` 下、每帧照画不误，今天看不见只是因为大厅背景不透明 —— 背景一透明，
    // 右下角就会浮出一把 AK 加两只手。
    // 选「跳过一遍渲染」而不是去写 `group.visible`，是因为可见性是**有状态**的
    // （`switchWeapon` / `applyScope` / `animateWeapon` 都在写它），而中途按 Esc 回大厅时
    // `state` 仍是 `"playing"`、失锁分支不会重设任何可见性 —— 打标记必然留下
    // 「复活后枪不见了」的残留。跳过渲染是每帧重新求值的无状态做法。
    // 代价：`vmState().renders` 在大厅里不涨（这是**正确**语义，不是回归）。
    // 大厅背景音乐：**大厅盖住实景时放，进战场自动淡出**。
    //   · 判据与下一行的视模跳过**同源**（都读 menu 的 hidden 类），所以「画面里有没有实景」
    //     与「听不听得到 BGM」永远一致。**绝不能用 `state`** —— `state` 永远不会回到 "menu"
    //     （只有 gameStart 置 "playing"、endTDM 置 "over"），拿它当判据音乐会在大厅里静音、
    //     而且中途按 Esc 回大厅时也不恢复。
    //   · setMusic 内部幂等（状态没变直接 return），所以每帧调一次是零成本的。
    //   · ctx 还没建起来（用户还没点过任何东西）时它只记下「意愿」，
    //     等 `ensure()` 或 preload 完成时补触发 —— 见 audio.js 里那两句。
    // 注意方向：lobbyCover 为真是「大厅在遮挡」，那时**要**音乐，所以直接传它，别取反。
    sfx.setMusic(lobbyCover);
    mapData?.weatherAudio?.(sfx,camera.position,
      state==="playing" && !mapLoading && !lobbyCover && !matchPaused && !document.hidden);
    if (!browseMatch() && !lobbyCover && !mapLoading && !dead) {
      renderer.clearDepth();
      vmSun.castShadow = !!harborView?.root.visible;
      if (vmSun.castShadow) {
        vmSun.shadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = true;
      }
      if(!scoped)editions?.capture(renderer);
      renderer.render(vmScene, vmCamera);
      vmFrames++;
    }
    const nextRatio=renderBudget.sample(rawDt*1000,now,
      state==='playing'&&!mapLoading&&!lobbyCover&&!document.hidden&&!matchPaused);
    if(nextRatio!==null)renderer.setPixelRatio(nextRatio);
  } catch (err) {
    renderer.setRenderTarget(null);
    noteLoopError(err, "渲染");
  }
}

// 视模的光照必须跟世界同步，否则会出现「枪亮着、甲板是阴的」这种一眼假的画面。
// 两个**原地突变**的坑都在下面标注 —— 它们都不会报错，只会让世界静默变化。
const _sunDir = new THREE.Vector3();
const _qc = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
let vmSunVisibility=1,vmAmbientVisibility=1,vmAmbientTarget=1;
let vmRoomLight=0,vmRoomLightTarget=0;
const vmGroundColor=vmHemi.groundColor.clone();
const vmBounceTint=new THREE.Color();
const vmCargoBounce=new THREE.Color(0), vmCargoBounceTarget=new THREE.Color(0);
const vmSkyColor=vmHemi.color.clone(), vmTubeColor=new THREE.Color(0xffe6bd);
let vmLightProbeTime=0;
let vmLightTarget=1;
const vmLastProbePosition=new THREE.Vector3(Infinity,Infinity,Infinity);
function syncVmLighting(dt) {
  if(mapData?.sunVisibilityAt) {
    vmLightProbeTime-=dt;
    if(vmLightProbeTime<=0 && vmLastProbePosition.distanceToSquared(camera.position)>.0025) {
      vmLightTarget=mapData.sunVisibilityAt(camera.position.x,camera.position.y,camera.position.z);
      vmAmbientTarget=mapData.skyVisibilityAt?.(camera.position.x,camera.position.y,camera.position.z) ?? 1;
      vmRoomLightTarget=mapData.compartmentLightAt?.(camera.position.x,camera.position.y,camera.position.z) ?? 0;
      mapData.skyVisibilityAt?.bounceAt?.(camera.position.x,camera.position.y,camera.position.z,vmCargoBounceTarget);
      vmLastProbePosition.copy(camera.position);
      vmLightProbeTime=.07;
    }
    vmSunVisibility=THREE.MathUtils.damp(vmSunVisibility,vmLightTarget,10,dt);
    vmSun.color.copy(sun.color);
    vmSun.intensity=.32+.78*sun.intensity*vmSunVisibility;
    vmAmbientVisibility=THREE.MathUtils.damp(vmAmbientVisibility,vmAmbientTarget,10,dt);
    vmRoomLight=THREE.MathUtils.damp(vmRoomLight,vmRoomLightTarget,10,dt);
    vmHemi.color.copy(vmSkyColor).lerp(vmTubeColor,vmRoomLight*.72);
    // Reuse the same diffuse bounce that illuminates the hull and moving Fox rigs.
    // Split the probe between the ground and sky hemispheres so the hands pick
    // up cargo colour smoothly without colouring the directional sun.
    vmCargoBounce.lerp(vmCargoBounceTarget,1.-Math.exp(-10.*dt));
    vmHemi.groundColor.copy(vmGroundColor).add(vmBounceTint.copy(vmCargoBounce).multiplyScalar(.62));
    vmHemi.color.add(vmBounceTint.copy(vmCargoBounce).multiplyScalar(.20));
    vmHemi.intensity=.68+.60*vmAmbientVisibility+.75*vmRoomLight;
    vmFill.intensity=.25+.20*vmAmbientVisibility;
    vmRim.intensity=.24+.15*vmSunVisibility;
  }

  // 取世界太阳的方向。**绝不能写 sun.position.normalize()** —— 那是原地改世界光源的
  // 位置，会把它从 (-34,78,30) 缩成一个单位向量，影子相机的 near/far 随即不再框住
  // 场景，影子会**静默消失**（不报错、只是地上没有影子了）。
  _sunDir.copy(sun.position).sub(sun.target.position).normalize();
  // 转到相机局部。**同样不能写 camera.quaternion.invert()** —— 那是原地改相机本身，
  // 每帧翻一次，画面会抖成一片。
  _sunDir.applyQuaternion(_qc.copy(camera.quaternion).invert());
  vmSun.position.copy(_sunDir.multiplyScalar(50));
  // 半球光的天地方向也得跟着世界走，否则「从天上来」会变成「从屏幕上方来」。
  // _up 每帧都要 set 回去 —— applyQuaternion 是原地变换，不重置的话它会被逐帧旋转。
  vmHemi.position.copy(_up.set(0, 1, 0).applyQuaternion(_qc));
}

// ---------- 初始化 ----------
async function init() {
  // 大厅只预装共用人物、武器与音效；地图在玩家点击进入后才请求。
  // preload() 幂等且永不 reject；切枪/换弹/近战动作素材失败时静音，其余音效按各自策略降级。
  bootPhase("actors", "正在部署人物与武器", "地图将在进入对局时加载");
  const audioLoad = sfx.preload();
  const updateAudioProgress = () => {
    const state = sfx.audioState();
    const completed = state.loadedStems + state.failed.length;
    bootPart("audio", state.totalStems ? completed / state.totalStems : (state.preloadDone ? 1 : 0));
    if (bootStage === "audio") bootDetail.textContent = completed + " / " + state.totalStems + " 条音效已处理";
  };
  const audioTimer = setInterval(updateAudioProgress, 80);
  audioLoad.finally(() => { clearInterval(audioTimer); updateAudioProgress(); });
  // 大厅必须在 `buildMenuMatch()` **之前**建好 —— 后者（下一句）会调 `lobby.setMatch()`
  // 写顶栏徽章，晚一步那一句就是空转（`lobby` 还是 null），要等到第一次点难度才显示。
  // 模块脚本在 `</body>` 之前执行，所以这里查 DOM 是安全的（四个页签都已在文档里）。
  lobby = new Lobby({
    root: menu,
    tabsEl: document.getElementById("lobbyTabs"),
    tickerEl: document.getElementById("lobbyTicker"),
    startBtn: document.getElementById("startBtn"),
    getData: lobbyData,
    onEquip: setBackpackLoadout,
    // 大厅页签的切换声走**注入**（与 getData 同一套风格）—— 见 lobby.js 构造函数那条：
    // 那个模块不许 import 音频对象，而且声音只许挂在页签的 click 上、不许进 show()。
    onUiSound: (kind) => sfx.ui(kind),
  });
  bindOnlineRoomUi();
  buildMenuMatch();
  // 敌人数量步进器（菜单里没有指针锁定，这是**唯一**能点选的地方）。
  // 直接改 enemyTarget —— 菜单与对局共用一个数据源，所以对局里 +/- 的结果
  // 回到菜单也看得到，反之亦然。
  const minus = document.getElementById("enemyMinus");
  const plus = document.getElementById("enemyPlus");
  if (minus) minus.onclick = () => { sfx.ui("click"); setEnemyTarget(enemyTarget - 1); buildMenuMatch(); };
  if (plus) plus.onclick = () => { sfx.ui("click"); setEnemyTarget(enemyTarget + 1); buildMenuMatch(); };
  renderer.setPixelRatio(renderBudget.setViewport(window.innerWidth,window.innerHeight,window.devicePixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  vmCamera.aspect = camera.aspect;
  vmCamera.updateProjectionMatrix();

  viewport.style.visibility = 'hidden';
  updateMapChoiceUi();
  document.querySelectorAll("#mapSelect [data-map]").forEach((button) => {
    button.addEventListener("click", () => {
      if (state === "playing" || mapLoading || !mapAvailableForMode(button.dataset.map)) return;
      sfx.ui("click");
      selectedMapId = button.dataset.map;
      if (!bioMatch() && !browseMatch()) lastArenaMapId = selectedMapId;
      updateMapChoiceUi();
      buildMenuMatch();
      lobby?.refresh();
    });
  });
  document.querySelectorAll('#modeSelect [data-mode]').forEach(button => {
    button.addEventListener('click', () => {
      if (selectMode(button.dataset.mode)) sfx.ui('click');
    });
  });
  // Deterministic local QA entry point. Normal players never carry these
  // parameters; visual tests can select a map before the first game frame
  // without depending on Pointer Lock support in the automation browser.
  const debugParams = new URLSearchParams(location.search);
  const debugMap = debugParams.get('debugMap');
  const debugMode = debugParams.get('debugMode');
  if (debugMode === 'browse') selectedModeId = 'browse';
  if (debugMode === 'training') {
    selectedModeId = 'training';
    selectedMapId = 'blacktown';
  }
  if (debugMap && MAP_META[debugMap]) {
    if (debugMap === 'lingyin' || debugMode === 'browse') selectedModeId = 'browse';
    else if (debugMode === 'tdm' || debugMode === 'training' || debugMode === 'bio') selectedModeId = debugMode;
    else selectedModeId = debugMap === 'bio' ? 'bio' : 'tdm';
    selectedMapId = debugMap;
    if (!bioMatch() && !browseMatch()) lastArenaMapId = debugMap;
  }
  updateMapChoiceUi();
  bootPhase("actors", "正在部署人物与武器", "加载第一人称视模、敌人和枪械");
  // 雷达在大厅只建 UI，地图的 topdown 布局由 activateMap() 在开局前按需写入。
  minimap = new Minimap(document.getElementById("mmCanvas"));
  limitVal.textContent = TDM_LIMIT;
  document.getElementById("goLimit").textContent = TDM_LIMIT;
  // 大厅「战况简报」里的目标击杀与时限。时限用与 HUD 同一个格式化口径
  // （`fmtClock` 那套是 mm:ss，这里只显示总时长，所以直接按分钟取整）。
  const lobbyLimitEl = document.getElementById("lobbyLimit");
  if (lobbyLimitEl) lobbyLimitEl.textContent = String(TDM_LIMIT);
  const lobbyTimeEl = document.getElementById("lobbyTime");
  if (lobbyTimeEl && tdmMatch()) {
    const mins = Math.round(TDM_TIME / 60);
    lobbyTimeEl.textContent = String(mins).padStart(2, "0") + ":00";
  }

  let assetsDone = 0;
  const actorAssetTotal = PUBLIC_DEPLOY ? 17 : 30 + 2*CF_VANILLA.length;
  const trackAsset = async (promise) => {
    try { return await promise; }
    finally { bootPart("assets", ++assetsDone / actorAssetTotal); }
  };
  const requiredWeapon = async (id) => {
    const weaponOk = await loadWeapon(WEAPON_DEFS[id]);
    const hasDedicatedUi = Object.hasOwn(dedicatedUiModels, id);
    const uiOk = hasDedicatedUi ? await loadDedicatedUiModel(id) : true;
    if (!weaponOk) throw new Error("武器模型加载失败：" + id);
    if (hasDedicatedUi && !uiOk)
      console.warn(`${WEAPON_DEFS[id]?.name || id} 背包/HUD 将使用专属 SVG 回退`);
  };
  await Promise.all([
    impactVfx.markSurface.ready,
    ...(!PUBLIC_DEPLOY ? [trackAsset(loadAuthoredViews(vmCamera).then((views)=>{authoredViews=views;}).catch((error)=>{
      console.warn('动作视模加载失败，使用原有动作：',error);
    }))] : []),
    trackAsset(ClassicView.load().then(async v=>{
      classicView=v;
      if(v){vmScene.add(v.root);v.root.visible=false;handsOk=viewArms.loadClassic(v);}
      else await loadHands();
    })),
    ...(!PUBLIC_DEPLOY ? [trackAsset(ClassicView.load('m4c_view').then(v=>{
      m4cView=v;
      if(v){v.root.scale.setScalar(viewmodelPoseLive.m4.scale);vmScene.add(v.root);v.root.visible=false;}
    }))] : []),
    ...(!PUBLIC_DEPLOY ? [trackAsset(loadScarLightView().then(v=>{
      scarLightView=v;vmScene.add(v.root);v.root.visible=false;
    }))] : []),
    ...Object.keys(admittedViews).map(id=>trackAsset(loadAdmittedGameBananaView(id).then(v=>{
      if (id==='kn57') v.smokeMuzzle=v.root.getObjectByName('tag_flash');
      admittedViews[id]=v;vmScene.add(v.root);v.root.visible=false;
    }))),
    ...(!PUBLIC_DEPLOY ? [trackAsset(ClassicView.load('m4_ironbeast').then(v=>{
      ironbeastView=v;
      if(v){v.root.scale.setScalar(viewmodelPoseLive.ironbeast.scale);vmScene.add(v.root);v.root.visible=false;}
    }))] : []),
    trackAsset(ClassicView.load('barrett').then(v=>{
      barrettView=v;
      if(v){v.root.scale.setScalar(viewmodelPoseLive.barrett.scale);vmScene.add(v.root);v.root.visible=false;}
    })),
    trackAsset(ClassicView.load('axe_festa').then(v=>{
      axeView=v;
      if(v){v.root.scale.setScalar(viewmodelPoseLive.knife.scale);vmScene.add(v.root);v.root.visible=false;}
    })),
    ...(!PUBLIC_DEPLOY ? [trackAsset(ClassicView.load('kukri_dragon').then(v=>{
      kukriView=v;
      if(v){v.root.scale.setScalar(viewmodelPoseLive.kukri.scale);vmScene.add(v.root);v.root.visible=false;}
    }))] : []),
    ...(!PUBLIC_DEPLOY ? [trackAsset(ClassicView.load('deagle_festa').then(v=>{
      deagleFestaView=v;
      if(v){v.root.scale.setScalar(viewmodelPoseLive.deagle.scale);vmScene.add(v.root);v.root.visible=false;}
    }))] : []),
    ...['frag','flash','smoke'].map(id=>trackAsset((async()=>{
      const v=await ClassicView.load('grenades/'+id);
      if(v){classicNades[id]=v;v.root.name='cf-grenade-'+id;v.root.visible=false;v.projectile();vmScene.add(v.root);}
    })())),
    ...(!PUBLIC_DEPLOY ? [trackAsset(loadBioZombieView().then((controller) => {
      bioGhostView = controller;
      vmScene.add(controller.root);
      bioClaws.visible = false;
    }).catch((error) => {
      console.warn('生化幽灵源视模加载失败，使用程序化利爪回退：', error);
    }))] : []),
    trackAsset(loadFoxSoldier()),
    ...PRIMARY_IDS.map(id=>trackAsset(requiredWeapon(id))),
    ...(!PUBLIC_DEPLOY ? CF_VANILLA_SECONDARY.map(s=>trackAsset(requiredWeapon(s.id))) : []),
    ...[PUBLIC_DEPLOY ? 'cfv_deagle' : 'deagle','knife','frag','flash','smoke'].map(id=>trackAsset(requiredWeapon(id))),
  ]);
  if(editions){
    editions.bind('ak',classicView);
    editions.bind('knife',axeView);
    editions.bind('barrett',barrettView);
    for(const [id,v] of Object.entries(admittedViews))editions.bind(id,v);
  }
  prepareAkgoldLookReference();
  // 手臂加载失败是**明确降级**（枪照常、只是没有手），所以必须让玩家看见，
  // 不能像别的失败路径那样静默 —— 那会变成「画面里手没了，控制台之外无提示」。
  if (!handsOk) showToast("手臂模型加载失败，已降级为无手（枪械照常）", true);
  // Load equipped skin models before making the shared world catalog, so
  // picking up a dropped gun preserves its actual appearance.
  bootPhase("actors", "正在整理武器库", "加载经典皮肤与世界模型");
  const catalogSkins = [["ak", DEFAULT_SKIN.ak],
    ...(!PUBLIC_DEPLOY ? [["m4", DEFAULT_SKIN.m4], ["m4", "ironbeastgold"], ["knife", "dragon"]] : [])];
  for (const [id, skin] of catalogSkins) mountGunModel(id, skin);
  let skinsDone = 0;
  await Promise.all(catalogSkins.map(async ([id, skin])=>{
    await owned[id]?.modelLoads[skin];
    bootPart("skins", ++skinsDone / catalogSkins.length);
  }));
  // 世界模型目录（敌人手持 + 地面掉落）。**必须在全部武器加载完之后** ——
  // 它从玩家这几把枪派生「枪型 × 皮肤」的全部变体。建目录这一步不存在异步，
  // 几毫秒的事（就是一批 clone + 上漆）。
  // 第一个参数给回退模板，第二个参数给已加载的精细模型。
  buildGunCatalog({
    ...Object.fromEntries(CF_VANILLA.map(s=>[s.id,owned[s.id]?.baseGun])),
    ak: owned.ak && owned.ak.baseGun,
    m4: owned.m4 && owned.m4.baseGun,
    barrett: owned.barrett && owned.barrett.baseGun,
    scar: owned.scar && owned.scar.baseGun,
    m200: owned.m200 && owned.m200.baseGun,
    akgold: owned.akgold && owned.akgold.baseGun,
    kn57: owned.kn57 && owned.kn57.baseGun,
    awm_nature: owned.awm_nature && owned.awm_nature.baseGun,
    hbr7: owned.hbr7?.baseGun,
    deagle: owned.deagle && owned.deagle.baseGun,
    knife: owned.knife && owned.knife.baseGun,
  }, {ak:owned.ak?.models,m4:owned.m4?.models,knife:owned.knife?.models});
  // 敌人每次刷出都从洗好的主武器袋抽取；世界目录与玩家共用已加载几何。
  // 挂在 picker 上而不是一次性发下去：敌人是对象池复用的，acquire() 每次都调它
  // （见 enemies.js），所以池里捞出来的旧敌人也会换上新枪。
  enemyManager.loadoutPicker = () => {
    // Local team matches draw the eight complete backpack configurations,
    // including both M4 skins as distinct weapons. Public deployment retains
    // only its publishable AK/M4/Barrett subset and never requests local assets.
    const allowedPacks = (PUBLIC_DEPLOY ? BACKPACKS.slice(0,3) : BACKPACKS.slice(0,8))
      .map(pack => ({ id: pack.primary, skin: pack.skin }));
    const r = randomGunRoll(allowedPacks);
    const d = WEAPON_DEFS[r.id];
    const sniper = d?.type === "sniper";
    return {
      rifle: enemyModel(r.id, r.skin),
      gunId: r.id,
      gunSkin: r.skin,
      weaponName: gunDisplayName(r.id, r.skin),
      magSize: magazineSizeFor(r.id, r.skin),
      // 栓动狙在任何地图都必须单发停顿，不能借步枪点射逻辑连发。
      fireMul: (d && d.enemyFireMul) || 1,
      sniperCadence: sniper ? d.stats.boltTime : 0,
      engageFar: sniper ? 42 : undefined,
      damage: sniper ? 42 : undefined,
    };
  };
  bioMode = new BioMode({
    scene, camera, sound: sfx,
    onPlayerInfected: (mother) => {
      cancelMelee(); cancelGrenade(); setScoped(false); fireEnabled = false;
      document.body.classList.add('bio-mutant');
      zone13Presentation.flashInfection();
      showToast(mother ? '你成为了生化母体 · 左键感染佣兵' : '你被感染了 · 左键感染佣兵', true);
      updateBioHud();
    },
    onPlayerRespawn: () => {
      player.invuln = 0;
      showToast('幽灵已重生 · 继续感染佣兵');
      updateHpHud();
    },
    onRoundEnd: (winner) => {
      zone13Presentation.showVictory(winner);
      const playerWins = (winner === 'zombie') === bioMode.playerZombie;
      endTDM(playerWins ? 'win' : 'lose');
    },
    onZombieKilled: () => {
      if (!bioMode.playerZombie && !bioMode.playerOut) {
        const heldType = WEAPON_DEFS[currentId]?.type;
        const id = heldType === 'rifle' || heldType === 'sniper' || heldType === 'pistol'
          ? currentId : equippedPrimary();
        const entry = owned[id];
        const magSize = entry?.state.magSize || entry?.def.stats.magSize || 0;
        if (magSize > 0) {
          const full = startingReserve(id, entry.def.stats);
          entry.state.reserve = refillTwoMagazines(entry.state.reserve, magSize, full);
          if (id === currentId) updateAmmoHud();
          showToast(`全体佣兵伤害 +${Math.round((bioMode.humanDamageMultiplier-1)*100)}% · 获得两个备用弹夹`);
        }
      }
      updateBioHud();
    },
    onDamageMilestone: showBioDamageMilestone,
    onDamageProgress: showBioDamageProgress,
    onSupplyReward: (reward) => {
      if (reward.type === 'weapon' && owned[reward.id]) {
        const entry = owned[reward.id];
        const skin = skinForGun(reward.id, activeSkinId(reward.id));
        lifePickup.primary = { id: reward.id, skin };
        emptySlot.primary = false;
        entry.state.mag = entry.state.magSize;
        entry.state.reserve = startingReserve(reward.id, entry.def.stats, skin);
        switchWeapon(reward.id, true);
        showToast(`武器箱：获得 ${gunDisplayName(reward.id, skin)}`);
      } else if (reward.type === 'supply') {
        for (const [id, entry] of Object.entries(owned)) {
          if (!entry?.state || ['grenade', 'melee'].includes(entry.def.type)) continue;
          entry.state.mag = entry.state.magSize;
          entry.state.reserve = startingReserve(id, entry.def.stats, activeSkinId(id));
        }
        for (const id of ['frag', 'flash', 'smoke']) if (owned[id]?.state) owned[id].state.count = 1;
        updateAmmoHud();
        showToast('空投补给：弹药补满并获得三种投掷物');
      }
    },
    onChange: () => updateBioHud(),
  });
  WEAPON_STATE = owned.ak.state;
  owned.ak.group.visible = true;
  // 可见枪 = AK。**这一行不能省**：switchVisible 是「屏幕上挂着哪把枪」的唯一真相，
  // 而 init 这条首帧路径绕过了 switchWeapon（它只走 gameStart）。留 null 的话第一次
  // switchWeapon 的 `from` 会退化，收枪段从一把没在画面里的枪上开始。
  switchVisible = "ak";
  attachMuzzleTo("ak"); // 首帧就要挂好，否则第一条命的枪口火光在世界原点
  viewArms.attach(owned.ak.group, "ak"); // 首帧就得有手，不能等第一次切枪

  // 地图贴图各向异性与静态阴影在 prepareSelectedMap() 中按需配置。
  renderer.shadowMap.autoUpdate = false;

  bootPhase("audio", "正在检查战斗音效", "等待音效下载与解码完成");
  await audioLoad;
  bootPart("audio", 1);
  // 首页队伍徽章及对局 HUD 图标一并完成解码，避免遮罩退场后才跳出图片。
  const hudImages = ["./assets/ui/headshot_solo.png", "./assets/ui/streak_eagle.png",
    ...Array.from({ length: 6 }, (_, i) => `./assets/ui/kill_streak_${i + 1}.png`)].map(async src => {
    const img = new Image();
    img.src = src;
    await img.decode().catch(() => {});
  });
  await Promise.all([...Array.from(document.images, (img) => img.decode().catch(() => {})), ...hudImages]);
  bootPart("ready", .5);

  gameReady = true;
  requestAnimationFrame(loop);

  if (new URLSearchParams(location.search).has("debug")) {
    window.__tactical = {
      chat, enemyManager, bioMode, player, fire, get WEAPON_STATE() { return WEAPON_STATE; },
      camera, obstacleMeshes, THREE, scene,
      renderer, owned, cur, WEAPON_DEFS, smokes, grenadePool,
      grenadeVfx: () => grenadeVfx.stats(),
      previewGrenadeBlast: (x, y, z) => grenadeVfx.explode(new THREE.Vector3(x, y, z)),
      primeGrenade, releaseGrenade, cancelGrenade,
      grenadeState:()=>grenadeAction?{...grenadeAction}:null,
      grenadeStep:(dt)=>{updateGrenadeAction(dt);updateGrenades(dt);grenadeVfx.update(dt);updateSmokes(dt);updateFlash(dt);animateWeapon(0);},
      flashState:()=>({intensity:flashIntensity,duration:flashDur}),clearFlash,
      grenadeExposure, detonateFlash, classicNades,
      ready: () => gameReady,
      mouseSensitivity:()=>mouseSensitivity.get(),
      jumpProfile:()=>({gravity:GRAVITY,velocity:jumpVelocityForHeightScale(JUMP_VEL,mapData?.jumpHeightScale),airDuck:!!mapData?.airDuck,standHeight:PLAYER_TOP,duckHeight:CROUCH_TOP}),
      browserShortcuts:()=>({...browserShortcutGuard.stats(),keyboardLock:fullscreenKeyboard.status()}),
      graphicsState:()=>({...graphicsRecovery.status(),recoveryBoot:graphicsRecoveryBoot}),
      mapState: () => ({ id: selectedMapId, name: MAP_META[selectedMapId]?.name,
        available: Object.keys(MAP_META), loaded: Object.keys(mapCatalog), bounds: { ...bounds },
        colliders: colliders.length, obstacles: obstacleFlat.length,
        navNodes: enemyManager.navigation?.points?.length || 0,
        spawns: mapData?.spawns }),
      trainingState: () => ({
        active: trainingMatch(),
        targets: trainingTargets.map(target => ({ name: target.name, dead: target.dead,
          health: target.health, immortal: target.trainingImmortal,
          position: target.group.position.toArray() })),
        stats: { total: trainingStats.total, hits: trainingStats.hits,
          heads: trainingStats.heads, last: trainingStats.last,
          average: trainingStats.hits ? trainingStats.total / trainingStats.hits : 0,
          history: trainingStats.history.map(hit => ({ ...hit })) },
      }),
      addTrainingTarget: addTrainingTargetAtCrosshair,
      removeTrainingTarget: removeAimedTrainingTarget,
      clearTrainingTargets: () => clearTrainingTargets(true),
      resetTrainingStats,
      impactFx: () => impactVfx.stats(),
      wardState: () => mapData?.wards?.stats() ?? null,
      enemyRoundFx: (start,end,weapon='ak') => emitEnemyRound(new THREE.Vector3(...start),new THREE.Vector3(...end),weapon),
      enemyBulletState: () => ({played:enemyFlybyPlayed,occluded:enemyFlybyBlocked,
        impacts:impactVfx.pendingImpacts.length,tracers:impactVfx.tracers.filter(t=>t.kind==='enemy'&&t.mesh.visible).map(t=>({
          start:t.start.toArray(),end:t.end.toArray(),head:Math.min(t.distance,t.t*t.speed+.42),speed:t.speed,
          exposedHead:t.exposedHead,exposedTail:t.exposedTail,segment:t.segment,radius:t.radius,visible:t.mesh.visible,position:t.mesh.position.toArray()}))}),
      playerTracerEnabled: () => playerTracerEnabled(currentId,activeSkinId(currentId)),
      clearImpactFx: () => impactVfx.clear(),
      stepImpactFx: dt => impactVfx.update(dt),
      playerTracerEnabled: () => playerTracerEnabled(currentId, activeSkinId(currentId)),
      activeWeaponConfig: () => activeWeaponDef(currentId),
      enemiesShoot,
      movementStep: (dt) => movePlayer(dt),
      skillState: () => playerSkills.snapshot(),
      useSkill: (id) => (id === 'flight' || id === 'dash') ? togglePlayerFlight() :
        id === 'cover' ? triggerFoldingCover() : id === 'ultimate' ? triggerSkyCage() : false,
      skillCoverPreviewBegin: beginFoldingCoverPreview,
      skillCoverPreviewUpdate: updateFoldingCoverPreview,
      skillCoverPreviewRelease: releaseFoldingCoverPreview,
      skillCoverPreviewCancel: cancelFoldingCoverPreview,
      skillCagePreviewBegin: beginSkyCagePreview,
      skillCagePreviewUpdate: updateSkyCagePreview,
      skillCagePreviewRelease: releaseSkyCagePreview,
      skillCagePreviewCancel: cancelSkyCagePreview,
      skillDamage: (amount) => playerSkills.addDamage(amount),
      skillKill: () => {
        const coverBefore = playerSkills.cover.health;
        playerSkills.onKill();
        if (playerSkills.cover.active && playerSkills.cover.health > coverBefore)
          sfx.skill('coverRepair', playerSkills.cover.group.position);
      },
      skillStep: (dt) => {
        playerSkills.update(dt, player, true); movePlayer(dt);
        for (const event of playerSkills.drainEvents()) {
          if (event.type === 'cageLanded') sfx.skill('cageImpact', event.position);
          else if (event.type === 'cageFaceBreak') sfx.skill('cageBreak', event.position);
        }
      },
      skillCamera: () => playerSkills.cameraProfile(player.yaw),
      skillDashVelocity: () => null,
      skillPlaceCoverAt: (position, yaw = player.yaw) => playerSkills.placeCover(
        new THREE.Vector3(...position), yaw),
      skillPlaceCageAt: (position, yaw = player.yaw) => playerSkills.placeCage(
        new THREE.Vector3(...position), yaw),
      skillCoverColliderCount: () => colliders.filter(collider => collider.dynamicCover).length,
      skillPlayerDynamicColliderCount: () => playerColliders.filter(collider => collider.dynamicCover).length,
      skillPlayerMoveAllowed: (from, to, feet = player.pos.y) => canMoveThroughBrushes(playerColliders,
        from[0], from[1], to[0], to[1], feet, PLAYER_RADIUS, 0, PLAYER_TOP,
        mapData?.surfaceAt, mapData?.blockerAt),
      skillEnemyMoveAllowed: (from, to, feet = player.pos.y) => canMoveThroughBrushes(colliders,
        from[0], from[1], to[0], to[1], feet, PLAYER_RADIUS, 0, PLAYER_TOP,
        mapData?.surfaceAt, mapData?.blockerAt),
      skillCoverIntercept: (from, to, damage = 30, barrierOrigin = null) => playerSkills.interceptEnemyShot(
        new THREE.Vector3(...from), new THREE.Vector3(...to), damage,
        barrierOrigin ? new THREE.Vector3(...barrierOrigin) : null)?.toArray() || null,
      skillExplosiveScale: (from, to) => playerSkills.explosiveScale(
        new THREE.Vector3(...from), new THREE.Vector3(...to)),
      supportAt,
      curId: () => currentId,
      // 主循环的仿真时钟（`time += dt`）。与连杀窗口、小地图的交火暴露同一份 ——
      // 想给 `minimapProbe` 造一个「刚开过火」的时刻就得拿它，别用 performance.now()。
      time: () => time,
      headshotDamage: (id = currentId, randomValue = Math.random()) =>
        headshotDamage(activeWeaponDef(id) || activeWeaponDef(currentId), randomValue),
      bodyshotDamage: (id = currentId, dist = 0, randomValue = Math.random()) =>
        bodyshotDamage(activeWeaponDef(id) || activeWeaponDef(currentId), dist, randomValue),
      // 改动地图后核对「有没有两件东西占同一块地方」用的拍平列表 —— obstacles 是
      // Mesh 与 Group 混装（见 obstacleFlat 那条注释），直接给外面的必须是拍平后的。
      obstacles: () => obstacleFlat,
      // ---- 小地图 ----
      // 布局表（map.js 的 topdown，构建期推入的大件）。**计数也一起给** ——
      // 「一条都没匹配上」的空跑同样是全绿（同 worldModels 那条注意事项）。
      topdown: () => (mapData && mapData.topdown ? mapData.topdown.map((e) => ({ ...e })) : []),
      minimapState: () => (minimap ? minimap.state() : null),
      minimapPlayer: () => (minimap ? minimap.playerState() : null),
      minimapEnemies: () => (minimap ? minimap.enemyStates() : []),
      // 取小地图合成后的像素（证明底图真的画了东西，不是「元素在、CSS 盒在、零像素」）。
      minimapSample: (wx, wz) => (minimap ? minimap.sample(wx, wz) : null),
      // 手动推进小地图一帧（= 主循环 `updateMinimap(dt)` 那一行的同一个入口）。
      // 与 punchStep / switchStep 同性质：只碰小地图，不碰物理。定步长用例靠它推进。
      minimapStep: (dt) => { updateMinimap(dt); },
      minimapResize: (w, h, dpr) => { if (minimap) minimap.resize(w, h, dpr); },
      zone13Presentation: () => zone13Presentation.state(),
      zone13Victory: (winner = 'human') => zone13Presentation.showVictory(winner),
      zone13InfectionFlash: () => zone13Presentation.flashInfection(),
      zone13Events: () => mapCatalog.bio?.zone13Events?.state?.() || null,
      forceZone13Event: (name) => mapCatalog.bio?.zone13Events?.trigger?.(name),
      // 纯判定探针：给一个**合成**的敌人位置，当场算可见性（不依赖场上真有这个敌人、
      // 也不吃 update() 那个 10Hz 节流）。返回 "fov" | "combat" | null。
      // 这是「小地图不是透视挂」那条的核心测点，用它可以精确摆位置与掩体。
      minimapProbe: (x, z, combatAt) => {
        if (!minimap) return null;
        mmView.colliders = colliders;
        mmView.smokeBlocks = smokeBlocks;
        return mmVisible({ x, z, combatAt: combatAt === undefined ? -Infinity : combatAt },
                         { px: player.pos.x, py: player.pos.y, pz: player.pos.z, yaw: player.yaw, time,
                           colliders, smokeBlocks });
      },
      // ---- 大厅（scripts/lobby.js）----
      // = `Lobby.state()`（ok / tab / tabs / panes / rendered / resume）再加一个只有
      // main.js 知道的量：`visible` 与 `coveringVm`。
      // **「大厅是否可见」只能这么判** —— `state` 永远不会回到 "menu"（只有 gameStart 置
      // "playing"、endTDM 置 "over"），拿状态机去问会得到恒假的答案。
      // `coveringVm` 是主循环里跳过视模通道的那个判据（两者同源，但分开写是为了让
      // 「背景透出实景」这条能被独立断言）。
      lobbyState: () => ({
        ...(lobby ? lobby.state() : { ok: false }),
        visible: !!(menu && !menu.classList.contains("hidden")),
        coveringVm: !!(menu && !menu.classList.contains("hidden")),
      }),
      lobbyData: () => lobbyData(),
      lobbyShow: (tab) => { if (lobby) lobby.show(tab); },
      // ---- 音效（scripts/audio.js）----
      // `lastAttempt` 是「这条音效到底走了采样还是合成回退」的**唯一**判据：
      // 采样全挂、全靠合成时听感同样正常，没有它就测不出「混合式」是不是真的。
      // `music` 是「大厅 BGM 有没有真的在响」的判据 —— `on` 是意图、`playing` 才是有声源在跑
      // （ctx 没解锁 / 素材没载完时 `on:true` 而 `playing:false`，这正是上一版的故障形态）。
      audioState: () => sfx.audioState(),
      sfx,
      // ---- 切枪（收枪 → 出枪）----
      // switchState() 恒返回同一个形状（没在飞时 active:false），省得测试到处判 null。
      switchState: () => ({
        active: switchState !== null,
        kind: switchState ? switchState.kind : null,
        phase: switchState ? (switchState.t < switchState.holster ? "holster" : "deploy") : null,
        from: switchState ? switchState.from : null,
        to: switchState ? switchState.to : null,
        holster: switchState ? switchState.holster : 0,
        dur: switchState ? switchState.dur : 0,
        t: switchState ? switchState.t : 0,
        p: switchState ? switchState.t / switchState.dur : 0,
        committed: switchState ? switchState.committed : true,
        visible: vizId(),
      }),
      switchBlocking,
      switchTimes,
      // 定格某一相位（对齐 poseReload/clearReload）：非 null 时 updateSwitch 不推进时间线，
      // 只按这个 p 摆姿势，并立刻重绘一帧姿势（`animateWeapon(0)`）—— pause() 只停 RAF，
      // 不定格的话改完姿势根本不会进截图。
      poseSwitch: (p) => {
        switchHoldP = p == null ? null : Math.max(0, Math.min(1, p));
        if (switchState) updateSwitch(0);
        animateWeapon(0);
      },
      // 解定格并**把时间线跑完**（不是只解冻）—— 这样姿势精确回到静止位，残差可断言。
      clearSwitch: () => { switchHoldP = null; updateSwitch(1e9); animateWeapon(0); },
      // 手动推进时间线。与 punchStep 同性质：只碰切枪，不碰物理/开火冷却。
      switchStep: (dt) => { updateSwitch(dt); animateWeapon(0); },
      switchWeapon, quickSwitch, quickSwitchFromInput, primaryFireFromInput,
      sniperQuickSwitchGrace: () => ({ ms: SNIPER_QUICK_SWITCH_GRACE_MS,
        pending: pendingSniperQuickSwitch?.sniperId ?? null }),
      switchToPrimary, switchNade, setScoped,
      switchBackpack, BACKPACKS,
      harborRifle: () => harborView && {...harborView.state, visible:harborView.root.visible},
      simulationStep: (dt) => {
        if (!loopPaused || !(dt > 0 && dt <= .05)) return;
        update(dt, dt);
        if (!browseMatch() && !matchPaused) animateWeapon(dt);
      },
      scarLightView:()=>scarLightView,
      barrettView:()=>barrettView,
      admittedView:(id)=>admittedViews[id]||null,
      backpackState: () => ({
        curBp,
        previewBp,
        open: backpackOpen(),
        cursor: !locked && backpackOpen(),
        canSwap: canSwapBackpack(),
        inSpawn: inSpawnZone(),
        acted: actedThisLife,
        list: BACKPACKS.map((b) => b.primary),
        skins: BACKPACKS.map((b) => b.skin),
        meleeSkins: BACKPACKS.map((b) => b.meleeSkin),
        gear: { ...GEAR_SKIN },
        // 「这条命捡来的枪」。**捡到枪之后 `list[curBp]`（背包配装）与 `held`（手上那把）
        // 会分道扬镳，而 `list` 恰恰是**不该变**的那一半** —— 所以断言「捡了枪」要看
        // `held` / `life`，断言「背包配装没被改写」要看 `list`。缺了这两个读口，
        // 「捡来的枪只活一条命」这条行为在无头用例里根本量不到。
        held: equippedPrimary(),   // 手上的主武器（捡来的枪在则优先，= 复活后会换掉的那把）
        life: {
          primary: lifePickup.primary ? { ...lifePickup.primary } : null,
          secondary: lifePickup.secondary ? { ...lifePickup.secondary } : null,
        },
      }),
      setActed: (v) => { actedThisLife = !!v; },
      // ---- 皮肤 ----
      skinsFor, findSkin, skinLabel, GEAR_SKIN,
      skinState: () => ({
        cur: activeSkinId(currentId),
        bp: BACKPACKS.map((b) => b.skin),
        meleeBp: BACKPACKS.map((b) => b.meleeSkin),
        gear: { ...GEAR_SKIN },
        glow: (owned[currentId].glowMats || []).map((g) => g.mat.emissiveIntensity),
        muzzle: { sprite: muzzleShot.material.color.getHex(), light: muzzleLight.color.getHex() },
        name: document.getElementById("weaponName").textContent,
      }),
      setSkin: (weaponId, skinId) => {
        // 测试与调试入口：直接改配装再刷漆。**换皮肤现在只剩这一条程序化路径**
        // （面板里的皮肤行与 `[` / `]` 已按用户要求删除，见 updateBackpack 上方那段注释）。
        // **注意它不写 LOADOUT_DEFAULT** —— 这是刻意的：这样「先 beginGame() 再 setSkin()」
        // 的既有测试写法才不会被 resetLoadout 的语义搅乱，也与「捡来的枪只活一局」同一边。
        const bpIdx = BACKPACKS.findIndex((b) => b.primary === weaponId);
        if (weaponId === "knife") BACKPACKS[curBp].meleeSkin = skinId;
        else if (bpIdx >= 0) BACKPACKS[bpIdx].skin = skinId;
        else GEAR_SKIN[weaponId] = skinId;
        if (currentId === weaponId) {
          // 顺序与 switchWeapon 里完全一致：先定模型，再挂枪口火光/手臂锚点，最后上漆。
          // 模型皮肤要懒加载，这里立刻返回 baseGun —— 加载完成后由 mountGunModel 内部再刷一遍。
          mountGunModel(weaponId, skinId);
          attachMuzzleTo(weaponId);
          viewArms.configure(armAnchorKey(weaponId));
          applySkinTo(weaponId, skinId);
          // 右下角枪名（「M4A1-霜白」）由 updateAmmoHud 写。
          // 少了这一句，调试截图会**顶着上一款的枪名**显示新皮肤（实测踩到，很容易误判成皮肤没换）。
          updateAmmoHud();
        }
        return activeSkinId(weaponId);
      },
      // ---- 模型皮肤 ----
      // 全部「模型皮肤」的清单。用于检查模型皮肤与世界目录的对应关系。
      modelSkins: () =>
        allModelSkins().map((m) => ({
          weaponId: m.weaponId,
          skinId: m.skinId,
          file: m.model.file,
          anchorKey: m.model.anchorKey,
          targetLen: m.model.targetLen,
        })),
      // 当前武器这一刻的模型状态：挂的是基础低模还是模型、模型就绪与否、有没有在飞。
      modelState: (weaponId) => {
        const id = weaponId || currentId;
        const e = owned[id];
        if (!e) return null;
        const skinId = activeSkinId(id);
        return {
          id,
          skin: skinId,
          wants: !!modelOf(id, skinId),
          mounted: e.gun === e.baseGun ? "base" : "model",
          loading: !!(skinId && e.modelLoads[skinId]),
          ready: !!(skinId && e.models[skinId]),
          anchorKey: armAnchorKey(id),
          muzzleLocal: e.muzzleLocal.toArray(),
        };
      },
      // 居中残差：模型（或基础枪）包围盒中心的模长。**必须 ≤1e-3** ——
      // 大于这个量级说明 fitGunModel 的「先转再居中」顺序被写反了。
      // 这个值是 fitGunModel 在模型还没被 add 进父节点时量好存在 userData 上的，
      // 不能现量：挂上去之后量到的是叠了握持位（bx/by/bz）的世界坐标。
      modelResidual: (weaponId) => {
        const e = owned[weaponId || currentId];
        if (!e || !e.gun.userData.fitCenter) return null;
        const c = e.gun.userData.fitCenter;
        return Math.hypot(c[0], c[1], c[2]);
      },
      // （`skinCycle` / `selectSkin` 两个读口已随选皮肤 UI 删除；程序化换皮肤走上面的 `setSkin`。）
      backpackOpen,
      gameMenuState: () => ({ open: gameMenuOpen(), paused: matchPaused, state, locked }),
      pointerLockState: () => ({
        locked,
        recoveryPending: pointerRecoveryPending,
        unexpectedLosses: pointerLockDiagnostics.unexpectedLosses,
        recoveryAttempts: pointerLockDiagnostics.recoveryAttempts,
        recoverySuccesses: pointerLockDiagnostics.recoverySuccesses,
        lastLossReason: pointerLockDiagnostics.lastLossReason,
        lastLossAgeMs: Number.isFinite(pointerLockDiagnostics.lastLossAt)
          ? Math.max(0, performance.now() - pointerLockDiagnostics.lastLossAt)
          : null,
      }),
      openGameMenu, toggleMatchPause, refreshPlayerPosition, quitMatchToLobby,
      // 挂载诊断：一次给全「模型在武器组局部系里的包围盒 + 有效可见性 + 枪口火光挂在谁身上」。
      // 全是可 JSON 序列化的纯数据（Object3D 过不了 CDP 的 returnByValue）。
      gunDebug: (weaponId) => {
        const id = weaponId || currentId;
        const e = owned[id];
        if (!e) return null;
        // 局部包围盒：先量世界盒，再用组矩阵的逆把八个角搬回组局部。
        // 组的变换是「平移 + 旋转」（无缩放），回转能精确还原八个角，所以盒子是紧的。
        // 不能直接用 setFromObject —— 那给的是叠了握持位（bx/by/bz）之后的世界坐标。
        e.group.updateWorldMatrix(true, true);
        const wb = new THREE.Box3().setFromObject(e.gun);
        const inv = e.group.matrixWorld.clone().invert();
        const lb = new THREE.Box3();
        const v = new THREE.Vector3();
        for (let i = 0; i < 8; i++) {
          v.set(
            i & 1 ? wb.max.x : wb.min.x,
            i & 2 ? wb.max.y : wb.min.y,
            i & 4 ? wb.max.z : wb.min.z
          ).applyMatrix4(inv);
          lb.expandByPoint(v);
        }
        // 有效可见性：从每个网格沿 parent 链走到根，任何一层 invisible 都算看不见
        // （只看根自己的 visible 会误报 —— 开镜藏的是组，根还是 true）。
        let meshes = 0, visibleMeshes = 0;
        e.gun.traverse((o) => {
          if (!o.isMesh) return;
          meshes++;
          let vis = true;
          for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
          if (vis) visibleMeshes++;
        });
        return {
          id,
          skin: activeSkinId(id),
          mounted: e.gun === e.baseGun ? "base" : "model",
          min: lb.min.toArray(),
          max: lb.max.toArray(),
          size: lb.getSize(new THREE.Vector3()).toArray(),
          meshes,
          visibleMeshes,
          // 枪口火光（单例搬运工）此刻挂在谁的组上
          muzzleParent: muzzleShot.parent === e.group ? id : muzzleShot.parent ? "other" : "none",
          muzzleLocal: e.muzzleLocal.toArray(),
        };
      },
      meshMats: (weaponId) => {
        // 逐网格导出材质快照，供断言「哪个部位被刷成了什么颜色」
        const out = [];
        const e = owned[weaponId || currentId];
        if (!e) return out;
        e.group.traverse((o) => {
          // 手臂是武器组的子节点，必须滤掉 —— 否则它们会混进材质快照，
          // 皮肤测试的「条数 / 下标」断言会全线崩，而且报错信息完全指不到手臂身上。
          if (o.userData.viewArms) return;
          if (o.isMesh && o.material && o.material.color) {
            out.push({
              name: o.userData.matName,
              color: o.material.color.getHex(),
              metalness: o.material.metalness,
              roughness: o.material.roughness,
              emissive: o.material.emissive ? o.material.emissive.getHex() : null,
              ei: o.material.emissiveIntensity,
              base: o.userData.baseMat ? o.userData.baseMat.color.getHex() : null,
            });
          }
        });
        return out;
      },
      // 逐**材质名**给武器各部件的**顶点包围盒**（武器组局部坐标）。
      // 为什么需要它：握位锚点（viewarms.js 的 ARM_ANCHORS）必须落在「护木 / 握把」这些
      // 真实几何上，而那几块只有按材质名才分得开（AK 的握把和枪托同在 `Wood` 里）。
      // 只给整体 bbox 是不够的 —— 整把枪的包围盒中心对拟合手的位置毫无帮助。
      // 注意是 **group 局部**：组的握持位与待机旋转都还叠在外面，量出来的数才能直接写进锚点表。
      gunParts: (weaponId) => {
        const e = owned[weaponId || currentId];
        if (!e) return null;
        e.group.updateWorldMatrix(true, true);
        const inv = new THREE.Matrix4().copy(e.group.matrixWorld).invert();
        const out = {};
        const v = new THREE.Vector3();
        const m = new THREE.Matrix4();
        e.group.traverse((o) => {
          if (!o.isMesh || o.userData.viewArms) return;  // 手臂不是枪的一部分
          const nm = o.userData.matName || (o.material && o.material.name) || "?";
          const pos = o.geometry.attributes.position;
          if (!pos) return;
          m.multiplyMatrices(inv, o.matrixWorld);
          const r = out[nm] || (out[nm] = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], verts: 0 });
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(m);
            for (let c = 0; c < 3; c++) {
              if (v.getComponent(c) < r.lo[c]) r.lo[c] = v.getComponent(c);
              if (v.getComponent(c) > r.hi[c]) r.hi[c] = v.getComponent(c);
            }
          }
          r.verts += pos.count;
        });
        const rd = (n) => +n.toFixed(4);
        for (const k in out) {
          const r = out[k];
          r.lo = r.lo.map(rd); r.hi = r.hi.map(rd);
          r.ctr = [0, 1, 2].map((c) => rd((r.lo[c] + r.hi[c]) / 2));
          r.size = [0, 1, 2].map((c) => rd(r.hi[c] - r.lo[c]));
        }
        return out;
      },
      // 按**材质名**沿 z 给顶点直方图。为什么 bbox 不够：一个材质常横跨几个不相连的部件
      // （AK 的 `Wood` 同时是护木+握把+枪托），只看包围盒得到的是三者的并集，
      // 完全看不出握把在哪一段。直方图里的**空档**就是部件之间的缝，一眼就能读出分段。
      // 拟合握位（ARM_ANCHORS）时先用它定位部件，再用 gunParts() 量准。
      gunProfile: (weaponId, matName, bins = 28) => {
        const e = owned[weaponId || currentId];
        if (!e) return null;
        e.group.updateWorldMatrix(true, true);
        const inv = new THREE.Matrix4().copy(e.group.matrixWorld).invert();
        const pts = [];
        const v = new THREE.Vector3();
        const m = new THREE.Matrix4();
        e.group.traverse((o) => {
          if (!o.isMesh || o.userData.viewArms) return;
          const nm = o.userData.matName || (o.material && o.material.name) || "?";
          if (matName && nm !== matName) return;
          const pos = o.geometry.attributes.position;
          if (!pos) return;
          m.multiplyMatrices(inv, o.matrixWorld);
          for (let i = 0; i < pos.count; i++) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(m).clone());
        });
        if (!pts.length) return null;
        const lo = Math.min(...pts.map((p) => p.z)), hi = Math.max(...pts.map((p) => p.z));
        const counts = new Array(bins).fill(0);
        for (const p of pts) counts[Math.min(bins - 1, Math.floor((p.z - lo) / (hi - lo + 1e-9) * bins))]++;
        // 每一格同时给出该段顶点的 y 区间 —— 握把是「往下伸」的那段，y 一看就分得开
        const rows = counts.map((n, i) => {
          const a = lo + (hi - lo) * i / bins, b2 = lo + (hi - lo) * (i + 1) / bins;
          const seg = pts.filter((p) => p.z >= a && p.z < b2);
          return {
            z: [+a.toFixed(3), +b2.toFixed(3)], n,
            y: seg.length ? [+Math.min(...seg.map((p) => p.y)).toFixed(3), +Math.max(...seg.map((p) => p.y)).toFixed(3)] : null,
          };
        });
        return { mat: matName, z: [+lo.toFixed(3), +hi.toFixed(3)], bins: rows };
      },
      // 旧名保留只为兼容；行为已改为「装备当前背包的主武器」，不再轮换
      switchToPrimaryCycle: switchToPrimary,
      getRecoil: () => recoilPitch,
      getRecoilYaw: () => recoilYaw,
      // 复位要**连 `aimPunch` 一起清**（它是权威，`recoilPitch/Yaw` 只是派生量）——
      // 只清派生量的话下一次 `decayPunch`/`syncRecoil` 会立刻把它算回来。
      resetRecoil: () => {
        for (const k in owned) resetFiringState(owned[k].state);
        syncRecoil();
      },
      // 手动**摆**一个后坐状态（度、表下标、距上一发的秒数）。与 `resetRecoil` 同一族：
      // 帧率无关性那条断言要拿**同一个起点**跑三条不同步长的曲线，而起点只能靠
      // 「连发若干发」自然形成 —— 那个过程受 `nextFireAt` 与真实帧率影响，三次跑不出一模一样的
      // `aimPunch`（实测差 3~5%），断言会被测试自己的噪声糊掉。有了这个读口，起点是精确的。
      setPunch: (x = 0, y = 0, idx = 0, sinceShot = 0) => {
        const s = WEAPON_STATE;
        resetFiringState(s);
        s.recoilPhase = idx;
        s.aimPunch.x = x; s.aimPunch.y = y;
        s.recoilIdx = idx; s.sinceShot = sinceShot; s.inaccPenalty = 0;
        syncRecoil();
        return { x: s.aimPunch.x, y: s.aimPunch.y };
      },
      // Degrees of sight displacement, tangent of the next shot's cone, and its HUD gap in CSS pixels.
      punch: (id) => {
        const k = id || currentId;
        if (!owned[k]) return null;
        const s = owned[k].state;
        return { weapon: k, x: s.aimPunch.x, y: s.aimPunch.y, idx: s.recoilIdx, sinceShot: s.sinceShot,
          pitch: recoilPitch, yaw: recoilYaw,
          penalty: s.inaccPenalty * spreadAimScale(k, playerSkills.combatProfile()), gap: crosshairGap(),
          spreadRadius: k === currentId ? spreadOuterRadius(activeWeaponDef(k)) : null,
          viewTrack: activeWeaponDef(k).viewTrack ?? 1.0 };
      },
      punchTable: (id) => (activeWeaponDef(id || currentId).pattern || []).map((p) => p.slice()),
      // 手动推进后坐恢复（= `update()` 每帧调的那个 `decayPunch`，**同一个函数**）。
      // 存在的唯一理由是**帧率无关性**这条断言：`pause()` 停掉 rAF 之后自己定步长喂 dt，
      // 144/60/30fps 三种步长在同一**时刻**必须给出同一个 `aimPunch`。
      // 别在别处用它推进游戏时间 —— 它只碰后坐，不碰物理。
      punchStep: (dt) => { decayPunch(dt); return { x: WEAPON_STATE.aimPunch.x, y: WEAPON_STATE.aimPunch.y }; },
      // 落点衰减（CS 的 `rangeMod ^ (d/9.525)`）。暴露它是因为「AK 50m 处 5 枪变 4 枪」
      // 这条 TTK 变化必须能**数值**核对，而不是靠读一遍公式。
      dmgAt: (id, dist) => damageAt(activeWeaponDef(id || currentId), dist),
      melee: (heavy) => meleeAttack(!!heavy),
      meleeState:()=>meleeState?{...meleeState}:null,
      meleeStep:dt=>{if(owned.knife)owned.knife.state.cooldown=Math.max(0,owned.knife.state.cooldown-dt);updateMelee(dt);animateWeapon(0);},
      ironbeastMelee:()=>ironbeastMeleeAttack(),
      ironbeastMeleeState:()=>ironbeastMeleeState?{...ironbeastMeleeState}:null,
      ironbeastMeleeStep:dt=>{if(owned.m4)owned.m4.state.cooldown=Math.max(0,owned.m4.state.cooldown-dt);updateIronbeastMelee(dt);animateWeapon(0);},
      ironbeastMeleeStats:()=>({...IRONBEAST_MELEE}),
      kukriCombatStats:()=>({ ...kukriCombatLive,
        timing:{...kukriTimingLive},
        light:scaledKukriMode("light"), thrust:scaledKukriMode("thrust"), heavy:scaledKukriMode("heavy") }),
      poseMelee:(kind,t)=>{meleeHold=kind?{kind,t}:null;animateWeapon(0);},
      knifeStats:()=>JSON.parse(JSON.stringify(KNIFE)),
      classicViewState:()=>classicView?{visible:classicView.root.visible,clip:classicView.clip,bones:classicView.bones.length}:null,
      // 配表的读口（深拷贝，别让测试改到真表）。刀的 `stats` 是 `{range, light, heavy}`，
      // 与枪的 `{magSize, reserve, ...}` 不同形，调用方自己认。
      weaponStats: (id) => JSON.parse(JSON.stringify(activeWeaponDef(id || currentId).stats)),
      // 视模后坐的当前形态（各轴位移 + 峰值帽），用来核对临界阻尼解析解的峰值仍等于 KICK 表的数。
      kickState: (id) => {
        const e = owned[id || currentId];
        if (!e) return null;
        const out = {};
        for (const a of KICK_AXES) out[a] = { p: e.state.ks[a].p, v: e.state.ks[a].v, amp: e.state.ks[a].amp };
        return { weapon: id || currentId, axes: out, boltT: e.state.boltT, reScope: e.state.reScope, rate: (KICK[e.def.type] || KICK.rifle).rate };
      },
      setCrouch: (v) => { keys[IS_CROUCH] = !!v; },
      setSneak: (v) => { keys[IS_SNEAK] = !!v; },
      freezeEnemies: (v) => { enemyManager.frozen = !!v; },
      isCrouching: () => player.crouching,
      isSneaking: () => player.sneaking,
      isScoped: () => scoped,
      scopeStage: () => scopeStage,
      scopeCombatProfile: () => ({
        weapon: currentId,
        fov: scoped && currentId === 'scar' ? SCAR_SCOPE_FOV
          : scopeStage === 2 ? SCOPE_FOV2 : scoped ? SCOPE_FOV : BASE_FOV,
        recoilScale: scoped && currentId === 'scar' ? SCAR_SCOPE_RECOIL_SCALE : 1,
        spreadScale: scoped && currentId === 'scar' ? SCAR_SCOPE_SPREAD_SCALE : 1,
        singleStage: currentId === 'scar',
        transition: scarScopeBlend,
        viewmodelFireScale: scoped && currentId === 'scar' ? SCAR_SCOPE_FIRE_ANIM_SCALE : 1,
        viewmodelScale: scoped && currentId === 'scar' ? SCAR_SCOPE_VIEW_SCALE : 1,
        viewmodelFov: scoped && currentId === 'scar' ? SCAR_SCOPE_VIEWMODEL_FOV : BASE_FOV,
        lensFade: scarLightView?.scopeLensFade?.() || 0,
      }),
      cycleScope,
      eyeH: () => player.eyeH,
      viewDip: () => player.viewDip,
      fov: () => camera.fov,
      frames: () => frameCount,
      beginGame: gameStart,
      tdmScores: () => ({ kills, enemyScore, invuln: player.invuln || 0, timeLeft }),
      // ---- 对局设置（敌人数 / 难度）----
      enemyTarget: () => enemyTarget,
      setEnemyTarget: (n) => { const v = setEnemyTarget(n); buildMenuMatch(); return v; },
      enemyBounds: () => ({ min: ENEMY_MIN, max: ENEMY_MAX }),
      difficulty: () => difficultyId,
      difficulties: () => DIFFICULTIES.map((d) => d.id),
      setDifficulty: (id) => { difficultyId = findDifficulty(id).id; applyDifficulty(); buildMenuMatch(); return difficultyId; },
      enemyTuning: () => ({ ...ENEMY_TUNING }),
      // 逐敌 AI 读口。没有它，滞后瞄准/ADAD/分离力/张望这四条都只能靠肉眼看截图 ——
      // 那是这个仓库反复记作「无法验收」的做法。给的是活体的**当前**值（非快照语义，
      // 与 enemyLoadouts 那种一次性配置判据不同）。
      enemyAI: () => enemyManager.enemies.map((e) => ({
        name: e.name,
        x: e.group.position.x, y: e.group.position.y, z: e.group.position.z,
        awareness: { mode: e.awareness.mode, visible: e.awareness.visible,
          memory: e.awareness.memory, x: e.awareness.x, z: e.awareness.z },
        mag: e.mag, reloadT: e.reloadT, coverT: e.coverT,
        tacticalRole: e.tacticalProfile?.id || null,
        tacticalSlot: e.tacticalProfile?.slot ?? null,
        routeLane: e.tacticalProfile?.lane ?? 0,
        routeGoal: e.routeGoal ? { ...e.routeGoal } : null,
        combatGoal: e.combatGoal ? { ...e.combatGoal } : null,
        postKillRole: e.postKillRole, postKillT: e.postKillT,
        postKillDelay: e.postKillDelay, postKillCommitted: !!e.postKillCommitted,
        postKillGoal: e.postKillGoal ? { ...e.postKillGoal } : null,
        dist: Math.hypot(player.pos.x - e.group.position.x, player.pos.z - e.group.position.z),
        aimErr: e.aimErr,
        aimFocus: e.aimFocus, fireRange: e.fireRange,
        wantShoot: !!e.wantShoot,
        motionSpeed: e.motionSpeed, travelPauseT: e.travelPauseT,
        intent: e.intent, adjustmentT: e.adjustmentT,
        adjustmentGoal: e.adjustmentGoal ? {...e.adjustmentGoal} : null,
        coverT: e.coverT, coverGoal: e.coverGoal ? {...e.coverGoal} : null,
        travelRunT: e.travelRunT, travelPace: e.travelPace,
        crouching: !!e.crouching, airborne: !!e.airborne,
        jumpPhase: e.jumpPhase, jumpCooldown: e.jumpCooldown,
        routeSerial: e.routeSerial,
        detourSide: e.detourSide, detourT: e.detourT, noProgT: e.noProgT,
        strafeDir: e.strafeDir, strafeT: e.strafeT, flipsLeft: e.flipsLeft,
        aimX: e.aimX, aimZ: e.aimZ, scanPhase: e.scanPhase, seed: e.seed,
        headYaw: e.rig && e.rig.head ? e.rig.head.rotation.y : 0,
        traits: e.traits ? { ...e.traits } : null,
      })),
      bioAI: () => bioMode ? {
        director: { phase:bioMode.director.phase, intensity:bioMode.director.intensity,
          timer:bioMode.director.timer, serial:bioMode.director.serial },
        humans: bioMode.humans.filter(h => h.alive).map(h => ({ name:h.name,
          hold:h.hold, role:h.role, intent:h.intent, lastThreatT:h.lastThreatT,
          reloadT:h.reloadT, ammo:h.ammo, acquireT:h.acquireT, aimFocus:h.aimFocus,
          combatGoal:h.combatGoal ? [...h.combatGoal] : null,
          stuckFor:h.stuckFor, recoveryStage:h.recoveryStage,
          x:h.group.position.x, z:h.group.position.z })),
        zombies: bioMode.zombies.filter(z => !z.dead).map(z => ({ name:z.name,
          target:z.pursuitKey?.name || (z.pursuitKey === player ? 'player' : null),
          role:z.role, visible:z.visibleTarget, heard:z.heardTarget,
          memory:z.pursuitMemory, commitT:z.commitT,
          attackSlot:z.attackSlotIndex, stuckFor:z.stuckFor,
          recoveryStage:z.recoveryStage,
          action:z.active?.getClip()?.name || null, x:z.group.position.x,z:z.group.position.z })),
        performance: bioMode.performanceStats(),
      } : null,
      showScoreboard,
      scoreboard: () => ({
        visible: !scoreboardEl.classList.contains("hidden"),
        playerDeaths,
        roster: roster.map((r) => ({ name: r.name, rank: r.rank,
          kills: r.kills, deaths: r.deaths, bound: !!r.enemy })),
      }),
      onKill: (head, name, wpn, golden, details) => onKill(head, name, wpn, golden, details),
      forceKillEnemy: (index = 0, headshot = false) => {
        const enemy = enemyManager.enemies[Math.max(0, index | 0)];
        if (!enemy || enemy.dead) return false;
        const yaw = enemy.group.rotation.y;
        const killed = damageEnemyByPlayer(enemy, enemy.health + 1, !!headshot,
          { x: -Math.sin(yaw), z: -Math.cos(yaw) });
        if (killed) onEnemyDeath(enemy, !!headshot, enemyWeaponName(enemy), false);
        return killed;
      },
      enemyCorpses: () => enemyManager.corpses.map((enemy) => ({
        name: enemy.name,
        age: +enemy.corpseT.toFixed(3),
        lifetime: +enemy.corpseLifetime.toFixed(3),
        y: +enemy.tilt.position.y.toFixed(4),
        inScene: enemy.group.parent === scene,
        helmet: enemy.helmetDrop ? {
          x: +enemy.helmetDrop.group.position.x.toFixed(4),
          y: +enemy.helmetDrop.group.position.y.toFixed(4),
          z: +enemy.helmetDrop.group.position.z.toFixed(4),
          peakY: +enemy.helmetDrop.peakY.toFixed(4),
          landed: !!enemy.helmetDrop.landed,
          bounces: enemy.helmetDrop.bounces,
          inScene: enemy.helmetDrop.group.parent === scene,
        } : null,
      })),
      // 连杀读口：`count` 是当前连杀数（6 秒无击杀即为 0），`since` 是距上一杀的秒数，
      // `window` 是窗口长度（免得测试把 6.0 抄一份进去、以后改窗口时假红）。
      // `since` 在「本局还没杀过人」时是 `null`，**不是 `Infinity`** —— 内部那个
      // `time - lastKillAt` 确实是 `Infinity`，但 CDP 的 returnByValue 走 JSON，
      // `Infinity` 到那边会变成 `null`（测试里对着它调 toFixed 直接 TypeError）。
      // 与其让读口在两处表现不一致，不如在源头就把它写成 null 并写进这条注释。
      streak: () => {
        const since = time - lastKillAt;
        return { count: streakCount, since: Number.isFinite(since) ? since : null, window: STREAK_WINDOW };
      },
      // 播报文案阶梯。有了它才能在测试里断言「10 连杀 ≠ 5 连杀」这类事，
      // 而不是把中文抄进测试里（那就成了「照着实现写测试」）。
      streakLabel: (n) => streakLabel(n),
      // 常驻倒计时条的 DOM 真值：`visible` 是它有没有挂 `show`，`num` 是显示的数字，
      // `fill` 是条宽百分比字符串，`low` 是「快断了」的告警态。断言必须读这里 ——
      // 读 `updateStreakHud` 的入参只能是「我算出来的」，读 DOM 才是「玩家看到的」。
      streakHud: () => ({
        visible: !!streakTimerEl && streakTimerEl.classList.contains("show"),
        num: streakTimerNumEl ? streakTimerNumEl.textContent : null,
        fill: streakTimerFillEl ? streakTimerFillEl.style.width : null,
        low: !!streakTimerEl && streakTimerEl.classList.contains("low"),
      }),
      // ---- 击杀特效（模块 3）----
      // 全部**从 DOM 读**：看到什么读什么，而不是复述调用方传进来的入参。
      // 读入参只能证明「我传对了」，读 DOM 才能证明「玩家屏幕上真的画出来了」。
      killIcon: () => {
        if (!killIconEl) return { ok: false };
        return {
          ok: true,
          kind: killIconEl.classList.contains("gold") ? "gold"
              : killIconEl.classList.contains("head") ? "head"
              : killIconEl.classList.contains("hit") ? "hit" : null,
          hasBadge: !!killIconEl.querySelector(".ki-hs"),
          badgeGold: !!killIconEl.querySelector(".ki-hs.gold"),
          hasGun: !!killIconEl.querySelector(".ki-gun"),
          soloHeadshot: killIconEl.classList.contains("solo-headshot"),
          highStreakEagle: !!killIconEl.querySelector(".ki-high-streak-eagle"),
          tier: Number(killIconEl.querySelector("[data-tier]")?.dataset.tier || 0),
          streak: streakCount,
          goldRays: Number(killIconEl.querySelector(".ki-streak-medal")?.dataset.tier || 0)
            || killIconEl.querySelectorAll(".ki-ray.lit").length,
          animating: killIconEl.classList.contains("show"),
        };
      },
      // Legacy diagnostic shape; the classic theme keeps this FX node inert.
      killBurst: () => {
        if (!killBurstEl) return { ok: false };
        const ring = getComputedStyle(killBurstEl);
        const rays = getComputedStyle(killBurstEl, "::before");
        const halo = getComputedStyle(killBurstEl, "::after");
        return {
          ok: true,
          kind: killBurstEl.classList.contains("gold") ? "gold"
              : killBurstEl.classList.contains("head") ? "head"
              : killBurstEl.classList.contains("hit") ? "hit" : null,
          animating: killBurstEl.classList.contains("show"),
          ringW: ring.borderTopWidth,
          ringBox: ring.width,
          ringLevel: (ring.getPropertyValue("--kb") || "").trim(),
          rayW: rays.width,
          rayMask: rays.maskImage !== "none",
          haloW: halo.width,
          haloBg: halo.backgroundImage !== "none",
        };
      },
      // 每一行给 `{ killer, weapon, victim, foe, hasWeaponIcon, hasBadge, badgeGold }`。
      // 顺序就是 DOM 顺序（最旧的在前），与玩家看到的一致。
      killFeed: () => {
        if (!killfeed) return [];
        return [...killfeed.children].map((r) => ({
          killer: (r.querySelector(".kf-k") || {}).textContent || "",
          weapon: (r.querySelector(".kf-w") || {}).textContent || "",
          victim: (r.querySelector(".kf-v") || {}).textContent || "",
          foe: r.classList.contains("foe"),
          hasWeaponIcon: !!r.querySelector("svg.kf-ico"),
          hasBadge: !!r.querySelector(".kf-hs"),
          badgeGold: !!r.querySelector(".kf-hs.gold"),
        }));
      },
      hitMark: () => ({
        live: fxLayer.querySelectorAll(".hitmark").length,
        last: { kind: lastHitMark.kind, golden: lastHitMark.golden },
        goldRing: !!fxLayer.querySelector(".hitmark.gold"),
      }),
      // 受击方向那条弧的**真值**：`rotate` 是容器上的 transform，弧的尺寸取自
      // `::before` 的 computed style —— 因为弧现在由伪元素承载（见 showHitDir 的注释），
      // DOM 里根本没有子节点可数。`arcW/arcH` 非 0 才证明它真的画出来了：
      // 修复前 `.hitdir span` 匹配不到任何东西，那才是这个功能一直没生效的证据。
      hitDir: () => {
        if (!hitdir) return { ok: false };
        const cs = getComputedStyle(hitdir, "::before");
        return {
          ok: true,
          visible: hitdir.classList.contains("show"),
          rotate: hitdir.style.transform || "",
          arcW: cs.width, arcH: cs.height,
          arcBg: !!cs.backgroundImage && cs.backgroundImage !== "none",
        };
      },
      particleCount: () => ({
        total: pool.length,
        active: pool.reduce((n, p) => n + (p.t < p.life ? 1 : 0), 0),
      }),
      hurt: (n, enemy) => damagePlayer(n, true, enemy || null),
      // 主循环里被兜住的异常（正常应为 0 / null）。写测试时顺手断言这个，
      // 否则被 try/catch 吃掉的异常在 __errs 里看不到，会「假绿」。
      loopErrors: () => loopErrors,
      lastError: () => lastError,
      // ---- 模拟聊天 ----
      // chatTrigger 是测试的主动触发器：否则只能真打一局来等台词（限流 + 冷场计时
      // 都要走到点，用墙上时钟等根本不现实）。cat 取 CHAT_LINES 的键。
      chatState: () => chat.state(),
      chatLines: () => chat.state().lines,
      chatIsTyping: () => chat.isTyping(),
      chatOpen: () => chat.open(),
      chatClose: () => chat.cancel(),
      chatSend: (text) => chat.say(text),
      chatTrigger: (cat, ctx) => { chat.taunt(cat, ctx || {}); },
      chatClear: () => chat.clear(),
      // 死亡视角（只读）：t 是仿真时间（dt 被 clamp 到 0.05，低帧率下会慢于墙上时钟，
      // 所以测试要按 frames() 换算帧数，别按秒干等）
      deathState: () => ({
        dead,
        t: deathT,
        delay: DEATH_DELAY,
        killer: lastKiller && lastKiller.name,
        yawOff: deathCam.yawOff,
        pitchOff: deathCam.pitchOff,
        yaw: player.yaw,
        pitch: player.pitch,
      }),
      deathPanel: () => ({
        visible: !deathEl.classList.contains("hidden"),
        killer: deathKillerEl.textContent,
        weapon: deathWeaponEl.textContent,
        health: deathKillerHealthEl?.textContent || "",
        meta: deathWeaponMetaEl?.textContent || "",
        countdown: deathCountdownEl?.textContent || "",
        markerVisible: !!deathKillerMarkerEl && !deathKillerMarkerEl.classList.contains("hidden"),
        barW: deathFillEl.style.width,
        crosshairHidden: cross.classList.contains("hidden"),
      }),
      // 死亡流程的测试入口（与 hurt 同源，只是固定走致死伤害）
      killBy: (enemy) => damagePlayer(100000, true, enemy || null),
      killByEnemy: (index = 0) => damagePlayer(100000, true,
        enemyManager.enemies[Math.max(0, index | 0)] || null),
      killSelf: () => damagePlayer(100000, false, null),
      endTDM,
      forceFire: () => fire(),
      startReload: () => startReload(),
      isReloading: () => WEAPON_STATE.reloading,
      getReloadDur: () => WEAPON_STATE.reloadDur,
      getAmmo: () => ({ mag: WEAPON_STATE.mag, reserve: WEAPON_STATE.reserve, count: WEAPON_STATE.count }),
      nadeCounts: () => NADE_IDS.map((id) => owned[id].state.count),
      spawnSmoke: (x, z) => spawnSmoke(new THREE.Vector3(x, 0, z), 5.4, 14),
      flashPlayer: (i) => applyFlashEffect(i === undefined ? 1 : i),
      flashIntensity: () => flashIntensity,
      detonateFlash: (x, y, z) => detonateFlash(new THREE.Vector3(x, y, z)),
      smokeBlocks,
      // 可选 id：切枪的收/出枪段里「屏幕上挂着的那把」与 `currentId` 不是同一把，
      // 量姿态必须能指名道姓（不传 = 老语义，读 currentId）。
      weaponTransform: (id) => {
        const g = owned[id || currentId].group;
        return { x: g.position.x, y: g.position.y, z: g.position.z,
                 rx: g.rotation.x, ry: g.rotation.y, rz: g.rotation.z };
      },
      // ---- 视模通道 / 第一人称手臂 ----
      vmScene, vmCamera, viewArms, muzzleShot, muzzleLight,
      lookInertiaDebug: () => {
        const root = lookInertiaVisualRoot(vizId());
        const calibration = root ? lookInertiaCalibrations.get(root) : null;
        const fov = viewmodelFovForWeapon(currentId);
        return { root, depth: calibration?.depth ?? null, fov, scale: activeLookScale(root, fov),
          state: { ...viewmodelLookInertia } };
      },
      injectLookInertia: (x, y) => pushLookInertia(viewmodelLookInertia, x, y),
      clearLookInertia: () => resetLookInertia(viewmodelLookInertia),
      animateWeapon,
      // ---- 渲染开销 ----
      // 「画面更细腻」和「开销没失控」都得能被断言，不能靠肉眼看截图。
      // **必须配合 init 里的 `renderer.info.autoReset = false`**：默认是 true，
      // 它会在**每次 render() 调用时清零**，所以直接读 `info.render.calls` 拿到的是
      // **最后一遍渲染**（也就是视模通道）的数字 —— 实测会得到「每帧 12 次绘制」这种
      // 看着完全正常的假值，而真实值是 1453。这里按帧取平均。
      renderStats: () => {
        const r = renderer.info;
        const n = Math.max(1, frameCount - statsBaseFrame);
        const out = {
          frames: n,
          callsPerFrame: +(r.render.calls / n).toFixed(1),
          trisPerFrame: Math.round(r.render.triangles / n),
          geometries: r.memory.geometries,
          textures: r.memory.textures,
          programs: r.programs ? r.programs.length : 0,
          shadowAuto: renderer.shadowMap.autoUpdate,
          anisoSet: anisoCountTotal, // 改写了多少张贴图的 anisotropy（应是正数，0 = 空跑）
          resolutionBudget:renderBudget.stats(),
        };
        statsBaseFrame = frameCount;
        r.reset();
        return out;
      },
      // 场景对象图的规模（不依赖渲染、随时可读），用于核对「合批到底减掉了多少节点」。
      sceneStats: () => {
        let meshes = 0, groups = 0, meshesVisible = 0;
        const mats = new Set(), geos = new Set();
        scene.traverse((o) => {
          if (o.isMesh) {
            meshes++;
            if (o.visible) meshesVisible++;
            if (o.material) mats.add(o.material.uuid);
            if (o.geometry) geos.add(o.geometry.uuid);
          } else if (o.isGroup) groups++;
        });
        return { meshes, meshesVisible, groups, materials: mats.size, geometries: geos.size };
      },
      // renders 递增只证明「第二遍真的画了」。世界通道在画时 frameCount 与绘制计数
      // 照样涨，所以那两个量都验不出「视模被漏掉」。
      vmState: () => ({
        renders: vmFrames,
        keyLight:vmSun.intensity,
        sceneIsParent: vmCamera.parent === vmScene,
        fov: vmCamera.fov,
        aspect: vmCamera.aspect,
        gunVisible: cur().group.visible,
        armsVisible: viewArms.root.visible,
        armsParent: viewArms.root.parent === cur().group,
        bg: vmScene.background ? 1 : 0,
        env: vmScene.environment ? 1 : 0,
      }),
      // 双手位置。注意给的是**武器组局部**坐标，不是相机空间 —— 手臂是武器组的子节点，
      // 组的握持位 (bx,by,bz) 与后坐/换弹的位移旋转都还叠在外面。想换算屏幕像素就喂给
      // 下面的 project()（它自己会乘组矩阵），别直接把这三个数当相机坐标用。
      armsPose: () => {
        const arr = (v) => [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)];
        return {
          r: arr(viewArms.armR.grp.position),
          l: arr(viewArms.armL.grp.position),
          lRest: arr(viewArms.anchorL),
          // 手是从 `models/fps_arms.glb` 烘出来的（见 viewarms.js）。loaded=false 时整双手是空的，
          // 断言「手在位」的用例必须先看这个字段，否则量到的全是空组的原点、会**假绿**。
          loaded: viewArms.handsReady,
          scale: viewArms.armR.grp.scale.x,
          hasLeft: viewArms.hasLeft,
          leftArmVisible: viewArms.armL.grp.visible,
          magVisible: viewArms.magL.visible,
          // 手部网格要**递归**数（`traverse`）：单只手臂现在是
          // 手 1 + 前臂 1 + 袖口束带 1 + 弹匣盒 1 = 4，两只满载 **8**。
          // （换成烘好的四块之前是 12 —— CS 那只手本身是个多层嵌套
          //   `grp → palm → handWrap → HandR(Group) → 3 个 mesh`，光右手就 4 个网格。）
          meshes: (() => { let n = 0; viewArms.root.traverse((o) => { if (o.isMesh) n++; }); return n; })(),
        };
      },
      reloadPhase: () => (WEAPON_STATE.reloading ? Math.min(WEAPON_STATE.reloadT / WEAPON_STATE.reloadDur, 1) : 0),
      // 把换弹时间线**定格**在 p。走 reloadHoldP（见 animateWeapon 里那段）而不是写 reloadT：
      // 写 reloadT 只在"循环已经暂停"时有效，而暂停之后根本不重绘，截图会拿到静止位。
      poseReload: (p) => {
        const st = WEAPON_STATE;
        if (!st.reloadDur) return null;
        reloadHoldP = Math.max(0, Math.min(1, p));
        animateWeapon(0);
        const arr = (v) => [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)];
        return { p: reloadHoldP, left: arr(viewArms.armL.grp.position), mag: viewArms.magL.visible };
      },
      clearReload: () => {
        reloadHoldP = null;
        const st = WEAPON_STATE;
        st.reloading = false; st.reloadT = 0;
        animateWeapon(0);
      },
      // 握持锚点的**在线微调**入口：锚点表是导出的可变对象，configure() 每次都现读，
      // 所以改一条就立刻生效 —— 逐把枪调握位时不必每改一个数就重启一次页面。
      // 每条都补上**生效的**弹匣井：表里只有手枪显式写了 `m`，其余武器走 `viewarms.js` 的
      // 模块常量 `MAGWELL`（`configure()` 里是 `a.m ?? MAGWELL`）。不补的话读口对步枪返回
      // `undefined`，「换弹时左手有没有对上弹匣井」这条断言就只能把 `[0,-0.155,0.02]`
      // 抄进测试里 —— 产品一改那个常量，断言还在原地空绿。
      armAnchors: () => {
        const out = JSON.parse(JSON.stringify(ARM_ANCHORS));
        const mw = [+MAGWELL.x.toFixed(4), +MAGWELL.y.toFixed(4), +MAGWELL.z.toFixed(4)];
        for (const k in out) if (out[k].l && !out[k].m) out[k].m = mw;
        return out;
      },
      setArmAnchor: (weaponId, a) => {
        const entry = ARM_ANCHORS[weaponId];
        if (!entry || !a) return null;
        if (a.r) entry.r = a.r;
        if (a.l !== undefined) entry.l = a.l;
        if (a.m) entry.m = a.m;
        // `s` = 整只手的缩放、`hr`/`hl` = 左右手的姿态修正。这两个也必须能在线改 ——
        // 否则逐把枪拟合时每调一次就得重启一次页面（ARM_ANCHORS 的注释里说了要能现改现生效）。
        if (a.s !== undefined) entry.s = a.s;
        if (a.hr) entry.hr = a.hr;
        if (a.hl) entry.hl = a.hl;
        if (weaponId === currentId) viewArms.configure(weaponId);
        return JSON.parse(JSON.stringify(entry));
      },
      // 把「武器组局部」坐标投到屏幕像素。调握位时靠它对齐 ——
      // 组局部 → 相机空间只要乘组自身的 matrix（vmCamera 是单位变换），
      // 再走 vmCamera 的投影矩阵。窗口尺寸用 innerWidth/Height，与 aspect 同源。
      project: (v) => {
        const p = new THREE.Vector3(v[0], v[1], v[2]);
        cur().group.updateMatrix();
        p.applyMatrix4(cur().group.matrix);
        vmCamera.updateMatrixWorld();
        p.project(vmCamera);
        return [+((p.x + 1) / 2 * window.innerWidth).toFixed(1), +((1 - p.y) / 2 * window.innerHeight).toFixed(1)];
      },
      viewSize: () => [window.innerWidth, window.innerHeight],
      // 袖口（前臂远端）的**武器组局部**坐标 + 屏幕像素。拟合时用它判「前臂有没有画到画面外」：
      // 喂给 project() 拿像素，与 viewSize() 比大小即可（见 viewarms.js 的 ARM_STRETCH 注释）。
      armTip: (side) => {
        const v = viewArms.armTip(side === "l" ? "l" : "r");
        const arr = [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)];
        const p = new THREE.Vector3(v.x, v.y, v.z);
        cur().group.updateMatrix();
        p.applyMatrix4(cur().group.matrix);
        p.project(vmCamera);
        return { local: arr, px: [+((p.x + 1) / 2 * window.innerWidth).toFixed(1), +((1 - p.y) / 2 * window.innerHeight).toFixed(1)] };
      },
      elbows: () => JSON.parse(JSON.stringify(ELBOWS)),
      setElbow: (side, v) => { if (ELBOWS[side] && v) ELBOWS[side] = v; return JSON.parse(JSON.stringify(ELBOWS)); },
      // ---- 地面掉落武器（敌人掉的枪 / 按 G 丢的枪）----
      dropWeapon,
      slotWeapon,
      groundItems: () => groundItems.map((it) => ({
        id: it.id, skin: it.skin, slotKind: it.slotKind,
        x: +it.x.toFixed(3), y: +it.baseY.toFixed(3), z: +it.z.toFixed(3),
        armed: it.armed,
        enemyDrop: it.enemyDrop,
        age: Number.isFinite(it.age) ? +it.age.toFixed(3) : 0,
        lifetime: Number.isFinite(it.lifetime) ? +it.lifetime.toFixed(3) : null,
        inFlight: !!it.throwMotion,
        flightProgress: it.throwMotion ? +(it.throwMotion.age / it.throwMotion.duration).toFixed(3) : 1,
        worldPosition: it.root.position.toArray().map(value => +value.toFixed(3)),
        yaw: +it.root.rotation.y.toFixed(4),
        // 这把枪自带的弹药快照（见 spawnGroundGun 的 ammo 那条）。
        // 「捡起来的枪有几发」这条断言就靠它：捡之前读一次、捡之后读 `getAmmo()`。
        mag: it.mag, reserve: it.reserve,
        inScene: it.root.parent === scene,
        meshes: (() => { let n = 0; it.root.traverse((o) => { if (o.isMesh) n++; }); return n; })(),
      })),
      stepGroundItems: (seconds) => {
        updateGroundItems(Math.max(0, Number(seconds) || 0));
        return groundItems.length;
      },
      emptySlotState: () => ({ ...emptySlot }),
      // 每个敌人此刻端着什么。gunId/skin 就是它死亡时掉在地上的那把。
      enemyLoadouts: () => enemyManager.enemies.map((e) => ({
        name: e.name, gunId: e.gunId, skin: e.gunSkin, weaponName: e.weaponName,
        hasRifle: !!(e.rig && e.rig.rifle), dead: e.dead,
      })),
      enemyRig: () => enemyManager.enemies.map((e) => {
        const r=e.rig;
        const gloveError=(bone,anchor)=>{
          const mesh=r.meshes[3];
          if(!mesh?.isSkinnedMesh)return null;
          const index=mesh.geometry.attributes.skinIndex;
          const position=mesh.geometry.attributes.position;
          const center=new THREE.Vector3(),point=new THREE.Vector3();let count=0;
          for(let i=0;i<position.count;i++) {
            if(index.getX(i)!==bone)continue;
            point.fromBufferAttribute(position,i);
            mesh.applyBoneTransform(i,point);mesh.localToWorld(point);
            center.add(point);count++;
          }
          return count?center.divideScalar(count).distanceTo(r.mount.localToWorld(anchor.clone())):null;
        };
        return {
          source:r.source||'fallback', meshes:r.meshes.length,
          skinned:r.meshes.filter(m=>m.isSkinnedMesh).length,
          textured:r.meshes.filter(m=>!!m.material.map).length,
          head:r.meshes.filter(m=>m.userData.part==='head').length,
          helmet:r.helmetMeshes.length,
          walkW:r.walkW, motionSpeed:r.motionSpeed, phase:r.phase, aim:r.aimBlend,
          gripError:gloveError(31,r.anchors.grip),
          supportError:gloveError(18,r.anchors.handguard),
        };
      }),
      // 目录自检：每个「枪型 × 皮肤」组合是否都产出了世界模型/敌人模型。
      // 每把枪均有原厂外观；部分枪还带模型皮肤。巴雷特只有原厂外观。
      // 模型皮肤照样得有世界/敌人变体（已预加载的经典模型优先，其余采用基础模型配色）。
      // 断言时**一定要把条目数一并打出来**：`world` 全 false 的空跑也是「全绿」。
      worldModels: (id) => skinsFor(id).map((s) => ({
        skin: s.id, world: !!worldModel(id, s.id), enemy: !!enemyModel(id, s.id),
      })),
      // 无视走位直接把最近的枪捡起来（只查空槽，不查 armed / 距离）
      pickUpNearest: () => {
        let best = -1, bd = Infinity;
        for (let i = 0; i < groundItems.length; i++) {
          const it = groundItems[i];
          const d = Math.hypot(player.pos.x - it.x, player.pos.z - it.z);
          if (d < bd) { bd = d; best = i; }
        }
        if (best < 0) return null;
        const it = groundItems[best];
        if (!emptySlot[it.slotKind]) return null;
        pickUpItem(it, best);
        return { id: it.id, skin: it.skin, slotKind: it.slotKind, dist: +bd.toFixed(3) };
      },
      colliders: () => colliders.slice(),
      // 地图边界（{ hw, hl }）。敌人和玩家一样会被它夹住，测试要把这份灌回
      // enemyManager.update 才能复现真实的边界条件。
      // **注意别和 enemyBounds() 混**：那个给的是敌人**人数**的上下限（ENEMY_MIN/MAX），
      // 与地图尺寸无关 —— 名字像、含义完全不同（实测把它当边界传给敌人，
      // bounds.hw 是 undefined → 夹紧写进 NaN → 8 个敌人当场全部消失）。
      bounds: () => ({ hw: bounds.hw, hl: bounds.hl }),
      // 见 `loopPaused` 那处注释：只 cancel 是不够的（排队中的那一帧会把链子接回来），
      // 而重复 `resume()` 会接出第二条链、每帧 update 两遍。
      pause: () => { loopPaused = true; cancelAnimationFrame(rid); },
      resume: () => { if (!loopPaused || graphicsRecovery.blocked()) return; loopPaused = false; lastT = performance.now(); rid = requestAnimationFrame(loop); },
      EYE,
    };
  }
  if (VIEWMODEL_TUNER_ACTIVE && !browseMatch()) {
    await prepareSelectedMap(selectedMapId);
    viewport.style.visibility = 'visible';
    gameStart();
    mountViewmodelTuner();
  }
  if ((!VIEWMODEL_TUNER_ACTIVE || browseMatch()) && debugParams.get('debugAutoStart') === '1') {
    await prepareSelectedMap(selectedMapId);
    viewport.style.visibility = 'visible';
    // Local visual QA can inspect authored rooms without NPCs replacing the
    // requested camera pose during the loading-screen transition.
    if (debugParams.get('debugNoEnemies') === '1' && tdmMatch()) enemyTarget = 0;
    gameStart();
    // Visual QA can start at a specific authored prop without changing normal
    // spawn logic. Format: debugPlayer=x,y,z,yaw,pitch (angles in radians).
    const pose = debugParams.get('debugPlayer')?.split(',').map(Number);
    if (pose?.length >= 3 && pose.slice(0, 3).every(Number.isFinite)) {
      player.pos.set(pose[0], pose[1], pose[2]);
      if (Number.isFinite(pose[3])) player.yaw = pose[3];
      if (Number.isFinite(pose[4])) player.pitch = pose[4];
    }
    if (debugParams.has('debug') && debugParams.get('debugMetrics') === '1') {
      let sampledAt = performance.now();
      setInterval(() => {
        const now = performance.now();
        const stats = window.__tactical?.renderStats?.();
        if (stats) document.documentElement.dataset.lingyinMetrics = JSON.stringify({
          ...stats, fps: +(stats.frames * 1000 / (now - sampledAt)).toFixed(1),
        });
        sampledAt = now;
      }, 5000);
    }
    // 只供本地画面回归：自动开局后的第二帧，按与 N 键完全相同的准心射线放一个靶；
    // 可选的 debugTrainingHit 会再走一次真实 takeDamage，便于同时验收面板与不死分支。
    if (trainingMatch() && debugParams.get('debugTrainingTarget') === '1') {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!addTrainingTargetAtCrosshair()) return;
        const debugDamage = Number(debugParams.get('debugTrainingHit'));
        if (Number.isFinite(debugDamage) && debugDamage > 0)
          trainingTargets[0]?.takeDamage(debugDamage, true);
      }));
    }
  }
  // 只在显式调试参数下生成固定结算页，供不同窗口尺寸做视觉回归；正常入口不会经过这里。
  const resultPreview = new URLSearchParams(location.search).get("resultPreview");
  if (!browseMatch() && ["win", "lose", "draw"].includes(resultPreview)) {
    if (state !== "playing") {
      await prepareSelectedMap(selectedMapId);
      viewport.style.visibility = 'visible';
      gameStart();
    }
    endTDM(resultPreview);
  }
  bootPhase("ready", "正在进入游戏房间", "完成首帧渲染");
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  bootFinish();
  // 稳定的本地视觉验收入口：资源与首帧都完成后再触发，避免 3 秒阵亡计时被加载页吃掉。
  // 只在显式查询参数下生效；正式入口仍只能由真实伤害触发死亡。
  if (debugParams.get('debugDeathPreview') === '1' && tdmMatch() && !dead) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const killer = enemyManager.enemies.find((enemy) => !enemy.dead);
      if (!killer) return;
      const distance = 6;
      killer.group.position.set(
        player.pos.x - Math.sin(player.yaw) * distance,
        supportAt(
          player.pos.x - Math.sin(player.yaw) * distance,
          player.pos.z - Math.cos(player.yaw) * distance,
          player.pos.y
        ),
        player.pos.z - Math.cos(player.yaw) * distance
      );
      killer.health = 64;
      damagePlayer(100000, true, killer);
      // 视觉验收需要给截图与响应式检查留足时间；正式死亡仍固定为 DEATH_DELAY=3s。
      if (dead) deathT = 12;
    }));
  }
}
window.addEventListener("resize", () => {
  renderer.setPixelRatio(renderBudget.setViewport(window.innerWidth,window.innerHeight,window.devicePixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  // 视模相机必须一起跟 —— 差了这一行，改窗口后枪和手会被横向拉伸（不报错）
  vmCamera.aspect = camera.aspect;
  vmCamera.updateProjectionMatrix();
  lookInertiaCalibrations = new WeakMap();
  akgoldLookResponse = fallbackAkgoldLookReference();
  prepareAkgoldLookReference();
});
init().catch(bootFail);
