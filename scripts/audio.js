import { FIELD_TIMING, reloadCueTimes } from './field_timing.js';
import { SAMPLES, SHIP_STEPS, eventKey as cfSample, weaponSpec as cfSpec } from './original_audio_bank.js';

// Public sound sources are rendered by tools/build_original_audio.py. Live
// effects, propagation, obstruction and voice cancellation run in Web Audio.
const GUN = {
  ak: { sample:'cf_ak_fire', vol:.85, window:.8 },
  barrett: { sample:'barrett_fire', vol:1, window:0 },
};
for (const id of ['cfv_m4a1','cfv_deagle']) {
  const spec = cfSpec(id);
  GUN[id] = { sample:cfSample(spec,spec.fireSound), vol:1, window:0 };
}

// Player and NPC shots share one profile, including their playback speed.
function weaponShotProfile(kind, id) {
  const key = GUN[id] ? id : kind==='pistol' ? 'cfv_deagle' : kind==='sniper' ? 'barrett' : 'ak';
  const dedicated = !!cfSpec(key);
  const gun = GUN[key];
  return {
    key, dedicated, syntheticFallback: !dedicated, crack:0,
    options: {
      id:id || kind || 'rifle', sample:gun.sample, kind:kind || 'rifle',
      rate:1, window:gun.window, vol:gun.vol, volJitter:dedicated ? 0 : undefined,
      rateJitter:0, wet:0,
    },
  };
}

const MAX_VOICES = 64;      // 普通音效并发上限；留出足够余量避免战斗声互相挤掉
const KILL_VOICE_RESERVE = 16; // 击杀反馈专用余量，不被普通枪声/环境音占满
const MUSIC_VOL = 0.5;      // 大厅 BGM 的干声电平（master 还有 0.6，所以实际约 0.3）
const RATE_JITTER = 0.015;  // 默认 ±1.5% 变调；脚步 / 命中另给更大的抖动
const SHIP_IMPACT = {
  metal:{id:'knife_wall',vol:.66,rate:1.21,window:.23,lowpass:10500,wet:.26},
  'wet-steel':{id:'knife_wall',vol:.52,rate:1.12,window:.12,lowpass:6400,wet:.12},
  wood:{id:'impact_wall',vol:.63,rate:1.06,window:.073,lowpass:4400,wet:.10},
  cloth:{id:'impact_wall',vol:.38,rate:.81,window:.052,lowpass:1800,wet:.06},
  stone:{id:'impact_wall',vol:.69,rate:1,window:.20,lowpass:8200,wet:.17}
};

// decodeAudioData 有 promise 与回调两副面孔（老 Safari 只有回调）。
// 两副都接上：重复 settle 是无害的 no-op。
function decode(dec, ab) {
  return new Promise((res, rej) => {
    const p = dec.decodeAudioData(ab, res, rej);
    if (p && typeof p.then === "function") p.then(res, rej);
  });
}

export class SFX {
  bio(kind, x, y, z) {
    const id = kind === 'humanwin' && this._bioExtrasLoaded ? 'bio_humanwin_alt' : 'bio_' + kind;
    const isMusic = kind === 'bgm';
    const isCountdown = kind === 'countdown' || kind.startsWith('countdown_');
    const opts = { id, vol: isMusic ? .25 : kind === 'mother' ? .72 : isCountdown ? .78 : .53,
      rateJitter: isMusic || isCountdown ? 0 : .08,
      wet: isMusic || isCountdown ? 0 : .3,
      hudBus: isMusic || isCountdown };
    if (Number.isFinite(x)) Object.assign(opts, { x, y, z });
    return this._playMapped('bio', opts, () => {});
  }
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.muted = false;

    this.maxVoices = MAX_VOICES;
    this._voices = 0;
    this._buffers = new Map();   // 槽位 id → AudioBuffer[]
    this._variantIdx = {};       // 槽位 id → 上一个用过的下标（绝不连着重复同一个变体）
    this._loaded = [];           // 成功解码的 "stem.ext"
    this._failed = [];           // { id, url, err }
    this._done = 0;
    this._total = 0;
    this._preloadPromise = null;
    this._preloadDone = false;
    this._bioExtrasPromise = null;
    this._bioExtrasLoaded = false;
    this._decoder = null;        // OfflineAudioContext，纯解码器（AudioBuffer 与创建它的 context 无关）
    this._scheduled = new Set(); // 可取消的排程句柄（换弹 / 拉栓）
    this._last = null;           // 最近一次发声尝试（?debug 读口）
    this._lpos = null;           // 听者位置（每帧由 updateListener 写）
    this._music = null;
    this._musicOn = false;

