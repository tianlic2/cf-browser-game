// Local radar. World geometry is baked north-up. The plan and markers
// share the same camera rotation, centre and scale in metres.
export const MM_RANGE=18;
const TAU=Math.PI*2;
const MM_FOV_HALF = (50 * Math.PI) / 180;
const MM_COMBAT_HOLD = 1.5;
const MM_VIS_HZ = 10;
function disk(g,x,y,r,fill,edge,width=1){
  g.beginPath();g.arc(x,y,r,0,TAU);
  if(fill){g.fillStyle=fill;g.fill()}
  if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke()}
}

export function radarFrame(x,z,yaw,w,h){
  const r=Math.min(w,h)*.455,scale=r/MM_RANGE;
  return {x,z,yaw,r,scale,cx:w/2,cy:h/2,c:Math.cos(yaw)*scale,s:Math.sin(yaw)*scale};
}

export function radarPoint(f,x,z){
  const dx=x-f.x,dz=z-f.z;
  return {sx:f.cx+dx*f.c-dz*f.s,sy:f.cy+dx*f.s+dz*f.c};
}

// The shallow water is on the upper route. Share the sill of the stairs
// across the two plans, with hysteresis to avoid flashing on a single step.
export function lowerLevel(below,x,y,z){
  if(y < -4.2)return true;
  if(x < -13.9 && z < -6.9 && z > -19)return false;
  return y < (below ? -2.58 : -2.96);
}

