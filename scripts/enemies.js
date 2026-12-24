import { FIELD_TIMING } from './field_timing.js';
// ===== 敌人系统（巡卫骨架动作 + 点射走位 AI + 倒地尸体 + 对象池）=====
import * as THREE from "three";
import { createNpcNamePool } from './npc_names.js';
import { FoxSoldierRig as SoldierRig } from "./fox_soldier.js?v=npc-natural-2";
import { makeBlobShadow } from "./blobshadow.js";
import { intersectsBrush, canMoveThroughBrushes, brushCandidates } from "./brush_collision.js?v=ruins-1";
import { overlapsActors, sweepActorAxis, findActorSpawn } from "./actor_collision.js";
import { chooseDistributedSpawnIndex } from './distributed_spawns.js';
import { makeAwareness, updateAwareness, awarenessGoal, chooseCover,
  makeTacticalProfile, chooseRouteDiversion, chooseCombatPosition, chooseCombatAdjustment } from "./npc_tactics.js?v=npc-natural-2";
import { advanceFacing, angleDelta, separationOffset } from './npc_motion.js';
import { selectFoxDeathDirection } from './fox_death_direction.js';

// 敌人血量恒定：HP 必须固定，否则「AK 3 枪死」的数值不成立 —— 所以难度**不碰血量**，
// 只缩放下面这份 ENEMY_TUNING 里的乘数。
const ENEMY_HP = 100;
const ENEMY_DAMAGE = 12;

// 难度调参（main.js 的 DIFFICULTIES 经 applyDifficulty() 灌进来）。
// 关键：**必须在赋值处现读**，不能在 Enemy 构造时捕获 —— 否则对局中途换难度，
// 已经上场的敌人会一直用旧值（血压/伤害/点射停顿全在 reset/updateBurst 里现算）。
export const ENEMY_TUNING = { dmg: 1, acc: 1, speed: 1, pause: 1, aggro: 1 };
const ENGAGE_NEAR = 7;    // 比这更近就后撤
const ENGAGE_FAR = 16;    // 比这更远就压上
const CORPSE_GROUND_HOLD = 1.0; // 死亡动作落地后平躺约 1 秒，再瞬间回收
const CORPSE_FALL = 0.4;  // 普通击杀前扑用时
const NATIVE_DEATH_FALL = 0.70; // Fox 原生死亡片段在 fox_soldier.js 中固定为 .70s
// Displacements in metres, timed against the rig's first ground contact.
// The second segment starts with residual speed and stops under friction.
const headFall = {flight:.94, slide:.16, stop:.25, lift:.395};
const heavyFall = {flight:1.86, slide:.86, stop:.58, lift:.295};
const heavyHeadFall = {flight:2.04, slide:.94, stop:.62, lift:.45};
const HEADSHOT_FALL = 0.40; // 后仰腾空到仰面落地，一条连续动作
const HEADSHOT_LIFT = 0.80;

// ---- 朝向 / 移动的平滑参数 ----
const BODY_PIVOT = 1.15;   // 倒地前扑的转轴高度（腰）。绕脚转会让整个人像块板子一样倒
const TURN_RATE = 3.4;     // 最大转身角速度（rad/s）：转半圈约 0.9s，接近人的转身速度
const MOVE_ACCEL = 4.5;    // 水平速度逼近系数：约 0.22s 加到目标速度（起停有惯性）
// 点射停顿的随机取值。两处赋值（reset 的初值与 updateBurst 的每轮停顿）都过这里，
// 难度的 pause 乘数就只需要接一次。
// 第三个乘数 mul 是**枪型**的：端着手动枪机的 AWM 却按 AK 的节奏扫射太出戏。
// 只影响节奏、**不改伤害**（伤害固定走 ENEMY_DAMAGE * 难度），所以「AK 三枪死」不受影响。
const pauseFor = (min, span, mul = 1) => (min + Math.random() * span) * ENEMY_TUNING.pause * mul;

// 朝向与目标方向差超过这个角度就先不开火（要先转正枪口）。
// 别收得太紧：玩家贴身绕圈时敌人跟不上转速，容差过小会让它一直不还击
const AIM_TOL = 0.35;

// ---- 瞄准滞后（「枪口跟丢你半拍」）----
// 转身目标不是玩家的**实时**位置，而是一个指数逼近出来的滞后瞄点：真人转身要先看到、再反应，
// 不会像雷达一样锁死。τ 是滞后时间常数，反应快的敌人 τ 小。
// **它与杀伤力没有直接通路**：main.js 的 hitProb 只由距离/玩家速度/难度 acc 决定，
// 敌人的朝向一个像素都不进那个式子。唯一的耦合是开火闸门（AIM_TOL），
// 而那条闸门的参照系仍取**实时**朝向 —— 见 update() 里 ① 段末尾的注释。
const BASE_TAU = 0.18;

// ---- ADAD 点按横移的节拍 ----
const FLIP_REST_MIN = 0.3, FLIP_REST_SPAN = 0.5;   // burst 之间的停顿
const FLIP_GAP_MIN = .24, FLIP_GAP_SPAN = .28;     // 横移至重心转换的间隔
// 平滑必须分档：k(3.0) 的时间常数约 0.33s，会把 0.24~0.52s 的侧步抹成接近零幅（看不出 ADAD）。
// burst 期用 K_STRAFE_BURST 才有干脆的急停急转；rest / 远距离衰减仍用 K_STRAFE_REST。
const K_STRAFE_BURST = 8.0;
const K_STRAFE_REST = 3.0;

// ---- 行进节奏 / 情境动作 ----
// 长距离移动按个人节奏分成跑动段与短观察段；近距离交火仍由 ADAD 节拍接管。
const TRAVEL_RUN_MIN = 1.05, TRAVEL_RUN_SPAN = 1.75;
const TRAVEL_PAUSE_MIN = .18, TRAVEL_PAUSE_SPAN = .52;
// 玩家持步枪约为 6.4m/s。普通敌人的跑动段保持在 5~6m/s，既能主动压迫，
// 又不会在同向追逐时无条件追过玩家；难度乘数仍可在这层之上微调。
const ENEMY_RUN_MIN = 5.0, ENEMY_RUN_SPAN = 1.0;
const TRAVEL_PACE_MIN = .82, TRAVEL_PACE_SPAN = .26;
const ENEMY_JUMP_VELOCITY = 7.2;
const ENEMY_JUMP_GRAVITY = 21;
const ENEMY_JUMP_HEIGHT = ENEMY_JUMP_VELOCITY ** 2 / (2 * ENEMY_JUMP_GRAVITY);
const ENEMY_JUMP_COOLDOWN = 1.35;

// ---- 同伴分离力 ----
// 加在「喂给 avoid() 的本帧位移」上（**不是**加进 wx/wz —— 那里会被归一化掉）。
// 上限 cap = SEP_MAX_FRAC * speed * dt ⇒ 分离位移永远只是「一个合法步长的一小部分」，
// 所以 avoid() + moveBy() 仍是唯一权威，**物理上不可能推穿墙或瞬移**。
const SEP_R = 1.6;          // 作用半径（米）
const SEP_PUSH = 3.2;       // 合力强度上限（无量纲，最后统一缩放到 cap）
const SEP_MAX_FRAC = 0.35;  // 分离位移 ≤ 本帧合法步长的这个比例

// ---- 碰撞尺寸：**与 main.js 的 PLAYER_RADIUS / STEP_H / PLAYER_TOP 必须一致** ----
// 敌人和玩家共用实体尺寸与脚底高度判据；经典图寻路会跟随甲板、楼梯及地道地板。
// AI 只跳原高度可达的低障碍；高墙、地道与楼层仍严格走导航路线。
// 贴地假影的基准尺寸（肩宽 × 前后深）。**刻意比包围盒略小**：假影是「脚底压着甲板的暗区」，
// 撑满整个人形会变成一圈黑边。深度取自前臂到背心的实际纵深，不是随手填的。
const BLOB_W = 1.34;
const BLOB_D = 1.06;
const BLOB_Y = 0.02;          // 抬离甲板（顶面 y=0）2cm，贴面共面会 z-fighting

const ENEMY_RADIUS = 0.45;    // = PLAYER_RADIUS：外扩多少算撞上
const ENEMY_STEP_H = 0.5;     // = STEP_H：矮于一个台阶的台面是「迈上去」，不挡
const ENEMY_HEAD_ROOM = 1.78; // = PLAYER_TOP：y0 高过头顶的悬空物（栈桥/屋顶）从底下过

// CF 风格的红队（潜伏者）代号。导出给 main.js 的 Tab 战绩名册用
export const ENEMY_NAMES = [
  "幽灵", "猎鹰", "冷锋", "铁锤", "红隼", "毒蝎",
  "独狼", "夜莺", "战斧", "疾风", "黑曼巴", "游隼",
  "铁幕", "沙狐", "北极星", "残刃",
];

export class Enemy {
  constructor(scene, x, z, opts = {}) {
    this.scene = scene;
    this.separation = { x: 0, z: 0 };

    // 层级：
    //   group  ← 世界坐标 + 朝向（rotation.y，同时就是瞄准方向 = 枪口方向）
    //     tilt  ← 只负责倒地时绕腰的整身前扑
    //       body ← 把原点挪回脚底
    //         rig.root ← 自建骨架（骨盆/脊椎/胸腔/头/双臂/双腿，逐关节驱动）
    const group = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.position.y = BODY_PIVOT;
    const body = new THREE.Group();
    body.position.y = -BODY_PIVOT;
    tilt.add(body);
    group.add(tilt);

    // 自建骨架：四肢有关节，走位/瞄准/开火/受击/倒地全部由它演。
    // 几何体在模块内全局共享（8 个敌人共用一份），材质每人一份（受击闪红不能串台）。
    // 枪这里传 null —— 底下的 reset() 会用 opts.rifle 走 setRifle()，传进来再挂一次
    // 等于白 clone 一份模板（setRifle 内部会先摘掉旧的）。
    this.rig = new SoldierRig(null);
    body.add(this.rig.root);
    // 步枪不进 meshes：① 受击闪红不该闪到枪上；② 子弹可以穿过枪身不算命中
    this.meshes = this.rig.meshes;
    for (const m of this.meshes) m.userData.enemy = this;

    // 贴地假影：静态阴影被冻结、敌人骨架又不投射真实阴影（enemy_model.js 显式关掉），
    // 接地感由这一层补。挂在 group 下（跟着走位与朝向转），**不进 rig.meshes**——
    // main.js 的 flatTargets() 只遍历 meshes 做射线目标，混进去会让子弹打在地面上也算命中。
    this.blob = makeBlobShadow(BLOB_W, BLOB_D, BLOB_Y);
    group.add(this.blob);

    scene.add(group);
    this.group = group;
    this.tilt = tilt;
    this.body = body;
    this.root = this.rig.root;

    this.reset(x, z, opts);
  }

