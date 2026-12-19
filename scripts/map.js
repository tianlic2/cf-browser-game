// Shared original ocean texture generator. The public maps use their own layout.
import {clamp01,sstep,fbm,lowField,hexLin,buildMaps} from './texturekit.js';
const WATER_PX = 1024;
const WATER_SPAN = 1600;    // 海面边长。相机 far=1200，对角 1131 不会被裁出硬边

export function waterMaps() {
  const S = WATER_PX;
  const TAU = Math.PI * 2;
  // 方向波：频率必须取**整数**（一砖几个来回），否则左右接不上。六个方向叠起来
  // 才不像一块规整的搓衣板 —— 单一方向的周期波一眼就能看出是数学公式。
  const wave = lowField(S, (u, v) => {
    let h = 0;
    h += Math.sin((3 * u + 1 * v) * TAU + 0.7) * 1.00;
    h += Math.sin((1 * u - 2 * v) * TAU + 2.1) * 0.72;
    h += Math.sin((5 * u + 3 * v) * TAU + 4.4) * 0.45;
    h += Math.sin((2 * u + 5 * v) * TAU + 1.3) * 0.34;
    h += Math.sin((7 * u - 2 * v) * TAU + 5.6) * 0.22;
    h += Math.sin((4 * u + 6 * v) * TAU + 3.0) * 0.16;
    return h / 2.89 * 0.5 + 0.5;   // 归一到 [0,1]
  }, 4);
  // 细碎的白沫：只用来打散上面那六条波的规整感，不参与大形
  const chop = lowField(S, (u, v) => fbm(u, v, 20, 4, 55), 4);

  const h = new Float32Array(S * S);
  for (let i = 0; i < h.length; i++) h[i] = clamp01(wave[i] * 0.80 + chop[i] * 0.20);

  const DEEP = hexLin(0x0f4062);   // 深水
  const CREST = hexLin(0x317fa6);  // 浪脊透光
  const FOAM = hexLin(0xdcecf2);   // 白沫
  const mix = (o, c, k) => { o[0] += (c[0] - o[0]) * k; o[1] += (c[1] - o[1]) * k; o[2] += (c[2] - o[2]) * k; };

  const albedo = (i, o) => {
    const hv = h[i];
    o[0] = DEEP[0]; o[1] = DEEP[1]; o[2] = DEEP[2];
    mix(o, CREST, sstep(0.42, 0.88, hv));
    mix(o, FOAM, sstep(0.84, 0.97, hv) * 0.85);   // 只有最高的那一小撮起沫
  };
  // 平水很滑（反射又亮又窄）、起沫处变粗。**roughnessMap 是乘在 material.roughness 上的**，
  // 所以材质那边必须写 1.0。
  const rough = (i) => clamp01(0.16 + 0.12 * h[i] + 0.55 * sstep(0.84, 0.97, h[i]));

  return buildMaps(S, h, 1.15, 0.7, albedo, rough);
}