function placeName(ruins,below,x,z){
  if(!ruins)return z>28?'南街':z< -28?'北街':x< -15?'西区':x>15?'东区':'中路';
  if(below)return z< -9?'地宫回廊':x< -16?'秘库':'地下大殿';
  if(z>20)return '宫门';
  if(z< -26)return '后院';
  if(z< -6)return x< -12?'石窟':x>12?'藏书楼':'主殿';
  return x< -12?'钟楼':x>12?'东廊':'前庭';
}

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
  constructor(canvas) {
    this._canvas = canvas || null;
    this._ok = !!(canvas && typeof canvas.getContext === "function");
    this._ctx = this._ok ? canvas.getContext("2d") : null;
    if (!this._ctx) this._ok = false;
    this._frame = null;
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
    const scale=this._canvas?.parentNode?.querySelector?.('#mmCaption b');
    if(scale)scale.textContent=MM_RANGE+' m';
    this._roadsData=this._roads(navigation);
    this._sites=sites||[];
    this._frame=null;
    this._caption=this._canvas?.parentNode?.querySelector?.('#mmPlace');
    this._area='';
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
    if (!config?.url || typeof Image === "undefined") return;
    const image = new Image();
    image.decoding = "async";
    const request=this._sourceOverview;
    image.onload = () => { if(request!==this._sourceOverview)return; this._sourceImage = image; this._base = null; this._bake(); };
    image.onerror = () => { if(request!==this._sourceOverview)return; this._sourceImage = null; this._base = null; this._bake(); };
    image.src = config.url;
  }

  toPx(wx,wz){
    return this._frame ? radarPoint(this._frame,wx,wz) : {sx:0,sy:0};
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

  _drawPlan(below){
    const cv=document.createElement('canvas'),k=this._texels;
    const {hw,hl}=this._bounds;
    cv.width=Math.ceil(hw*2*k);cv.height=Math.ceil(hl*2*k);
    const g=cv.getContext('2d');
    g.setTransform(k,0,0,k,cv.width/2,cv.height/2);
    if(this._sourceImage){
      const o=this._sourceOverview,units=o.metresPerSourceUnit||.0254;
      g.drawImage(this._sourceImage,o.posX*units,-o.posY*units,
        (o.width||this._sourceImage.width)*o.scale*units,(o.height||this._sourceImage.height)*o.scale*units);
      return cv;
    }
    const bands=['#354850','#51636a','#66777a','#87908d'];
    const paths=bands.map(()=>new Path2D()),size=this._cell+.42;
    for(const p of this._roadsData){
      if(this._hasVault && (below?p.y> -2.3:p.y< -4.2))continue;
      const band=below?(p.y< -14?1:p.y< -9?2:3):(p.y<-.5?0:p.y<.3?1:p.y<2?2:3);
      const shape=paths[band];
      if(!this._hasVault && shape.roundRect)shape.roundRect(p.x-size/2,p.z-size/2,size,size,.37);
      else shape.rect(p.x-size/2,p.z-size/2,size,size);
    }
    g.lineJoin='round';
    for(const path of paths){
      g.strokeStyle='#c0d0cb';g.lineWidth=.39;g.stroke(path);
    }
    for(let i=0;i<paths.length;i++){g.fillStyle=bands[i];g.fill(paths[i])}
    g.save();g.globalCompositeOperation='source-atop';
    g.beginPath();
    for(let u=-Math.ceil(Math.max(hw,hl)/5)*5;u<=Math.max(hw,hl);u+=5){
      g.moveTo(u,-hl);g.lineTo(u,hl);g.moveTo(-hw,u);g.lineTo(hw,u);
    }
    g.lineWidth=.12;g.strokeStyle='#d8e9eb30';g.stroke();g.restore();
    if(!below)for(const b of this._layout){
      if(this._roadsData.length && (b.y0>1.1||b.kind!=='crate'||b.hx>1.5&&b.hz>1.5))continue;
      g.fillStyle='#25323a';g.strokeStyle='#b4c3bd';g.lineWidth=.13;
      if(b.rings){
        const cover=new Path2D();
        for(const ring of b.rings){
          cover.moveTo(...ring[0]);
          for(let j=1;j<ring.length;j++)cover.lineTo(...ring[j]);
          cover.closePath();
        }
        g.fill(cover,'evenodd');g.stroke(cover);
        continue;
      }
      g.fillRect(b.x-b.hx,b.z-b.hz,b.hx*2,b.hz*2);
      g.strokeRect(b.x-b.hx,b.z-b.hz,b.hx*2,b.hz*2);
    }
    // Only the actual objective footprints, with no floating A/B text.
    for(const site of this._sites){
      const zone=new Path2D();
      for(const b of site.cells||[])zone.rect(b.x0,b.z0,b.x1-b.x0,b.z1-b.z0);
      g.fillStyle='#eba43772';g.fill(zone);
    }
    return cv;
  }

  _plan(ctx,f,layer){
    ctx.save();ctx.translate(f.cx,f.cy);
    disk(ctx,0,0,f.r,'#0e1922ec');ctx.clip();
    ctx.save();ctx.rotate(f.yaw);
    const k=f.scale/this._texels;
    ctx.drawImage(layer,-layer.width*k/2-f.x*f.scale,-layer.height*k/2-f.z*f.scale,layer.width*k,layer.height*k);
    ctx.restore();
    ctx.fillStyle=this._shade;ctx.fillRect(-f.r,-f.r,2*f.r,2*f.r);
    ctx.setLineDash([2,4]);disk(ctx,0,0,f.r/2,null,'#e6f7f967',.95);ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,f.r*.94,-2.34,-.80);ctx.closePath();
    ctx.fillStyle=this._cone;ctx.fill();
    ctx.restore();
    ctx.save();ctx.translate(f.cx,f.cy);
    disk(ctx,0,0,f.r+.4,null,'#c9d8d8ac',1.2);
    disk(ctx,0,0,f.r*.962,null,'#09121890',.9);
    ctx.save();ctx.rotate(f.yaw);
    ctx.beginPath();
    for(let i=1;i<48;i++){
      const phi=i*TAU/48,x=Math.sin(phi),y=-Math.cos(phi);
      ctx.moveTo(x*f.r,y*f.r);const d=i%12===0?6:i%3===0?3.4:1.6;
      ctx.lineTo(x*(f.r-d),y*(f.r-d));
    }
    ctx.strokeStyle='#deebedef';ctx.lineWidth=.95;ctx.stroke();ctx.restore();
    const nr=Math.min(8,f.r*.117),nx=Math.sin(f.yaw)*f.r*.982,ny=-Math.cos(f.yaw)*f.r*.982;
    disk(ctx,nx,ny,nr,'#0e1a22','#c6d4c8',.88);
    ctx.font='bold '+(nr*1.42)+'px Arial';ctx.fillStyle='#fff2bc';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('N',nx,ny+.4);
    ctx.restore();
  }

  // Only squad and device positions may produce a bearing.
  _bearing(ctx,p,color){
    const f=this._frame,{sx,sy}=this.toPx(p.x,p.z);
    const dx=sx-f.cx,dy=sy-f.cy,dist=Math.hypot(dx,dy);
    if(dist<f.r-9)return false;
    ctx.save();ctx.translate(f.cx,f.cy);ctx.rotate(Math.atan2(dy,dx));ctx.translate(f.r-10,0);
    ctx.beginPath();ctx.moveTo(3,0);ctx.lineTo(-3,-3.5);ctx.lineTo(-3,3.5);
    ctx.closePath();ctx.strokeStyle='#0a161c';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle=color;ctx.fill();ctx.restore();return true;
  }

  _team(ctx,squad,time){
    const dot=(p,r,fill,border)=>{
      const {sx,sy}=this.toPx(p.x,p.z);
      ctx.beginPath();ctx.arc(sx,sy,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
      ctx.strokeStyle=border;ctx.lineWidth=1.2;ctx.stroke();
    };
    for(const f of squad.friends)if(!this._bearing(ctx,f,'#75eeff'))dot(f,3.45,'#75eeff','#003043');
    const obj=squad.objective;
    for(const f of squad.fallen){
      if(Math.hypot(f.x-this._frame.x,f.z-this._frame.z)>MM_RANGE-1)continue;
      const {sx,sy}=this.toPx(f.x,f.z);
      // Keep the tips visible when the carrier dies on top of the dropped device.
      const r=obj?.kind==='dropped'&&Math.hypot(f.x-obj.x,f.z-obj.z)<5?7:3.8;
      ctx.beginPath();ctx.moveTo(sx-r,sy-r);ctx.lineTo(sx+r,sy+r);
      ctx.moveTo(sx+r,sy-r);ctx.lineTo(sx-r,sy+r);
      ctx.strokeStyle='#07131b';ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle='#a6f2ff';ctx.lineWidth=2;ctx.stroke();
    }
    if(!obj || obj.kind==='carried' && obj.owner==='你')return;
    const {sx,sy}=this.toPx(obj.x,obj.z);
    const carried=obj.kind==='carried',armed=obj.kind==='planted';
    const tint=armed?'#ff654b':'#ffd05a';
    if(armed && Math.hypot(obj.x-this._frame.x,obj.z-this._frame.z)>MM_RANGE)return;
    if(!armed && this._bearing(ctx,obj,tint))return;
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
    const radius=Math.min(this._w,this._h)*.455;
    this._texels=Math.min(1536/(2*Math.max(this._bounds.hw,this._bounds.hl)),
      Math.max(7,Math.ceil(radius*this._dpr*1.32/MM_RANGE)));
    this._base=this._drawPlan(false);
    this._vault=this._hasVault?this._drawPlan(true):null;
    this._shade=this._ctx.createRadialGradient(0,0,radius*.46,0,0,radius);
    this._shade.addColorStop(0,'#08131b00');this._shade.addColorStop(1,'#04121ca6');
    this._cone=this._ctx.createRadialGradient(0,0,0,0,0,radius);
    this._cone.addColorStop(0,'#bdffed80');this._cone.addColorStop(.66,'#9bfbe52c');
    this._cone.addColorStop(1,'#9bfbe500');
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
    const f=this._frame=radarFrame(v.px||0,v.pz||0,v.yaw||0,this._w,this._h);
    const below=!!this._vault&&lowerLevel(this._underground,f.x,v.py??0,f.z);
    if(below!==this._underground)this._visT=0;
    this._underground=below;
    const area=this.placeName?.(f.x,f.z)??placeName(this._hasVault,below,f.x,f.z);
    if(this._area!==area){
      this._area=area;
      if(this._caption)this._caption.textContent=area;
    }
    this._plan(ctx,f,below?this._vault:this._base);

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

    ctx.save();
    ctx.beginPath();ctx.arc(f.cx,f.cy,f.r,0,TAU);ctx.clip();
    let shown = 0;
    this._enemies = [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const otherFloor=this._hasVault && (below?e.y> -2.3:e.y< -4.2);
      const outside=(e.x-f.x)**2+(e.z-f.z)**2>MM_RANGE**2;
      const why = otherFloor||outside?null:this._vis[i] || null;
      if (!why) { this._enemies.push({ x: e.x, z: e.z, visible: false, reason: null }); continue; }
      shown++;
      const q = this.toPx(e.x, e.z);
      const combat=why==='combat';
      if(combat){
        const pulse=Math.min(1,Math.max(0,(v.time-e.combatAt)/.74));
        ctx.globalAlpha=1-pulse;
        disk(ctx,q.sx,q.sy,5+pulse*6,null,'#ffac81',1.5);ctx.globalAlpha=1;
      }
      disk(ctx,q.sx,q.sy,combat?4:3.55,combat?'#ff7848':'#ff534a','#3b100b',1.25);
      this._enemies.push({ x: e.x, z: e.z, visible: true, reason: why });
    }
    this._stat.drawn = shown;
    this._stat.visible = shown;

    const squad=this._squad=v.squad;
    if(squad)this._team(ctx,squad,v.time||0);
    ctx.restore();
    const obj=squad?.objective;
    if(this._label){
      const label=!obj||obj.kind==='carried'&&obj.owner==='你'?'':obj.kind==='dropped'?'◆　装置掉落':obj.kind==='planted'?obj.site+' 区　已安装':'◇　'+obj.owner+'携带装置';
      if(this._label.textContent!==label){
        this._label.textContent=label;
        this._label.dataset.kind=obj?.kind||'';
      }
      if(this._label.hidden!==!label)this._label.hidden=!label;
    }
    if(v.dead&&!v.observing){this._player=null;return}
    this._player={x:f.x,z:f.z,yaw:f.yaw,angle:0,sx:f.cx,sy:f.cy};
    ctx.save();ctx.translate(f.cx,f.cy);
    const k=Math.min(1.15,Math.max(.78,f.r/81));ctx.scale(k,k);
    ctx.beginPath();ctx.moveTo(0,-9.5);ctx.lineTo(6.3,6.7);ctx.lineTo(0,3.9);
    ctx.lineTo(-6.3,6.7);ctx.closePath();
    ctx.lineWidth=2.65;ctx.lineJoin='round';ctx.strokeStyle='#03191e';ctx.stroke();
    ctx.fillStyle=v.observing?'#75eeff':'#73ffdf';ctx.fill();ctx.lineWidth=.9;ctx.strokeStyle='#e4fff9';ctx.stroke();ctx.restore();
  }

  // 取合成后的像素（测试用：证明底图真的画了东西，而不是「元素在、CSS 盒在、零像素」）。
  // **必须有这一条** —— 与 icons.js 那个骷髅徽记是同一族陷阱：DOM 存在性断言全是假绿。
  sample(wx, wz) {
    if (!this._ok || !this._base) return null;
    if(!this._frame || Math.hypot(wx-this._frame.x,wz-this._frame.z)>MM_RANGE)return null;
    const q = this.toPx(wx, wz);
    const x = Math.round(q.sx * this._dpr), y = Math.round(q.sy * this._dpr);
    if (x < 0 || y < 0 || x >= this._canvas.width || y >= this._canvas.height) return null;
    const d = this._ctx.getImageData(x, y, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2], a: d[3] };
  }

  state() {
    return {
      range:MM_RANGE,headingUp:true,area:this._area,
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
