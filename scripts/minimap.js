// North-up tactical map. Cache the connected walkable layer on an offscreen canvas.
const MM_RANGE = 48;
const MM_FOV_HALF = (50 * Math.PI) / 180;
const MM_COMBAT_HOLD = 1.5;
const MM_VIS_HZ = 10;
const MM_PAD = 7;

const MM_COLOR = {
  player: "#4ade80",
  playerEdge: "rgba(8, 12, 16, 0.85)",
  enemy: "#ef4444",
  enemyCombat: "#fca5a5",
  enemyEdge: "rgba(8, 12, 16, 0.85)",
};

// Clip the sight segment against all three axes, including raised floors.
function segHitsBox(x0, z0, dx, dz, c, y0, y1) {
  let tmin = 0, tmax = 1;
  const dy=y1-y0, bottom=c.y0??-Infinity, top=c.h??Infinity;
  if(Math.abs(dy)<1e-9){
    if(y0<bottom||y0>top)return false;
  }else{
    const a=(bottom-y0)/dy,b=(top-y0)/dy;
    tmin=Math.max(tmin,Math.min(a,b));tmax=Math.min(tmax,Math.max(a,b));
    if(tmin>tmax)return false;
  }
  if (Math.abs(dx) < 1e-9) {
    if (x0 < c.x - c.hx || x0 > c.x + c.hx) return false;
  } else {
    let t1 = (c.x - c.hx - x0) / dx, t2 = (c.x + c.hx - x0) / dx;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return false;
  }
  if (Math.abs(dz) < 1e-9) {
    if (z0 < c.z - c.hz || z0 > c.z + c.hz) return false;
  } else {
    let t1 = (c.z - c.hz - z0) / dz, t2 = (c.z + c.hz - z0) / dz;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return false;
  }
  return true;
}

function losBlocked(x0, z0, x1, z1, cs, y0=1.62, y1=1.5) {
  if (!cs || !cs.length) return false;
  const dx = x1 - x0, dz = z1 - z0;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i];
    if(!segHitsBox(x0,z0,dx,dz,c,y0,y1))continue;
    if(c.planes) {
      let enter=0,exit=1,miss=false;
      for(const [nx,ny,nz,d] of c.planes) {
        const a=nx*x0+ny*y0+nz*z0-d,b=nx*x1+ny*y1+nz*z1-d;
        if(a>0&&b>0){miss=true;break;}
        if(a<=0&&b<=0)continue;
        const t=a/(a-b);
        if(a>b)enter=Math.max(enter,t);else exit=Math.min(exit,t);
      }
      if(!miss&&enter<=exit)return true;
      continue;
    }
    return true;
  }
  return false;
}

// 单个敌人是否显形。返回 `"fov" | "combat" | null`（null = 不显示）。
// **顺序即语义**：距离是绝对闸门，然后「看得见」（锥 + 视线 + 烟）优先，
// 最后才是「打起来了所以暴露」—— 这样 `reason` 给出的是**为什么**显示，
// 而不是「只要在交火就一律报 combat」。
export function mmVisible(e, view) {
  if (!e) return null;
  const dx = e.x - view.px, dz = e.z - view.pz;
  const dist = Math.hypot(dx, dz);
  if (dist > MM_RANGE) return null;

  const fx = -Math.sin(view.yaw), fz = -Math.cos(view.yaw); // 玩家前向（与 main.js 同源）
  const inv = dist > 1e-6 ? 1 / dist : 0;
  const dot = (dx * fx + dz * fz) * inv;
  if (dot >= Math.cos(MM_FOV_HALF)) {
    if (!losBlocked(view.px, view.pz, e.x, e.z, view.colliders,(view.py??0)+1.62,(e.y??0)+1.5)) {
      const sb = view.smokeBlocks;
      const smoked = sb ? sb(view.px, (view.py??0)+1.62, view.pz, e.x, (e.y??0)+1.5, e.z) : false;
      if (!smoked) return "fov";
    }
  }
  const t = view.time !== undefined ? view.time : 0;
  if (e.combatAt !== undefined && Number.isFinite(e.combatAt) && t - e.combatAt <= MM_COMBAT_HOLD) {
    return "combat";
  }
  return null;
}

