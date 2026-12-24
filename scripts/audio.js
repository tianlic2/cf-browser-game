import {FieldAmbience} from './field_ambience.js';
import {closeImpact, fieldAcoustics, roomResponse} from './field_acoustics.js';
import {isZeus,isForged} from './editions/catalog.js';
import { FIELD_TIMING, reloadCueTimes } from './field_timing.js';
import { SAMPLES, eventKey as cfSample, weaponSpec as cfSpec } from './original_audio_bank.js';

// The base bank is layered offline in tools/build_sound_mix.py. Live
// effects, propagation, obstruction and voice cancellation run in Web Audio.
// Matching guarded slots in build_sound_mix.details. One mono source per cue.
const SKILL_DETAIL = {
  dash:[0,.33,.45],coverDeploy:[1,.4,.64],coverHit:[2,.18,.50],
  coverRepair:[3,.24,.52],coverBreak:[4,.39,.73],cageDrop:[5,.46,.64],
  cageImpact:[6,.63,.86],cageHit:[7,.205,.53],cageBreak:[8,.46,.74],
};
const FINISH_DETAIL = ['eclipse','imperial','aurora','thunder','solar'];

const GUN = {
  ak: { sample:'cf_ak_fire', vol:.92, window:.8 },
  barrett: { sample:'barrett_fire', vol:1, window:0 },
};
for (const id of ['cfv_m4a1','cfv_deagle']) {
  const spec = cfSpec(id);
  GUN[id] = { sample:cfSample(spec,spec.fireSound), vol:1, window:0 };
}

function reloadSamples(id){
  const spec=cfSpec(id);
  if(spec)return spec.reloadEvents.map(e=>cfSample(spec,e.audio));
  return id==='barrett' ? ['barrett_clipout','barrett_clipin','barrett_bolt']
    : ['cf_ak_out','cf_ak_in','cf_ak_bolt'];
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
      rate:1, window:gun.window, vol:gun.vol, report:true, volJitter:dedicated ? 0 : .036,
      rateJitter:0, wet:0,
    },
  };
}

const MAX_VOICES = 64;      // 普通音效并发上限；留出足够余量避免战斗声互相挤掉
const KILL_VOICE_RESERVE = 16; // 击杀反馈专用余量，不被普通枪声/环境音占满
const MUSIC_VOL = 0.5;      // 大厅 BGM 的干声电平（master 还有 0.6，所以实际约 0.3）
const RATE_JITTER = 0.015;  // 默认 ±1.5% 变调；脚步 / 命中另给更大的抖动
// decodeAudioData 有 promise 与回调两副面孔（老 Safari 只有回调）。
// 两副都接上：重复 settle 是无害的 no-op。
function decode(dec, ab) {
  return new Promise((res, rej) => {
    const p = dec.decodeAudioData(ab, res, rej);
    if (p && typeof p.then === "function") p.then(res, rej);
  });
}