  // 复用（对象池）或首次出生都走这里
  reset(x, z, opts = {}) {
    this.clearHelmetDrop();
    this.health = ENEMY_HP;
    this.maxHealth = ENEMY_HP;
    this.damage = (opts.damage ?? ENEMY_DAMAGE) * ENEMY_TUNING.dmg;
    this.name = opts.name || ENEMY_NAMES[0];
    // 枪型/皮肤每局随机（main.js 的 loadoutPicker 抽的），死亡时按这两个字段掉在地上。
    // 枪必须在这里换：敌人是对象池复用的，构造函数只跑一次。
    this.rig.setRifle(opts.rifle || null, opts.gunId);
    this.gunId = opts.gunId || "ak";
    this.gunSkin = opts.gunSkin || null;
    this.weaponName = opts.weaponName || "步枪";
    this.fireMul = opts.fireMul || 1;
    this.sniperCadence = opts.sniperCadence || 0;
    this.fireRange = opts.fireRange || (this.sniperCadence ? 76 : this.gunId === 'deagle' ? 42 : 58);
    this.magSize = opts.magSize ?? (this.sniperCadence ? (this.gunId === 'barrett' ? 10 : 5) : 30);
    this.mag = this.magSize;
    this.reloadT = 0;
    this.reloadDuration = this.sniperCadence ? 2.8 : 2.25;
    this.engageFar = opts.engageFar || ENGAGE_FAR;
    this.dead = false;
    this.deathHeadshot = false;
    this.deathDirection = 'back';
    this.deathPushX = 0;
    this.deathPushZ = -1;
    this.corpseT = 0;
    this.deathProfile = null;
    this.deathStartHeight = 0;
    this.onFallContact = null;
    this.fallCramped = false;
    this.headshotPushCurve = 0;
    this.headshotPushDistance = 0;
    this.headshotPushBlocked = false;
    this.blindT = 0;
    // 最近一次「暴露自己」的时刻（开火 / 被玩家命中），由 main.js 写入（见 enemiesShoot
    // 与命中处理）。小地图用它做「交火中显形」，见 scripts/minimap.js 的 mmVisible。
    // **必须在 reset() 里归零**：这是对象池复用，上次那个人的交火记录会跟着捞出来的人走。
    this.combatAt = -Infinity;
    this.flinch = 0;
    this.flashAmt = 0;
    this._lastFlash = -1; // 强制复用后重算一次 emissive
    this.seed = Math.random() * Math.PI * 2;
    this.awareness = makeAwareness(x, 0, z, this.seed);
    this.coverT = 0;
    this.coverGoal = null;
    this.flankGoal = null;
    this.flankGoalT = 0;
    this.routeGoal = null;
    this.routeGoalT = 0;
    this.routeTargetX = x;
    this.routeTargetZ = z;
    this.combatGoal = null;
    this.combatGoalArrived = false;
    this.combatPlanActive = false;
    this.combatPlanT = 0;
    this.combatTargetX = x;
    this.combatTargetZ = z;
    this.adjustmentGoal = null;
    this.adjustmentSerial = 0;
    this.adjustmentT = .8 + (Math.sin(this.seed * 8.1) * .5 + .5) * 1.5;
    this.reloadCover = false;
    this.intent = 'advance';
    this.postKillGoal = null;
    this.postKillT = 0;
    this.postKillDelay = 0;
    this.postKillCommitted = false;
    this.postKillRole = '';
    this.tacticalProfile = makeTacticalProfile(this.seed, Math.floor(this.seed * 997));
    this.tacticRole = Math.sign(this.tacticalProfile.lane);

    // ---- 每敌性格：全部从 seed **哈希派生** ----
    // 纯函数 ⇒ 同一个 seed 必得同一组性格（可断言；不是再掷一次骰子）。
    // 六个乘数**全部以 1.0 为中心**（burst 的均值落在 4 = 改动前的点射长度），
    // 所以群体期望值与改动前一致 —— 「难度不变」是构造出来的、不是测出来的。
    // **绝不与 ENEMY_TUNING 相乘**：难度表那 5 个乘数照旧管速度/停顿/伤害/准度/侵略性，
    // 性格管的是「这个人的脾气」。两者相乘会让简单档同时变得「更弱」且「更没差别」。
    const R = (o) => {
      const v = Math.sin(this.seed * 12.9898 + o * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    this.traits = {
      reaction: 0.70 + R(1) * 0.60,   // 0.70~1.30 反应快慢 —— 只进滞后的 τ
      strafe:   0.65 + R(2) * 0.70,   // 0.65~1.35 躁动程度 —— 只进 ADAD 的节拍（除）
      engage:   0.88 + R(3) * 0.24,   // 0.88~1.12 交战距离偏好（**小幅杀伤力旋钮，故意压紧**）
      burst:    R(4),                 // 0~1 → 3+round(burst*2) ∈ {3,4,5}，均值 4
      turn:     0.85 + R(5) * 0.30,   // 0.85~1.15 转身角速度
      scan:     R(6),                 // 0~1 不交战时张望的速率
      pace:     R(7),                 // 0~1 行进段速度与停留长度
      stance:   R(8),                 // 0~1 远距据枪时采用低姿的倾向
      vault:    R(9),                 // 0~1 遇到可越障碍时的果断程度
    };
    // 移速必须在这里给：update() 里 `this.speed * dt` 一旦是 undefined，
    // sp 变 NaN → moveBy(NaN,NaN)；而 NaN 的所有比较都是 false，
    // blockedAt() 会**判成「哪儿都没被挡」**（假阴性），于是 NaN 一路写进 group.position，
    // 敌人从此既不可见也不再移动。moveBy 顶部那条 Number.isFinite 兜底拦的就是这一步。
    this.chill=0;
    this.speed = (ENEMY_RUN_MIN + Math.random() * ENEMY_RUN_SPAN) * ENEMY_TUNING.speed;
    this.routeSerial = Math.floor(R(10) * 7);
    this.travelRunT = TRAVEL_RUN_MIN + R(11) * TRAVEL_RUN_SPAN;
    this.travelPauseT = 0;
    this.travelPaceTarget = .84 + R(12) * .22;
    this.travelPace = this.travelPaceTarget;
    this.aimHoldT = 0;
    this.aimFocus = 0;
    this.stanceT = 0;
    this.crouching = false;
    this.motionSpeed = 0;
    this.airborne = false;
    this.jumpVelocity = 0;
    this.jumpTime = 0;
    this.jumpCooldown = R(13) * .55;
    this.jumpX = 0;
    this.jumpZ = 0;
    this.jumpStartY = 0;

    this.rig.reset();               // 摆回站立姿势（对象池复用，必须清掉上一具尸体的姿势）
    this.tilt.position.y = BODY_PIVOT;
    this.tilt.rotation.set(0, 0, 0);
    // 假影同样要归位：池子里捞出来的实例还带着上一具尸体「拉长 + 下沉收缩」的变换
    this.blob.visible = true;
    this.blob.position.set(0, BLOB_Y, 0);
    this.blob.rotation.y=0;
    this.blob.scale.set(BLOB_W, 1, BLOB_D);
    this.group.visible = true;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = Math.atan2(-x, -z);

    this.eyeline = new THREE.Vector3(x, 1.68, z);
    this.animT = Math.random() * Math.PI * 2;
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.strafeT = 1.2 + Math.random() * 1.4;
    // ADAD 点按横移的状态机：rest（strafeT 倒计时）→ burst（flipsLeft 次急转，每次间隔 flipT）。
    // **对象池复用必须在这里归零**：捞出来的人不能带着上一个人的半截 burst。
    this.flipsLeft = 0;
    this.flipT = 0;
    // 移动/姿态的平滑量（对象池复用，每次出生都要归零，否则会带着上一具尸体的速度复活）
    this.vel = new THREE.Vector3();
    this.strafeBlend = this.strafeDir;
    this.stuckT = 0;
    // 绕行方向的「承诺」：走进死角的敌人必须**沿着同一个切向走一段时间**才出得来。
    // detourSide 只在一段绕行开始时定一次（两边各探一次，挑空的那边），
    // 绝不能每帧按 rotation.y 重算符号 —— 绕行本身会改 rotation.y，符号跟着翻，
    // 敌人就会以满速原地画圈（位移 0.1m/21s，而 stuckT 恒为 0，因为每帧都"动了"）。
    this.detourSide = 0;
    this.detourT = 0;
    this.detourX = 0;
    this.detourZ = 0;
    this.routeWaypoint = null;
    this.routeWaypointT = 0;
    // 净推进监工：画圈时 moved 是满的，只有「离玩家的距离长时间不减」才看得出来
    this.lastDist = -1;
    this.noProgT = 0;
    this.turnRate = 0;
    this.turnVel = 0;
    // 滞后瞄点：转身目标逼的是它，不是玩家的实时位置（见 update() 的 ⓪ 段）。
    // aimSeeded=false ⇒ 第一次 update 用自己脚下播种，于是出生有一段真实的起转而不是一帧到位。
    this.aimX = x;
    this.aimZ = z;
    this.aimSeeded = false;
    // 张望相位：性格在 Enemy 上、不在 rig 上，所以相位也在这里推进。
    // 相位起点取随机（与 animT/breath 同源）—— 8 个人同步张望本身就是「机械感」。
    this.scanPhase = Math.random() * Math.PI * 2;
    this.aimPitch = 0;
    this.aimErr = 0;
    this.aimLevel = 0;                                       // 低姿 ↔ 据枪 的过渡量
    this._lastStep = Math.floor(this.rig.phase / Math.PI);    // 脚步落点计数（相位半周期 = 一步）
    // 点射节奏：burstLeft 发子弹打完后停顿 burstPause
    this.burstLeft = 0;
    this.burstTimer = 0;
    this.burstPause = this.sniperCadence ? 0.8 : pauseFor(0.6, 0.8, this.fireMul);
    this.wantShoot = false;
    if (!this.group.parent) this.scene.add(this.group);
  }

  // 玩家死亡时立即丢失目标；复活后从一次新的点射停顿开始。
  loseTarget(goal = null, role = '', delay = 0) {
    this.adjustmentGoal = null;
    this.wantShoot = false;
    this.burstLeft = 0;
    this.burstTimer = 0;
    this.burstPause = Math.max(this.burstPause, 0.45);
    // Keep part of the current momentum. Freezing every velocity component on
    // the kill frame made the whole enemy team visibly stop like mannequins.
    this.vel.multiplyScalar(role === 'killer' ? .58 : .82);
    this.awareness.memory = 0;
    this.awareness.visible = false;
    this.awareness.mode = 'patrol';
    this.coverT = 0;
    this.coverGoal = null;
    this.flankGoal = null;
    this.flankGoalT = 0;
    this.routeGoal = null;
    this.routeGoalT = 0;
    this.combatGoal = null;
    this.combatGoalArrived = false;
    this.combatPlanActive = false;
    this.combatPlanT = 0;
    this.postKillGoal = goal;
    this.postKillRole = role;
    this.postKillDelay = Math.max(0, delay);
    this.postKillCommitted = role === 'killer';
    this.postKillT = role === 'killer' ? 1.65 : 2.15;
  }

  // peers = EnemyManager 本帧的活体数组（分离力用）。可缺省 —— 缺省时分离力整段跳过，
  // 所以 `e.update(dt, player)` 这种老写法仍然工作（/tmp 那批寻路用例不受影响）。
  update(dt, player, peers = null, targetAlive = true, canSee = true, moveGoal = null) {
    if (this.dead) { this.updateCorpse(dt); return; }

    this.animT += dt * 8;
    this.aimHoldT = Math.max(0, this.aimHoldT - dt);
    this.stanceT = Math.max(0, this.stanceT - dt);
    const landed=this._updateJump(dt);
    if (this.blindT > 0) this.blindT -= dt;
    if (this.flinch > 0) this.flinch = Math.max(0, this.flinch - dt * 4);
    if (this.reloadT > 0) {
      const before = this.reloadT;
      this.reloadT = Math.max(0, this.reloadT - dt);
      // Match magazinePose. Trigger only as each contact is crossed, so a
      // casualty or pooled actor cannot play the rest of a queued reload.
      if (this.onReloadContact && FIELD_TIMING[this.gunId]) {
        const release = .795 * this.reloadDuration;
        const stow = .57 * this.reloadDuration;
        const seat = .22 * this.reloadDuration + FIELD_TIMING[this.gunId].impact;
        if (before > release && this.reloadT <= release) this.onReloadContact(this,'release');
        if (before > stow && this.reloadT <= stow) this.onReloadContact(this,'stow');
        if (before > seat && this.reloadT <= seat) this.onReloadContact(this,'seat');
      }
      if (this.reloadT === 0) this.mag = this.magSize;
    } else if (this.mag <= 0) {
      // Reload begins after the last shot even if the target leaves sight.
      this.reloadT = this.reloadDuration;
      this.burstLeft = 0;
      this.wantShoot = false;
    }

    if (!targetAlive) {
      this.loseTarget();
      const k = 1 - Math.exp(-2 * dt);
      this.aimLevel += (0 - this.aimLevel) * k;
      this.scanPhase += dt * (0.6 + this.traits.scan * 0.8);
      this.rig.animate(dt, {
        ground:this.navigation,origin:this.group.position,
        yawSin:Math.sin(this.group.rotation.y),yawCos:Math.cos(this.group.rotation.y),
        moved: 0, speed: 0, aim: this.aimLevel, aimPitch: this.aimPitch,
        blind: this.blindT > 0 ? 1 : 0, flinch: this.flinch, dead: false,
        airborne: this.airborne, jumpPhase: this.jumpPhase,
        crouching: this.reloadT > 0,
        reload: this.reloadT > 0 ? 1 - this.reloadT / this.reloadDuration : 0,
        scan: 1 - this.aimLevel, scanPhase: this.scanPhase,
      });
      this.applyFlash(dt);
      return;
    }

    const gp = this.group.position;
    const walkingTo = moveGoal || player.pos;
    const dx = player.pos.x - gp.x;
    const dz = player.pos.z - gp.z;
    const dist = Math.hypot(dx, dz) || 1e-3;
    const dir = new THREE.Vector3(dx, 0, dz).normalize();
    const blind = this.blindT > 0;
    // 帧率无关的指数逼近：1-e^(-k·dt)。用 dt*k 的写法在低帧率下会变慢，手感随帧率漂移
    const k = (rate) => 1 - Math.exp(-rate * dt);

    // ---------- ⓪ 滞后瞄点（「枪口跟丢你半拍」）----------
    // 真人转身是「先看到、再反应」，不会像雷达一样每帧锁在实时位置。所以维护一个
    // 指数逼近玩家的滞后点，转身目标用它而不是实时 player.pos。
    // **dx/dz（走位方向）仍用实时玩家位置** —— 只改 targetRot。这个解耦是安全的：
    // avoid() 探的是「本帧位移」而从不读 rotation.y，moveBy() 纯位置，
    // 所以「身体朝滞后点、朝实时点走」不可能破坏合法性。
    if (!this.aimSeeded) { this.aimX = gp.x; this.aimZ = gp.z; this.aimSeeded = true; }
    // τ 按距离收：人越近跟得越稳。不收的话贴脸绕圈的稳态偏角 δ=ω·τ 会顶穿开火闸门
    // （4m、玩家 7.2m/s ⇒ ω=1.8、τ=0.26 ⇒ δ≈0.36 > AIM_TOL 0.35，高 τ 的敌人会停止开火）。
    const tau = (BASE_TAU / this.traits.reaction) *
      Math.max(0.35, Math.min(1, dist / this.engageFar));
    const ka = 1 - Math.exp(-dt / tau);
    this.aimX += (player.pos.x - this.aimX) * ka;
    this.aimZ += (player.pos.z - this.aimZ) * ka;
    // 张望相位：只推进、不在这里消费（幅度在 ③ 段按 aimLevel 门控后交给骨架）
    this.scanPhase += dt * (0.6 + this.traits.scan * 0.8);

    // ---------- ① 转身（限角速度，不再一帧转到位）----------
    const walkingDist = Math.hypot(walkingTo.x - gp.x, walkingTo.z - gp.z);
    let route = null;
    this.routeWaypointT = Math.max(0, this.routeWaypointT - dt);
    const held = this.routeWaypoint;
    if (!blind && walkingDist > .75 && this.navigation?.steer) {
      if (held && this.routeWaypointT > 0 &&
          Math.hypot(walkingTo.x-held.goalX,walkingTo.z-held.goalZ) < 1.5 &&
          Math.hypot(gp.x-held.x,gp.z-held.z) > .28) {
        const x=held.x-gp.x,z=held.z-gp.z,len=Math.hypot(x,z);
        route={x:x/len,z:z/len};
      } else {
        route=this.navigation.steer(gp,walkingTo);
        this.routeWaypoint=null;
        if (route && Number.isFinite(route.waypointX) && Number.isFinite(route.waypointZ)) {
          this.routeWaypoint={x:route.waypointX,z:route.waypointZ,goalX:walkingTo.x,goalZ:walkingTo.z};
          this.routeWaypointT=.5;
        }
      }
    } else { this.routeWaypoint=null; this.routeWaypointT=0; }
    let targetRot = blind
      ? this.group.rotation.y + Math.sin(this.animT * 0.35 + this.seed) * 1.6   // 致盲：乱转
      : Math.atan2(this.aimX - gp.x, this.aimZ - gp.z)   // 本组 +z 就是正面，也是枪口指向
        + Math.sin(this.scanPhase * 0.7 + this.seed) * 0.04;   // 滞后目标上再叠一点慢速游移
    // Reaching an investigation/patrol waypoint is a short observation pause,
    // not an order to face world yaw 0. atan2(0,0) returns 0 and was the main
    // source of the conspicuous in-place spinning while the next goal changed.
    if (!blind && !canSee && walkingDist <= .75) targetRot = this.group.rotation.y;
    // Follow the next route segment, not a distant point behind a wall.
    // Visible opponents still own aiming, so combat strafing is preserved.
    if (!blind && !canSee && walkingDist > .75) targetRot = route
      ? Math.atan2(route.x, route.z)
      : Math.atan2(walkingTo.x - gp.x, walkingTo.z - gp.z);
    // 转成角速度再积分（而不是直接写角度）：这样转身有起转/收住的过渡，
    // 直接 min(TURN_RATE*dt, diff*k) 会是「匀速转到停」，看着像机器人原地打转
    const maxTurn = TURN_RATE * this.traits.turn;   // 性格：转身快慢
    advanceFacing(this, targetRot, dt, maxTurn);
    // 转完后还剩多少没对准 —— 没转正不开火（枪口方向就是身体朝向，转着身子打就成了「歪着扫射」）。
    // **参照系取实时方向（liveYaw），不是上面那个滞后目标**：语义是「枪口还在往你身上摆的时候不开火」。
    // 滞后只贡献一个稳态偏角 δ=ω·τ（7m、玩家横向 5m/s ⇒ ω≈0.71、τ≤0.26 ⇒ δ≤0.18），
    // 对 AIM_TOL 仍有余量；贴脸绕圈时 τ 已被按距离收到 0.35 倍，顶不穿。
    // ⚠️ 别把这里改成拿滞后点当参照 —— 那会让闸门随难度/距离漂移，等于偷偷改杀伤力。
    this.aimErr = Math.abs(angleDelta(Math.atan2(dx, dz), this.group.rotation.y));
    const focusTarget = !blind && canSee && this.aimErr < AIM_TOL &&
      Math.abs(this.turnRate) < 1.25 ? 1 : 0;
    const focusRate = focusTarget ? (dist > 32 ? 2.1 : 3.4) : 7.5;
    this.aimFocus += (focusTarget - this.aimFocus) * k(focusRate);

    // ---------- ② 期望速度 → 实际速度（有惯性，不是每帧瞬变）----------
    let wx = 0, wz = 0;
    if (blind) {
      this.wantShoot = false;
      wx = Math.sin(this.animT * 0.5 + this.seed);
      wz = Math.cos(this.animT * 0.4 + this.seed * 1.7);
    } else {
      // 侵略性高 = 更敢贴身：后撤阈值变小、横移更大幅。除法规避了 aggro 为 0 的极端值
      // （ENEMY_TUNING 只由 main.js 的 DIFFICULTIES 灌入，最小 0.7）
      // 交战距离偏好：`engage` 是**小幅杀伤力旋钮**（它改敌人停在哪 ⇒ 改 dist ⇒ 改 hitProb
      // 里的 0.72-dist/46），所以范围故意压在 ±12%，并且要进验证第 3 条的中性测量。
      // 后撤阈值与压上阈值一起缩放；横移和绕行监工共用本局的交战距离。
      const near = (ENGAGE_NEAR * this.traits.engage * (this.tacticalProfile?.near || 1)) /
        ENEMY_TUNING.aggro;
      const far = this.engageFar * this.traits.engage * (this.tacticalProfile?.far || 1);
      if (dist > far) { wx = dir.x; wz = dir.z; }                        // 压上
      else if (dist < near) { wx = -dir.x * 0.75; wz = -dir.z * 0.75; }  // 后撤
      if (dist < this.engageFar + 3) {
        // 中距离左右横移（一直在动，不站桩）。这里是 **ADAD 点按**，不是一条恒定正弦：
        // rest（站桩 0.3~0.8s）→ burst（连点 2~4 次急转，每次 0.1~0.3s）→ 回 rest。
        // 真人对枪走位是「探两下、停一下」，匀速钟摆一眼就是机器人。
        // 节拍全部 ÷ traits.strafe ⇒ 躁的人点得快、稳的人停得久。幅度不变（仍是 0.85*aggro），
        // 性格改的是**节奏**不是幅度 —— 免得又叠出一个杀伤力旋钮。
        const pace = 1 / this.traits.strafe;
        if (this.flipsLeft <= 0) {
          this.strafeT -= dt;
          if (this.strafeT <= 0) {
            this.flipsLeft = 2 + Math.floor(Math.random() * 3);          // 2~4 次急转
            this.flipT = (FLIP_GAP_MIN + Math.random() * FLIP_GAP_SPAN) * pace;
          }
        } else {
          this.flipT -= dt;
          if (this.flipT <= 0) {
            this.flipsLeft--;
            this.strafeDir *= -1;
            this.flipT = (FLIP_GAP_MIN + Math.random() * FLIP_GAP_SPAN) * pace;
            if (this.flipsLeft <= 0) {
              this.strafeT = (FLIP_REST_MIN + Math.random() * FLIP_REST_SPAN) * pace;
            }
          }
        }
        // 平滑分档：burst 期用急的，才能看出 ADAD 的顿挫；rest/远距离用原来的缓的。
        this.strafeBlend += ((this.flipsLeft > 0 ? this.strafeDir : 0) - this.strafeBlend) *
          k(this.flipsLeft > 0 ? K_STRAFE_BURST : K_STRAFE_REST);
        // **正在绕行时不许加横移**：横移方向翻号，而 avoid() 的切向
        // 是由「本帧位移」定的 —— 横移把位移拧一下，探针方向跟着拧，敌人就会在
        // 墙角里「往东滑一秒、再往西滑一秒」原地打转。实测（撞墙真实生效之后）：
        // 贴着中央绿箱南侧绕行的 4 个人 180s 净推进 ≈ 0，累计路程却有 300~500m。
        // 只在压着墙走的时候抑制，中距离交战该横移还横移，不站桩这条不受影响。
        if (this.detourT <= 0) {
          wx += -dir.z * this.strafeBlend * 0.85 * ENEMY_TUNING.aggro;
          wz += dir.x * this.strafeBlend * 0.85 * ENEMY_TUNING.aggro;
        }
      } else {
        this.strafeBlend += (0 - this.strafeBlend) * k(K_STRAFE_REST);   // 远距离只压上，不横着飘
      }
      if (moveGoal) {
        const gx = walkingTo.x - gp.x, gz = walkingTo.z - gp.z;
        const gd = Math.hypot(gx, gz);
        wx = gd > .75 ? gx / gd : 0;
        wz = gd > .75 ? gz / gd : 0;
      }
    }
    // A flow-field direction is refreshed every frame. It must not cancel an
    // active local detour: near corners the direct path can alternate between
    // barely clear and blocked, making the soldier repeatedly change course.
    if(route) { wx=route.x;wz=route.z; }
    if (this.airborne) { wx = this.jumpX; wz = this.jumpZ; }
    const wl = Math.hypot(wx, wz);
    // Long approaches alternate between committed movement and a short scan/
    // aim hold. Each segment also picks a slightly different pace, so one bot
    // no longer looks like a conveyor belt travelling at a single speed.
    const travel = !this.airborne && walkingDist > 2.5 && (!canSee || dist > this.engageFar + 6);
    if (travel) {
      if (this.travelPauseT > 0) {
        this.travelPauseT = Math.max(0, this.travelPauseT - dt);
        if (this.travelPauseT === 0) {
          this.travelRunT = TRAVEL_RUN_MIN + Math.random() * TRAVEL_RUN_SPAN;
          this.travelPaceTarget = TRAVEL_PACE_MIN + Math.random() * TRAVEL_PACE_SPAN;
        }
      } else {
        this.travelRunT -= dt;
        if (this.travelRunT <= 0) {
          this.travelPauseT = TRAVEL_PAUSE_MIN + Math.random() * TRAVEL_PAUSE_SPAN *
            (1.2 - this.traits.pace * .4);
          this.travelPaceTarget = 0;
        }
      }
    } else {
      this.travelPauseT = 0;
      this.travelRunT = Math.max(this.travelRunT, .35);
      this.travelPaceTarget = 1;
    }
    if (this.aimHoldT > 0 && canSee) this.travelPaceTarget = Math.min(this.travelPaceTarget, .16);
    this.travelPace += (this.travelPaceTarget - this.travelPace) * k(
      this.travelPaceTarget > this.travelPace ? 4.2 : 8.5);
    const pace = this.airborne ? 1 : Math.max(0, this.travelPace);
    // Brake into a sharp route turn before accelerating out of it.
    // Combat sidesteps still face the opponent instead of turning sideways.
    const turnError = Math.abs(angleDelta(targetRot, this.group.rotation.y));
    const cornerPace = !canSee && !this.airborne ? .28 + .72 * Math.max(0, Math.cos(turnError)) : 1;
    this.chill=Math.max(0,this.chill-dt);
    // Normalization used to turn even a fading .001 sidestep into a full
    // sprint. Preserve the intensity of a peek and brake on arrival. Nav
    // waypoints and mid-air travel keep their own pace.
    const fight=canSee&&!blind&&!route&&!this.airborne;
    const forward=wl>1e-4?(wx*dir.x+wz*dir.z)/wl:0;
    const stride = fight ? .65 + .35 * Math.max(0, forward) : 1;
    const control = !fight ? 1 : moveGoal
      ? THREE.MathUtils.smoothstep(walkingDist,.61,1.92)*.76+.24
      : Math.min(1,wl*1.15);
    const sp = stride*control*this.speed * (this.chill>0?.54:1) * (blind ? 0.4 : 1) * pace * cornerPace;
    const tx = wl > 1e-4 ? (wx / wl) * sp : 0;
    const tz = wl > 1e-4 ? (wz / wl) * sp : 0;
    const braking=this.vel.x*tx+this.vel.z*tz<=0 || control<.44;
    const acceleration=k(fight && braking ? 9.2 : MOVE_ACCEL);
    this.vel.x += (tx - this.vel.x) * acceleration;
    this.vel.z += (tz - this.vel.z) * acceleration;

    if (!this.airborne && this.travelPauseT <= 0 && walkingDist > 2.5)
      this._tryJump(this.vel.x, this.vel.z);

    // ---------- ④ 同伴分离 ----------
    // 位置是**归一化之后、avoid() 之前**，直接并进本帧位移。两个错位置都试过：
    // ① 加进 wx/wz 会被上面那两行归一化掉（tx = wx/wl*sp 只能转方向、转不出间距）；
    // ② 加在 route 覆写之前等于白写 —— 那两行是**替换**不是叠加，而
    //    GroundNavigation.steer 只在 dist < 8 && clear 时返回 null，即 dist ≥ 8m 时
    //    route 恒非空 ⇒ 敌人扑向你（正是叠坨的时候）的那一段分离力全被丢掉。
    // 全程生效：过去只在交火距离内分离，几个人沿同一条远距离路线时仍会排成一列。
    // 位移仍受 SEP_MAX_FRAC 严格限幅，并继续经过 avoid()/moveBy() 的实体碰撞。
    let sepX = 0, sepZ = 0;
    if (peers && !blind && this.detourT <= 0) {
      separationOffset(this, peers, dt, SEP_R, SEP_PUSH, SEP_MAX_FRAC, this.separation);
      sepX = this.separation.x; sepZ = this.separation.z;
    }

    const before = gp.clone();
    const rawX = this.vel.x * dt + (this.airborne ? 0 : sepX);
    const rawZ = this.vel.z * dt + (this.airborne ? 0 : sepZ);
    const [sx, sz] = this.airborne ? [rawX, rawZ] : this.avoid(rawX, rawZ);
    this.moveBy(sx, sz);
    const moved = Math.hypot(gp.x - before.x, gp.z - before.z);
    const wanted = Math.hypot(this.vel.x, this.vel.z) * dt;

    // 被集装箱顶住：速度衰减，并隔一会儿换个绕行方向，
    // 否则会贴着掩体原地蹭着走，看着像卡住
    if (wanted > 1e-4 && moved < wanted * 0.4) {
      this.stuckT += dt;
      this.vel.multiplyScalar(1 - Math.min(0.9, dt * 3));
      if (this.stuckT > .32 && !this.airborne) this._tryJump(this.vel.x, this.vel.z, true);
      if (this.stuckT > 0.8) {
        this.stuckT = 0;
        this.strafeDir *= -1; this.strafeT = 1.4;
        // A committed tangent can itself end at a second obstacle or a tight
        // corner. Give the opposite side a chance instead of pressing into it.
        this.detourSide *= -1;
        this.detourT = 0;
      }
    } else {
      this.stuckT = 0;
    }
    if (this.detourT > 0) this.detourT -= dt;

    // 净推进监工：绕圈时上面的 moved 判据**永远不触发**（每帧都在动、只是原地转），
    // 而 far 距离下 strafeDir 被 strafeBlend 强制衰减到 0，那条逃生路也是死的。
    // 所以再加一条与「怎么动」无关的判据：离玩家的距离长时间不减 = 没在推进。
    // **试过改成「2.2s 内的净位移 < 1.0m」——实测更差**（合成墙半宽 7m 时从 8/8 掉到 6/8：
    // 贴着长墙横滑是合法推进、却是「远离玩家」的，两种判据在这类几何里各有盲区，而
    // 距离这条在真实地图与 ≤7m 的合成障碍上都是 8/8）。改这条之前先跑 /tmp/cfwall.mjs。
    if (this.lastDist < 0) this.lastDist = dist;
    if (dist > this.engageFar + 3) {
      if (dist < this.lastDist - 0.35) { this.lastDist = dist; this.noProgT = 0; }
      else {
        this.noProgT += dt;
        if (this.noProgT > 2.2) {
          this.noProgT = 0; this.lastDist = dist;
          this.detourSide *= -1; this.detourT = 0;   // 换一个绕行方向，并强制重新探测
          this.strafeDir *= -1; this.strafeT = 1.4;
        }
      }
    } else { this.noProgT = 0; this.lastDist = dist; }

    // ---------- ③ 走位/瞄准/受击全部交给骨架 ----------
    // Drive the legs from displacement that actually passed collision, not
    // intended velocity: a soldier pressed against a container should stop
    // running in place. Resolve that displacement in the facing frame so
    // forward, backpedal and lateral steps read differently.
    const speedNow = Math.min(this.speed * 1.35, moved / Math.max(dt, 1e-4));
    this.motionSpeed = speedNow;
    const yaw = this.group.rotation.y;
    const stepX = gp.x - before.x, stepZ = gp.z - before.z;
    const moveSide = moved > 1e-4 ? (stepX * Math.cos(yaw) - stepZ * Math.sin(yaw)) / moved : 0;
    const moveForward = moved > 1e-4 ? (stepX * Math.sin(yaw) + stepZ * Math.cos(yaw)) / moved : 1;
    // 端枪程度：进入交战距离就据枪，退远了回到低姿
    const wantAim = (canSee || this.awareness.memory > 0) && dist < this.fireRange ? 1 : 0;
    this.aimLevel += (wantAim - this.aimLevel) * k(1.6);
    this.crouching = !this.airborne && ((this.reloadT > 0 && speedNow < 1.25) ||
      (this.stanceT > 0 && canSee && speedNow < .72));
    // 瞄准俯仰：>0 = 目标比自己低（骨架把它加在枪的俯仰上，身体朝向不受影响）
    const wantPitch = Math.atan2((gp.y + (this.crouching ? 1.08 : 1.50)) - (player.pos.y + (player.eyeH ?? 1.62)), Math.max(dist, 1));
    this.aimPitch += (Math.max(-0.22, Math.min(0.22, wantPitch)) - this.aimPitch) * k(6);
    this.rig.animate(dt, {
      ground:this.navigation,origin:gp,yawSin:Math.sin(yaw),yawCos:Math.cos(yaw),
      moved,                          // 本帧实际走过的路程 → 步频/步幅
      speed: speedNow,
      crouching: this.crouching,
      airborne: this.airborne,
      jumpPhase: this.jumpPhase,
      moveSide,
      moveForward,
      aim: this.aimLevel,
      aimPitch: this.aimPitch,
      blind: blind ? 1 : 0,
      flinch: this.flinch,
      reload: this.reloadT > 0 ? 1 - this.reloadT / this.reloadDuration : 0,
      turnRate: this.turnRate,
      dead: false,
      // 头部张望：幅度在**这里**门控（不在 rig 里再乘一次 aimBlend）——
      // aimLevel 在 dist < engageFar+6 时为 1 ⇒ 交战距离内头回到瞄具上、
      // 命中盒不乱动，只有 22m 外才东张西望。相位在 Enemy 上推进（性格在这边）。
      scan: blind ? 0 : (1 - this.aimLevel),
      scanPhase: this.scanPhase,
    });
    // 脚步声：相位每跨过 π 就是一个支撑期的开始（= 脚落地），与步态天然同步
    const gait = this.rig.baseAction;
    const nativeRun = this.rig.baseName === 'run.001' || this.rig.baseName === 'crouchrun' ||
      this.rig.baseName === 'walk';
    const stepIdx = nativeRun && gait
      ? Math.floor(2 * gait.time / gait.getClip().duration)
      : Math.floor(this.rig.phase / Math.PI);
    if (stepIdx !== this._lastStep && gait === this._lastGait &&
        !landed && !this.airborne && speedNow > .6)
      this.onFootstep?.(gp.x,gp.z,gp.y,speedNow);
    this._lastStep = stepIdx;
    this._lastGait = gait;

    // ---- 点射：3~5 连发 + 停顿，替代原来的「2 秒一发」----
    // 致盲时不推进点射：updateBurst 结尾会把 wantShoot 置回 true，
    // 而旧写法在致盲分支直接 return，根本走不到这里（main.js 的 enemiesShoot 也有 blindT 守卫，是双保险）
    if (!blind && canSee && this.awareness.reaction <= 0 && this.coverT <= 0 && this.reloadT <= 0 &&
        !this.adjustmentGoal)
      this.updateBurst(dt, dist);
    else this.wantShoot = false;

    this.eyeline.copy(gp).add(new THREE.Vector3(0, this.crouching ? 1.22 : 1.68, 0));
    this.applyFlash(dt);
  }

  get jumpPhase() {
    const duration = ENEMY_JUMP_VELOCITY * 2 / ENEMY_JUMP_GRAVITY;
    return this.airborne ? Math.max(0, Math.min(1, this.jumpTime / duration)) : 0;
  }

  // Jump only when a real low obstacle blocks the committed direction.  This
  // is navigation, not a cosmetic hop: the foot origin follows a ballistic
  // arc and horizontal movement continues through the normal collision path.
  _tryJump(vx, vz, forced = false) {
    if (this.airborne || this.jumpCooldown > 0 || this.reloadT > 0) return false;
    const length = Math.hypot(vx, vz);
    if (length < .12) return false;
    const ux = vx / length, uz = vz / length;
    const p = this.group.position;
    const probe = forced ? .54 : .68;
    const blocker = this.blockedAt(p.x + ux * probe, p.z + uz * probe, p.y, 0, false);
    if (!blocker || blocker.mapBoundary || blocker.actor) return false;
    const top = Number(blocker.h);
    const rise = top - p.y;
    const climb = this.navigation?.climb ?? ENEMY_STEP_H;
    if (!Number.isFinite(top) || rise <= climb + .04 || rise > ENEMY_JUMP_HEIGHT - .08)
      return false;
    if (!forced && this.traits.vault < .16) return false;

    // There must be occupiable space on or just beyond the obstacle.  Testing
    // at its top rejects a wall behind a low prop without disabling collision.
    let landing = null;
    for (const distance of [1.0, 1.35, 1.7]) {
      const x = p.x + ux * distance, z = p.z + uz * distance;
      const y = this.navigation?.heightAt(x, z, top + .04) ?? top;
      if (Math.abs(y - top) > .62) continue;
      if (!this.blockedAt(x, z, y, 0, false) && !this.actorBlockedAt(x, z, y)) {
        landing = { x, y, z }; break;
      }
    }
    if (!landing) return false;

    this.airborne = true;
    this.jumpVelocity = ENEMY_JUMP_VELOCITY;
    this.jumpTime = 0;
    this.jumpCooldown = ENEMY_JUMP_COOLDOWN + this.traits.vault * .45;
    this.jumpX = ux;
    this.jumpZ = uz;
    this.jumpStartY = p.y;
    this.travelPauseT = 0;
    this.travelPace = Math.max(this.travelPace, .82);
    this.crouching = false;
    return true;
  }

  _updateJump(dt) {
    this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
    if (!this.airborne) return;
    const p = this.group.position;
    this.jumpTime += dt;
    this.jumpVelocity -= ENEMY_JUMP_GRAVITY * dt;
    let nextY = p.y + this.jumpVelocity * dt;
    const ground = this.navigation?.heightAt(p.x, p.z,
      Math.max(this.jumpStartY, p.y)) ?? this.jumpStartY;
    if (this.jumpVelocity <= 0 && nextY <= ground + .015) {
      p.y = ground;
      this.onFootstep?.(p.x,p.z,p.y,0,Math.min(1,-this.jumpVelocity/9));
      this.airborne = false;
      this.jumpVelocity = 0;
      this.jumpTime = 0;
      return true;
    }
    // A ceiling cancels only the upward component; the bot still falls and
    // lands through the same support query.
    const colliders = this.colliders || [];
    const hitsCeiling = brushCandidates(colliders,p.x,p.z,.08).some(c => intersectsBrush(c, p.x, p.z, nextY,
      .08, 0, ENEMY_HEAD_ROOM, colliders, this.navigation?.surfaceAt,
      this.navigation?.blockerAt));
    if (this.jumpVelocity > 0 && hitsCeiling) {
      this.jumpVelocity = 0;
      nextY = p.y;
    }
    p.y = nextY;
  }

  // 枪口的世界坐标（枪口火光与枪声定位用）。骨架给出「脚底系」的解析解，
  // 再按本组朝向旋转平移 —— 不用 localToWorld：后者依赖 matrixWorld，
  // 要等下一次 render 才更新（新生敌人会算到世界原点，attachMuzzleTo 踩过同一个坑）
  muzzleWorld(out) {
    out = out || new THREE.Vector3();
    this.rig.muzzleBody(out);
    const yaw = this.group.rotation.y;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const x = out.x, y = out.y, z = out.z;
    out.set(
      this.group.position.x + x * c + z * s,
      this.group.position.y + y,
      this.group.position.z - x * s + z * c
    );
    return out;
  }

  // 每开一枪：骨架来一下后坐（枪往肩里推 + 枪口上跳），由 main.js 的 enemiesShoot 调
  recoil() { this.rig.recoil(this.sniperCadence ? 1.35 : this.gunId === 'm4' ? 0.8 : 1); }

  onShot() {
    if (this.reloadT > 0 || this.mag <= 0) return false;
    this.mag--;
    return true;
  }

  updateBurst(dt, dist) {
    if (this.mag <= 0) {
      this.reloadT = this.reloadDuration;
      this.burstLeft = 0;
      this.wantShoot = false;
      return;
    }
    if (dist > this.fireRange) { this.burstLeft = 0; this.wantShoot = false; return; }
    // 还没把枪口转过来就先不打（否则会一边转身一边朝侧面泼子弹）
    const focusNeed = dist > 32 ? .58 : dist > 18 ? .38 : .2;
    if ((this.aimErr || 0) > AIM_TOL || this.aimFocus < focusNeed ||
        (dist > 18 && this.motionSpeed > 1.6)) {
      if (dist > 18) this.aimHoldT = Math.max(this.aimHoldT, .22);
      this.wantShoot = false; return;
    }
    if (this.sniperCadence) {
      this.burstPause -= dt;
      this.wantShoot = this.burstPause <= 0;
      if (this.wantShoot) {
        this.burstPause = this.sniperCadence * ENEMY_TUNING.pause;
        this.aimHoldT = Math.max(this.aimHoldT, .42);
        this.stanceT = Math.max(this.stanceT, .7);
      }
      return;
    }
    if (this.burstLeft > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstLeft--;
        this.burstTimer = 0.1 + Math.random() * 0.05;
        this.wantShoot = true;
        return;
      }
    } else {
      this.burstPause -= dt;
      if (this.burstPause <= 0) {
        const rangePenalty = dist > 34 ? 2 : dist > 22 ? 1 : 0;
        this.burstLeft = Math.max(2, 3 + Math.round(this.traits.burst * 2) - rangePenalty +
          (this.tacticalProfile?.burst || 0));
        this.burstTimer = 0;
        this.burstPause = pauseFor(0.85, 0.75, this.fireMul) *
          (this.tacticalProfile?.pause || 1) * (dist > 32 ? 1.22 : 1);
        this.aimHoldT = Math.max(this.aimHoldT, .28 + dist / 180);
        if (dist > 13 && (this.traits.stance > .42 || this.tacticalProfile?.id === 'anchor'))
          this.stanceT = Math.max(this.stanceT, .65 + this.traits.stance * .55);
      }
    }
    this.wantShoot = false;
  }

  // 障碍规避：本帧位移合法就照走，**真被挡住**才沿墙切向滑。
  // 判据用 blockedAt() —— 也就是 moveBy() 真正会执行的那一条，不做「提前 0.5m 的方形探针」。
  // 旧版是 `ahead = center + sign(sx)*0.5` 再外扩 0.5 去探，而 **sign() 是按轴取号的**：
  // 沿墙滑行时 x 分量只有 0.01m/帧，探针却照样朝墙里伸出整整半米 —— 明明能往前走
  // （南北向完全合法）却被判成「被挡」，于是转 90° 撞墙、翻回来、再撞。实测（碰撞真实
  // 生效之后）：贴着中央绿箱那一排卡住的 4 个人 180s 净推进 ≈ 0、累计路程却有 300~500m。
  avoid(sx, sz) {
    if (!Number.isFinite(sx) || !Number.isFinite(sz)) return [0, 0];
    const colliders = this.colliders;
    if ((!colliders || !colliders.length) && !this.actorBodies?.length) return [sx, sz];
    const gp = this.group.position;
    const len = Math.hypot(sx, sz);
    if (len < 1e-6) return [0, 0];
    const ux = sx / len, uz = sz / len;
    const clear = (x,z) => !this.blockedAt(gp.x+x,gp.z+z) &&
      !this.actorBlockedAt(gp.x+x,gp.z+z);
    const directClear = !this.blockedAt(gp.x + sx, gp.z + sz) &&
      !this.actorBlockedAt(gp.x + sx, gp.z + sz);
    // The tangent must stay in world space. Rotating the latest velocity on
    // every frame makes a "committed" detour rotate with the steering input,
    // and alternating direct/tangent steps send a bot back and forth.
    if (this.detourT > 0 && (this.detourX || this.detourZ)) {
      const tx=this.detourX*len,tz=this.detourZ*len;
      if (directClear) {
        const bx=ux*.35+this.detourX*.94,bz=uz*.35+this.detourZ*.94;
        const scale=len/(Math.hypot(bx,bz)||1);
        if (clear(bx*scale,bz*scale)) return [bx*scale,bz*scale];
        if (clear(tx,tz)) return [tx,tz];
        return [sx,sz];
      }
      if (clear(tx,tz)) return [tx,tz];
      return [0,0];
    }
    if (directClear) {
      this.detourT = 0; return [sx, sz];
    }
    // 绕行方向**承诺一段时间**（不是每帧重算）。一段绕行开始时两边各探 1.1m，
    // 挑真的空的那边。两侧都不空就置 0 —— 交给 moveBy 的分轴解算自己沿轴滑，
    // 比硬转 90° 撞进墙里强（那是原地不动）。
    if (this.detourT <= 0) {
      const free = (s) => !this.blockedAt(gp.x + -uz * s * 1.1, gp.z + ux * s * 1.1) &&
        !this.actorBlockedAt(gp.x + -uz * s * 1.1, gp.z + ux * s * 1.1);
      const fl = free(1), fr = free(-1);
      if (fl !== fr) this.detourSide = fl ? 1 : -1;
      // 两侧一样（都空或都堵）：**沿用已经承诺的那一侧**，不要每帧按 seed 重掷 ——
      // 沿长墙滑行时两侧探针会同时判定「堵」，重掷等于每帧掷一次硬币，东滑一帧、
      // 西滑一帧，净推进 0。只有全新的一段绕行（detourSide 还是 0）才用 seed 定，
      // 且 seed 是 Math.random()*2π 恒 ≥ 0，必须取 sin 判号，否则所有人挤同一侧。
      else if (!this.detourSide) this.detourSide = Math.sin(this.seed) >= 0 ? 1 : -1;
      this.detourT = 1.1;
      this.detourX = -uz * this.detourSide;
      this.detourZ = ux * this.detourSide;
    }
    if (!this.detourSide) return [sx, sz];
    // 把本帧位移在水平面内转 90°（保长），即沿掩体切向走
    return [-sz * this.detourSide, sx * this.detourSide];
  }

  // 玩家同款判据，使用当前脚底高度，支持甲板以下的地道。
  // 三个条件与玩家逐条对应：顶面矮于一个台阶不挡、y0 高过头顶的悬空物不挡、其余按矩形外扩。
  blockedAt(x, z, feetY = this.group.position.y,
    step = this.airborne ? 0 : (this.navigation?.climb ?? ENEMY_STEP_H), airborne = this.airborne) {
    if (!airborne && this.navigation?.canOccupy && !this.navigation.canOccupy(x,z,feetY))
      return { mapBoundary:true };
    // Ground navigation can have a lower deck directly below a small gap in
    // the upper deck. The manager snaps grounded NPCs to heightAt(), so treat
    // a drop beyond a legal step as blocked instead of falling inside walls.
    if (!airborne && this.navigation?.heightAt) {
      const floor = this.navigation.heightAt(x, z, feetY);
      if (!Number.isFinite(floor) || floor < feetY - step - .05)
        return { mapBoundary:true };
    }
    const colliders = this.colliders;
    if (!colliders) return null;
    for (const c of brushCandidates(colliders,x,z,ENEMY_RADIUS)) {
      if (intersectsBrush(c,x,z,feetY,ENEMY_RADIUS,
        step,ENEMY_HEAD_ROOM,colliders,
        this.navigation?.surfaceAt,this.navigation?.blockerAt)) return c;
    }
    return null;
  }

  actorBlockedAt(x, z, feetY = this.group.position.y) {
    return !this.dead && this.actorBodies &&
      overlapsActors(x, feetY, z, this.actorBodies, this);
  }

  // 真正的碰撞解算：分轴 + 边界夹紧，与玩家完全同一套（main.js movePlayer 的水平段）。
  // **这是「敌人穿墙」的修复点** —— 旧版这里只是 `position.x += x`，一个检查都没有，
  // 于是 avoid() 的转向一旦没打中（斜向走位、贴着箱角、90° 绕行那头也是墙）就直接走进去。
  // avoid() 只管「往哪绕」，不保证落点合法；合法与否必须在这里判。
  moveBy(x, z) {
    // 兜底：任何非有限增量都不写进位置。NaN 一旦进了 position 就不会自愈
    // （后续每帧的 dist/atan2 全是 NaN），敌人会静默消失在场景里。
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const gp = this.group.position;
    const step = this.airborne ? 0 : (this.navigation?.climb ?? ENEMY_STEP_H);
    const colliders = this.colliders || [];
    const surfaceAt = this.navigation?.surfaceAt;
    const blockerAt = this.navigation?.blockerAt;
    const actorX = this.dead || this.airborne ? x : sweepActorAxis(gp.x, x, gp.z, gp.y,
      this.actorBodies || [], this, 'x');
    const nx = gp.x + actorX;
    const floorX = this.airborne ? gp.y : (this.navigation?.heightAt(nx, gp.z, gp.y) ?? gp.y);
    if ((this.airborne || floorX >= gp.y - step - .05) &&
        (this.airborne || !this.navigation?.canMoveSegment || this.navigation.canMoveSegment(gp.x,gp.z,nx,gp.z,gp.y,ENEMY_RADIUS,ENEMY_HEAD_ROOM)) &&
        canMoveThroughBrushes(colliders,gp.x,gp.z,nx,gp.z,gp.y,ENEMY_RADIUS,
          step,ENEMY_HEAD_ROOM,surfaceAt,blockerAt) &&
        (this.dead || !overlapsActors(nx, floorX, gp.z, this.actorBodies || [], this))) gp.x = nx;
    const actorZ = this.dead || this.airborne ? z : sweepActorAxis(gp.z, z, gp.x, gp.y,
      this.actorBodies || [], this, 'z');
    const nz = gp.z + actorZ;
    const floorZ = this.airborne ? gp.y : (this.navigation?.heightAt(gp.x, nz, gp.y) ?? gp.y);
    if ((this.airborne || floorZ >= gp.y - step - .05) &&
        (this.airborne || !this.navigation?.canMoveSegment || this.navigation.canMoveSegment(gp.x,gp.z,gp.x,nz,gp.y,ENEMY_RADIUS,ENEMY_HEAD_ROOM)) &&
        canMoveThroughBrushes(colliders,gp.x,gp.z,gp.x,nz,gp.y,ENEMY_RADIUS,
          step,ENEMY_HEAD_ROOM,surfaceAt,blockerAt) &&
        (this.dead || !overlapsActors(gp.x, floorZ, nz, this.actorBodies || [], this))) gp.z = nz;
    // 甲板边界：与玩家同一道夹紧（bounds 由 EnemyManager 每帧灌进来），
    // 免得被绕行逻辑推出舷外。
    // **必须先验数**：`Math.min(undefined, x)` 是 NaN，而 NaN 一进 position 就永不恢复
    // （enemies.js 顶部那条注释讲的就是这个），8 个敌人会当场静默消失。
    const bd = this.bounds;
    if (bd && Number.isFinite(bd.hw) && Number.isFinite(bd.hl)) {
      gp.x = Math.max(-bd.hw, Math.min(bd.hw, gp.x));
      gp.z = Math.max(-bd.hl, Math.min(bd.hl, gp.z));
    }
    // 注意**不把 this.vel 清零**：速度是「意图」，位置是「解算结果」。清零的话
    // update() 里 `moved < wanted*0.4` 那条「被顶住」判据会因为 wanted 一起变小而永不成立，
    // 贴着掩体的逃生路径（翻 strafeDir）就废了。
  }

  applyFlash(dt) {
    if (this.flashAmt > 0) this.flashAmt = Math.max(0, this.flashAmt - dt * 7);
    const k = this.flashAmt;
    if (k === this._lastFlash) return;
    this._lastFlash = k;
    // 材质是每人一份、几何体全局共享 → 交给骨架按材质（而非按网格）刷 emissive
    this.rig.setFlash(k);
  }

  // 被闪光弹致盲（秒）
  blind(seconds) {
    if (this.dead) return;
    this.blindT = Math.max(this.blindT, seconds);
  }

  setFlash() {
    this.flashAmt = 1;
    this.flinch = 1;
  }

  // 击杀 → 进入倒地状态（先不销毁：尸身要留在场上）
  takeDamage(amount, headshot = false, impactDir = null, shot = null) {
    if (this.dead) return false;
    this.health -= amount;
    this.setFlash();
    if (!headshot && this.health > 0 && this.health < 75) {
      this.coverT = Math.max(this.coverT, 1.6 + this.traits.engage * .6);
      this.coverGoal = null;
    }
    if (this.health <= 0) {
      this.dead = true;
      // 地上的掉落枪由 onEnemyDeath 单独生成；尸体不再保留胸前的持枪模型。
      this.rig.mount.visible = false;
      this.deathHeadshot = !!headshot;
      this.deathProfile = shot?.sniper ? (headshot ? heavyHeadFall : heavyFall) : headshot ? headFall : null;

      const yaw = this.group.rotation.y;
      this.deathDirection = selectFoxDeathDirection(impactDir, yaw);
      const x = Number(impactDir?.x), z = Number(impactDir?.z);
      const length = Math.hypot(x, z);
      this.deathPushX = length > 1e-4 ? x / length : -Math.sin(yaw);
      this.deathPushZ = length > 1e-4 ? z / length : -Math.cos(yaw);
      this.corpseT = 0;
      this.wantShoot = false;
      this.blindT = 0;
      this.flashAmt = 0;
      this.applyFlash(0); // 清掉受击闪红，尸体不该继续发光
      if (this.deathHeadshot) this.launchHelmet();
      return true;
    }
    if(shot && impactDir){
      this.rig.reactToShot(shot.point,impactDir,this.group.rotation.y,amount,headshot);
      this.flinch=0;
      this.flashAmt=.38;
    }
    return false;
  }

  launchHelmet() {
    const helmet = this.rig.detachHelmet();
    if (!helmet) return;
    // Follow the bullet/knockback direction, not merely the actor's facing:
    // the helmet should continue away from the shooter. A deterministic side
    // component keeps simultaneous headshots from looking cloned.
    const away = new THREE.Vector3(this.deathPushX, 0, this.deathPushZ).normalize();
    const side = new THREE.Vector3(-away.z, 0, away.x);
    const scatter = Math.sin(this.seed * 3.7) * 0.82;
    this.helmetDrop = {
      ...helmet, age: 0, floorY: this.group.position.y, bounds: new THREE.Box3(),
      velocity: away.multiplyScalar(2.65).addScaledVector(side, scatter)
        .add(new THREE.Vector3(0, 4.25, 0)),
      spin: new THREE.Vector3(7.2 + Math.abs(scatter), 4.4 + scatter, 8.1),
      peakY: helmet.group.position.y, bounces: 0, landed: false,
    };
    this.scene.add(helmet.group);
  }

  updateHelmetDrop(dt) {
    const drop = this.helmetDrop;
    if (!drop) return;
    drop.age += dt;
    if (drop.age >= this.corpseLifetime) { this.clearHelmetDrop(); return; }
    const substeps = Math.max(1, Math.ceil(dt / (1 / 60)));
    const step = dt / substeps;
    for (let i = 0; i < substeps; i++) {
      if (drop.landed) continue;
      drop.velocity.y -= 9.8 * step;
      const airDrag = Math.exp(-.12 * step);
      drop.velocity.x *= airDrag;
      drop.velocity.z *= airDrag;
      drop.group.position.addScaledVector(drop.velocity, step);
      drop.group.rotation.x += drop.spin.x * step;
      drop.group.rotation.y += drop.spin.y * step;
      drop.group.rotation.z += drop.spin.z * step;
      drop.peakY = Math.max(drop.peakY, drop.group.position.y);
      // Test the rotated prop, not just its centre: a spinning helmet has a
      // different bottom edge each frame and must not sink into the deck.
      drop.group.updateWorldMatrix(true, true);
      if (this.navigation) drop.floorY = this.navigation.heightAt(
        drop.group.position.x, drop.group.position.z, drop.floorY
      );
      const minY = drop.bounds.setFromObject(drop.group).min.y;
      if (minY < drop.floorY + 0.015) {
        drop.group.position.y += drop.floorY + 0.015 - minY;
        const impactSpeed = Math.max(0, -drop.velocity.y);
        if (drop.bounces === 0 && impactSpeed > 1.25) {
          drop.velocity.y = impactSpeed * .16;
          drop.velocity.x *= .58;
          drop.velocity.z *= .58;
          drop.spin.multiplyScalar(.62);
          drop.bounces++;
        } else {
          drop.velocity.set(0, 0, 0);
          drop.spin.set(0, 0, 0);
          drop.landed = true;
        }
      }
    }
    // 头盔与尸体一起瞬间清理，不再在最后阶段缩小或沉入地面。
  }

  clearHelmetDrop() {
    const drop = this.helmetDrop;
    if (!drop) return;
    this.scene.remove(drop.group);
    drop.group.traverse(node => {
      if (node.isMesh) { node.geometry.dispose(); node.material.dispose(); }
    });
    this.helmetDrop = null;
  }

  // If there is no room behind the head, collapse along the wall instead
  // of completing the extension through it. Keep the bullet vector intact.
  selectFallSpace(){
    const pos=this.group.position, yaw=this.group.rotation.y;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const clear=(x,z)=>this.fallClear(pos.x+x*.94,pos.z+z*.94,pos.y);
    const lateral=this.deathDirection==='left'||this.deathDirection==='right';
    const sign=this.deathDirection==='right'||this.deathDirection==='back'?-1:1;
    if(lateral ? clear(sign*c,-sign*s) : clear(sign*s,sign*c))return;
    this.fallCramped=true;
    const side=this.rig.seed<.5?1:-1;
    for(const k of [side,-side]){
      if(lateral ? clear(k*s,k*c) : clear(k*c,-k*s)){
        this.deathDirection=lateral ? (k>0?'forward':'back') : (k>0?'left':'right');
        return;
      }
    }
    this.deathDirection=lateral ? (sign>0?'right':'left') : (sign>0?'back':'forward');
  }

  fallClear(x,z,y){
    const bounds=this.bounds;
    if(bounds && (Math.abs(x)>bounds.hw-.45 || Math.abs(z)>bounds.hl-.45))return false;
    const floor=this.navigation?.heightAt?.(x,z,y)??y;
    return Number.isFinite(floor) && Math.abs(floor-y)<=.21 && !this.blockedAt(x,z,y,.21,false);
  }

  sweepFall(delta) {
    const pos=this.group.position, ax=this.deathPushX, az=this.deathPushZ;
    const count=Math.ceil(delta/.065), distance=delta/count;
    // Reserve room for the shoulders in front of the travelling root. Do
    // not step onto a crate, slip through a thin wall or snap between floors.
    const yaw=this.group.rotation.y;
    const side=this.deathDirection==='left'?1:this.deathDirection==='right'?-1:0;
    const fwd=side?0:this.deathDirection==='forward'?1:-1;
    const sx=.94*(side*Math.cos(yaw)+fwd*Math.sin(yaw));
    const sz=.94*(fwd*Math.cos(yaw)-side*Math.sin(yaw));
    for(let i=0;i<count;i++){
      const x=pos.x+ax*distance, z=pos.z+az*distance;
      const floor=this.navigation?.heightAt?.(x,z,pos.y)??pos.y;
      if(!Number.isFinite(floor) || Math.abs(floor-pos.y)>.21 ||
         this.blockedAt(x,z,pos.y,.21,false) ||
         !this.fallClear(x+sx,z+sz,floor)){
        this.headshotPushBlocked=true;
        break;
      }
      const x0=pos.x,z0=pos.z;
      this.moveBy(ax*distance,az*distance);
      if(Math.hypot(pos.x-x,pos.z-z)>1e-4){
        pos.x=x0;pos.z=z0;
        this.headshotPushBlocked=true;
        break;
      }
      pos.y=floor;
      this.headshotPushDistance+=distance;
    }
  }

  get corpseFallDuration() {
    if (this.rig.nativeDeath === true) return NATIVE_DEATH_FALL;
    return this.deathHeadshot ? HEADSHOT_FALL : CORPSE_FALL;
  }

  get corpseLifetime() {
    return this.corpseFallDuration + CORPSE_GROUND_HOLD;
  }

  // 倒地 → 在地面停留约 1 秒 → 瞬间回收（主程序据此回收进对象池）
  updateCorpse(dt) {
    this.corpseT += dt;
    this.updateHelmetDrop(dt);
    if(this.airborne){
      if(this.navigation?.heightAt){
        const p=this.group.position, floor=this.navigation.heightAt(p.x,p.z,p.y);
        if(Number.isFinite(floor) && floor<p.y){
          this.deathStartHeight=p.y-floor;
          p.y=floor;
        }
      }
      this.airborne=false;
    }
    const profile=this.deathProfile;
    if(profile && this.corpseT===dt)this.selectFallSpace();
    if(profile && !this.headshotPushBlocked){
      // The neck takes load before the centre of mass on a head hit.
      const delay=this.deathHeadshot ? .041 : .012;
      const air=Math.min(Math.max(0,this.corpseT-delay)/(SoldierRig.fallContact-delay),1);
      const skid=Math.max(0,Math.min((this.corpseT-SoldierRig.fallContact)/profile.stop,1));
      const target=profile.flight*air*(1.22-.22*air)+profile.slide*skid*(2-skid);
      const delta=target-this.headshotPushCurve;
      this.headshotPushCurve=target;
      if(delta>0)this.sweepFall(delta);
    }
    if(this.onFallContact && this.corpseT>=SoldierRig.fallContact-.16){
      this.onFallContact(this);
      this.onFallContact=null;
    }
    const nativeDeath=this.rig.nativeDeath===true;
    const restHeight=nativeDeath?0:((this.deathHeadshot ? this.rig.corpseHeightBack : this.rig.corpseHeight) || .26);
    let fallEase;
    if(nativeDeath){
      // The imported clip already contains a fully articulated fall. Applying
      // the old 90° whole-body tilt on top would make the native body fold or
      // spin twice. Keep the actor foot origin on the floor and only preserve
      // the existing gameplay knockback above.
      fallEase=Math.min(this.corpseT/.55,1);
      this.tilt.rotation.set(0,0,0);this.tilt.position.y=BODY_PIVOT;
      const side=this.deathDirection==='left'?1:this.deathDirection==='right'?-1:0;
      const front=side?0:this.deathDirection==='forward'?1:-1;
      this.blob.rotation.y=side*Math.PI*.5;
      this.blob.position.x=side*.33*fallEase;
      this.blob.position.z=front*.33*fallEase;
      this.blob.scale.set(BLOB_W*(1-.10*fallEase),1,BLOB_D*(1+.73*fallEase));
    } else if (this.deathHeadshot) {
      const p = Math.min(this.corpseT / HEADSHOT_FALL, 1);
      const airborne = Math.sin(Math.PI * p);
      fallEase = p * (2 - p);
      // 受击后向后腾起，双腿随身体上扬，再顺势仰面落地。
      // 只转到 -90°：一整圈会让角色在空中重新站直，显得像多翻了一圈。
      // 角度、高度和影子共用同一个 p，起跳与落地之间没有停顿或姿势跳变。
      this.tilt.rotation.x = -Math.PI * 0.5 * fallEase;
      this.tilt.position.y = BODY_PIVOT * (1 - fallEase) + restHeight * fallEase
        + HEADSHOT_LIFT * airborne;
      this.blob.scale.set(BLOB_W * (1 - 0.14 * fallEase) * (1 - 0.18 * airborne), 1,
        BLOB_D * (1 + 0.85 * fallEase) * (1 - 0.18 * airborne));
    } else {
      const p = Math.min(this.corpseT / CORPSE_FALL, 1);
      fallEase = 1 - Math.pow(1 - p, 3);
      this.tilt.rotation.x = fallEase * Math.PI * 0.5;
      this.tilt.position.y = BODY_PIVOT * (1 - fallEase) + restHeight * fallEase;
      this.blob.scale.set(BLOB_W * (1 - 0.14 * fallEase), 1, BLOB_D * (1 + 0.85 * fallEase));
    }
    this.tilt.rotation.z = 0;
    // 假影留在甲板；只有落地时才随尸体拉长。每帧从基准尺寸重设，避免帧率漂移。
    if(!nativeDeath)this.blob.position.z = (this.deathHeadshot ? -0.30 : 0.30) * fallEase;
    // 骨架同步进入瘫倒姿势：膝盖跪折、上身塌下、双手松开
    // （所以尸体是「瘫下去」的，而不是一整块板子拍在甲板上）
    const headSnap = this.deathHeadshot ? Math.max(0, 1 - this.corpseT / 0.18) : 0;
    this.rig.animate(dt, { moved: 0, speed: 0, aim: 0, aimPitch: 0, blind: 0,
      flinch: headSnap, dead: true, deathDirection: this.deathDirection,
      headshot:this.deathHeadshot, variation:Math.sin(this.seed), lift:this.fallCramped ? .16 : (profile?.lift||0), startHeight:this.deathStartHeight });
  }

  get corpseDone() {
    return this.dead && this.corpseT >= this.corpseLifetime;
  }
}

export class EnemyManager {
  constructor(scene, groundSize, opts = {}) {
    this.scene = scene;
    this.groundSize = groundSize;
    this.enemies = [];   // 存活（射线目标 / aliveCount 依此）
    this.corpses = [];   // 倒地尸身（既挡不了子弹，也不计入存活）
    this.free = [];      // 对象池
    this.wave = 0;
    this.frozen = false;
    this.onFootstep = opts.onFootstep || null;
    this._nameSeq = 0;
    this._namePool = createNpcNamePool(32);
    this.senseClock = 0;
    this.lastNoise = null;
    this.callout = null;
    this.nextCallout = 0;
    this.postKillSerial = 0;
    this.lastKiller = null;
    this.lastPlayerDown = null;
    this.tacticalSerial = 0;
    this.dangerZones = [];
    // 每次刷出抽一份「枪型 + 皮肤」，由 main.js 注入（它才有 WEAPON_DEFS 与 guncatalog）。
    // 返回 { rifle, gunId, gunSkin, weaponName, fireMul }；没注入就退回裸 AK 的旧行为。
    this.loadoutPicker = opts.loadoutPicker || null;
  }