export class Minimap {
  constructor(canvas, opts = {}) {
    this._canvas = canvas || null;
    this._ok = !!(canvas && typeof canvas.getContext === "function");
    this._ctx = this._ok ? canvas.getContext("2d") : null;
    if (!this._ctx) this._ok = false;
    this._opts = { pad: MM_PAD, ...opts };
    this._layout = [];
    this._bounds = null;
    this._base = null;      // 离屏底图
    this._sourceOverview = null;
    this._sourceImage = null;
    this._w = 0; this._h = 0; this._dpr = 1;
    this._visT = 0;         // 可见性节流计时
    this._vis = [];         // 与 view.enemies 同序的可见性缓存
    this._player = null;
    this._enemies = [];
    this._stat = { items: 0, baked: 0, frames: 0, drawn: 0, visible: 0 };
  }

  // ---- 尺寸 ------------------------------------------------------------------
  // 尺寸的**唯一权威是 CSS**（`--mm-w/--mm-h` 在 styles/game.css 里，窄屏有一条媒体查询）。
  // 每帧调一次、只在与上一帧不同时才重设 backing store 并重烘底图 —— 窗口缩放、
  // 进出一级窄屏断点、dpr 变化（拖到外接屏）全都自动跟上，不需要外部挂 resize 监听。
  // **`#hud` 在菜单里是隐藏的**，那时 `clientWidth` 为 0 → 直接跳过（保留上一次的底图），
  // 不烘一张 0×0 的图。
  _sync() {
    if (!this._ok) return false;
    const c = this._canvas;
    const cw = c.clientWidth | 0, ch = c.clientHeight | 0;
    if (cw <= 0 || ch <= 0) return false;
    const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    if (cw === this._w && ch === this._h && dpr === this._dpr && this._base) return true;
    this._w = cw; this._h = ch; this._dpr = dpr;
    c.width = Math.round(cw * dpr);
    c.height = Math.round(ch * dpr);
    this._bake();
    return !!this._base;
  }

  // 测试/显式控制用；平时靠 `_sync()` 自己跟。
  resize(cssW, cssH, dpr) {
    if (!this._ok || cssW <= 0 || cssH <= 0) return;
    this._w = cssW;
    this._h = cssH;
    this._dpr = dpr || Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    this._canvas.width = Math.round(cssW * this._dpr);
    this._canvas.height = Math.round(cssH * this._dpr);
    this._canvas.style.width = cssW + "px";
    this._canvas.style.height = cssH + "px";
    this._bake();
  }

  // ---- 布局与底图 -------------------------------------------------------------
  setLayout(topdown, bounds, navigation, sites, mapId) {
    this._roadsData=this._roads(navigation);
    this._sites=sites||[];
    this._hasVault=mapId==='ruins';
    this._underground=false;
    this._cell=navigation?.step||.55;
    this._visT=0;this._vis=[];this._squad=null;
    this._label=this._canvas?.parentNode?.querySelector?.('#mmStatus');
    if(this._label)this._label.hidden=true;
    this._layout = Array.isArray(topdown) ? topdown : [];
    this._bounds = bounds && Number.isFinite(bounds.hw) && Number.isFinite(bounds.hl)
      ? { hw: bounds.hw, hl: bounds.hl } : null;
    this._stat.items = this._roadsData.length || this._layout.length;
    this._base = null;
    this._bake();
  }

  // Source overview support is opt-in per map.  The image is drawn once into
  // the offscreen base; live markers still use the same cheap 2D pass.
  setSourceOverview(config) {
    this._sourceOverview = config ? { ...config } : null;
    this._sourceImage = null;
    this._base = null;
    if (!config?.url || typeof Image === "undefined") { this._bake(); return; }
    const image = new Image();
    image.decoding = "async";
    image.onload = () => { this._sourceImage = image; this._base = null; this._bake(); };
    image.onerror = () => { this._sourceImage = null; this._base = null; this._bake(); };
    image.src = config.url;
  }

  // 世界 → CSS 像素。少一维的 `sy` 也要暴露给测试，所以单独给一个。
  // Uniform metres-to-pixels scale; all deck corners fit inside the circular frame.
  // Sharing this transform with _box prevents stretched cover or drifting enemy dots.
  toPx(wx, wz) {
    const overview = this._sourceOverview;
    if (overview && this._sourceImage && this._w > 0) {
      const metres = overview.metresPerSourceUnit || .0254;
      const sourceX = wx / metres;
      const sourceY = -wz / metres;
      const width = overview.width || this._sourceImage.naturalWidth || 1024;
      const height = overview.height || this._sourceImage.naturalHeight || 1024;
      const u = ((sourceX - overview.posX) / overview.scale) / width;
      const v = ((overview.posY - sourceY) / overview.scale) / height;
      return { sx: u * this._w, sy: v * this._h };
    }
    const b = this._bounds;
    if (!b || this._w <= 0) return { sx: 0, sy: 0 };
    const radius = Math.min(this._w, this._h) / 2 - this._opts.pad;
    const scale = radius / Math.max(b.hw,b.hl);
    return { sx: this._w / 2 + wx * scale, sy: this._h / 2 + wz * scale };
  }

