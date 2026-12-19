import {editionSkins} from './editions/catalog.js';
import {CF_VANILLA} from './cf_vanilla_catalog.js';

export const STOCK='stock';
const base=()=>({id:STOCK,name:'原厂',slots:{},accent:0x51565a});
const walnut={id:'classic',name:'经典',slots:{},muzzle:0xffb060,accent:0x8a5a2c};
export const SKINS={
  ak:[base(),walnut],barrett:[base()],knife:[base()],
  m4:[base(),{...walnut}],deagle:[base()]
};
export const DEFAULT_SKIN = {
  ak: "classic", m4: "classic", awm: "classic", barrett: STOCK,
  pistol: STOCK, deagle: STOCK, knife: STOCK, scar: STOCK, m200: STOCK, akgold: STOCK, kn57: STOCK, awm_nature: STOCK, hbr7: STOCK,
};
for (const spec of CF_VANILLA) {
  SKINS[spec.id] = [{ id: STOCK, name: '原厂', slots: {}, accent: 0x51565a }];
  DEFAULT_SKIN[spec.id] = STOCK;
}

// 枪口焰没上皮肤时的原色（与 muzzleShot / muzzleLight 的构造值一致）
export const DEFAULT_MUZZLE = { sprite: 0xffcf70, light: 0xffa040 };

export function skinsFor(weaponId) {
  const list=SKINS[weaponId] || [];
  const allowed={ak:['stock','classic'],m4:['stock','classic'],barrett:['stock'],
    deagle:['stock'],knife:['stock'],cfv_m4a1:['stock'],cfv_deagle:['stock']};
  return list.filter(s=>allowed[weaponId]?.includes(s.id)).concat(editionSkins(weaponId));
}

// 这款皮肤是不是**模型皮肤**（自带一棵 GLB）。取不到皮肤返回 null，
// 让调用方能区分「没有模型」与「这把武器压根没有皮肤表（投掷物）」。
// This edition has a single authored mesh per weapon, with finishes applied in-place.
export function modelOf() { return null; }

// 全部模型皮肤，形如 `[{ weaponId, skinId, model }]`，供 `__tactical.modelSkins()` 与测试用。
export function allModelSkins() {
  const out = [];
  for (const id of Object.keys(SKINS)) {
    for (const s of skinsFor(id)) if (s.model) out.push({ weaponId: id, skinId: s.id, model: s.model });
  }
  return out;
}

// 找不到就回退到原厂 —— 不能返回 undefined，否则 applySkin 会把每个材质读成
// undefined 再写回去，枪会变成纯白/纯黑，而且没有任何报错。
export function findSkin(weaponId, skinId) {
  const list = skinsFor(weaponId);
  return list.find((s) => s.id === skinId) || list[0] || null;
}

// 该皮肤是否真的上了漆（原厂不算，HUD 上不必写「AK-47-原厂」）
export function isSkinned(weaponId, skinId) {
  const s = findSkin(weaponId, skinId);
  return !!(s && s.id !== STOCK);
}

export function skinLabel(weaponId, skinId) {
  const s = findSkin(weaponId, skinId);
  return s ? s.name : "";
}

// 把一款皮肤刷到**任意一棵**模型树上，返回需要做呼吸发光的材质列表。
// 依赖每个 mesh 上由 loadWeapon / guncatalog 记好的两份 userData：
//   - `matName`：GLB 原始材质名（皮肤按这个名字分部位上漆）
//   - `baseMat`：出厂材质快照 —— **每次都先还原到它、再叠皮肤**，
//     这是「切回原厂」能可靠回退、任意两皮肤来回切不残留上上款字段的唯一前提。
// 放在这个模块而不是 main.js：世界模型目录（scripts/guncatalog.js）也要用它，
// 而这里除了材质实例自己的方法之外什么都不依赖，不会形成循环 import。
// 返回 null 表示「这把武器没有皮肤表」（投掷物三件套靠 def.tint 区分，绝不能碰材质）。
export function paintSkin(root, weaponId, skinId) {
  const skin = findSkin(weaponId, skinId);
  if (!skin) return null;
  const slots = skin.slots || {};
  const glow = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.material || !o.userData.baseMat) return;
    const base = o.userData.baseMat;
    const m = o.material;
    // 1) 还原出厂
    if (base.color && m.color) m.color.copy(base.color);
    if (base.emissive && m.emissive) m.emissive.copy(base.emissive);
    if (base.metalness !== undefined) m.metalness = base.metalness;
    if (base.roughness !== undefined) m.roughness = base.roughness;
    if (base.emissiveIntensity !== undefined) m.emissiveIntensity = base.emissiveIntensity;
    if (base.envMapIntensity !== undefined) m.envMapIntensity = base.envMapIntensity;
    // 2) 皮肤覆盖项（按 GLB 原始材质名对号入座）。必须在下面判 map 之前取出来 ——
    // 有没有这一项决定了「丢不丢贴图」，见 want 的第四个来源。
    const ov = skin.finish || slots[o.userData.matName];
    if (m.map !== undefined) {
      // material.color 是**乘在 map 上**的，所以带贴图的枪（AWM/USP）非原厂皮肤一律丢贴图；
      // 而「原厂」必须把迷彩贴图还原回来。切 map 的 null/非 null 会改变着色器的 USE_MAP
      // 分支，所以必须同时 needsUpdate。
      // 「保留贴图」有四个来源：① 原厂；② 皮肤自己声明（`keepMap`，给基础低模用）；
      // ③ **网格自己带的烘焙贴图**（`userData.keepMap`，由 prepareGunMeshes 在加载
      // 模型皮肤时打上）—— 模型皮肤若被当成普通皮肤处理，模型自有贴图会被这一行整个抹掉，
      // 只剩一片平涂色；④ **这款皮肤根本没有匹配到这个材质名**（`!ov`）。
      // ④ 是「用户导入的 GLB 变白」那半个症结：皮肤是按**旧模型的材质名**写的槽位表
      // （匕首是 `knife_s_1`/`knife_s_2`），换掉模型文件之后新材质名（`Knife`）一个都对不上，
      // 于是整把枪既没上色、又因为这一行把自带的 1024² 贴图丢了 —— 双重落空，渲染成纯白。
      // 没被皮肤点名的材质就是「这款皮肤不管它」，那它就该原样保留自己的贴图；
      // 皮肤只管自己写了槽位的那些部位。
      const want = (skin.id === STOCK || skin.keepMap || o.userData.keepMap || !ov) ? base.map : null;
      if (m.map !== want) {
        m.map = want;
        m.needsUpdate = true;
      }
    }
    // 没被这款皮肤点名 → 只还原出厂值，不动它
    if (!ov) return;
    if (ov.color !== undefined && m.color) m.color.setHex(ov.color);
    if (ov.emissive !== undefined && m.emissive) m.emissive.setHex(ov.emissive);
    if (ov.metalness !== undefined) m.metalness = ov.metalness;
    if (ov.roughness !== undefined) m.roughness = ov.roughness;
    if (ov.emissiveIntensity !== undefined) m.emissiveIntensity = ov.emissiveIntensity;
    if (ov.envMapIntensity !== undefined) m.envMapIntensity = ov.envMapIntensity;
    // 3) 登记发光呼吸的候选材质（只有真正带 emissive 的部位才呼吸）
    if (skin.pulse && ov.emissive !== undefined && m.emissive) {
      glow.push({ mat: m, base: m.emissiveIntensity, amp: skin.pulse.amp, speed: skin.pulse.speed });
    }
  });
  return glow;
}