  aliveCount() {
    return this.enemies.length;
  }

  nextName() {
    if (this._nameSeq >= this._namePool.length) {
      this._namePool.push(...createNpcNamePool(32, Math.random, this._namePool));
    }
    return this._namePool[this._nameSeq++];
  }

  resetNamePool() {
    this._namePool = createNpcNamePool(32);
    this._nameSeq = 0;
    this.tacticalSerial = 0;
    this.dangerZones = [];
  }

  // 复用池里的尸体/新建，避免一局创建上百个敌人导致材质与纹理泄漏。
  // 枪型/皮肤**每次刷出都重抽**：敌人是对象池复用的，同一具骨架会反复易主，
  // 只在构造函数里挂一次枪会让所有人都端着上一个死者的枪。
  acquire(x, z) {
    const load = this.loadoutPicker ? this.loadoutPicker() : null;
    let e = this.free.pop();
    if (!e) {
      e = new Enemy(this.scene, x, z, load || {});
      e.onFootstep = this.onFootstep;
      e.colliders = this._colliders || null;
      e.bounds = this._bounds || null;
    }
    e.reset(x, z, Object.assign({ name: this.nextName() }, load || {}));
    e.onReloadContact = this.onReloadContact;
    const tacticalSlot = this.tacticalSerial++;
    // Reset on acquisition too, so a pooled actor cannot carry a patrol
    // across maps or into a different slot.
    const path = this.entryPatrols?.[tacticalSlot % 8];
    e.entryPatrol = path ? {path, index:0, elapsed:0} : null;
    const travelProfile = makeTacticalProfile(e.seed, tacticalSlot);
    if (e.sniperCadence) {
      // A sniper keeps the squad slot's route/angle identity while inheriting
      // the anchor's standoff range and cadence. Turning every randomly armed
      // sniper into role "anchor" could erase entry or flank jobs from a wave.
      const anchor = makeTacticalProfile(e.seed, 3);
      e.tacticalProfile = { ...travelProfile, radius: anchor.radius,
        near: anchor.near, far: anchor.far, burst: anchor.burst, pause: anchor.pause };
    } else e.tacticalProfile = travelProfile;
    e.tacticRole = Math.sign(e.tacticalProfile.lane);
    return e;
  }

