// ===== 大厅（经典双阵营房间 + 四页签 + 本地房间消息）=====
//
// 与 `scripts/chat.js` / `scripts/minimap.js` 同一套独立性约定：
//   · 不 import THREE、不碰任何游戏状态；
//   · 数据靠构造时注入的 `getData()` 现取（**每次渲染都调**，不是构造时快照一次
//     —— `BACKPACKS` 会被捡枪改写、`GEAR_SKIN` 会被 setSkin 改写，快照会显示过期配装）；
//   · 所有 DOM 取用判空，缺节点即整体转静默禁用（`_ok`）；
//   · 正文一律 `createElement` + `textContent`，**绝不 innerHTML**；
//   · 字段一律下划线前缀（`_tab` / `_data` / `_ok`）—— 防「实例字段盖掉同名原型方法」
//     那类事故（audio.js 里 `this.muffle` 盖掉 `muffle()` 让整局冻死过一次）。
//
// 仓库通过 onEquip 提交配装，实际归属和背包权限由游戏统一校验。

/**
 * 作战手册的键位表。
 *
 * ⚠️ **这张表与 `scripts/main.js` 里 `document.addEventListener("keydown", …)` 那个
 * handler 一一对应，改键位时两边必须一起改。**
 *
 * 它**故意不自动生成**：键位在代码里是一堆带状态守卫的 `if (e.code === …)` 分支，
 * 同一个物理键在不同状态下语义不同（`Digit1` 在背包面板开着时是「选第 N 个背包」、
 * 否则是「切到主武器」；`Space`/方向键在死亡态被吞掉）。
 * 拿代码生成出来的是一张会撒谎的表。
 */
const KEYBINDS = [
  { keys: ["W", "A", "S", "D"], label: "移动（默认奔跑）" },
  { keys: ["Shift"], label: "静步潜行（不触发脚步声）" },
  { keys: ["Ctrl"], label: "按住下蹲" },
  { keys: ["Space"], label: "跳跃" },
  { keys: ["鼠标左键"], label: "开火 / 按住拉环、松开投掷" },
  { keys: ["鼠标右键"], label: "开镜或近战重击" },
  { keys: ["V"], label: "开镜（备用键）" },
  { keys: ["R"], label: "换弹" },
  { keys: ["1"], label: "切换到主武器" },
  { keys: ["2"], label: "切换到副武器" },
  { keys: ["3"], label: "切换到近战武器" },
  { keys: ["4"], label: "循环切换手雷 / 闪光弹 / 烟雾弹" },
  { keys: ["Q"], label: "切回上一把武器（与当前武器往返切换）" },
  { keys: ["Z"], label: "开启或关闭飞行" },
  { keys: ["X"], label: "按住预览折叠掩体，松开部署" },
  { keys: ["C"], label: "按住瞄准落点，松开投放禁闭笼" },
  { keys: ["Esc"], label: "游戏菜单：暂停 / 结束对局 / 刷新位置" },
  { keys: ["B"], label: "打开背包，悬停预览，按对应数字或点击确认" },
  { keys: ["G"], label: "丢弃当前武器" },
  { keys: ["Tab"], label: "按住查看战绩" },
  { keys: ["Enter"], label: "聊天（再按一次发送）" },
  { keys: ["+", "−"], label: "对局中增减敌人数量" },
  { keys: ["Space", "Ctrl", "Shift"], label: "飞行时上升、下降、加速" },
];

const TAB_NAMES = { play: "大厅", manual: "作战手册", arsenal: "武器图鉴", storage: "仓库" };