export class SFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.muted = false;

    this.maxVoices = MAX_VOICES;
    this._voices = 0;
    this._buffers = new Map();   // 槽位 id → AudioBuffer[]
    this._incomingTakes = new WeakMap();
    this._variantIdx = {};       // 槽位 id → 变体抽取顺序和剩余数量
    this._loaded = [];           // 成功解码的 "stem.ext"
    this._failed = [];           // { id, url, err }
    this._done = 0;
    this._total = 0;
    this._preloadPromise = null;
    this._preloadDone = false;
    this._decoder = null;        // OfflineAudioContext，纯解码器（AudioBuffer 与创建它的 context 无关）
    this._scheduled = new Set(); // 可取消的排程句柄（换弹 / 拉栓）
    this._strikeAfter = this._painAfter = -Infinity;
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
    globalThis.document?.addEventListener('visibilitychange',()=>{
      if(document.hidden)this.setAmbience(false);
    });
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
      // Make a little room for speech in loud reports only. Footsteps,
      // near misses and damage cues keep their spatial and level references.
      this.reports = this.ctx.createGain();
      this.reports.connect(out);

      // 耳鸣是 4.4kHz 高频，过 700Hz 低通会被削没 —— 单独一条不经过 muffle 的总线
      this.hf = this.ctx.createGain();
      this.hf.gain.value = this.muted ? 0 : 1;
      this.hf.connect(this.ctx.destination);

      // One stereo return, even during automatic fire. Smooth room transitions
      // without rebuilding the impulse or touching speech, music or UI.
      this.verb = this.ctx.createConvolver();
      this.verb.normalize = false;
      this.verb.buffer = roomResponse(this.ctx);
      this.wet = this.ctx.createGain();
      this.wet.gain.value = .115;
      // A single band-limited return for the whole scene. The extra path
      // only carries late, already diffuse sound in the deep palace.
      this.roomCut=this.ctx.createBiquadFilter();
      this.roomCut.type='lowpass';
      this.roomCut.frequency.value=5900;
      this.roomCut.Q.value=-3;
      const bassCut=this.ctx.createBiquadFilter();
      bassCut.type='highpass';bassCut.frequency.value=106;bassCut.Q.value=-3;
      this.verb.connect(bassCut).connect(this.roomCut).connect(this.wet).connect(out);
      const late=this.ctx.createDelay(.23);
      late.delayTime.value=.181;
      this.gallery=this.ctx.createGain();
      this.gallery.gain.value=0;
      this.roomCut.connect(late).connect(this.gallery).connect(out);
      this.environment=this.ctx.createGain();
      this.environment.connect(out);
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
    // Limit concurrent network and decode jobs on mobile browsers.
    const jobs = Object.entries(SAMPLES).flatMap(([id,files])=>files.map(file=>[id,file]));
    this._total = jobs.length;
    let next = 0;
    await Promise.all(Array.from({length:10},async()=>{
      while(next<jobs.length) await this._loadOne(dec,...jobs[next++]);
    }));
    this._preloadDone = true;
    if (this._musicOn && this.ctx && !this._music) this._startMusic();
    return this;
  }

  async _loadOne(dec, id, file) {
    const version = id==='music' ? '' :
      id==='hit_marker'||id==='headshot'||id==='impact_flesh' ? '?v=strike-1' :
      id.startsWith('cf_streak_') ? '?v=streak-clarity-1' :
      id==='kill_confirm'||id==='headshot_kill'
      ? '?v=impact-feedback-2' : id==='sw_scope_in'||id==='sw_scope_out'
      ? '?v=optic-seat-1' : '?v=sound-foley-1';
    const url = './audio/original/' + file + version;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = await decode(dec, await res.arrayBuffer());
      if(id==='impact_wall'||id==='impact_wood'||id==='impact_metal'){
        const variant=Number(file.match(/_(\d+)\.wav$/)?.[1]||1);
        this._incomingTakes.set(buf,closeImpact(dec,buf,id,variant));
      }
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

  // Route the direct signal and a separate amount to the shared room return.
  send(node, wet = 1, output = this.master) {
    node.connect(output);
    if (!this.verb || wet <= 0) return;
    if (wet >= 1) { node.connect(this.verb); return; }
    const g = this.ctx.createGain();
    g.gain.value = wet;
    node.connect(g).connect(this.verb);
  }

  // ---- 素材播放原语 ----
  // Draw each recording once per bag. The last pick sits at the end of
  // the array, so exclude it on the first draw of the following bag.
  _pick(id) {
    const clips = id && this._buffers.get(id);
    if (!clips?.length) return null;
    if (clips.length === 1) return clips[0];
    let bag = this._variantIdx[id];
    if (bag?.order.length !== clips.length) {
      bag = this._variantIdx[id] = {order:clips.map((_,i)=>i), left:clips.length};
    }
    const choices = bag.left || clips.length-1;
    // Consumed picks occupy the front. At wraparound, skip the final slot.
    if (!bag.left) bag.left = clips.length;
    const start = clips.length-bag.left;
    const j = start + Math.floor(Math.random()*choices);
    const chosen = bag.order[j];
    bag.order[j] = bag.order[start];
    bag.order[start] = chosen;
    bag.left--;
    return clips[chosen];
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
   *           delay、x/y/z（世界坐标 → panner）、schedule（可取消标签）、volJitter
   */
  _sample(id, o = {}) {
    if (!this.ready()) return null;
    const dry = this._pick(id);
    if (!dry) return null;
    const buf = o.incoming ? (this._incomingTakes?.get(dry) ?? dry) : dry;
    const c = this.ctx;
    const t = (o.emittedAt ?? c.currentTime) + (o.delay || 0);
    const src = c.createBufferSource();
    src.buffer = buf;
    const rate = (o.rate == null ? 1 : o.rate) *
      (1 + (Math.random() - 0.5) * 2 * (o.rateJitter == null ? RATE_JITTER : o.rateJitter));
    src.playbackRate.value = rate;
    const offset = o.offset ?? 0;
    const full = (buf.duration - offset) / rate;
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

    const wet = o.report && id!=='distant_report' && id!=='zeus_arc'
      ? .35+.52*(this._room??0) : (o.wet??1);
    const output = o.report && this.reports ? this.reports : this.master;
    if (typeof o.x === "number") {
      // 有世界坐标 → 走 panner（左右 + 远近），这正是 FPS 里最关键的听觉信息
      const pn = this.panner(o.x, o.y == null ? 0 : o.y, o.z);
      spatial=pn;cleanupNodes.push(pn);
      if(o.hrtf)pn.panningModel='HRTF';
      // A hit by the listener should stand out from one across the lane.
      if(o.incoming){pn.refDistance=1.7;pn.rolloffFactor=.30;}
      if(o.foot){pn.refDistance=3.4;pn.rolloffFactor=1.35;}
      if(o.nearField){pn.refDistance=1;pn.rolloffFactor=o.motion ? .10 : .35;}
      if(o.motion && pn.positionX){
        // The shock is timed by ballistics. Move the longer air recording
        // through the ear during its swell, then along the remaining path.
        const p=o.motion, after=p.after??8;
        const before=Math.min(p.before??4,p.distance*2.5);
        const side=t+Math.min(.166,dur*.54);
        const rear=side+Math.min(.067,dur*.22);
        for(const [param,v,dir] of [[pn.positionX,p.x,p.dx],[pn.positionY,p.y,p.dy],[pn.positionZ,p.z,p.dz]]){
          param.setValueAtTime(v-dir*before,t);
          param.linearRampToValueAtTime(v,side);
          param.linearRampToValueAtTime(v+dir*Math.min(after,1.55*p.distance),rear);
          param.linearRampToValueAtTime(v+dir*after,t+dur);
        }
        // An impact just past the listener must still cut off the rush.
        if(after<8){
          const end=t+o.attack+after/(p.speed||715)+(Math.hypot(after,p.distance)-p.distance)/343;
          gain.gain.setValueAtTime(vol,end);
          gain.gain.linearRampToValueAtTime(.0001,end+.041+.05*after);
        }
      }
      gain.connect(pn);
      this.send(pn, wet, output);
    } else if(Number.isFinite(o.pan) && c.createStereoPanner){
      const pan=c.createStereoPanner();
      pan.pan.value=o.pan;
      gain.connect(pan);
      cleanupNodes.push(pan);
      this.send(pan,wet,output);
    } else {
      this.send(gain, wet, output);
    }

    if(o.reflections?.length && c.createStereoPanner){
      // Feed the original pressure transient into short, one-way taps.
      // The room's existing diffuse return stays on a separate send.
      for(const h of o.reflections){
        const echo=c.createDelay(.12),filter=c.createBiquadFilter();
        const pan=c.createStereoPanner(),level=c.createGain();
        echo.delayTime.value=h.delay;
        filter.type='lowpass';filter.Q.value=.52;filter.frequency.value=7200/(1+.076*h.metres);
        pan.pan.value=.82*(h.x*Math.cos(this._yaw)-h.z*Math.sin(this._yaw));
        level.gain.value=.265/(1+.14*h.metres);
        level.gain.setTargetAtTime(0,t+.064,.075);
        gain.connect(echo).connect(filter).connect(pan).connect(level).connect(output);
        cleanupNodes.push(echo,filter,pan,level);
      }
    }

    // start(when, offset, duration)：duration 的单位是**缓冲秒**，所以输出 win 秒要乘 rate。
    // 排程用未来时刻而不是 setTimeout（见文件头纪律 ③）。
    if (win) src.start(t, offset, win * rate); else src.start(t, offset);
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
        if(t>now)release();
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
    // A long decay from the previous player shot must not compete with
    // the next attack. Attenuate only overlapping tails, never NPC cues.
    if(o.localReport){
      const prev=this._previousReport;
      if(prev&&t-prev.at<.19&&prev.at+prev.dur>t+.03&&!prev.stopped){
        const param=prev.gain.gain;
        param.cancelScheduledValues(t);
        param.setTargetAtTime(.18,t,.031);
      }
      this._previousReport=h;
    }
    let released=false;
    const release=()=>{
      if(released)return;
      released=true;
      this._voices--;
      if(this._previousReport===h)this._previousReport=null;
      if (h.method) this._scheduled.delete(h);
      try { src.disconnect(); gain.disconnect();for(const node of cleanupNodes)node.disconnect(); } catch (_) {}
    };
    src.onended=release;
    if (o.schedule) this._scheduled.add(h);
    return h;
  }

  // 单个入口：采样优先；只有显式传入 synthFn 的音效才允许合成兜底。
  // 切枪、换弹、拉栓与近战动作不传 synthFn，素材缺失时保持静音。
  _playMapped(method, o, synthFn) {
    o = o || {};
    const priority = method === "kill" || method === "hurt";
    const voiceLimit = this.maxVoices + (priority ? KILL_VOICE_RESERVE : 0);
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
      if (h.at>this.ctx.currentTime && ['flyby','enemyReport','bolt','reload','streak','playerVoice','brass','body','foot','sling','contact','award','prop','card'].includes(h.method)) h.cancelPending();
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
  cancelStreak() {
    this.cancelScheduled("streak", .032);
  }
  _makeSpeechSpace(voice) {
    if (!this.reports) return;
    const gain = this.reports.gain, now = this.ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(voice ? .73 : 1, now, voice ? .016 : .045);
    if (voice) gain.setTargetAtTime(1, voice.at + voice.dur - .12, .065);
  }
  cancelCombatVoices() {
    this.cancelStreak();
    this.cancelScheduled('playerVoice', .035);
    this._makeSpeechSpace(null);
    this._painAfter = this._strikeAfter = -Infinity;
  }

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

  setField(map,solids) {
    this.setAmbience(false);
    this._ambience=null;
    this._mapSource=map.source;
    this._reflectProbe=this._previousReport=null;
    this._bedAfter=-Infinity;

    this._field=fieldAcoustics(map,solids);
    this._room=0;
    this._probeAt=this._lastBrass=this._lastRicochet=-Infinity;
    this._stepRight=false;
  }

  setAmbience(active){
    const on=!!(active && this.ready() && !this.muted && this._mapSource);
    if(on===this._ambienceOn)return;
    this._ambienceOn=on;
    if(!on){this._ambience?.close();return}
    this._ambience??=new FieldAmbience(this._mapSource,this.ctx,this.environment);
    if(this._lpos)this._ambience.update(this._lpos,this._room,this._yaw);
  }

  // Duck diffuse beds slightly during close fire, never reduce hostile
  // footsteps, flybys or damage. Coalesce automatic fire on the audio clock.
  _clearForeground(){
    if(!this._ambienceOn||!this.environment||this.muted)return;
    const t=this.ctx.currentTime;
    if(t<this._bedAfter)return;
    this._bedAfter=t+.105;
    const gain=this.environment.gain;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(.67,t,.019);
    gain.setTargetAtTime(1,t+.20,.195);
  }

  // 每帧同步一次听者位姿（位置 + 朝向），PannerNode 便自动给出左右与远近
  updateListener(pos, yaw) {
    if (!this.ctx) return;
    this._yaw=yaw;
    this._lpos = { x: pos.x, y: pos.y, z: pos.z };
    if(this._field && this.ctx.currentTime>=this._probeAt){
      this._probeAt=this.ctx.currentTime+.12;
      this._room=this._field.room(pos);
      if(this._ambienceOn)this._ambience.update(pos,this._room,yaw);
      const now=this.ctx.currentTime;
      const depth=this._mapSource==='ruins'?Math.max(0,Math.min(1,(-pos.y-2)/5)):0;
      const urban=this._mapSource==='quarter',canal=this._mapSource==='canal';
      // Short, bright reflections in narrow lanes. A darker, longer tail
      // below ground. Avoid retuning delay time as the listener moves.
      this.wet.gain.setTargetAtTime((urban?.135:canal?.12:.093)+.275*this._room,now,.087);
      this.roomCut.frequency.setTargetAtTime((urban?7350:canal?6450:5850)-1450*this._room-1070*depth,now,.11);
      this.gallery.gain.setTargetAtTime(.155*depth*depth,now,.13);
    }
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
    if(this.muted)this.setAmbience(false);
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
  shoot(kind, id, skin, rank=1, surface='stone', feet) {
    if (!this.ready()) return;
    this._clearForeground();
    const profile = weaponShotProfile(kind,id,skin);
    const forged=isForged(id,skin,rank);
    // Retain the room response and variation of the mechanism beneath the
    // exclusive close report. Use the existing voice budget during bursts.
    if(forged&&id==='ak'&&!this.muted){
      profile.options.vol=.35;
      this._playMapped('dragon-report',{id:'ravine',report:true,localReport:true,vol:.89,rateJitter:.018,volJitter:.018});
    }else if(forged&&!this.muted){
      profile.options.vol=.32;
      this._playMapped('thunderclap',{id:'tempest',report:true,localReport:true,vol:.86,
        rate:.965,rateJitter:.023,volJitter:.022,window:.63});
    }
    profile.options.localReport=true;
    const ear=this._lpos;
    if(feet && ear && this._field && Number.isFinite(this._yaw) && !this.muted && this._voices<28){
      const probe=this._reflectProbe,t=this.ctx.currentTime;
      if(!probe||t-probe.time>.24||Math.hypot(ear.x-probe.x,ear.y-probe.y,ear.z-probe.z)>.6){
        this._reflectProbe={...ear,time:t,hits:this._field.reflections(ear)};
      }
      profile.options.reflections=this._reflectProbe.hits;
    }
    this._playMapped("shoot", profile.options,
      profile.syntheticFallback ? () => this._shootSynth(kind) : undefined);
    if(isZeus(id,skin,rank)&&!this.muted){
      this._playMapped('discharge',{id:'zeus_arc',quiet:true,report:true,vol:forged?.55:.91,wet:.065,volJitter:.045,rateJitter:.055});
    }
    const spec = cfSpec(id);
    if (spec?.fireEvents.length) this.cfEvents(id, spec.fireEvents, 'bolt');
    if (profile.crack > 0) this._crackLayer(profile.crack);
    // Let the last few cases come to rest after a burst. Preserve voice
    // capacity for the next shot, reload or near miss.
    const now=this.ctx.currentTime;
    if(surface==='water'||now-(this._lastBrass??-Infinity)<.125 || this._voices>=this.maxVoices-14)return;
    this._lastBrass=now;
    // The case stays where it landed as the player turns away. Shorten
    // the outward throw beside a wall. Crouching reduces the flight time.
    const offset=.76+Math.random()*.54,yaw=this._yaw||0;
    const at=feet&&ear?{x:feet.x+Math.cos(yaw)*offset,y:feet.y+.045,z:feet.z-Math.sin(yaw)*offset}
      :{pan:.49};
    if(at.x!=null && this._field?.blocked(ear,at.x,at.y,at.z,this._dist3(at.x,at.y,at.z))){
      at.x=feet.x+.22*Math.cos(yaw);at.z=feet.z-.22*Math.sin(yaw);
    }
    const height=feet&&ear?Math.min(2,Math.max(.45,ear.y-feet.y-.31)):1.25;
    this._playMapped('brass', {
      ...at,id:'brass',schedule:'brass',delay:Math.sqrt(2*height/9.81)+Math.random()*.046,
      foot:true,vol:(profile.key==='barrett'?.245:.193)*(surface==='grit'?.22:surface==='wood'?.57:1),
      lowpass:surface==='grit'?1950:surface==='wood'?5800:0,wet:.25,rateJitter:.026,quiet:true,
    });
  }

  // The heavy rifle cycles after the report. Interruptions cancel the bolt lane.
  bolt(id, options={}) {
    if (!this.ready() || id!=='barrett') return;
    const delay = Number.isFinite(options.delay) ? options.delay : .416;
    this._playMapped('bolt', {
      id:'barrett_bolt', delay, vol:.68, wet:0, rate:1, rateJitter:0, volJitter:0, schedule:'bolt',
    });
  }

  // Contacts are animation-relative. Within a sample the time to the
  // contact is absolute, so recompute the offset after scaling the action.
  // Dry clasp excerpt from the inspection recording. Share cancellation
  // with the gesture that operates it, including holster interruption.
  eagleLatch(lane,delay,rate,vol){
    this._sample('aegis',{offset:.011,window:.177/rate,rate,vol,rateJitter:0,volJitter:0,
      wet:.035,schedule:lane,delay:Math.max(0,delay-.016/rate)});
  }
  reload({id, dur,forged=false}={}) {
    if (!this.ready() || !FIELD_TIMING[id]) return;
    const spec = cfSpec(id);
    const duration = dur ?? spec?.reloadDuration ?? (id==='barrett' ? 3.85 : 2.43);
    const delays = reloadCueTimes(id,duration);
    const ids = reloadSamples(id);
    if(forged&&id==='ak'){
      this.dragonClasp('reload',duration*FIELD_TIMING.ak.out,1.19,.53);
      this.dragonClasp('reload',duration*FIELD_TIMING.ak.seat,.87,.75);
    }else if(forged){
      this.eagleLatch('reload',duration*.148,1.26,.46);
      this.eagleLatch('reload',duration*.525,.81,.68);
    }
    const emittedAt = this.ctx.currentTime;
    const hits = ids.map((sample,i) => this._sample(sample,{
      emittedAt, delay:delays[i], vol:[.72,.88,.82,.78][i], wet:id==='ak' ? .12 : 0,
      rate:1, rateJitter:0, volJitter:0, schedule:'reload',
    }));
    this._note('reload',{id,kind:id,events:delays},hits.every(Boolean)?'sample':'missing',delays.at(-1));
  }

  grip(pickup){
    if(!this.ready()||this._voices>=this.maxVoices-10)return;
    this._playMapped('grip',{id:'sling',schedule:'sling',quiet:true,vol:pickup?.38:.31,
      pan:pickup?-.18:.14,rate:pickup?1.09:.93,rateJitter:.025,wet:.08});
  }

  weaponLand(id,x,y,z,surface,remote=false){
    if(!this.ready())return;
    const dist=this._dist3(x,y,z);
    if(dist>21 || remote&&this._voices>=this.maxVoices-12)return;
    const blocked=this._field?.blocked(this._lpos,x,y+.1,z,dist);
    const key=surface==='water'?'step_water':id==='cfv_deagle'?'pistol_land':'rifle_land';
    const soft=surface==='grit',wood=surface==='wood';
    this._playMapped('weaponLand',{id:key,x,y:y+.1,z,quiet:true,foot:true,
      delay:dist/343,schedule:'contact',hrtf:dist<10&&this._voices<24,
      vol:(remote?.45:.72)*(soft?.51:wood?.81:1)*(blocked?.28:1),wet:.53,
      lowpass:blocked?1050:soft?2100:wood?6400:this._absorb(dist),
      rate:id==='barrett'?.91:wood?.96:1,rateJitter:.019,volJitter:.054});
  }

  enemyReload(id,contact,x,y,z){
    if(!this.ready()||this.muted||!FIELD_TIMING[id]||this._voices>=this.maxVoices-10)return;
    const dist=this._dist3(x,y,z);
    if(dist>16)return;
    const blocked=this._field?.blocked(this._lpos,x,y,z,dist);
    const cloth=contact==='stow',seat=contact==='seat';
    const sample=cloth?'sling':reloadSamples(id)[seat?1:0];
    this._playMapped('enemyReload',{id:sample,x,y,z,foot:true,wet:.31,quiet:true,
      delay:dist/343,schedule:'contact',hrtf:dist<10&&this._voices<24,
      vol:(cloth?.21:seat?.5:.42)*(blocked?.23:1)*Math.min(1,(16-dist)/4),
      lowpass:blocked?1040:this._absorb(dist),rateJitter:cloth?.024:0,volJitter:.046});
  }

  empty() {
    if (!this.ready()) return;
    this._playMapped('empty', {
      id:'sw_dryfire', vol:.57, rateJitter:.018, volJitter:.055, wet:.06,
    }, () => this._emptySynth());
  }

  // 命中敌人（奖励标记音 —— 与 impact 的肉体采样同时响，CF 的手感就靠这一声）
  hit(damage=32) {
    if (!this.ready()) return;
    const vol=.68+Math.min(1,damage/50)*.19;
    this._playMapped('hit', {id:'hit_marker',vol,delay:.009,wet:0,rateJitter:.015,volJitter:.025},
      () => this._hitSynth());
  }

  // Use the decoded release, even when the player has muted feedback.
  killCueDuration(count) {
    const chain = count >= 2 && count <= 8;
    const key = chain ? 'cf_streak_' + count : 'kill_confirm';
    const seconds = this._buffers.get(key)?.[0]?.duration;
    return seconds ? Math.round(seconds * 1000) : chain ? 1050 + 70 * (count - 2) : 960;
  }

  // Keep each impact, even when rapid kills replace the resonance below.
  kill(headshot = false, streak = false) {
    if (!this.ready()) return;
    this._playMapped("kill", {
      id: "kill_confirm", kind: headshot ? "head" : streak ? "streak" : "normal",
      vol: streak ? .51 : headshot ? 1.13 : 1.26, delay:.018,
      volJitter: 0, rateJitter: 0, wet: 0,
    }, () => this._killSynth());
  }

  // Keep a tactile first impact even when speech is busy. Coalesce pellets
  // and simultaneous attackers, but allow a lethal impact to break through.
  hurt(damage = 25, lethal = false) {
    if (!this.ready() || !(damage > 0)) return false;
    const now = this.ctx.currentTime;
    if (!lethal && now < this._strikeAfter) return false;
    this._strikeAfter = now + .055;
    const force = Math.min(1, damage / 45);
    const strike = this._playMapped('hurt', {
      id:'hurt', vol:.48 + .27*force, wet:.04, rateJitter:.035, volJitter:.045,
    }, () => this._hurtSynth());
    if (now >= this._painAfter && this._voices < this.maxVoices) {
      const voice = this._sample('pain', {delay:.038, schedule:'playerVoice',
        vol:.36 + .17*force, rateJitter:0, volJitter:.04, wet:.05});
      if (voice) this._painAfter = now + Math.max(.78, voice.dur + .14);
    }
    return strike;
  }

  // 敌人使用与玩家相同的枪型采样/变调/截窗；距离只改变空间听感，
  // gunId 缺省为 AK，兼容原有的三坐标调用。
  enemyShoot(x, y, z, gunId = "ak", gunSkin = null) {
    if (!this.ready()) return;
    const profile = weaponShotProfile(null,gunId,gunSkin);
    const dist = this._dist3(x, y, z);
    const far = dist > 25;
    // Crossfade into a single distant discharge at the same position and
    // arrival time. Reserve capacity for direct shots, cues and nearby passes.
    const emittedAt = this.ctx.currentTime;
    const delay = profile.crack > 0 ? 0 : dist/343;
    const u = Math.max(0, Math.min(1, (dist-20)/26));
    const mix = u*u*(3-2*u);
    const cover=this._field?.cover(this._lpos,x,y,z,dist,.35)??0;
    if(!cover&&dist<9)this._clearForeground();
    const vol=profile.options.vol*(cover?.665-.31*cover:1);
    const lowpass=cover?3100-2240*cover:this._absorb(dist);
    const report = {emittedAt,delay,schedule:'enemyReport',x,y,z,lowpass,hrtf:dist<14&&this._voices<24};
    const layer = mix > .01 && this._voices < this.maxVoices-12 &&
      this._playMapped('distantReport', {
        ...report, id:'distant_report', quiet:true, report:true, wet:0,
        rate:1, rateJitter:0, volJitter:0, vol:vol*.88*mix,
      });
    this._playMapped("enemyShoot", {
      ...profile.options, ...report, kind:far ? 'far' : 'near',
      vol:vol*(1-(layer ? .66 : .28)*mix),
    }, profile.syntheticFallback
      ? () => this._enemyShootSynth(x, y, z, profile.key) : undefined);
    if (profile.crack > 0)
      this._crackLayer(profile.crack, x, y, z, this._absorb(dist));
  }

  headshot(lethal=false) {
    if (!this.ready()) return;
    this._playMapped("headshot", { id: "headshot", vol:lethal ? .58 : .89, delay:lethal ? .021 : .007, wet:.045, rateJitter:.01, volJitter:.018 },
      () => this._headshotSynth());
  }

  headshotKill() {
    if (!this.ready()) return;
    this._playMapped("headshotKill", { id: "headshot_kill", vol:.57, delay:.03, wet:0, rateJitter:0, volJitter:0 },
      () => this._headshotKillSynth());
  }

  // The heel and toe are in one take. Give the local boot a very small
  // alternating pan and leave the full stereo field to opponents.
  footstep(x,y,z,surface='stone',speed=5,landing=0) {
    if(!this.ready())return;
    const local=x==null, dist=local?0:this._dist3(x,y,z);
    if(dist>32 || (!local && dist>13 && this._voices>=this.maxVoices-12))return;
    const cover=local?0:(this._field?.cover(this._lpos,x,y,z,dist,.35)??0);
    const pace=Math.min(1,Math.max(0,speed/6.6));
    const id=surface==='stone'?'step':'step_'+surface;
    const weight=landing ? .8+landing*.84 : .48+.52*pace;
    if(local)this._stepRight=!this._stepRight;
    this._playMapped(local&&landing?'land':'footstep',{
      id,kind:local?'player':'enemy',x,y,z,foot:true,wet:.42,
      delay:dist/343,schedule:'foot',pan:local?(this._stepRight?.085:-.085):undefined,
      lowpass:cover?2410-1620*cover:local?0:this._absorb(dist),
      vol:(local?.49:.91)*weight*(cover?.58-.34*cover:1),volJitter:.072,
      rate:landing?.87:.9+.13*pace,rateJitter:.024,hrtf:!local&&dist<14&&this._voices<24,
    },()=>local&&landing?this._landSynth(landing):this._footstepSynth(x,y,z));
  }

  jump() {
    if (!this.ready()) return;
    this._playMapped('jump',{id:'lift',schedule:'foot',vol:.35,wet:.15,rateJitter:.034},
      ()=>this._jumpSynth());
  }

  land(strength=1,surface='stone') {
    if(strength>.14)this.footstep(undefined,undefined,undefined,surface,0,strength);
  }

  // Trigger only from the map's resolved object event, after its own
  // one-shot/cooldown checks. Share the normal spatial and pause budgets.
  propContact(id,x,y,z,level){
    if(!this.ready()||this.muted||this._voices>=this.maxVoices-8)return false;
    const dist=this._dist3(x,y,z);
    const cover=this._field?.cover(this._lpos,x,y,z,dist,.4)??0;
    return this._playMapped('prop',{
      id,x,y,z,delay:dist/343,schedule:'prop',vol:level*(cover?.64-.32*cover:1),
      lowpass:cover?2800-1770*cover:this._absorb(dist),hrtf:dist<12&&this._voices<24,
      rateJitter:id==='pottery'?.065:.007,volJitter:.045,wet:id==='bell'?.55:.29,
    });
  }

  // 烟雾弹落地后的嘶嘶声
  smokeHiss(x, y, z) {
    if (!this.ready()) return;
    const distance=this._dist3(x,y,z);
    const cover=this._field?.cover(this._lpos,x,y,z,distance)??0;
    this._playMapped('smokeHiss',{id:'cf_grenade_smoke',x,y,z,schedule:'contact',
      delay:x==null?0:distance/343,vol:.74*(1-.63*cover),wet:.24,
      lowpass:cover?1800:this._absorb(distance)},()=>this._smokeHissSynth(x,y,z));
  }

  // 闪光弹：爆响 + 耳鸣 + 听力闷住，一次调完
  flashbang(dur = 5,position) {
    if (!this.ready()) return;
    const dist=position?this._dist3(position.x,position.y,position.z):0;
    const cover=position&&this._field?.cover(this._lpos,position.x,position.y,position.z,dist);
    if(dur>0)this._clearForeground();
    this._playMapped('flashbang',{id:'cf_grenade_flash',x:position?.x,y:position?.y,z:position?.z,vol:cover?.43:.88,lowpass:cover?1350:this._absorb(dist),wet:.57,schedule:'contact',delay:dist/343},()=>this._flashbangSynth(0,position));
    if(dur>0){this.tinnitus(dur,.075);this.muffle(dur*.9);}
  }

  // Incoming rounds use the same material and variant selection as local hits.
  // One contact per actual strike, even if a flyby was suppressed by cover.
  impact(p, kind = "wall", meleeSkin = null, incoming = false) {
    if (!this.ready() || (incoming && this.muted)) return;
    const x = p ? p.x : undefined, y = p ? p.y : 0, z = p ? p.z : undefined;
    let slot = "impact_wall", vol = 0.75;
    if (kind === "flesh") slot = "impact_flesh";
    else if (kind === "knife_flesh") slot = "knife_flesh";
    else if (kind === "knife_wall") slot = "knife_wall";
    else if (kind === 'metal') slot = 'impact_metal';
    else if (kind === 'wood' || kind === 'cloth') slot = 'impact_wood';
    if(kind==='cloth')vol=.36;
    if (kind === "flesh") vol = .74;
    if (kind === "knife_flesh") vol = .9;
    const dist=this._dist3(x,y,z);
    if(incoming && dist>10 && this._voices>=this.maxVoices-10)return;
    // A barrier can be between the ear and the hit even at arm's length.
    const muffled=p && this._field?.blocked(this._lpos,x,y,z,dist,incoming ? .2 : undefined);
    const close=incoming && dist<13 && kind!=='cloth';
    const presence=close ? Math.min(1,(13-dist)/9) : 0;
    vol+=presence*(kind==='wood' ? .26 : .43);
    if(muffled)vol*=close ? .34 : .46;
    this._playMapped("impact", {
      id:slot, kind, x,y,z, vol, incoming:close, hrtf:close && this._voices<30,
      volJitter:close ? .065 : undefined,
      delay:p?dist/343:0, schedule:'contact',
      lowpass:muffled ? 1580 : kind==='cloth' ? 2400 : this._absorb(dist),
      wet:meleeSkin==="dragon" ? 0 : .35+.18*presence,
      rate:close && kind==='wood' ? .92 : 1, rateJitter:meleeSkin==="dragon" ? 0 : .05,
    }, () => this._impactSynth(kind));
    if(!close && !muffled && kind==='metal' && this.ctx.currentTime-(this._lastRicochet??-Infinity)>.36 &&
        this._voices<this.maxVoices-15 && Math.random()<.26){
      this._lastRicochet=this.ctx.currentTime;
      this._playMapped('ricochet',{id:'ricochet',quiet:true,vol:.24,wet:.4,x,y,z,delay:dist/343,schedule:'contact'});
    }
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
    const airCutoff=pass.supersonic?3400+13400*near:2300+8300*near;
    play('whiz',pass,(.058+.58*near)*edge,.008,airCutoff,pass);
    if(played&&d<1.1)this._clearForeground();
    if(snap)play('bullet_crack',snap,(.008+.045*near)*edge,.0015,3900+5100*near);
    if(played)this._lastFlybyAt=now;
    this._lastFlyby={...pass,played};
    this._note('flyby',{id:'whiz'},played?'sample':'missing',0);
    return played>0;
  }
  cancelFlybys(){
    this.cancelScheduled('flyby',.01);
    for(const lane of ['foot','brass','body','sling','contact','prop'])this.cancelScheduled(lane,.015);
    // Only retract unheard gun reports. Never truncate a report already playing.
    for(const h of this._scheduled)if(h.method==='enemyReport'&&h.at>this.ctx.currentTime)h.cancelPending();
    this._lastFlybyAt=-Infinity;
  }
  whiz(x,y,z){
    return this.bulletFlyby({x,y,z,distance:this._dist3(x,y,z),dx:0,dy:0,dz:-1,delay:0,supersonic:true});
  }

  // Body meets the ground partway through the fall, on the victim's floor.
  enemyDeath(x, z, head, floorY=0, lead=.265) {
    if (!this.ready()) return;
    const y=floorY+.2,dist=this._dist3(x,y,z);
    const blocked=this._field?.blocked(this._lpos,x,y,z,dist);
    this._playMapped("enemyDeath", {
      id: "bodyfall", kind: head ? "head" : "body", schedule:'body',
      // Contact-driven falls start just before the recorded impact.
      offset:lead===0 ? .112 : 0, x,y,z, delay:lead+dist/343, lowpass:blocked?1280:this._absorb(dist),
      vol:blocked?.33:.86, wet:.43, rateJitter:.035,
    }, () => this._bodyfallSynth(x, y, z));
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

  throwGrenade(kind = 'frag') {
    if (!this.ready()) return false;
    return this._playMapped('throwGrenade', {id:'grenade_release', kind,
      vol:.64, wet:.07, rateJitter:.035, volJitter:.05}, () => this._throwGrenadeSynth());
  }

  // Only frag grenades have a spoken warning.
  fireInTheHole() {
    if (!this.ready()) return false;
    this.cancelScheduled('playerVoice', .035);
    const opts = {id:'fireinthehole', kind:'nade', schedule:'playerVoice',
      vol:.69, volJitter:0, rate:1, rateJitter:0, wet:.07};
    const h = this._sample(opts.id, opts);
    if (h) {
      this._painAfter = h.at + h.dur;
      this._makeSpeechSpace(h);
    }
    this._note('fireInTheHole', opts, h ? 'sample' : 'missing', h ? h.dur : 0);
    return !!h;
  }

  grenadePin() {
    if(!this.ready())return;
    this._playMapped('grenadePin',{id:'cf_grenade_pin',vol:.7,wet:0},()=>this._throwGrenadeSynth());
  }

  grenadeBounce(p,speed) {
    if (!this.ready() || !(speed > 1.2)) return false;
    const energy = Math.min(1, speed/12);
    const dist=this._dist3(p.x,p.y,p.z);
    const blocked=this._field?.blocked(this._lpos,p.x,p.y,p.z,dist);
    return this._playMapped('grenadeBounce', {id:'grenade_bounce', x:p.x, y:p.y, z:p.z,
      delay:dist/343, schedule:'contact',vol:(.13+.62*energy)*(blocked?.5:1), rate:1.08-.13*energy, rateJitter:.04, volJitter:.06,
      lowpass:blocked?1280:3600+6500*energy, wet:.32});
  }

  explosion(position) {
    if (!this.ready()) return;
    const distance = position ? this._dist3(position.x,position.y,position.z) : 0;
    const blocked=position&&this._field?.blocked(this._lpos,position.x,position.y,position.z,distance);
    if(!blocked&&distance<18)this._clearForeground();
    this._playMapped("explosion", { id: "cf_grenade_explode", x:position?.x,y:position?.y,z:position?.z,
      delay:distance/343,schedule:'contact',vol:blocked?.64:.94,report:true,wet:0,
      rateJitter:.012,volJitter:.035,lowpass:blocked?1430:this._absorb(distance) },
      () => this._explosionSynth());
  }

  _detail(method, slot, window, options) {
    return this._playMapped(method, {
      id:'details',offset:.8*slot+.072,window,rateJitter:0,volJitter:.035,...options
    });
  }

  skill(kind, position = null) {
    if (!this.ready() || this.muted || !Object.hasOwn(SKILL_DETAIL,kind)) return false;
    const [slot,duration,level]=SKILL_DETAIL[kind];
    const {x,y,z}=position??{};
    const dist=position?this._dist3(x,y,z):0;
    const cover=position?this._field?.cover(this._lpos,x,y,z,dist)??0:0;
    return this._detail('skill',slot,duration,{
      kind,x,y,z,schedule:'contact',delay:dist/343,vol:level*(1-.64*cover),
      hrtf:dist<10&&this._voices<24,lowpass:cover?2600-1440*cover:this._absorb(dist),wet:.32,
    });
  }

  skinCue(skin,event,delay=0) {
    if(!this.ready()||this.muted||this._voices>=this.maxVoices-12)return false;
    const i=FINISH_DETAIL.indexOf(skin);
    if(i<0&&event==='wake')return this._playMapped('wake',{
      id:'ui_switch',vol:.37,rate:.91,wet:.10,quiet:true,
    });
    const upgrade=event==='upgrade',shot=event==='shot';
    if(i<0&&!upgrade)return false;
    if(event==='kill'){
      const now=this.ctx.currentTime;
      if(now-(this._lastFinishAt??-Infinity)<.072)return false;
      this._lastFinishAt=now;
      return this._detail('finish',14+i,.45,{
        kind:event,schedule:'award',vol:.35,delay:.034,wet:.24,rate:.88,quiet:true,
      });
    }
    const slot=upgrade?19:(shot?9:14)+i;
    return this._detail('finish',slot,upgrade?.62:shot?.19:.46,{
      kind:event,schedule:event==='draw'?'deploy':'contact',delay,
      vol:upgrade?.48:shot?.215:.34,wet:shot?.05:.19,quiet:true,
    });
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
  // 连杀金属余响
  // ==========================================================================

  // Only replace the previous tail. Never duck gunfire or interrupt a frag warning.
  streak(n) {
    if (!this.ready() || !Number.isFinite(n) || n < 2) return false;
    if (n > 8) return false;
    // Let the previous ring crossfade across the new attack. Pending
    // cues in a simultaneous multi-kill still yield to the highest tier.
    this.cancelScheduled("streak", .105);
    const tier = Math.floor(n);
    const id = "cf_streak_" + tier;
    const opts = {
      id, kind: "streak", vol: 1.14 + .008*(tier-2), volJitter: 0,
      rate: 1, rateJitter: 0, wet: 0,
      delay: .018, schedule: "streak",
    };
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

  holster(type,duration=0) {
    if(duration>0&&this.ready()){
      this._playMapped('holster',{id:'sling',kind:type,schedule:'sling',vol:.28,
        rateJitter:.033,volJitter:.05,wet:.14,pan:.14});
      return;
    }
    if (this.ready()) this._note("holster", {kind:type || null}, "silent", 0);
  }

  deploy(type, options={}) {
    if (!this.ready()) return;
    const id = options.weaponId;
    if (id==='knife') {
      const at = options.axeSelectAt;
      if(options.drawTheme&&!(options.forged&&id==='ak'))this.skinCue(options.drawTheme,'draw',Math.max(0,(at||0)-.10));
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
    if(options.forged&&id==='ak'){
      for(let i=0;i<4;i++)this.dragonClasp('deploy',duration*(.34+i*.088),1.34-i*.12,.28);
    }else if(options.forged){
      this.eagleLatch('deploy',duration*.59,.91,.61);
      this.eagleLatch('deploy',duration*.73,1.39,.41);
    }
    const explicit = id==='ak' ? options.akSelectAt : id==='barrett' ? options.selectBoltAt : undefined;
    const delay = Number.isFinite(explicit) ? explicit : duration*cue.select;
    const sample = spec ? cfSample(spec,spec.selectEvents[0].audio)
      : id==='ak' ? 'cf_ak_bolt' : 'barrett_bolt';
    if(options.drawTheme&&!(options.forged&&id==='ak'))this.skinCue(options.drawTheme,'draw',Math.max(0,delay-.10));
    this._playMapped('deploy',{
      id:sample, delay, kind:type || null, vol:.8, volJitter:0, rate:1, rateJitter:0,
      wet:id==='ak' ? .2 : 0, schedule:'deploy',
    });
  }

  dragonClasp(schedule,at,rate,vol){
    if(!this.ready()||this.muted)return;
    this._sample('scales',{schedule,delay:Math.max(0,at-.012/rate),vol,rate,rateJitter:0,volJitter:0,wet:.04});
  }
  dragonInspection(){
    if(!this.ready()||this.muted)return;
    this.cancelScheduled('inspection',.025);
    this.dragonClasp('inspection',.21,.94,.57);
    this._sample('dragon',{schedule:'inspection',delay:.32,rate:1.31,vol:.26,rateJitter:0,volJitter:0});
    this.dragonClasp('inspection',1.16,1.23,.38);
  }

  eagleInspection(){
    if(!this.ready()||this.muted)return;
    this.cancelScheduled('inspection',.025);
    this._playMapped('inspect',{id:'aegis',vol:.69,rate:1,volJitter:0,rateJitter:0,wet:.035,schedule:'inspection'});
  }

  // Each action has two distinct takes in guarded 250 ms slots. Abort
  // the previous movement if the next detent is reached during its tail.
  _optic(weapon,stage) {
    if (!this.ready() || this.muted) return;
    this.cancelScheduled('optic',.012);
    const heavy=weapon==='barrett', turn=stage===2;
    const pair=this._opticTakes??=[1,1,1];
    pair[stage]^=1;
    const take=pair[stage];
    const rate=heavy?1:1.035;
    this._playMapped(stage?'scopeIn':'scopeOut',{
      id:stage?'sw_scope_in':'sw_scope_out', kind:stage?weapon+':'+stage:weapon,
      offset:(take+(turn?2:0))*.25, window:(turn?.19:.235)/rate,
      vol:turn?.72:stage?.81:.61,rate,volJitter:.025,rateJitter:0,
      wet:.035,schedule:'optic',
    },()=>stage?this._scopeInSynth(weapon,stage):this._scopeOutSynth());
  }

  scopeIn(weaponId = "awm", stage = 1) {
    this._optic(weaponId,stage===2?2:1);
  }
  scopeOut(weaponId = "awm") {
    this._optic(weaponId,0);
  }

  // ==========================================================================
  // 合成回退 / 合成实现（下划线前缀 = 私有，绝不与上面的公开方法重名）
  // ==========================================================================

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
  _bodyfallSynth(x, y, z) {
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
    this.out3d(g, x, y, z, 0.3);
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
    this.out3d(og, x, y, z, 0.3);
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
      ambience:this._ambience?.state()??null,
      acoustics:{room:this._room??0,returnLevel:this.wet?.gain.value??0,
        cut:this.roomCut?.frequency.value??0,late:this.gallery?.gain.value??0,
        bed:this.environment?.gain.value??1},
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