  // 团队竞技：从敌方基地（-z 端）补充到指定存活数量
  spawnGroup(count, bounds, player = null, colliders = this._colliders) {
    this.wave++;
    this._colliders = colliders || null;
    const hw = bounds ? bounds.hw : 26;
    const hl = bounds ? bounds.hl : 68;
    for (let i = 0; i < count; i++) {
      const spawnIndex=this.distributedSpawns ? chooseDistributedSpawnIndex(
        this.spawnPoints,player?[player]:[],this.lastSpawnZone,
        Math.random,this.spawnSafeDistance??11) :
        Math.floor(Math.random()*(this.spawnPoints?.length||1));
      const point=this.spawnPoints?.[spawnIndex];
      const x = point ? point[0] : (Math.random() - 0.5) * (hw * 2 - 6);
      const z = point ? point[2] : -(hl - 4 - Math.random() * 6);
      const y = point ? point[1] : (this.navigation?.heightAt(x, z, 0) ?? 0);
      const valid = (px, py, pz) => Math.abs(px) <= hw - ENEMY_RADIUS &&
        Math.abs(pz) <= hl - ENEMY_RADIUS &&
        (!this.navigation?.canOccupy || this.navigation.canOccupy(px,pz,py)) &&
        (!this.distributedSpawns||!player||
          Math.hypot(px-player.pos.x,pz-player.pos.z)>=8) &&
        !(this._colliders || []).some(c => intersectsBrush(c, px, pz, py,
          ENEMY_RADIUS, this.navigation?.climb ?? ENEMY_STEP_H, ENEMY_HEAD_ROOM,
          this._colliders || [], this.navigation?.surfaceAt,
          this.navigation?.blockerAt)) &&
        Math.abs((this.navigation?.heightAt(px, pz, py) ?? py) - py) < .7;
      const spot = findActorSpawn(x, y, z,
        player ? [...this.enemies, player] : this.enemies, valid);
      if (!spot) continue;
      if(this.distributedSpawns)this.lastSpawnZone=point?.[3]??null;
      const e = this.acquire(spot[0], spot[2]);
      e.group.position.y = spot[1];
      // Each squad slot owns a different central lane. The committed route
      // diversion below then keeps those lanes distinct beyond the spawn.
      e.awareness.homeX = Math.max(-hw + 2, Math.min(hw - 2,
        spot[0] * .2 + e.tacticalProfile.lane * 5.2));
      e.awareness.homeZ = spot[2] * .2;
      e.awareness.homeY = spot[1];
      this.enemies.push(e);
    }
    return this.enemies.length;
  }