  _box(e) {
    const a = this.toPx(e.x - e.hx, e.z - e.hz);
    const b = this.toPx(e.x + e.hx, e.z + e.hz);
    return { x: a.sx, y: a.sy, w: Math.max(1, b.sx - a.sx), h: Math.max(1, b.sy - a.sy) };
  }

  // Flood the largest connected component without changing the active AI goal.
  // Elevated roofs with no walkable connection must not fill the streets below.
  _roads(nav){
    if(!nav?.points?.length)return [];
    const seen=new Uint8Array(nav.points.length);
    let main=[];
    for(let i=0;i<seen.length;i++){
      if(seen[i])continue;
      const q=[i];seen[i]=1;
      for(let j=0;j<q.length;j++)for(const k of nav.edges[q[j]]){
        if(!seen[k]){seen[k]=1;q.push(k)}
      }
      if(q.length>main.length)main=q;
    }
    return main.map(i=>nav.points[i]).sort((a,b)=>a.y-b.y);
  }

  _drawPlan(g,below=false){
    const w=this._w,h=this._h;
    g.strokeStyle='#b7d6e71b';g.lineWidth=.55;
    for(let i=1;i<8;i++){
      g.beginPath();g.moveTo(i*w/8,0);g.lineTo(i*w/8,h);
      g.moveTo(0,i*h/8);g.lineTo(w,i*h/8);g.stroke();
    }
    const pts=this._roadsData;
    const scale=this.toPx(1,0).sx-this.toPx(0,0).sx;
    const span=this._cell*scale;
    // Draw the player radius back onto the path, then trace the edge once.
    const bands=['#385365','#54707c','#698590','#859ca4'];
    const road=new Path2D(),paths=bands.map(()=>new Path2D());
    for(const p of pts){
      // Share the connecting stairs on both plans.
      if(this._hasVault&&(below?p.y>-.55:p.y< -4.2))continue;
      const {sx,sy}=this.toPx(p.x,p.z);
      const size=span+scale*.58;
      road.rect(sx-size/2,sy-size/2,size,size);
      const band=below?(p.y< -14?1:p.y< -9?2:3):(p.y<-.5?0:p.y<.3?1:p.y<2?2:3);
      paths[band].rect(sx-size/2,sy-size/2,size,size);
    }
    g.save();g.lineWidth=1.36;g.strokeStyle='#a6c0c9';g.stroke(road);
    for(let i=0;i<bands.length;i++){g.fillStyle=bands[i];g.fill(paths[i])}
    g.restore();
    for(const e of this._layout){
      if(below||pts.length&&(e.kind!=='crate'||e.hx>1.5&&e.hz>1.5))continue;
      const r=this._box(e);
      g.fillStyle=e.kind==='crate'?'#28383f':'#53636d';
      g.fillRect(r.x,r.y,r.w,r.h);
    }
    if(this._hasVault){
      g.fillStyle='#ddf9ff';g.font='bold 10px system-ui';g.textAlign='center';
      const tags=below?[[-23,-21,'秘库'],[2,24,'地宫']]:[[0,-14,'主殿'],[-18,-10,'石窟'],[20,-13,'藏书楼'],[0,25,'宫门']];
      for(const [x,z,label] of tags){
        const p=this.toPx(x,z);
        g.lineWidth=2.7;g.strokeStyle='#12212b';g.strokeText(label,p.sx,p.sy+3);
        g.fillText(label,p.sx,p.sy+3);
      }
    }
    g.font='bold 9px Arial';g.textAlign='center';g.fillStyle='#bdd9de';g.fillText('N',w*.5,10);
    const line=Math.min(w,h)*.061;
    g.strokeStyle='#d3f4ffb3';g.lineWidth=1.25;
    for(const x of [0,w])for(const y of [0,h]){
      g.beginPath();g.moveTo(x?x-line:line,y);g.lineTo(x,y);g.lineTo(x,y?y-line:line);g.stroke();
    }
    for(const s of this._sites){
      const {sx,sy}=this.toPx(s.x,s.z);
      g.fillStyle='#ffbb4e5e';
      if(s.cells){
        for(const r of s.cells){
          const p=this.toPx(r.x0,r.z0);
          g.fillRect(p.sx,p.sy,(r.x1-r.x0)*scale,(r.z1-r.z0)*scale);
        }
      }else{g.beginPath();g.arc(sx,sy,3*scale,0,Math.PI*2);g.fill()}
      const offset=s.x>0?1:-1;
      const x=Math.max(8,Math.min(w-8,sx+offset*11));
      g.font='900 '+Math.max(11,Math.min(16,w*.082))+'px Arial';
      g.lineWidth=3;g.strokeStyle='#141b20';g.strokeText(s.id,x,sy+3);
      g.fillStyle='#ffda8a';g.fillText(s.id,x,sy+3);
    }
  }