/** 建一个元素。cls 可省，text 可省（0 与 "" 要能正常写入，所以判的是 null/undefined）。 */
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export class Lobby {
  /**
   * @param {object} opts
   *   root      #menu 本身（用来 querySelector 找 pane）
   *   tabsEl    #lobbyTabs
   *   tickerEl  #lobbyTicker（跑马灯内容容器）
   *   startBtn  #startBtn（mid-match 回大厅时要换文案）
   *   getData   () => ({ ticker, arsenal, storage, match })
   *   onUiSound (kind) 可选。页签被**玩家点击**时回调一次（kind 目前只有 "switch"）。
   *            走注入而不是让本模块 import `scripts/audio.js`：这个模块的纪律是
   *            「不 import THREE、不碰游戏状态」，音频对象显然属于游戏状态那一侧。
   */
  constructor(opts = {}) {
    this._root = opts.root || null;
    this._tabsEl = opts.tabsEl || null;
    this._tickerEl = opts.tickerEl || null;
    this._startBtn = opts.startBtn || null;
    this._getData = typeof opts.getData === "function" ? opts.getData : null;
    this._onUiSound = typeof opts.onUiSound === "function" ? opts.onUiSound : null;
    this._onEquip = typeof opts.onEquip === "function" ? opts.onEquip : null;
    this._storagePack = null;
    this._storageSlot = 'primary';

    this._tab = "play";
    this._panes = new Map(); // data-pane -> element
    this._tabs = new Map();  // data-tab  -> button
    this._resume = false;
    this._rendered = { play: false, manual: false, arsenal: false, storage: false };

    // 节点缺失 = 浏览器缓存了旧的 index.html（http.server 不发缓存头，实测踩过）。
    // 缺任何一个就整体禁用，绝不能抛 —— 大厅在模块级加载路径上，抛了整局都起不来。
    this._ok = !!(this._root && this._tabsEl && this._getData);
    if (!this._ok) return;

    for (const b of this._tabsEl.querySelectorAll("[data-tab]")) {
      const name = b.dataset.tab;
      if (!TAB_NAMES[name]) continue;
      this._tabs.set(name, b);
      // ⚠️ 声音**只挂在这个 click 上**，绝不能放进 `show()`：`refresh()` 会调 `show()`，
      // 而 `refresh()` 在每次指针锁定/失锁回大厅时都触发 —— 放进去就变成「每次回大厅都叮一声」。
      b.addEventListener("click", () => { if (this._onUiSound) this._onUiSound("switch"); this.show(name); });
    }
    for (const p of this._root.querySelectorAll("[data-pane]")) {
      this._panes.set(p.dataset.pane, p);
      p.id = "room-panel-" + p.dataset.pane;
      p.setAttribute("role", "tabpanel");
      p.setAttribute("aria-labelledby", "room-tab-" + p.dataset.pane);
    }
    for (const [name, button] of this._tabs) {
      button.id = "room-tab-" + name;
      button.setAttribute("aria-controls", "room-panel-" + name);
      button.addEventListener("keydown", event => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        const names = [...this._tabs.keys()];
        const index = names.indexOf(name);
        const next = event.key === "Home" ? 0 : event.key === "End" ? names.length - 1 :
          (index + (event.key === "ArrowRight" ? 1 : -1) + names.length) % names.length;
        this.show(names[next]);
        this._tabs.get(names[next]).focus();
      });
    }
    if (!this._tabs.size || !this._panes.size) {
      this._ok = false;
      return;
    }
    const form = this._root.querySelector("#roomChatForm");
    const input = this._root.querySelector("#roomChatInput");
    const log = this._root.querySelector("#roomChatLog");
    if (form && input && log) {
      // Local room messages only. Typing here must not trigger gameplay keys.
      for (const event of ["keydown", "keyup"]) input.addEventListener(event, e => {
        e.stopPropagation();
        if (event === "keydown" && e.code === "Escape") input.blur();
      });
      form.addEventListener("submit", e => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        const line = el("p", "room-message-player");
        line.append(el("b", null, "你："), document.createTextNode(text.slice(0, 100)));
        log.append(line);
        while (log.children.length > 50) {
          const oldest = log.querySelector(".room-message-player");
          if (!oldest) break;
          oldest.remove();
        }
        input.value = ""; log.scrollTop = log.scrollHeight;
      });
    }
    this.refresh();
  }

  /** 切到某个页签。未知名字忽略（保持当前页）。 */
  show(tab) {
    if (!this._ok || !TAB_NAMES[tab] || !this._panes.has(tab)) return;
    if(tab==='storage')this._storagePack=null;
    this._tab = tab;
    for (const [name, btn] of this._tabs) {
      const on = name === tab;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.tabIndex = on ? 0 : -1;
    }
    for (const [name, pane] of this._panes) {
      pane.classList.toggle("hidden", name !== tab);
    }
    // 每次切到某页都重渲染那一页：个人仓库要反映捡枪（以及程序化的 setSkin）之后的最新配装。
    this._renderPane(tab);
  }

  /** 当前页签 + 全部页签重渲染（数据可能变了）。主循环/失锁路径调它即可。 */
  refresh() {
    if (!this._ok) return;
    const data = this._getData() || {};
    if (data.match) this.setMatch(data.match);
    if (this._tickerEl) this._renderTicker(data.ticker);
    this.show(this._tab);
  }

  /** 顶栏那个「8 人 · 普通」徽章。由 main.js 的 buildMenuMatch() 调（那是 enemyTarget
   *  与 difficultyId 的唯一既有汇总点，挂在它后面就不会漏）。 */
  setMatch(match) {
    if (!this._ok || !match) return;
    const chip = this._root.querySelector("#lobbyMatchChip");
    if (chip) {
      const n = match.enemies;
      chip.textContent = match.browsing ? "单人参观 · 不限时" : `${n} 名电脑 · ${match.difficulty || "普通"}`;
    }
    const data = this._getData() || {};
    this._renderRoom(data.room);
    this._renderClassicLoadout(data.storage);
  }

  /** 对局中按 Esc 回到大厅时，主按钮要改成「返回战场」——
   *  否则玩家会以为点下去是**重开一局**（实际 `pointerlockchange` 的加锁分支里
   *  `if (state !== "playing") gameStart()` 为假，是原局续打）。 */
  setResume(on) {
    if (!this._startBtn) return;
    const want = !!on;
    if (want === this._resume) return;
    this._resume = want;
    this._startBtn.textContent = want ? "返回战场" : "开始游戏";
    const status = this._root?.querySelector("#classicRoomStatus");
    if (status) status.textContent = want ? "对局中" : "等待开始";
  }

  /** 供 __tactical 读口用（`.lobbyState()`）。 */
  state() {
    return {
      ok: this._ok,
      tab: this._tab,
      tabs: [...this._tabs.keys()],
      panes: [...this._panes.keys()],
      rendered: { ...this._rendered },
      resume: this._resume,
    };
  }

  // ---------- 渲染 ----------

  _renderPane(tab) {
    const pane = this._panes.get(tab);
    if (!pane) return;
    // 房间骨架和对局设置 id 留在 HTML；成员行从游戏数据即时生成。
    if (tab === "play") {
      const data = this._getData() || {};
      this._renderRoom(data.room);
      this._renderClassicLoadout(data.storage);
      this._rendered.play = true;
      return;
    }
    const data = this._getData() || {};
    pane.replaceChildren();
    if (tab === "manual") pane.append(this._renderManual());
    else if (tab === "arsenal") pane.append(this._renderArsenal(data.arsenal));
    else if (tab === "storage") pane.append(this._renderInventory(data.inventory));
    this._rendered[tab] = true;
  }

  _head(title, desc) {
    const box = el("div", "lp-head");
    box.append(el("h2", "lp-h2", title));
    if (desc) box.append(el("p", "lp-desc", desc));
    return box;
  }

  _renderRoom(room) {
    for (const [id, rows] of [["roomEnemyList", room?.enemies], ["roomPlayerList", room?.players]]) {
      const list = this._root.querySelector("#" + id);
      if (!list) continue;
      list.replaceChildren();
      for (let i = 0; i < 8; i++) {
        const member = rows?.[i];
        const row = el("div", member ? "room-member occupied" : "room-member empty");
        if (member) {
          const rank = el("span", "room-rank", member.role === "房主" ? "★" : "»");
          if (member.rank?.icon) {
            rank.classList.add("has-military-rank");
            rank.textContent = "";
            rank.dataset.rankId = member.rank.id;
            rank.setAttribute("aria-label", `军衔：${member.rank.name}`);
            rank.title = `军衔：${member.rank.name}`;
            const icon = document.createElement("img");
            icon.src = member.rank.icon;
            icon.alt = "";
            rank.append(icon);
          } else rank.setAttribute("aria-hidden", "true");
          row.append(rank, el("span", "room-member-name", member.name), el("span", "room-member-role", member.role), el("span", "room-member-status", member.status));
          if (member.role === "房主") row.classList.add("is-host");
        } else row.setAttribute("aria-label", "空位");
        list.append(row);
      }
    }
    const enemies = Array.isArray(room?.enemies) ? room.enemies : [];
    const players = Array.isArray(room?.players) ? room.players : [];
    const population = `${Math.min(16, enemies.length + players.length)} / 16`;
    for (const selector of ["#classicRoomPopulation", "#classicRoomListPopulation"]) {
      const node = this._root.querySelector(selector);
      if (node) node.textContent = population;
    }
    const host = players.find(member => member.role === "房主") || players[0];
    const hostNode = this._root.querySelector("#classicRoomHost");
    if (hostNode && host?.name) hostNode.textContent = host.name;
    const status = this._root.querySelector("#classicRoomStatus");
    if (status) {
      const active = [...enemies, ...players].some(member => member.status === "对局中");
      status.textContent = active || this._resume ? "对局中" : "等待开始";
    }
  }

  _renderClassicLoadout(rows) {
    if (!Array.isArray(rows)) return;
    const bags = rows.filter(row => /^背包\s+\d+$/.test(row.slot || ""));
    const current = bags.find(row => row.cur) || bags[0];
    const name = this._root.querySelector("#classicLoadoutName");
    const skin = this._root.querySelector("#classicLoadoutSkin");
    const tabs = this._root.querySelector("#classicLoadoutTabs");
    if (name) name.textContent = current?.gun || "未配置主武器";
    if (skin) skin.textContent = current ? `${current.skin || "原厂"} · 当前配装` : "当前配装";
    if (!tabs) return;
    tabs.replaceChildren();
    bags.forEach((row, index) => {
      const tab = el("span", row.cur ? "on" : "", String(index + 1));
      tabs.append(tab);
    });
  }

  _renderManual() {
    const frag = document.createDocumentFragment();
    frag.append(
      this._head(
        "作战手册",
        "单人对局的飞行、折叠掩体和禁闭笼可在游戏设置里开启。"
      )
    );
    const grid = el("div", "lv-keys");
    const touch=document.documentElement.classList.contains('is-touch');
    const controls=touch?[
      ['左摇杆','轻推慢走，推到底快跑。也可以在左侧空白处起步'],
      ['右侧滑动','拖动视角。瞄准时可以单独调节灵敏度'],
      ['左开火','保持右手自由瞄准，左手按住持续射击'],
      ['右开火','按住射击，同时拖动压枪或追踪目标'],
      ['准镜','轻点精瞄。狙击枪依次切换两级倍率与裸眼'],
      ['跳跃 / 下蹲','轻点跳跃或切换蹲姿，飞行时按住升降'],
      ['循环箭头','更换弹匣'],
      ['底部武器栏','轻点切换武器，持近战武器时瞄准键变为重击'],
      ['投掷物','重复点按切换，按住开火瞄准，松手投掷'],
      ['手形键','站在目标区域内，长按安装或拆除装置'],
      ['背包','在复活点、首次开火前点击编号切换配装'],
      ['向下箭头','丢弃当前武器，靠近地面武器拾取'],
      ['柱形图','按住查看战绩'],
      ['右上菜单','暂停、调整触控布局、灵敏度与画质']
    ].map(([key,label])=>({keys:[key],label})):KEYBINDS;
    for (const k of controls) {
      const row = el("div", "lv-key-row");
      const caps = el("div", "lv-key-cap");
      k.keys.forEach((key, i) => {
        if (i) caps.append(el("span", "lv-key-plus", "+"));
        caps.append(el("kbd", null, key));
      });
      row.append(caps, el("span", "lv-key-txt", k.label));
      grid.append(row);
    }
    frag.append(grid);

    const hint = el("div", "lv-hint");
    if(touch)hint.textContent="开启技能后，轻点飞行，按住掩体或禁闭笼进行预览，松手部署。";
    else hint.append(
      el("div", null, "· 在复活点换弹后仍可按 B 更换背包，开火后会锁定配装。"),
      el("div", null, "· 打开背包面板后，数字键用来选择背包编号。"),
      el("div", null, "· 输入消息时无法移动或射击，对局仍会继续。")
    );
    frag.append(hint);
    return frag;
  }

  _renderArsenal(rows) {
    const frag = document.createDocumentFragment();
    frag.append(
      this._head("武器图鉴", "枪械伤害按命中躯干的基础值列出，实际伤害会受距离影响。")
    );
    const table = el("div", "lv-table");
    const head = el("div", "lv-tr lv-th");
    head.append(
      el("span", "lv-name", "武器"),
      el("span", "lv-c-kind", "类型"),
      el("span", null, "伤害"),
      el("span", "lv-c-mag", "弹匣/弹量"),
      el("span", "lv-c-res", "备弹/射程"),
      el("span", "lv-c-reload", "换弹/间隔"),
      el("span", "lv-c-skin", "皮肤")
    );
    table.append(head);
    for (const w of rows || []) {
      const tr = el("div", "lv-tr");
      tr.append(
        el("span", "lv-name", w.name),
        el("span", "lv-c-kind", w.kind),
        el("span", "lv-num", w.dmg),
        el("span", "lv-num lv-c-mag", w.mag),
        el("span", "lv-num lv-c-res", w.res),
        el("span", "lv-num lv-c-reload", w.reload),
        el("span", "lv-num lv-c-skin", w.skins)
      );
      table.append(tr);
    }
    frag.append(table);
    frag.append(
      el(
        "div",
        "lv-hint",
        rows && rows.length ? "· 皮肤数含「原厂」。带「模型」标记的那几款会整把换掉武器模型。" : ""
      )
    );
    return frag;
  }

  _renderStorage(rows) {
    const frag = document.createDocumentFragment();
    frag.append(
      this._head(
        "个人仓库",
        "每个背包独立保存主武器、副武器和近战武器。"
      )
    );
    const cards = el("div", "lv-cards");
    for (const s of rows || []) {
      const card = el("div", s.cur ? "lv-card lv-cur" : "lv-card");
      const head = el("div", "lv-card-head");
      const slot = el("span", "lv-card-slot");
      if (s.cur) slot.append(el("em", null, "● "), document.createTextNode(s.slot));
      else slot.append(document.createTextNode(s.slot));
      head.append(slot);
      card.append(head);
      card.append(el("div", "lv-card-gun", s.gun));
      const skinLine = el("div", s.model || s.skined ? "lv-card-skin" : "lv-card-skin is-stock");
      skinLine.append(document.createTextNode(s.skin || "原厂"));
      if (s.model) skinLine.append(el("span", "lv-badge", "模型"));
      card.append(skinLine);
      cards.append(card);
    }
    frag.append(cards);
    return frag;
  }

  _renderInventory(inventory) {
    const frag=document.createDocumentFragment();
    if (!inventory?.packs?.length) return frag;
    this._storagePack=Math.min(this._storagePack??inventory.current,inventory.packs.length-1);
    frag.append(this._head('个人仓库',inventory.editable ? '选择背包和装备槽，点击已获得的武器即可装备。各背包独立保存，开局使用最后配装的背包。' : '对局进行中可查看配装；返回大厅结束对局后可修改。'));
    const root=el('div','inventory-layout'),left=el('section','inventory-pack'),right=el('section','inventory-collection');
    const packHeader=el('div','inventory-section-title','背包配置');left.append(packHeader);
    const tabs=el('div','inventory-pack-tabs');
    inventory.packs.forEach((pack,i)=>{
      const b=el('button',i===this._storagePack?'inventory-pack-tab active':'inventory-pack-tab',String(i+1));
      b.type='button';b.setAttribute('aria-label',`背包 ${i+1}`);b.setAttribute('aria-pressed',String(i===this._storagePack));
      if(pack.lock){b.title=pack.lock;b.classList.add('forge-locked');b.setAttribute('aria-label',b.getAttribute('aria-label')+' '+pack.lock)}
      b.onclick=()=>{this._storagePack=i;this._renderPane('storage');};tabs.append(b);
    });left.append(tabs);
    const lock=inventory.packs[this._storagePack].lock;
    const labels={primary:'主武器',secondary:'副武器',melee:'近身武器'};
    const picture=(item,alt='')=>{const box=el('div','inventory-weapon-image');if(item.image){const img=document.createElement('img');img.src=item.image;img.alt=alt;box.append(img);}return box;};
    for(const slot of Object.keys(labels)) {
      const item=inventory.packs[this._storagePack][slot],button=el('button',slot===this._storageSlot?'inventory-slot active':'inventory-slot');
      button.type='button';button.dataset.slot=slot;button.setAttribute('aria-pressed',String(slot===this._storageSlot));
      const info=el('span','inventory-slot-info');info.append(el('small',null,labels[slot]),el('strong',null,item.name));
      button.append(picture(item),info);button.onclick=()=>{this._storageSlot=slot;this._renderPane('storage');};left.append(button);
    }
    const selected=inventory.packs[this._storagePack][this._storageSlot];
    const collectionHead=el('div','inventory-collection-head');
    collectionHead.append(el('div','inventory-section-title',labels[this._storageSlot]+' · 可用武器'));
    collectionHead.append(el('small',null,`已收录 ${(inventory.choices[this._storageSlot] || []).length} 件`));
    right.append(collectionHead);
    const focus=el('div','inventory-focus-stage');
    const focusVisual=el('div','inventory-focus-visual');
    focusVisual.append(picture(selected,selected.name));
    const focusCopy=el('div','inventory-focus-copy');
    focusCopy.append(el('small',null,`CURRENT LOADOUT · ${labels[this._storageSlot]}`));
    focusCopy.append(el('strong',null,selected.name));
    focusCopy.append(el('span',null,lock||`背包 ${this._storagePack+1} · 当前装备`));
    focus.append(focusVisual,focusCopy);right.append(focus);
    const grid=el('div','inventory-grid');
    for(const item of inventory.choices[this._storageSlot] || []) {
      const equipped=item.id===selected.id&&item.skin===selected.skin&&item.lv===selected.lv;
      const b=el('button',equipped?'inventory-item active':'inventory-item');b.type='button';
      b.dataset.weapon=item.id;b.dataset.skin=item.skin;
      if(item.lv)b.dataset.level=item.lv;
      b.disabled=!inventory.editable||!!lock;
      const badge=el('span','inventory-grade',item.grade+(item.star?'  ★'+item.star:''));
      badge.style.color=item.color;
      b.setAttribute('aria-pressed',String(equipped));
      b.append(badge,picture(item),el('strong',null,item.name),
        el('small',null,lock?'背包未解锁':equipped?'已装备':'装备到背包 '+(this._storagePack+1)));
      b.onclick=()=>{
        if(this._onEquip?.(this._storagePack,this._storageSlot,item.id,item.skin,item.lv)){
          this._onUiSound?.('switch');
          const pane=this._panes.get('storage'),top=pane.scrollTop;
          this._renderPane('storage');pane.scrollTop=top;
          pane.querySelector('.inventory-item.active')?.focus({preventScroll:true});
        }
      };
      grid.append(b);
    }
    right.append(grid);root.append(left,right);frag.append(root);return frag;
  }

  /** 房间日志里的系统说明，保留 lobbyTicker 的既有接线。 */
  _renderTicker(text) {
    const line = typeof text === "string" && text ? text : "暗潮行动 · 霜林遗宫 · 团队竞技";
    this._tickerEl.textContent = line;
  }
}