  release(e) {
    this.scene.remove(e.group);
    this.free.push(e);
  }

  hearPlayer(position, radius = 34) {
    this.lastNoise = { x: position.x, y: position.y, z: position.z,
      radius, at: this.senseClock };
  }

  // Recent deaths are a soft route cost, not forbidden geometry.  The memory
  // fades naturally, so a defended choke can be challenged again from a new
  // timing or lane instead of becoming permanently blacklisted.
  recordDanger(position, radius = 6.5) {
    if (!position) return;
    const existing = this.dangerZones.find(zone =>
      Math.hypot(zone.x - position.x, zone.z - position.z) < radius * .7);
    if (existing) {
      existing.x = (existing.x * existing.weight + position.x) / (existing.weight + 1);
      existing.z = (existing.z * existing.weight + position.z) / (existing.weight + 1);
      existing.weight = Math.min(3, existing.weight + .72);
      existing.at = this.senseClock;
    } else this.dangerZones.push({ x: position.x, z: position.z, radius,
      weight: 1, at: this.senseClock });
    if (this.dangerZones.length > 10) this.dangerZones.shift();
  }

  _postKillDestination(e, killer = false, role = e.postKillRole) {
    const p = e.group.position;
    const down = this.lastPlayerDown || p;
    const arena = this._bounds || { hw: Infinity, hl: Infinity };
    const valid = (x, z) => Number.isFinite(x) && Number.isFinite(z) &&
      Math.abs(x) < arena.hw - ENEMY_RADIUS && Math.abs(z) < arena.hl - ENEMY_RADIUS &&
      !e.blockedAt(x, z) && !e.actorBlockedAt(x, z);

    // The killer first tries to break line-of-sight/reload in nearby cover.
    // This runs once per player death, not every frame.
    if (killer) {
      const cover = chooseCover(this._colliders, p, down, valid);
      if (cover) return cover;
    }

    const dx = down.x - p.x, dz = down.z - p.z;
    const length = Math.hypot(dx, dz) || 1;
    const towardX = dx / length, towardZ = dz / length;
    const side = Math.sin(e.seed * 7.13 + this.postKillSerial * 1.91) >= 0 ? 1 : -1;
    const laneRole = killer ? -0.45 : role === 'witness' ? (e.tacticRole || .35) :
      (e.tacticRole || .2) * .45;
    const candidates = [
      [side * 4.6, laneRole * 1.4],
      [-side * 3.7, laneRole * 1.0],
      [side * 2.8, -1.8],
    ];
    for (const [lateral, forward] of candidates) {
      const x = p.x + (-towardZ * lateral + towardX * forward);
      const z = p.z + (towardX * lateral + towardZ * forward);
      if (!valid(x, z)) continue;
      const y = this.navigation?.heightAt(x, z, p.y) ?? p.y;
      return { x, y, z };
    }

    // Geometry can invalidate every local combat move. Fall back to the
    // persistent patrol waypoint rather than standing on the corpse sightline.
    return awarenessGoal(e.awareness, p);
  }