  _team(ctx,squad,time){
    const dot=(p,r,fill,border)=>{
      const {sx,sy}=this.toPx(p.x,p.z);
      ctx.beginPath();ctx.arc(sx,sy,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
      ctx.strokeStyle=border;ctx.lineWidth=1.2;ctx.stroke();
    };
    for(const f of squad.friends)dot(f,3.45,'#53e6ff','#003043');
    const obj=squad.objective;
    for(const f of squad.fallen){
      const {sx,sy}=this.toPx(f.x,f.z);
      // Keep the tips visible when the carrier dies on top of the dropped device.
      const r=obj?.kind==='dropped'&&Math.hypot(f.x-obj.x,f.z-obj.z)<5?7:3.8;
      ctx.beginPath();ctx.moveTo(sx-r,sy-r);ctx.lineTo(sx+r,sy+r);
      ctx.moveTo(sx+r,sy-r);ctx.lineTo(sx-r,sy+r);
      ctx.strokeStyle='#07131b';ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle='#a6f2ff';ctx.lineWidth=2;ctx.stroke();
    }
    if(!obj)return;
    const {sx,sy}=this.toPx(obj.x,obj.z);
    const carried=obj.kind==='carried',armed=obj.kind==='planted';
    const tint=armed?'#ff654b':'#ffd05a';
    ctx.save();ctx.translate(sx,sy);
    if(!carried){
      const t=(time*(armed?1.45:.78))%1;
      ctx.beginPath();ctx.arc(0,0,7+t*7,0,Math.PI*2);
      ctx.lineWidth=2;ctx.globalAlpha=1-t;ctx.strokeStyle=tint;ctx.stroke();ctx.globalAlpha=1;
    }
    ctx.rotate(Math.PI/4);
    const d=carried?5.25:4.8;
    ctx.strokeStyle='#1c1912';ctx.lineWidth=3.7;ctx.strokeRect(-d,-d,d*2,d*2);
    ctx.lineWidth=1.9;ctx.strokeStyle=tint;ctx.strokeRect(-d,-d,d*2,d*2);
    if(!carried){ctx.fillStyle=tint;ctx.fillRect(-2.2,-2.2,4.4,4.4)}
    ctx.restore();
  }

  _bake() {
    this._base = null;
    if (!this._ok || !this._bounds || this._w <= 0 || this._h <= 0) return;
    const cv = document.createElement("canvas");
    cv.width = Math.round(this._w * this._dpr);
    cv.height = Math.round(this._h * this._dpr);
    const g = cv.getContext("2d");
    if (!g) return;
    g.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    if(this._sourceImage)g.drawImage(this._sourceImage,0,0,this._w,this._h);
    else this._drawPlan(g);
    this._vault=null;
    if(this._hasVault){
      const layer=document.createElement('canvas');layer.width=cv.width;layer.height=cv.height;
      const ctx=layer.getContext('2d');
      ctx.setTransform(this._dpr,0,0,this._dpr,0,0);
      this._drawPlan(ctx,true);this._vault=layer;
    }
    this._base = cv;
    this._stat.baked++;
  }

  // ---- 每帧 ------------------------------------------------------------------
  // `view = { px, pz, yaw, time, enemies:[{x,z,combatAt}], colliders, smokeBlocks }`
  update(dt, view) {
    if (!this._ok) return;
    if (!this._sync()) return;
    const v = view || {};
    const ctx = this._ctx;
    this._stat.frames++;
    ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    ctx.clearRect(0, 0, this._w, this._h);
    const below=!!this._vault&&v.py<(this._underground?-1.95:-2.6);
    if(below!==this._underground)this._visT=0;
    this._underground=below;
    ctx.drawImage(below?this._vault:this._base, 0, 0, this._w, this._h);

    const list = Array.isArray(v.enemies) ? v.enemies : [];

    // 可见性节流到 MM_VIS_HZ（**点位每帧刷新、判定不必**）—— 判定要扫几十个 AABB，
    // 而敌人在 10Hz 内最多移动 0.35m，肉眼分不出。
    this._visT -= dt;
    if (this._visT <= 0 || this._vis.length !== list.length) {
      this._visT = 1 / MM_VIS_HZ;
      const vis = new Array(list.length);
      for (let i = 0; i < list.length; i++) vis[i] = mmVisible(list[i], v);
      this._vis = vis;
    }

    let shown = 0;
    this._enemies = [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const otherFloor=this._hasVault&&(below?e.y>-.55:e.y< -4.2);
      const why = otherFloor?null:this._vis[i] || null;
      if (!why) { this._enemies.push({ x: e.x, z: e.z, visible: false, reason: null }); continue; }
      shown++;
      const q = this.toPx(e.x, e.z);
      const rad = why === "combat" ? 3.6 : 3.2;
      ctx.beginPath();
      ctx.arc(q.sx, q.sy, rad, 0, Math.PI * 2);
      ctx.fillStyle = why === "combat" ? MM_COLOR.enemyCombat : MM_COLOR.enemy;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = MM_COLOR.enemyEdge;
      ctx.stroke();
      this._enemies.push({ x: e.x, z: e.z, visible: true, reason: why });
    }
    this._stat.drawn = shown;
    this._stat.visible = shown;

    const squad=this._squad=v.squad;
    if(squad)this._team(ctx,squad,v.time||0);
    const obj=squad?.objective;
    if(this._label){
      const label=!obj?'':obj.kind==='dropped'?'◆　装置掉落':obj.kind==='planted'?obj.site+' 区　已安装':'◇　'+obj.owner+'携带装置';
      if(this._label.textContent!==label){
        this._label.textContent=label;
        this._label.dataset.kind=obj?.kind||'';
      }
      if(this._label.hidden!==!label)this._label.hidden=!label;
    }
    if(v.dead){this._player=null;return}
    // 玩家箭头（最后画，永远在最上层）
    const pp = this.toPx(v.px || 0, v.pz || 0);
    // 画布 +y 朝下（= 世界 +z），所以「世界 yaw 顺时针转」在画布上是**负角**：
    // yaw=0（面朝 -z = 屏幕上方）→ 0；yaw=π/2（面朝 -x = 屏幕左方）→ -π/2。
    const angle = -(v.yaw || 0);
    this._player = { x: v.px || 0, z: v.pz || 0, yaw: v.yaw || 0, angle };
    ctx.save();
    ctx.translate(pp.sx, pp.sy);
    ctx.rotate(angle);
    const cone=ctx.createRadialGradient(0,0,1,0,0,25);
    cone.addColorStop(0,'#daffbdb3');cone.addColorStop(1,'#d6ffb500');
    ctx.fillStyle=cone;ctx.beginPath();ctx.moveTo(0,0);
    ctx.arc(0,0,25,-Math.PI*.74,-Math.PI*.26);ctx.closePath();ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -6.2);      // 箭尖
    ctx.lineTo(4.2, 4.6);
    ctx.lineTo(0, 2.4);       // 尾凹口
    ctx.lineTo(-4.2, 4.6);
    ctx.closePath();
    ctx.fillStyle = MM_COLOR.player;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = MM_COLOR.playerEdge;
    ctx.stroke();
    ctx.restore();
  }