    // 首次手势解锁 AudioContext。**这与 #startBtn 里那句 sfx.ensure() 是两回事**：
    // 那句是无头测试引导音频图的既定入口（保留原样、不要动），而这一句让「点一下大厅页签」
    // 也能把 context 建起来 —— 否则第一次交互的 UI 声与大堂 BGM 全是哑的。
    const unlock = () => {
      if (!this.ctx) { this.ensure(); return; }
      if (this.ctx.state !== "running") this.ctx.resume();
    };
    addEventListener("pointerdown", unlock);
    addEventListener("keydown", unlock);
  }

  ensure() {
    // 需在用户手势后调用以解锁 AudioContext
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: "interactive" });
      const out = this.ctx.createGain();
      out.gain.value = this.muted ? 0 : 0.6;

      // The node must not shadow the muffle() method invoked during respawns.
      this.muffleNode = this.ctx.createBiquadFilter();
      this.muffleNode.type = "lowpass";
      this.muffleNode.frequency.value = 20000; // 常温即全通
      this.muffleNode.Q.value = 0.0001;

      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -10;
      this.comp.knee.value = 12;
      this.comp.ratio.value = 4;
      this.comp.attack.value = 0.002;
      this.comp.release.value = 0.12;

      out.connect(this.comp).connect(this.muffleNode).connect(this.ctx.destination);
      this.master = out;

      // 耳鸣是 4.4kHz 高频，过 700Hz 低通会被削没 —— 单独一条不经过 muffle 的总线
      this.hf = this.ctx.createGain();
      this.hf.gain.value = this.muted ? 0 : 1;
      this.hf.connect(this.ctx.destination);

      // 小型空间混响（仓库/金属货舱回声）。注意：**预渲染的尾音已经过了空间渲染**，
      // 所以 enemyShoot / explosion / whiz / UI 一律走 wet 0 或很小的 wet（见各处）。
      this.verb = this.ctx.createConvolver();
      const len = this.ctx.sampleRate * 1.1;
      const imp = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = imp.getChannelData(ch);
        for (let i = 0; i < len; i++)
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
      this.verb.buffer = imp;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.16;
      this.verb.connect(wet).connect(this.master);
      this.wet = wet;
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    // context 建起来了 —— 补触发素材预载与「大厅 BGM 的意愿」（可能是在 ctx 之前就被设上的）
    if (!this._preloadPromise) this.preload();
    if (this._musicOn && !this._music) this._startMusic();
  }

  // ---- 预载（与 ensure() 分离）----
  // **绝不能把预载塞进 ensure()**：ensure() 的语义是「同步、幂等、只由用户手势调起」，
  // 变成异步网络副作用会让第一局在缓冲还在下载时开局。
  // preload() 幂等、**永不 reject** —— 每个文件独立 try/catch 并记入 _failed。
  // （异步预载的 reject 会绕过 __errs 与 loopErrors()，所以必须在这里内部捕获。）
  preload() {
    if (this._preloadPromise) return this._preloadPromise;
    this._preloadPromise = this._doPreload();
    return this._preloadPromise;
  }

  async _doPreload() {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    let dec = this.ctx;
    if (!dec && !this._decoder) this._decoder = OAC ? new OAC(1, 1, 48000) : null;
    if (!dec) dec = this._decoder;
    if (!dec) { this._preloadDone = true; return this; }   // 浏览器连解码器都没有 —— 全部退回合成
    const jobs = [];
    for (const [id, stems] of Object.entries(SAMPLES)) {
      for (const stem of stems) { this._total++; jobs.push(this._loadOne(dec, id, stem)); }
    }
    await Promise.all(jobs);
    this._preloadDone = true;
    if (this._musicOn && this.ctx && !this._music) this._startMusic();
    return this;
  }

  preloadShipSteps() {
    if (!this._shipStepsPromise) this._shipStepsPromise=this.preload().then(async()=>{
      const decoder=this.ctx || this._decoder;
      if (!decoder) {this._shipStepsPromise=null;return;}
      const jobs=[];
      for (const [id, files] of Object.entries(SHIP_STEPS)) {
        for (const file of files) {
          this._total++;
          jobs.push(this._loadOne(decoder,id,file));
        }
      }
      await Promise.all(jobs);
    });
    return this._shipStepsPromise;
  }

  // The public build does not ship the local-only bio mode.
  preloadBioExtras() { return this.preload(); }

  async _loadOne(dec, id, file) {
    const url = './audio/original/' + file;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = await decode(dec, await res.arrayBuffer());
      if (!this._buffers.has(id)) this._buffers.set(id, []);
      this._buffers.get(id).push(buf);
      this._loaded.push(file);
    } catch (error) {
      this._failed.push({ id, url, err:String(error?.message || error) });
      console.warn('audio: 素材加载失败', url, error);
    } finally {
      this._done++;
    }
  }

  // The pre-rendered shots, flybys, interface and explosions already have tails.
  send(node, wet = 1) {
    node.connect(this.master);
    if (!this.verb || wet <= 0) return;
    if (wet >= 1) { node.connect(this.verb); return; }
    const g = this.ctx.createGain();
    g.gain.value = wet;
    node.connect(g).connect(this.verb);
  }

  // ---- 素材播放原语 ----
  // 绝不连着重复同一个变体（洗牌袋的轻量版：只记上一个下标）
  _pick(id) {
    const a = id ? this._buffers.get(id) : null;
    if (!a || !a.length) return null;
    if (a.length === 1) return a[0];
    let i = Math.floor(Math.random() * a.length);
    if (i === this._variantIdx[id]) i = (i + 1) % a.length;
    this._variantIdx[id] = i;
    return a[i];
  }

  _dist3(x, y, z) {
    const p = this._lpos;
    if (!p || typeof x !== "number") return 12;
    const dx = x - p.x, dy = (y == null ? 0 : y) - p.y, dz = z - p.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  // 空气吸收：距离越远高频越少。上限夹在 900Hz（再低就成水下音了）。
  _absorb(dist) {
    return Math.max(900, 20000 - dist * 180);
  }

  /**
   * 播一条采样。返回句柄 `{ src, gain, dur, at, delay, stop }` 或 null（没有这个槽位）。
   * `o` 支持：id/sample（槽位）、vol、rate、rateJitter、window、lowpass、wet、
   *           delay、x/y/z（世界坐标 → panner）、schedule（可取消标签）、volJitter、hudBus
   */
  _sample(id, o = {}) {
    if (!this.ready()) return null;
    const buf = this._pick(id);
    if (!buf) return null;
    const c = this.ctx;
    const t = (o.emittedAt ?? c.currentTime) + (o.delay || 0);
    const src = c.createBufferSource();
    src.buffer = buf;
    const rate = (o.rate == null ? 1 : o.rate) *
      (1 + (Math.random() - 0.5) * 2 * (o.rateJitter == null ? RATE_JITTER : o.rateJitter));
    src.playbackRate.value = rate;
    const full = buf.duration / rate;
    const win = o.window > 0 ? Math.min(o.window, full) : 0;
    const dur = win || full;

    let node = src;
    const cleanupNodes=[];let spatial=null;
    if (o.lowpass) {
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = Math.max(300, o.lowpass);
      f.Q.value = 0.5;
      node.connect(f);
      node = f;cleanupNodes.push(f);
    }

    const gain = c.createGain();
    // ±1.5 dB 的音量抖动 —— 与变调抖动一起构成「听不出在重复」
    const volJitter = o.volJitter == null ? 0.17 : o.volJitter;
    const vol = Math.max(0.0001, (o.vol == null ? 1 : o.vol) * (1 + (Math.random() - 0.5) * 2 * volJitter));
    gain.gain.value = vol;
    if (win) {
      // 窗口末尾 20ms 的 release 斜坡：硬切会切出一声 click
      const rel = Math.min(0.02, dur * 0.5);
      gain.gain.setValueAtTime(vol, Math.max(t, t + dur - rel));
      gain.gain.linearRampToValueAtTime(0.0001, t + dur);
    }
    node.connect(gain);

    if (o.hudBus) {
      // 固定的界面人声：不受距离、闪光低通或货舱混响影响。
      gain.connect(this.hf);
    } else if (typeof o.x === "number") {
      // 有世界坐标 → 走 panner（左右 + 远近），这正是 FPS 里最关键的听觉信息
      const pn = this.panner(o.x, o.y == null ? 0 : o.y, o.z);
      spatial=pn;cleanupNodes.push(pn);
      if(o.hrtf)pn.panningModel='HRTF';
      if(o.nearField){pn.refDistance=1;pn.rolloffFactor=o.motion ? .10 : .35;}
      if(o.motion && pn.positionX){
        // The pressure front has its own precise arrival. Let the audible wake
        // build up beside the ear and drift back along the clipped trajectory.
        const p=o.motion,after=p.after??8,speed=p.speed||715;
        const before=Math.min(p.before??4,p.distance*1.8,speed*o.attack);
        const crest=t+o.attack+.011;
        const wakeTime=s=>crest+s/speed+(Math.hypot(s,p.distance)-p.distance)/343
          +.044*s/(s+1.7*p.distance);
        for(const [param,v,dir] of [[pn.positionX,p.x,p.dx],[pn.positionY,p.y,p.dy],[pn.positionZ,p.z,p.dz]]){
          param.setValueAtTime(v-dir*before,t);
          param.linearRampToValueAtTime(v,crest);
          for(const s of [p.distance,3*p.distance,after]){
            if(s>after)continue;
            param.linearRampToValueAtTime(v+dir*s,wakeTime(s));
            if(s===after)break;
          }
        }
        // A nearby wall cuts the wake short. Keep the release continuous as
        // the impact recedes beyond the end of the rendered tail.
        if(after<8){
          const end=wakeTime(after);
          gain.gain.setValueAtTime(vol,end);
          gain.gain.linearRampToValueAtTime(.0001,end+.028+.026*after);
        }
      }
      gain.connect(pn);
      this.send(pn, o.wet == null ? 1 : o.wet);
    } else {
      this.send(gain, o.wet == null ? 1 : o.wet);
    }

    // start(when, offset, duration)：duration 的单位是**缓冲秒**，所以输出 win 秒要乘 rate。
    // 排程用未来时刻而不是 setTimeout（见文件头纪律 ③）。
    if (win) src.start(t, 0, win * rate); else src.start(t);
    this._voices++;

    const h = {
      src, gain, panner:spatial, dur, at: t, delay: o.delay || 0, method: o.schedule || null, stopped: false,
      // A deploy event can be scheduled ahead of its authored animation frame.
      // If the weapon is switched away before that frame, cancel it before its
      // AudioBufferSource ever starts instead of fading a sound that should not exist.
      cancelPending: () => {
        if (h.stopped) return;
        h.stopped = true;
        const now = c.currentTime;
        try { gain.gain.cancelScheduledValues(now); } catch (_) {}
        try { gain.gain.setValueAtTime(0.0001, now); } catch (_) {}
        try { src.stop(now); } catch (_) {}
      },
      stop: (fade = 0.03) => {
        if (h.stopped) return;
        h.stopped = true;
        const now = c.currentTime;
        try { gain.gain.cancelScheduledValues(now); } catch (_) {}
        try { gain.gain.setTargetAtTime(0, now, Math.max(0.001, fade / 3)); } catch (_) {}
        try { src.stop(now + fade + 0.02); } catch (_) {}
      },
    };
    src.onended = () => {
      this._voices--;
      if (h.method) this._scheduled.delete(h);
      try { src.disconnect(); gain.disconnect();for(const node of cleanupNodes)node.disconnect(); } catch (_) {}
    };
    if (o.schedule) this._scheduled.add(h);
    return h;
  }

  // 单个入口：采样优先；只有显式传入 synthFn 的音效才允许合成兜底。
  // 切枪、换弹、拉栓与近战动作不传 synthFn，素材缺失时保持静音。
  _playMapped(method, o, synthFn) {
    o = o || {};
    const voiceLimit = this.maxVoices + (["kill", "damageMilestone"].includes(method) ? KILL_VOICE_RESERVE : 0);
    if (this._voices >= voiceLimit) { this._note(method, o, "capped", 0); return false; }
    const h = this._sample(o.sample || o.id, o);
    if (h) { this._note(method, o, "sample", h.dur); return true; }
    if (typeof synthFn === "function") {
      synthFn();
      this._note(method, o, "synth", 0);
    } else {
      this._note(method, o, "missing", 0);
    }
    return false;
  }

  // ?debug 读口的唯一数据源 —— 没有它，「混合式」与「采样全挂、全靠合成」在听感上都正常。
  _note(method, o, reason, dur) {
    if (o && o.quiet) return;
    this._last = {
      method,
      kind: (o && o.kind) || null,
      id: (o && o.id) || null,
      sample: (o && (o.sample || o.id)) || null,
      dur: Math.round((dur || 0) * 1000) / 1000,
      reason,
    };
  }

  // ---- 取消：预先排出去的排程必须能收回（换枪时旧枪的换弹声不能接着响）----
  cancelScheduled(method, fade = 0.03) {
    if (!this._scheduled.size) return;
    for (const h of Array.from(this._scheduled)) {
      if (method && h.method !== method) continue;
      if (h.at>this.ctx.currentTime && ['flyby','enemyReport','bolt','reload'].includes(h.method)) h.cancelPending();
      else h.stop(fade);
    }
  }
  cancelReload() { this.cancelScheduled("reload"); }
  cfEvents(id, events, lane, scale = 1) {
    if (!this.ready()) return;
    const spec = cfSpec(id);
    if (!spec) return;
    const hits = events.map(e => this._sample(cfSample(spec,e.audio), {
      delay:Math.max(0,e.time*scale), vol:1,volJitter:0,rate:1,rateJitter:0,wet:0,schedule:lane,
    }));
    this._note(lane,{id,kind:id,events:events.map(e=>e.time*scale)},hits.every(Boolean)?'sample':'missing',0);
  }
  cancelBolt() { this.cancelScheduled("bolt"); }
  cancelPendingDeploy() {
    if (!this._scheduled.size) return;
    const now = this.ctx?.currentTime ?? 0;
    for (const h of Array.from(this._scheduled)) {
      if ((h.method === "deploy" || h.method === "holster") && h.at > now) h.cancelPending();
    }
  }
  cancelStreak() { this.cancelScheduled("streak", 0.015); }

  // ---- 闪光弹：听力闷住 / 耳鸣 ----
  // 快速闷住再缓慢回升（频率天然 >0，不会踩到 exponentialRamp 目标值为 0 的坑）
  muffle(dur = 5.5, to = 700) {
    if (!this.ready()) return;
    const f = this.muffleNode.frequency, t = this.ctx.currentTime;
    f.cancelScheduledValues(t);
    f.setValueAtTime(Math.max(f.value, 1), t);
    f.exponentialRampToValueAtTime(to, t + 0.05);
    f.setValueAtTime(to, t + dur * 0.45);
    f.exponentialRampToValueAtTime(20000, t + dur);
  }

  // 耳鸣：两个邻近高频正弦的拍频制造「滋滋」感，走独立高频总线不被低通削掉
  tinnitus(dur = 6, level = 0.07) {
    if (!this.ready()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.02);
    g.gain.setValueAtTime(level, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.hf);
    for (const f of [4400, 4420]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    // 轻微的音量起伏，比纯正弦更像真实耳鸣
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.3;
    const lg = ctx.createGain();
    lg.gain.value = level * 0.35;
    lfo.connect(lg).connect(g.gain);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }

  // ---- 位置音效（敌人枪声 / 敌人脚步 / 命中 / 倒地）----
  panner(x, y, z) {
    const p = this.ctx.createPanner();
    p.panningModel = "equalpower";   // hrtf 每节点 CPU 明显更高，同屏十几个不划算
    p.distanceModel = "inverse";
    p.refDistance = 6;
    p.maxDistance = 90;
    p.rolloffFactor = 1.1;
    if (p.positionX) {
      p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z;
    } else if (p.setPosition) {
      p.setPosition(x, y, z);
    }
    return p;
  }

  // 每帧同步一次听者位姿（位置 + 朝向），PannerNode 便自动给出左右与远近
  updateListener(pos, yaw) {
    if (!this.ctx) return;
    this._lpos = { x: pos.x, y: pos.y, z: pos.z };
    const L = this.ctx.listener;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const t = this.ctx.currentTime;
    if (L.positionX) {
      L.positionX.setTargetAtTime(pos.x, t, 0.02);
      L.positionY.setTargetAtTime(pos.y, t, 0.02);
      L.positionZ.setTargetAtTime(pos.z, t, 0.02);
      L.forwardX.setTargetAtTime(fx, t, 0.02);
      L.forwardY.setTargetAtTime(0, t, 0.02);
      L.forwardZ.setTargetAtTime(fz, t, 0.02);
      L.upX.setTargetAtTime(0, t, 0.02);
      L.upY.setTargetAtTime(1, t, 0.02);
      L.upZ.setTargetAtTime(0, t, 0.02);
    } else if (L.setPosition) {
      L.setPosition(pos.x, pos.y, pos.z);
      L.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }

  // 有声源坐标就走 panner 定位，否则直接进主输出（合成回退专用）
  out3d(node, x, y, z, wet = 1) {
    if (x === undefined || x === null) { this.send(node, wet); return; }
    const pn = this.panner(x, y, z);
    node.connect(pn);
    this.send(pn, wet);
  }

  noiseBuffer(dur) {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(rate * dur), rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  ready() {
    return this.enabled && this.ctx;
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (!this.ctx) {
      if (!this.muted) this.ensure();
      return this.muted;
    }
    const now = this.ctx.currentTime;
    this.master?.gain.setTargetAtTime(this.muted ? 0 : 0.6, now, .018);
    this.hf?.gain.setTargetAtTime(this.muted ? 0 : 1, now, .018);
    return this.muted;
  }

  // ==========================================================================
  // 采集入口（采样优先）
  // ==========================================================================

  // 枪声。`id` 是**武器 id**（ak/m4/awm/barrett/pistol）—— 只有它能区分 AK 与 M4，两者的
  // `def.type` 都是 "rifle"。省略时按 type 兜底。
  shoot(kind, id, skin) {
    if (!this.ready()) return;
    const profile = weaponShotProfile(kind,id,skin);
    this._playMapped("shoot", profile.options,
      profile.syntheticFallback ? () => this._shootSynth(kind) : undefined);
    const spec = cfSpec(id);
    if (spec?.fireEvents.length) this.cfEvents(id, spec.fireEvents, 'bolt');
    if (profile.crack > 0) this._crackLayer(profile.crack);
    if (profile.dedicated) return;
    // 空弹壳：0.42s 后落地。**quiet** —— 这是子层，不该覆盖 lastAttempt
    this._playMapped("brass", {
      id: "brass", delay: 0.42, vol: 0.35, wet: 0.3, rateJitter: 0.06, quiet: true,
    }, () => this.shellPing(this.ctx.currentTime + 0.055));
  }

  // The heavy rifle cycles after the report. Interruptions cancel the bolt lane.
  bolt(id, options={}) {
    if (!this.ready() || id!=='barrett') return;
    const delay = Number.isFinite(options.delay) ? options.delay : .416;
    this._playMapped('bolt', {
      id:'barrett_bolt', delay, vol:1, wet:0, rate:1, rateJitter:0, volJitter:0, schedule:'bolt',
    });
  }

  // Contacts are animation-relative. Within a sample the time to the
  // contact is absolute, so recompute the offset after scaling the action.
  reload({id, dur}={}) {
    if (!this.ready() || !FIELD_TIMING[id]) return;
    const spec = cfSpec(id);
    const duration = dur ?? spec?.reloadDuration ?? (id==='barrett' ? 3.85 : 2.43);
    const delays = reloadCueTimes(id,duration);
    const ids = spec ? spec.reloadEvents.map(e=>cfSample(spec,e.audio))
      : id==='barrett' ? ['barrett_clipout','barrett_clipin','barrett_bolt']
      : ['cf_ak_out','cf_ak_in','cf_ak_bolt'];
    const emittedAt = this.ctx.currentTime;
    const hits = ids.map((sample,i) => this._sample(sample,{
      emittedAt, delay:delays[i], vol:id==='ak' ? .9 : 1, wet:id==='ak' ? .5 : 0,
      rate:1, rateJitter:0, volJitter:0, schedule:'reload',
    }));
    this._note('reload',{id,kind:id,events:delays},hits.every(Boolean)?'sample':'missing',delays.at(-1));
  }

  empty() {
    if (!this.ready()) return;
    this._playMapped('empty', {
      id:'sw_dryfire', vol:.5, rateJitter:.07, wet:.12,
    }, () => this._emptySynth());
  }

  // 命中敌人（奖励标记音 —— 与 impact 的肉体采样同时响，CF 的手感就靠这一声）
  hit() {
    if (!this.ready()) return;
    this._note("hit", null, "synth", 0);
    this._hitSynth();
  }

  // The kill cue remains separate from the headshot and streak callouts.
  kill(headshot = false, streak = false) {
    if (!this.ready()) return;
    this._playMapped("kill", {
      id: "kill_confirm", kind: headshot ? "head" : streak ? "streak" : "normal",
      vol: headshot ? 0.65 : streak ? 0.73 : 1.05,
      volJitter: 0, rateJitter: 0, wet: 0,
    }, () => this._killSynth());
  }

  // 生化模式每累计造成 1000 实际伤害的阶段奖励：共用击杀确认音。
  // 单独的 method 名让调试可以区分击杀与千伤，但两者享有同一个不被战斗声挤掉的预留声道。
  damageMilestone() {
    if (!this.ready()) return;
    this._playMapped("damageMilestone", {
      id: "kill_confirm", kind: "bio-1000", vol: 1.05,
      volJitter: 0, rateJitter: 0, wet: 0,
    }, () => this._killSynth());
  }

  // 玩家受伤
  hurt() {
    if (!this.ready()) return;
    this._playMapped("hurt", { id: "hurt", vol: 0.85, wet: 0.2, rateJitter: 0.04 },
      () => this._hurtSynth());
  }

  // 敌人使用与玩家相同的枪型采样/变调/截窗；距离只改变空间听感，
  // gunId 缺省为 AK，兼容原有的三坐标调用。
  enemyShoot(x, y, z, gunId = "ak", gunSkin = null) {
    if (!this.ready()) return;
    const profile = weaponShotProfile(null,gunId,gunSkin);
    const dist = this._dist3(x, y, z);
    const far = dist > 25;
    // Keep the weapon's original clip, rate and window. Let the muzzle
    // report travel to the listener separately from the airborne round.
    const delay=profile.crack>0?0:dist/343;
    this._playMapped("enemyShoot", {
      ...profile.options, delay, schedule:'enemyReport',
      kind: far ? "far" : "near",
      x, y, z, vol: profile.options.vol * (far ? 0.72 : 1),
      lowpass: this._absorb(dist),
    }, profile.syntheticFallback
      ? () => this._enemyShootSynth(x, y, z, profile.key) : undefined);
    if (profile.crack > 0)
      this._crackLayer(profile.crack, x, y, z, this._absorb(dist));
  }

  headshot() {
    if (!this.ready()) return;
    this._playMapped("headshot", { id: "headshot", vol: 0.95, wet: 0.2 },
      () => this._headshotSynth());
  }

  headshotKill() {
    if (!this.ready()) return;
    this._playMapped("headshotKill", { id: "headshot_kill", vol: 0.9, wet: 0.15 },
      () => this._headshotKillSynth());
  }

  // Keep local steps quieter than spatialized opponent steps.
  shipStep(surface, weight, landing, x, y, z, blocked=false) {
    if (!this.ready() || this._voices>=this.maxVoices) return;
    const local=x==null, wood=surface==='wood', cloth=surface==='canvas';
    // Use the existing hard-floor takes without their steel resonance.
    // A woven runner rolls off the sole transients and the room return.
    const marble=surface==='marble', carpet=surface==='carpet';
    const id=cloth||marble||carpet?'step':wood?'ship_wood':'ship_steel';
    const level=(local?.54:.90)*(.42+.58*weight)*(landing?1.24:1)*(blocked?.58:1);
    const cutoff=carpet?960:marble?6700:cloth?1250:wood?3600:surface==='wet-steel'?8600:4300;
    const options={x,y,z,vol:level*(carpet?.73:1),rate:landing?.83:1,rateJitter:.055,hrtf:!local,
      lowpass:blocked?Math.min(cutoff*.72,1250):cutoff,
      wet:marble?.37:carpet?.055:wood?.10:surface==='dry-steel'?.30:.14};
    const body=this._sample(id,options) || this._sample('step',options);
    this._note(landing?'land':'footstep',{id,kind:local?'player':'enemy'},body?'sample':'missing',body?.dur||0);
    if (surface==='wet-steel' && this._voices<this.maxVoices) {
      this._sample('ship_wet',{x,y,z,vol:level*(landing?.37:.22)*weight,hrtf:!local,
        rate:1.14,window:.14,lowpass:blocked?1000:5500,wet:.06,delay:.016});
    }
  }

  footstep(x, y, z) {
    if (!this.ready()) return;
    const local = x === undefined || x === null;
    const mapped = this._sample("step", {
      x, y, z, vol: local ? 0.5 : 0.95, rateJitter: 0.06, wet: 0.35,
    });
    this._note("footstep", { id: "step", kind: local ? "player" : "enemy" }, mapped ? "sample" : "synth", mapped ? mapped.dur : 0);
    this._footstepRing(x, y, z, local);
  }

  // 起跳（衣物摩擦的低频）
  jump() {
    if (!this.ready()) return;
    this._note("jump", null, "synth", 0);
    this._jumpSynth();
  }

  // 落地闷响，强度按冲击速度（玩家自馈，合成更可控 —— 保持合成）
  land(strength = 1) {
    if (!this.ready()) return;
    this._note("land", null, "synth", 0);
    this._landSynth(strength);
  }

  // 烟雾弹落地后的嘶嘶声
  smokeHiss(x, y, z) {
    if (!this.ready()) return;
    this._note("smokeHiss", null, "synth", 0);
    this._playMapped('smokeHiss',{id:'cf_grenade_smoke',x,y,z,vol:.8,wet:0},()=>this._smokeHissSynth(x,y,z));
  }

  // 闪光弹：爆响 + 耳鸣 + 听力闷住，一次调完
  flashbang(dur = 5,position) {
    if (!this.ready()) return;
    this._note("flashbang", null, "synth", 0);
    this._playMapped('flashbang',{id:'cf_grenade_flash',x:position?.x,y:position?.y,z:position?.z,vol:.9,wet:0},()=>this._flashbangSynth(0,position));
    if(dur>0){this.tinnitus(dur,.075);this.muffle(dur*.9);}
  }

  shipImpact({point,surface,incidence}) {
    if (!this.ready() || this._voices>=this.maxVoices) return;
    const profile=SHIP_IMPACT[surface];
    if(!profile)return this.impact(point,'wall');
    const {x,y,z}=point;
    const location={x,y,z,hrtf:true};
    const body=this._sample(profile.id,{...profile,...location,rateJitter:.055});
    if(!body)return this._playMapped('impact',{id:'impact_wall',kind:surface,...location,
      vol:profile.vol,window:profile.window,lowpass:profile.lowpass,wet:profile.wet});
    if(this._voices<this.maxVoices){
      if(surface==='wet-steel')this._sample('ship_wet',{...location,vol:.42,rate:1.8,
        window:.12,wet:.06,delay:.005});
      if(surface==='wood')this._sample('ship_wood',{...location,vol:.48,rate:1.38,
        window:.15,lowpass:3600,wet:.12,delay:.006});
      if(surface==='metal' && incidence<.30)this._sample('ricochet',{...location,
        vol:.29*(1-incidence),rate:1.03,window:.18,wet:.16,delay:.008});
    }
    this._note('impact',{id:profile.id,kind:surface},'sample',body.dur);
  }

  // 子弹打在掩体或人身上。`p` 给 { x, y, z }（THREE.Vector3 也行）。
  // kind: "wall"（30% 跳弹）/ "flesh" / "metal"（跳弹）/ "knife_wall" / "knife_flesh"
  impact(p, kind = "wall", meleeSkin = null) {
    if (!this.ready()) return;
    const x = p ? p.x : undefined, y = p ? p.y : 0, z = p ? p.z : undefined;
    let slot = "impact_wall", vol = 0.75;
    if (kind === "flesh") slot = "impact_flesh";
    else if (kind === "knife_flesh") slot = "knife_flesh";
    else if (kind === "knife_wall") slot = "knife_wall";
    else if (kind === "metal" || Math.random() < 0.3) slot = "ricochet";
    if (kind === "flesh" || kind === "knife_flesh") vol = 0.9;
    this._playMapped("impact", {
      id: slot, kind, x, y, z, vol, wet: meleeSkin === "dragon" ? 0 : 0.35,
      rateJitter: meleeSkin === "dragon" ? 0 : 0.05,
    }, () => this._impactSynth(kind));
  }

  // Prioritize the moving air even if only one voice remains for this pass.
  // The two rendered attacks have separate pre-roll lengths.
  bulletFlyby(pass) {
    if(!this.ready()||!pass||pass.distance<.12||pass.distance>2.5)return false;
    const now=this.ctx.currentTime;
    if(now-(this._lastFlybyAt??-Infinity)<.075 || (this._flybyVoices||0)>=6)return false;
    const d=pass.distance,near=1/(1+(d/.94)**1.7);
    const fade=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
    const edge=fade((2.5-d)/.45);
    let played=0;
    const play=(id,point,vol,attack,lowpass,motion=null)=>{
      if(vol<.001||this._voices>=this.maxVoices || (this._flybyVoices||0)>=6)return;
      const h=this._sample(id,{x:point.x,y:point.y,z:point.z,vol,rate:1,rateJitter:0,volJitter:0,
        wet:0,hrtf:true,nearField:true,lowpass,emittedAt:now,attack,
        delay:Math.max(0,point.delay-attack),schedule:'flyby',motion});
      if(!h)return;
      this._flybyVoices=(this._flybyVoices||0)+1;
      const ended=h.src.onended;h.src.onended=()=>{this._flybyVoices--;ended();};played++;
    };
    const snap=pass.supersonic&&(pass.shock===undefined?pass:pass.shock);
    const airCutoff=pass.supersonic?2000+9700*near:1500+4400*near;
    play('whiz',pass,(.055+.62*near)*edge,.008,airCutoff,pass);
    if(snap)play('bullet_crack',snap,(.014+.115*near)*edge,.0015,3900+5100*near);
    if(played)this._lastFlybyAt=now;
    this._lastFlyby={...pass,played};
    this._note('flyby',{id:'whiz'},played?'sample':'missing',0);
    return played>0;
  }
  cancelFlybys(){
    this.cancelScheduled('flyby',.01);
    // Only retract unheard gun reports. Never truncate a report already playing.
    for(const h of this._scheduled)if(h.method==='enemyReport'&&h.at>this.ctx.currentTime)h.cancelPending();
    this._lastFlybyAt=-Infinity;
  }
  whiz(x,y,z){
    return this.bulletFlyby({x,y,z,distance:this._dist3(x,y,z),dx:0,dy:0,dz:-1,delay:0,supersonic:true});
  }

  // 敌人倒地（替代「击杀只有一声音调」：现在还有一具身体砸在钢甲板上）
  enemyDeath(x, z, head) {
    if (!this.ready()) return;
    this._playMapped("enemyDeath", {
      id: "bodyfall", kind: head ? "head" : "body",
      x, y: 0.2, z, vol: 0.95, wet: 0.3, rateJitter: 0.04,
    }, () => this._bodyfallSynth(x, z));
  }

  melee(kindOrHeavy, meleeSkin = null, stage = "swing") {
    if (!this.ready()) return;
    const kind = typeof kindOrHeavy === "string" ? kindOrHeavy : kindOrHeavy ? "heavy" : "light";
    const heavy = kind === "heavy";
    const sample = kind === "thrust" ? "axe_festa_attack_2" : heavy ? "axe_festa_attack_3" : "axe_festa_attack_1";
    this._playMapped("melee", {
      id: sample, kind, stage,
      vol: heavy ? 1.0 : 0.9, rate: 1, rateJitter: 0, wet: meleeSkin === "dragon" ? 0 : 0.4,
    });
  }

  // SFX API retained for unavailable local-only weapons.
  ironbeastMelee() {}

  throwGrenade() {
    if (!this.ready()) return;
    this._note("throwGrenade", null, "silent", 0);
  }

  // 'Grenade out' is a world voice. Only the release of a frag triggers it.
  fireInTheHole() {
    if (!this.ready()) return false;
    const opts = {
      id: "fireinthehole", kind: "nade",
      vol: 0.8, volJitter: 0, rate: 1, rateJitter: 0, wet: 0.2,
    };
    const h = this._sample("fireinthehole", opts);
    this._note("fireInTheHole", opts, h ? "sample" : "missing", h ? h.dur : 0);
    return !!h;
  }

  grenadePin() {
    if(!this.ready())return;
    this._playMapped('grenadePin',{id:'cf_grenade_pin',vol:.7,wet:0},()=>this._throwGrenadeSynth());
  }

  grenadeBounce(p,speed) {
    if(!this.ready())return;
    const t=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();
    o.type='triangle';o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(85,t+.09);
    g.gain.setValueAtTime(Math.min(.16,.025*speed),t);g.gain.exponentialRampToValueAtTime(.0001,t+.12);
    o.connect(g);this.out3d(g,p.x,p.y,p.z,.15);o.start(t);o.stop(t+.13);
  }

  explosion(position) {
    if (!this.ready()) return;
    this._playMapped("explosion", { id: "cf_grenade_explode", x:position?.x,y:position?.y,z:position?.z,vol: 1.0, wet: 0 },
      () => this._explosionSynth());
  }

  // 三项玩家技能使用独立的程序化机械/能量声，不借用枪声或爆炸采样。
  skill(kind, position = null) {
    if (!this.ready()) return;
    const duration = { dash: .3, coverDeploy: .42, coverHit: .16, coverRepair: .18, coverBreak: .34,
      cageDrop: .45, cageImpact: .58, cageHit: .18, cageBreak: .44 }[kind] || .25;
    this._note("skill", { kind, x: position?.x, y: position?.y, z: position?.z }, "synth", duration);
    this._skillSynth(kind, position);
  }

  // ---- 页面交互声（只做点击与切换，不做悬停）----
  // 四个 kind：click（按钮）/ switch（页签）/ open / close（面板开合）
  //
  ui(kind = "click") {
    if (!this.ready()) return;
    const S = {
      click: { slot: "ui_click", rate: 1.00, vol: 0.70 },
      switch: { slot: "ui_switch", rate: 1.06, vol: 0.68 },
      open: { slot: "ui_open", rate: 0.96, vol: 0.70 },
      close: { slot: "ui_close", rate: 0.94, vol: 0.70 },
    };
    const s = S[kind] || S.click;
    this._playMapped("ui", {
      id: s.slot, kind, vol: s.vol, rate: s.rate, wet: 0, rateJitter: 0.03,
    }, () => this._uiSynth(kind));
  }

  // ---- 大厅背景音乐（循环）----
  // 幂等：重复设同一状态不会重启播放。ctx 还没建起来时只记下意愿，ensure() 里补。
  setMusic(on) {
    on = !!on;
    if (this._musicOn === on) return;
    this._musicOn = on;
    if (!this.ctx) return;
    if (on) this._startMusic();
    else this._stopMusic();
  }

  _startMusic() {
    if (this._music || !this.ready()) return;
    const buf = this._pick("music");
    if (!buf) return;   // 素材没加载出来就静默（大厅没背景音乐，游戏照跑）
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.linearRampToValueAtTime(MUSIC_VOL, c.currentTime + 0.6);
    src.connect(g).connect(this.master);
    src.start();
    this._music = { src, gain: g };
  }

  _stopMusic() {
    const m = this._music;
    this._music = null;
    if (!m) return;
    const now = this.ctx.currentTime;
    try { m.gain.gain.cancelScheduledValues(now); } catch (_) {}
    try { m.gain.gain.setValueAtTime(Math.max(0.0001, m.gain.gain.value), now); } catch (_) {}
    try { m.gain.gain.linearRampToValueAtTime(0.0001, now + 0.6); } catch (_) {}
    try { m.src.stop(now + 0.65); } catch (_) {}
  }

  // ==========================================================================
  // 连杀人声 / 奖励音调
  // ==========================================================================

  // One radio voice at a time. Same-frame multikills coalesce within 40 ms.
  streak(n) {
    if (!this.ready() || !Number.isFinite(n) || n < 2) return false;
    this.cancelStreak();
    if (n > 8) return false;
    const id = "cf_streak_" + Math.floor(n);
    const opts = {
      id, kind: "streak", vol: 0.65, volJitter: 0,
      rate: 1, rateJitter: 0, wet: 0, hudBus: true,
      delay: 0.04, schedule: "streak",
    };
    // 独立单声道人声不受枪声池抢占；前一句已收掉，不会持续叠加声部。
    const h = this._sample(id, opts);
    this._note("streak", opts, h ? "sample" : "missing", h ? h.dur : 0);
    return !!h;
  }

  // 波次开始
  wave() {
    if (!this.ready()) return;
    this._note("wave", null, "synth", 0);
    const ctx = this.ctx, t = ctx.currentTime;
    [220, 330, 440].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.3, t + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.16);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.18);
      osc.stop(t + i * 0.18 + 0.18);
    });
  }

  holster(type) {
    if (this.ready()) this._note("holster", {kind:type || null}, "silent", 0);
  }

  deploy(type, options={}) {
    if (!this.ready()) return;
    const id = options.weaponId;
    if (id==='knife') {
      const at = options.axeSelectAt;
      this._playMapped('deploy',{
        id:'axe_festa_put_up', kind:type || null, delay:Number.isFinite(at) ? at : .01,
        vol:1, rate:1, rateJitter:0, wet:.35, schedule:'deploy',
      });
      return;
    }
    const cue = FIELD_TIMING[id];
    if (!cue) return;
    const spec = cfSpec(id);
    // selectDur starts when the new model is committed, after holstering.
    const duration = options.selectDur ?? spec?.selectDuration ?? (id==='ak' ? .855 : 1.371429);
    const explicit = id==='ak' ? options.akSelectAt : id==='barrett' ? options.selectBoltAt : undefined;
    const delay = Number.isFinite(explicit) ? explicit : duration*cue.select;
    const sample = spec ? cfSample(spec,spec.selectEvents[0].audio)
      : id==='ak' ? 'cf_ak_bolt' : 'barrett_bolt';
    this._playMapped('deploy',{
      id:sample, delay, kind:type || null, vol:1, volJitter:0, rate:1, rateJitter:0,
      wet:id==='ak' ? .2 : 0, schedule:'deploy',
    });
  }

  scopeIn(weaponId = "awm", stage = 1) {
    if (!this.ready()) return;
    const heavy = weaponId === "barrett";
    this._playMapped("scopeIn", {
      id: "sw_scope_in", kind: weaponId + ":" + stage,
      vol: heavy ? (stage === 2 ? 0.96 : 1.0) : (stage === 2 ? 0.94 : 0.98),
      rate: heavy ? (stage === 2 ? 1.06 : 0.96) : (stage === 2 ? 1.13 : 1.02),
      volJitter: 0, rateJitter: 0, wet: 0,
    }, () => this._scopeInSynth(weaponId, stage));
  }
  scopeOut(weaponId = "awm") {
    if (!this.ready()) return;
    const heavy = weaponId === "barrett";
    this._playMapped("scopeOut", {
      id: "sw_scope_out", kind: weaponId,
      vol: heavy ? 1.0 : 0.96, rate: heavy ? 0.90 : 0.96,
      volJitter: 0, rateJitter: 0, wet: 0,
    }, () => this._scopeOutSynth());
  }

  // ==========================================================================
  // 合成回退 / 合成实现（下划线前缀 = 私有，绝不与上面的公开方法重名）
  // ==========================================================================

  _skillSynth(kind, position) {
    const ctx = this.ctx, t = ctx.currentTime;
    const xyz = position || {};
    const tone = (type, from, to, amp, start, duration, wet = .08) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(Math.max(20, from), t + start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + start + duration);
      gain.gain.setValueAtTime(.0001, t + start);
      gain.gain.exponentialRampToValueAtTime(amp, t + start + Math.min(.018, duration * .2));
      gain.gain.exponentialRampToValueAtTime(.0001, t + start + duration);
      osc.connect(gain); this.out3d(gain, xyz.x, xyz.y, xyz.z, wet);
      osc.start(t + start); osc.stop(t + start + duration + .02);
    };
    const noise = (filterType, from, to, amp, start, duration, wet = .05) => {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = this.noiseBuffer(duration + .03); filter.type = filterType; filter.Q.value = 1.1;
      filter.frequency.setValueAtTime(from, t + start);
      filter.frequency.exponentialRampToValueAtTime(to, t + start + duration);
      gain.gain.setValueAtTime(.0001, t + start);
      gain.gain.exponentialRampToValueAtTime(amp, t + start + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, t + start + duration);
      source.connect(filter).connect(gain); this.out3d(gain, xyz.x, xyz.y, xyz.z, wet);
      source.start(t + start); source.stop(t + start + duration + .02);
    };
    if (kind === 'dash') {
      noise('bandpass', 380, 2600, .42, 0, .28, 0);
      tone('sine', 115, 48, .32, 0, .18, .02);
      tone('triangle', 980, 2100, .12, .02, .16, 0);
    } else if (kind === 'coverDeploy') {
      tone('square', 180, 95, .16, 0, .08, .12);
      tone('triangle', 220, 1350, .3, .035, .34, .18);
      noise('highpass', 1200, 4200, .13, .08, .3, .08);
      this._click(t + .02, 540, .16); this._click(t + .19, 820, .12);
    } else if (kind === 'coverHit') {
      tone('sine', 2100, 620, .24, 0, .14, .05);
      noise('highpass', 2600, 5200, .1, 0, .08, 0);
    } else if (kind === 'coverRepair') {
      tone('sine', 640, 1180, .16, 0, .08, .02);
      tone('triangle', 1180, 1620, .13, .06, .1, .02);
    } else if (kind === 'coverBreak') {
      noise('bandpass', 2800, 420, .28, 0, .32, .16);
      tone('triangle', 920, 130, .23, 0, .31, .2);
    } else if (kind === 'cageDrop') {
      noise('bandpass', 2600, 420, .27, 0, .43, .08);
      tone('sawtooth', 560, 86, .18, 0, .42, .1);
      this._click(t + .02, 720, .12); this._click(t + .13, 510, .1);
    } else if (kind === 'cageImpact') {
      noise('lowpass', 1700, 180, .45, 0, .5, .22);
      tone('triangle', 118, 38, .52, 0, .42, .26);
      tone('square', 440, 125, .13, .015, .18, .14);
      this._click(t + .01, 290, .24); this._click(t + .075, 190, .16);
    } else if (kind === 'cageHit') {
      noise('bandpass', 4200, 900, .18, 0, .13, .03);
      tone('triangle', 1540, 360, .2, 0, .16, .05);
    } else if (kind === 'cageBreak') {
      noise('bandpass', 3600, 260, .38, 0, .4, .18);
      tone('sawtooth', 780, 74, .26, 0, .36, .2);
      this._click(t + .025, 320, .2); this._click(t + .11, 210, .14);
    }
  }

  // 枪声（分武器类型：步枪/狙击/手枪），多层合成 + 混响。
  // 采样加载失败时走这里 —— 听感退化但绝不静音。
  _shootSynth(kind) {
    const ctx = this.ctx, t = ctx.currentTime;
    const v = kind || "rifle";
    const base = {
      rifle:  { crackF: 2600, bodyF: 780,  tail: 0.30, amp: 0.95, detune: 0.7,  sub: 0.18, ring: 1150, ringAmp: 0.09 },
      sniper: { crackF: 3400, bodyF: 950,  tail: 0.52, amp: 1.0,  detune: 0.5,  sub: 0.26, ring: 780,  ringAmp: 0.16 },
      pistol: { crackF: 3000, bodyF: 1100, tail: 0.20, amp: 0.78, detune: 0.85, sub: 0.12, ring: 1500, ringAmp: 0.08 },
    }[v] || { crackF: 2600, bodyF: 780, tail: 0.30, amp: 0.95, detune: 0.7, sub: 0.18, ring: 1150, ringAmp: 0.09 };
    // 每发音高/时长微随机，去机械感
    const det = 1 + (Math.random() - 0.5) * 0.1;

    // 1) 击发瞬态 crack（高通噪声，极短促的“啪”）
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer(0.05);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass"; hp.frequency.value = base.crackF;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(base.amp, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    crack.connect(hp).connect(cg); this.send(cg);
    crack.start(t);

    // 2) 枪声主体（带通噪声，爆音尾巴）
    const body = ctx.createBufferSource();
    body.buffer = this.noiseBuffer(base.tail);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = base.bodyF * det; bp.Q.value = 0.55;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(base.amp * 0.85, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + base.tail);
    body.connect(bp).connect(bg); this.send(bg);
    body.start(t);

    // 3) 低频冲击（胸腔震动）
    const subO = ctx.createOscillator();
    subO.type = "sine";
    subO.frequency.setValueAtTime(150 * det, t);
    subO.frequency.exponentialRampToValueAtTime(40, t + base.sub);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.95, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + base.sub + 0.02);
    subO.connect(sg); this.send(sg);
    subO.start(t); subO.stop(t + base.sub + 0.03);

    // 4) 金属余韵：货舱钢板把枪声反射回来的那一声「咣」
    const ring = ctx.createOscillator();
    ring.type = "triangle";
    ring.frequency.setValueAtTime(base.ring * det, t);
    ring.frequency.exponentialRampToValueAtTime(base.ring * 0.62, t + base.tail * 0.8);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, t);
    rg.gain.exponentialRampToValueAtTime(base.ringAmp, t + 0.008);
    rg.gain.exponentialRampToValueAtTime(0.0001, t + base.tail * 0.9);
    ring.connect(rg); this.send(rg);
    ring.start(t); ring.stop(t + base.tail * 0.95);

    // 弹壳不在这里 —— 它是独立的一层（采样优先，见 shoot()），保证两条路径只发一次
  }

  // 手枪的高频机匣爆音（仍由 AK 变调派生，靠这一层把音色拉开）
  _crackLayer(level, x, y, z, lowpass) {
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.045);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28 * level, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(hp);
    if (lowpass) {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = lowpass;
      hp.connect(lp).connect(g);
    } else hp.connect(g);
    this.out3d(g, x, y, z, x === undefined ? 0.4 : 0);
    src.start(t);
    src.stop(t + 0.06);
  }

  // 空弹壳抛出的金属“叮”（brass 采样缺失时的回退）
  shellPing(t) {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(4600, t);
    osc.frequency.exponentialRampToValueAtTime(1700, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.17, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + 0.11);
  }

  // 单声金属点击（换弹采样的补位）。`t` 是**绝对时刻**。
  _click(at, f, amp) {
    const ctx = this.ctx;
    if (at < ctx.currentTime) at = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(f, at);
    osc.frequency.exponentialRampToValueAtTime(f * 0.7, at + 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(amp, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
    osc.connect(g); this.send(g);
    osc.start(at); osc.stop(at + 0.07);
    // 金属泛音：短促高频“叮”
    const m = ctx.createOscillator();
    m.type = "triangle";
    m.frequency.setValueAtTime(f * 2.6, at);
    m.frequency.exponentialRampToValueAtTime(f * 1.3, at + 0.04);
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(0.0001, at);
    mg.gain.exponentialRampToValueAtTime(amp * 0.5, at + 0.006);
    mg.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    m.connect(mg).connect(this.master);
    m.start(at); m.stop(at + 0.05);
  }

  // 空枪
  _emptySynth() {
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 300;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  // 开镜 / 退镜回退：镜筒贴脸的短促「咔」+ 一层很轻的金属共鸣
  _scopeInSynth(weaponId = "awm", stage = 1) {
    this._scopeClick((weaponId === "barrett" ? 600 : 760) + (stage === 2 ? 110 : 0), 0.05, 0.30);
  }
  _scopeOutSynth() { this._scopeClick(520, 0.045, 0.23); }
  _scopeClick(freq, dur, vol) {
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.62, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = 3;
    osc.connect(f).connect(g);
    this.send(g, 0.02);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // 命中敌人（奖励标记）
  _hitSynth() {
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1200, t);
    osc.frequency.exponentialRampToValueAtTime(500, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  // 击杀
  _killSynth() {
    const ctx = this.ctx, t = ctx.currentTime;
    const noise = this.noiseBuffer(0.4);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(900, t);
    filter.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    src.connect(filter).connect(g); this.send(g);
    src.start(t);
    src.stop(t + 0.42);
    // 音调下降
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.35);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.25, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(og); this.send(og);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  // 玩家受击（hurt 采样缺失时的回退）
  _hurtSynth() {
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  // 采样暂不可用时也保留三种枪的不同瞬态与尾长，不退回统一的闷响。
  _enemyShootSynth(x, y, z, gunId = "ak") {
    const ctx = this.ctx, t = ctx.currentTime;
    const profile = {
      ak: { dur: 0.16, hi: 2400, lo: 300, amp: 0.42 },
      m4: { dur: 0.12, hi: 3100, lo: 500, amp: 0.34 },
      awm: { dur: 0.38, hi: 1700, lo: 180, amp: 0.58 },
      barrett: { dur: 0.42, hi: 1500, lo: 150, amp: 0.65 },
      pistol: { dur: 0.10, hi: 3500, lo: 650, amp: 0.28 },
    }[gunId] || { dur: 0.16, hi: 2400, lo: 300, amp: 0.42 };
    const noise = this.noiseBuffer(profile.dur);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(profile.hi, t);
    filter.frequency.exponentialRampToValueAtTime(profile.lo, t + profile.dur - 0.02);
    const g = ctx.createGain();
    g.gain.setValueAtTime(profile.amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + profile.dur);
    src.connect(filter).connect(g);
    this.out3d(g, x, y, z, 0);
    src.start(t);
    src.stop(t + profile.dur);
  }

  // 爆头：比普通命中更亮更脆的金属「叮」，CF 里最爽的一声（headshot 采样缺失时的回退）
  _headshotSynth() {
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(2400, t);
    o.frequency.exponentialRampToValueAtTime(1300, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.13);

    const o2 = ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.setValueAtTime(3600, t);
    o2.frequency.exponentialRampToValueAtTime(2000, t + 0.06);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.18, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o2.connect(g2).connect(this.master);
    o2.start(t); o2.stop(t + 0.1);
  }

  // 爆头**击杀**确认音（`headshot_kill` 采样缺失 / 还没加载完时的回退）。
  // **必须与上面那声命中「叮」听得出是两回事**，否则采样挂掉之后这两件事就分不清了：
  // 命中音是单声高频下滑，这一条是「低频冲击 + 一声上行短音」。
  _headshotKillSynth() {
    const ctx = this.ctx, t = ctx.currentTime;
    const o0 = ctx.createOscillator();
    o0.type = "sine";
    o0.frequency.setValueAtTime(300, t);
    o0.frequency.exponentialRampToValueAtTime(120, t + 0.16);
    const g0 = ctx.createGain();
    g0.gain.setValueAtTime(0.30, t);
    g0.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o0.connect(g0).connect(this.master);
    o0.start(t); o0.stop(t + 0.20);

    const up = ctx.createOscillator();
    up.type = "triangle";
    up.frequency.setValueAtTime(1400, t + 0.02);
    up.frequency.exponentialRampToValueAtTime(2600, t + 0.12);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.22, t + 0.02);
    g1.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    up.connect(g1).connect(this.master);
    up.start(t + 0.02); up.stop(t + 0.18);
  }

  // 脚步的金属环层（**不是回退**，是叠加）：钢甲板的低频共鸣。
  // 本地脚步较轻，避免掩盖对手方位。
  _footstepRing(x, y, z, local) {
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(250 + Math.random() * 70, t);
    o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    const og = ctx.createGain();
    const peak = local ? 0.035 : 0.06;
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(og);
    this.out3d(og, x, y, z, 0.5);
    o.start(t); o.stop(t + 0.12);
  }

  // 脚步（合成回退）：钢甲板上的短促脆响
  _footstepSynth(x, y, z) {
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.08);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(1800 + Math.random() * 600, t);
    f.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(f).connect(g);
    this.out3d(g, x, y, z, 0.35);
    src.start(t);
    src.stop(t + 0.1);
  }

  // 起跳（衣物摩擦的低频）
  _jumpSynth() {
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.13);
  }

  // 落地闷响，强度按冲击速度
  _landSynth(strength = 1) {
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.14);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(420, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 * strength, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    src.connect(f).connect(g); this.send(g);
    src.start(t); src.stop(t + 0.16);

    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.14);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.16 * strength, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(og).connect(this.master);
    o.start(t); o.stop(t + 0.17);
  }

  // 烟雾弹落地后的嘶嘶声
  _smokeHissSynth(x, y, z) {
    const ctx = this.ctx, t = ctx.currentTime;
    const len = 1.6;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(len);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(4200, t);
    f.frequency.exponentialRampToValueAtTime(1500, t + len);
    f.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g);
    this.out3d(g, x, y, z);
    src.start(t);
    src.stop(t + len + 0.05);
  }

  // 闪光弹：爆响 + 耳鸣 + 听力闷住，一次调完
  _flashbangSynth(dur = 5,position) {
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.3);
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(1.0, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(f).connect(g);
    if(position)this.out3d(g,position.x,position.y,position.z);else this.send(g);
    src.start(t);
    src.stop(t + 0.32);

    if(dur>0){this.tinnitus(dur,0.075);this.muffle(dur*.9);}
  }

  // 命中材质（impact 采样缺失时的回退）。flesh 更低更闷，wall 更脆更短。
  _impactSynth(kind) {
    const ctx = this.ctx, t = ctx.currentTime;
    const flesh = kind === "flesh" || kind === "knife_flesh";
    const len = flesh ? 0.11 : 0.07;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(len);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(flesh ? 620 : 2400, t);
    f.frequency.exponentialRampToValueAtTime(flesh ? 260 : 900, t + len);
    f.Q.value = flesh ? 1.4 : 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(flesh ? 0.42 : 0.36, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(g); this.send(g, 0.35);
    src.start(t);
    src.stop(t + len + 0.02);
  }

  // 子弹掠过（whiz 采样缺失时的回退）：一段快速下扫的带通噪声
  _whizSynth(x, y, z) {
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.18);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(3600, t);
    f.frequency.exponentialRampToValueAtTime(700, t + 0.16);
    f.Q.value = 3.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.24, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    src.connect(f).connect(g);
    this.out3d(g, x, y, z, 0);
    src.start(t);
    src.stop(t + 0.19);
  }

  // 倒地（bodyfall 采样缺失时的回退）：一记低频闷响
  _bodyfallSynth(x, z) {
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.2);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(320, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(f).connect(g);
    this.out3d(g, x, 0.2, z, 0.3);
    src.start(t);
    src.stop(t + 0.24);

    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.2);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.22, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(og);
    this.out3d(og, x, 0.2, z, 0.3);
    o.start(t); o.stop(t + 0.24);
  }

  // 手雷拉环与抛出
  _throwGrenadeSynth() {
    const ctx = this.ctx, t = ctx.currentTime;
    // 拉环尖声
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1800, t);
    osc.frequency.exponentialRampToValueAtTime(700, t + 0.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.12);
    // Landing sound is emitted by the actual collision, never on pin pull.
  }

  // 爆炸（手雷爆炸音缺失时的回退）
  _explosionSynth() {
    const ctx = this.ctx, t = ctx.currentTime;
    const len = 0.7;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.4) * 0.8;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(1200, t);
    f.frequency.exponentialRampToValueAtTime(90, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(g); this.send(g);
    src.start(t);
    // 低频冲击
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(70, t);
    sub.frequency.exponentialRampToValueAtTime(35, t + 0.5);
    const gs = ctx.createGain();
    gs.gain.setValueAtTime(0.6, t);
    gs.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    sub.connect(gs); this.send(gs);
    sub.start(t);
    sub.stop(t + 0.6);
  }

  // UI 声（预渲染声音缺失时的回退）：四个 kind 各有自己的扫频方向
  _uiSynth(kind) {
    const ctx = this.ctx, t = ctx.currentTime;
    const spec = {
      click:  { f: 1100, to: 700,  dur: 0.05, vol: 0.14, type: "square" },
      switch: { f: 760,  to: 980,  dur: 0.07, vol: 0.12, type: "triangle" },
      open:   { f: 520,  to: 1150, dur: 0.11, vol: 0.13, type: "triangle" },
      close:  { f: 980,  to: 460,  dur: 0.09, vol: 0.13, type: "triangle" },
    }[kind] || { f: 1100, to: 700, dur: 0.05, vol: 0.14, type: "square" };
    const o = ctx.createOscillator();
    o.type = spec.type;
    o.frequency.setValueAtTime(spec.f, t);
    o.frequency.exponentialRampToValueAtTime(spec.to, t + spec.dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(spec.vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + spec.dur);
    o.connect(g).connect(this.master);   // UI 声不进混响 —— 它是「界面」不是「世界」
    o.start(t); o.stop(t + spec.dur + 0.02);
  }

  // ==========================================================================
  // ?debug 读口
  // ==========================================================================
  audioState() {
    const loaded = [];
    for (const [k, v] of this._buffers) if (v.length) loaded.push(k);
    const pending = [];
    if (!this._preloadDone) for (const k of Object.keys(SAMPLES)) if (!this._buffers.has(k)) pending.push(k);
    const now = this.ctx ? this.ctx.currentTime : 0;
    const scheduled = [];
    for (const h of this._scheduled) {
      scheduled.push({
        method: h.method,
        at: Math.round(h.at * 1000) / 1000,
        delay: Math.round(h.delay * 1000) / 1000,
        secsSinceTrigger: Math.round((now - (h.at - h.delay)) * 1000) / 1000,
      });
    }
    scheduled.sort((a, b) => a.delay - b.delay);
    return {
      ready: !!this.ready(),
      muted: !!this.muted,
      ctxState: this.ctx ? this.ctx.state : null,
      sampleRate: this.ctx ? this.ctx.sampleRate : (this._decoder ? this._decoder.sampleRate : 0),
      decodeSupported: !!(this.ctx || this._decoder),
      loaded,
      pending,
      failed: this._failed.slice(),
      loadedStems: this._loaded.length,
      totalStems: this._total,
      preloadDone: !!this._preloadDone,
      voices: this._voices,
      maxVoices: this.maxVoices,
      flyby: {active:this._flybyVoices||0,last:this._lastFlyby?{...this._lastFlyby}:null},
      killVoiceLimit: this.maxVoices + KILL_VOICE_RESERVE,
      lastAttempt: this._last ? { ...this._last } : null,
      scheduled,
      music: { on: !!this._musicOn, playing: !!this._music, gain: this._music ? this._music.gain.gain.value : 0 },
    };
  }
}