  // colliders / bounds 每帧现灌：地图边界与碰撞体只在 init 时定，但敌人是对象池里的，
  // 复用出来的实例也要拿到当前这份（否则新实例的 this.bounds 是 undefined、边界夹紧静默失效）。
  update(dt, player, colliders, bounds, targetAlive = true, senseTarget = null) {
    this._colliders = colliders || null;
    this._bounds = bounds || this._bounds || null;
    const arena = this._bounds || { hw: Infinity, hl: Infinity };
    const actorBodies = targetAlive ? [...this.enemies, player] : this.enemies;
    this.senseClock += dt;
    this.dangerZones = this.dangerZones.filter(zone => {
      const age = this.senseClock - zone.at;
      zone.weight *= Math.exp(-dt / 13);
      return age < 24 && zone.weight > .12;
    });

    // 先推进尸身。本帧刚死的下一帧才开始倒地，避免同一帧被推进两次
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.updateCorpse(dt);
      if (c.corpseDone) {
        this.corpses.splice(i, 1);
        this.release(c);
      }
    }

    if (!this.frozen) {
      const sight = new Map();
      const routeReservations = [];
      const combatReservations = [];
      for (const e of this.enemies) {
        e.colliders = this._colliders;
        e.bounds = this._bounds;
        e.navigation = this.navigation;
        e.actorBodies = actorBodies;
        const visible = targetAlive && (senseTarget ? senseTarget(e, player) : true);
        sight.set(e, visible);
        if (visible && this.senseClock >= this.nextCallout) {
          // Teammates receive a delayed, intermittent position callout. They
          // never inherit the live player transform through a wall.
          this.callout = { x: player.pos.x, y: player.pos.y, z: player.pos.z,
            deliverAt: this.senseClock + .55 };
          this.nextCallout = this.senseClock + 1.45;
        }
      }
      for (const e of this.enemies) {
        if (!targetAlive) {
          e.entryPatrol = null;
          e.postKillT = Math.max(0, (e.postKillT || 0) - dt);
          e.postKillDelay = Math.max(0, (e.postKillDelay || 0) - dt);
          const reached = e.postKillGoal && Math.hypot(
            e.postKillGoal.x - e.group.position.x,
            e.postKillGoal.z - e.group.position.z) < .72;
          if (e.postKillDelay <= 0 && !e.postKillCommitted) {
            e.postKillGoal = this._postKillDestination(e, e === this.lastKiller,
              e.postKillRole);
            e.postKillCommitted = true;
            e.postKillT = e === this.lastKiller ? 1.65 : 2.15;
          } else if (e.postKillCommitted && (!e.postKillGoal || reached || e.postKillT <= 0)) {
            e.postKillGoal = this._postKillDestination(e, e === this.lastKiller,
              e.postKillRole);
            e.postKillT = e === this.lastKiller ? 1.65 : 2.15;
          }
          const goal = e.postKillGoal || awarenessGoal(e.awareness, e.group.position);
          this.navigation?.update(goal);
          // Feed a tactical relocation point, never the dead player's live
          // transform. canSee=false keeps every weapon safely gated off.
          e.update(dt, { pos: goal }, this.enemies, true, false, goal);
          if (this.navigation && !e.airborne) e.group.position.y = this.navigation.heightAt(
            e.group.position.x, e.group.position.z, e.group.position.y);
          continue;
        }
        e.postKillGoal = null;
        e.postKillRole = '';
        const p = e.group.position, visible = sight.get(e);
        const noise = this.lastNoise && this.senseClock - this.lastNoise.at < .25 &&
          Math.hypot(p.x - this.lastNoise.x, p.z - this.lastNoise.z) < this.lastNoise.radius
          ? this.lastNoise : null;
        const radio = this.callout && this.senseClock >= this.callout.deliverAt &&
          this.senseClock - this.callout.deliverAt < .25 ? this.callout : null;
        updateAwareness(e.awareness, dt, visible ? player.pos : null, noise || radio);
        const patrol = e.entryPatrol;
        if (patrol) {
          const pt = patrol.path[patrol.index];
          patrol.elapsed += dt;
          if (Math.hypot(pt.x-p.x,pt.z-p.z)<.88 && Math.abs(pt.y-p.y)<.5) {
            patrol.index++;
            patrol.elapsed = 0;
            e.lastDist = -1;
            e.noProgT = 0;
          }
          if (e.awareness.mode !== 'patrol' || patrol.index >= patrol.path.length ||
              patrol.elapsed > 16 || (patrol.elapsed > 3 && e.stuckT > .9)) e.entryPatrol = null;
        }
        e.awareness.homeY = p.y;
        // Monitor progress toward the *current* deck waypoint. Monitoring
        // distance to the home lane instead would reverse an outbound walk.
        const remembered = e.entryPatrol?.path[e.entryPatrol.index] || awarenessGoal(e.awareness, p);
        let moveGoal = null;
        if (e.reloadT > 0 && !e.reloadCover) {
          e.reloadCover = true;
          if (e.awareness.memory > 0) e.coverT = Math.max(e.coverT, e.reloadT + .45);
        }
        if (e.reloadT <= 0) e.reloadCover = false;
        e.adjustmentT = Math.max(0, e.adjustmentT - dt);
        if (visible) {
          e.routeGoal = null;
          e.routeGoalT = 0;
          const dist = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
          e.intent = 'advance';
          if (dist <= 4 || dist >= 36 || e.coverT > 0) e.adjustmentGoal = null;
          if (e.coverT > 0) {
            e.coverT = Math.max(0, e.coverT - dt);
            if (!e.coverGoal) e.coverGoal = chooseCover(colliders, p, player.pos,
              (x,z) => !e.blockedAt(x,z) && Math.abs(x) < arena.hw - ENEMY_RADIUS &&
                Math.abs(z) < arena.hl - ENEMY_RADIUS);
            if (e.coverGoal) moveGoal = e.coverGoal;
            else e.coverT = 0;
          } else e.coverGoal = null;
          // Keep the combat planner active across a small distance band.
          // Otherwise crossing 34m alternates between two opposite targets
          // every frame, even when neither the player nor the goal moved.
          if (!moveGoal) e.combatPlanActive = dist > (e.combatPlanActive ? 4 : 5) &&
            dist < (e.combatPlanActive ? 36 : 34);
          if (!moveGoal && e.combatPlanActive) {
            e.combatPlanT -= dt;
            const contactShifted = Math.hypot(player.pos.x - e.combatTargetX,
              player.pos.z - e.combatTargetZ) > 4.5;
            const invalid = e.combatGoal && (e.blockedAt(e.combatGoal.x, e.combatGoal.z, e.combatGoal.y) ||
              Math.abs(e.combatGoal.x) >= arena.hw - ENEMY_RADIUS ||
              Math.abs(e.combatGoal.z) >= arena.hl - ENEMY_RADIUS);
            if (!e.combatGoal || invalid ||
                (e.combatPlanT <= 0 && !e.adjustmentGoal && (e.combatGoalArrived || contactShifted))) {
              e.combatGoal = chooseCombatPosition(p, player.pos, e.tacticalProfile,
                (x,z) => !e.blockedAt(x,z) && Math.abs(x) < arena.hw - ENEMY_RADIUS &&
                  Math.abs(z) < arena.hl - ENEMY_RADIUS &&
                  (!this.navigation || this.navigation.nearest(x,z,p.y) >= 0),
                combatReservations);
              e.combatGoalArrived = false;
              e.combatPlanT = 1.8 + (e.tacticalProfile.slot % 4) * .25;
              e.combatTargetX = player.pos.x;
              e.combatTargetZ = player.pos.z;
            }
            if (e.combatGoal) {
              combatReservations.push(e.combatGoal);
              const goalDistance = Math.hypot(e.combatGoal.x - p.x, e.combatGoal.z - p.z);
              // Reaching a combat position switches to aiming/strafe. Require
              // meaningful displacement before resuming the approach, or a
              // bot hovering around .9m alternates orders every frame.
              if (goalDistance <= .9 && !e.combatGoalArrived) {
                e.combatGoalArrived = true;
                e.combatPlanT = Math.max(e.combatPlanT, 2.5);
              }
              else if (goalDistance >= 1.8 && !e.adjustmentGoal) e.combatGoalArrived = false;
              // Once in position, hold briefly to aim instead of falling back
              // to pursuit and immediately pulling away from the same goal.
              if (e.combatGoalArrived) {
                if (!e.adjustmentGoal && e.adjustmentT <= 0 && e.burstLeft <= 0 &&
                    e.reloadT <= 0 && e.coverT <= 0) {
                  e.adjustmentGoal = chooseCombatAdjustment(p, remembered, e.seed,
                    e.adjustmentSerial++,
                    (x,z) => !e.blockedAt(x,z,p.y) &&
                      Math.abs(x) < arena.hw - ENEMY_RADIUS &&
                      Math.abs(z) < arena.hl - ENEMY_RADIUS &&
                      (!this.navigation || this.navigation.nearest(x,z,p.y) >= 0),
                    combatReservations);
                  e.adjustmentT = 1.35 + (Math.sin(e.seed * 5 + e.adjustmentSerial) * .5 + .5) * 2;
                  if (e.adjustmentGoal) e.aimHoldT = 0;
                }
                if (e.adjustmentGoal && (e.blockedAt(e.adjustmentGoal.x,e.adjustmentGoal.z,p.y) ||
                    Math.hypot(e.adjustmentGoal.x-p.x,e.adjustmentGoal.z-p.z) < .42 ||
                    e.adjustmentT <= 0)) {
                  e.adjustmentGoal = null;
                  e.adjustmentT = 1.1 + (Math.sin(e.seed + e.adjustmentSerial * 3.1) * .5 + .5) * 1.8;
                }
                moveGoal = e.adjustmentGoal || p;
                e.intent = e.adjustmentGoal ? 'reposition' : 'aim';
              } else {
                moveGoal = e.combatGoal;
                e.adjustmentGoal = null;
                e.intent = 'advance';
              }
            }
          }
        } else if (e.entryPatrol) {
          e.intent = 'patrol';
          moveGoal = remembered;
        } else {
          e.flankGoal = null; e.flankGoalT = 0;
          e.adjustmentGoal = null;
          e.intent = e.awareness.mode;
          e.combatGoal = null; e.combatGoalArrived = false; e.combatPlanActive = false; e.combatPlanT = 0;
          const remaining = Math.hypot(remembered.x - p.x, remembered.z - p.z);
          e.routeGoalT -= dt;
          const reached = e.routeGoal && Math.hypot(e.routeGoal.x - p.x, e.routeGoal.z - p.z) < 1.0;
          const routeContactShifted = Math.hypot(remembered.x - e.routeTargetX,
            remembered.z - e.routeTargetZ) > 5;
          const routeInvalid = e.routeGoal && (e.blockedAt(e.routeGoal.x, e.routeGoal.z, e.routeGoal.y) ||
            Math.abs(e.routeGoal.x) >= arena.hw - ENEMY_RADIUS ||
            Math.abs(e.routeGoal.z) >= arena.hl - ENEMY_RADIUS);
          if (remaining > 9 && (!e.routeGoal || reached || routeInvalid ||
              (e.routeGoalT <= 0 && (routeContactShifted || e.noProgT > 1)))) {
            e.routeGoal = chooseRouteDiversion(p, remembered, e.tacticalProfile,
              (x,z) => !e.blockedAt(x,z) && Math.abs(x) < arena.hw - ENEMY_RADIUS &&
                Math.abs(z) < arena.hl - ENEMY_RADIUS &&
                (!this.navigation || this.navigation.nearest(x,z,p.y) >= 0),
              routeReservations, e.routeSerial++, this.dangerZones);
            e.routeGoalT = 3.0 + (e.tacticalProfile.slot % 5) * .28;
            e.routeTargetX = remembered.x;
            e.routeTargetZ = remembered.z;
          }
          if (remaining <= 9) e.routeGoal = null;
          if (e.routeGoal) { routeReservations.push(e.routeGoal); moveGoal = e.routeGoal; }
        }
        // A soldier reaching concealment must complete the committed retreat
        // even after that cover interrupts line of sight to the opponent.
        if (!visible && e.coverT > 0) {
          e.coverT = Math.max(0,e.coverT-dt);
          if (!e.coverGoal) e.coverGoal = chooseCover(colliders,p,e.awareness,
            (x,z) => !e.blockedAt(x,z,p.y) && Math.abs(x)<arena.hw-ENEMY_RADIUS &&
              Math.abs(z)<arena.hl-ENEMY_RADIUS);
          if (e.coverGoal) moveGoal = e.coverGoal;
        }
        if (e.coverT > 0 && e.coverGoal) e.intent = e.reloadT > 0 ? 'reload-cover' : 'take-cover';
        else if (e.coverT <= 0) e.coverGoal = null;
        const goal = moveGoal || remembered;
        this.navigation?.update(goal);
        e.update(dt, { pos: visible ? player.pos : remembered, eyeH: visible ? player.eyeH : undefined },
          this.enemies, true, visible, moveGoal || (!visible ? remembered : null));
        if(this.navigation && !e.airborne)e.group.position.y=this.navigation.heightAt(e.group.position.x,e.group.position.z,e.group.position.y);
      }
    }