  // 取合成后的像素（测试用：证明底图真的画了东西，而不是「元素在、CSS 盒在、零像素」）。
  // **必须有这一条** —— 与 icons.js 那个骷髅徽记是同一族陷阱：DOM 存在性断言全是假绿。
  sample(wx, wz) {
    if (!this._ok || !this._base) return null;
    const q = this.toPx(wx, wz);
    const x = Math.round(q.sx * this._dpr), y = Math.round(q.sy * this._dpr);
    if (x < 0 || y < 0 || x >= this._canvas.width || y >= this._canvas.height) return null;
    const d = this._ctx.getImageData(x, y, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2], a: d[3] };
  }

  state() {
    return {
      ok: this._ok, underground:!!this._underground,
      squad:this._squad||null,sites:this._sites?.length||0,
      w: this._w, h: this._h, dpr: this._dpr,
      items: this._stat.items,
      baked: this._base ? 1 : 0,
      bakeCount: this._stat.baked,
      frames: this._stat.frames,
      drawn: this._stat.drawn,
      visible: this._stat.visible,
      bounds: this._bounds ? { hw: this._bounds.hw, hl: this._bounds.hl } : null,
      sourceOverview: this._sourceOverview ? {
        loaded: !!this._sourceImage, url: this._sourceOverview.url,
        posX: this._sourceOverview.posX, posY: this._sourceOverview.posY,
        scale: this._sourceOverview.scale,
      } : null,
    };
  }

  playerState() { return this._player; }
  enemyStates() { return this._enemies.slice(); }
}