    // 存活筛掉已死的，转入尸体数组
    const alive = [];
    for (const e of this.enemies) {
      if (e.dead) this.corpses.push(e);
      else alive.push(e);
    }
    this.enemies = alive;

    return { aliveCount: this.enemies.length, allCleared: false };
  }

  loseTarget(killer = null, playerPosition = null) {
    this.postKillSerial = (this.postKillSerial || 0) + 1;
    this.lastKiller = killer || null;
    this.lastPlayerDown = playerPosition ? {
      x: playerPosition.x, y: playerPosition.y, z: playerPosition.z,
    } : null;
    for (const e of this.enemies) {
      const sawDown = e === killer || e.awareness.visible || e.awareness.mode === 'engage';
      const role = e === killer ? 'killer' : sawDown ? 'witness' : 'unaware';
      const phase = Math.sin(e.seed * 13.17 + this.postKillSerial * 2.31) * .5 + .5;
      const delay = e === killer ? .03 : sawDown ? .18 + phase * .58 : .72 + phase * 1.18;
      const speed = Math.hypot(e.vel.x, e.vel.z);
      const dx = speed > .18 ? e.vel.x / speed : Math.sin(e.group.rotation.y);
      const dz = speed > .18 ? e.vel.z / speed : Math.cos(e.group.rotation.y);
      const distance = role === 'unaware' ? 3.6 : 2.2;
      const continuation = { x: e.group.position.x + dx * distance,
        y: e.group.position.y, z: e.group.position.z + dz * distance };
      const validContinuation = !e.blockedAt(continuation.x, continuation.z) &&
        !e.actorBlockedAt(continuation.x, continuation.z);
      const initial = e === killer ? this._postKillDestination(e, true, role) :
        validContinuation ? continuation : awarenessGoal(e.awareness, e.group.position);
      e.loseTarget(initial, role, delay);
    }
  }

  // 供闪光弹使用
  blindAll(x, z, radius, seconds) {
    for (const e of this.enemies) {
      const dx = e.group.position.x - x, dz = e.group.position.z - z;
      const d = Math.hypot(dx, dz);
      if (d < radius) e.blind(seconds * (1 - d / radius) + 0.8);
    }
  }
}
