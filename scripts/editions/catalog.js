// The field collection shares the original studio and pickup geometry.
const finishes={
  imperial:['帝冕',0xffce62,0xffac31],
  eclipse:['永夜',0xac82ff,0x764bc6],
  aurora:['极光',0x85faff,0x7fdcff],
  thunder:['雷霆',0x699eff,0x638ce1],
};
const names={ak:'AK-47',cfv_m4a1:'M4A1',barrett:'巴雷特',cfv_deagle:'沙鹰',knife:'巡卫战斧'};
export const editionPacks=[
  ['cfv_m4a1','imperial'],['ak','eclipse'],['cfv_m4a1','aurora'],
  ['cfv_m4a1','thunder'],['barrett','imperial'],
].map(([primary,skin])=>({primary,skin,secondary:'cfv_deagle',secondarySkin:skin,meleeSkin:'stock'}));
export const editionIds=Object.keys(finishes);
export function editionSkins(id){
  const result=[];
  for(const skin of editionIds){
    if(!editionPacks.some(b=>b.skin===skin && [b.primary,b.secondary,'knife'].includes(id)))continue;
    const [name,accent,tint]=finishes[skin];
    result.push({id:skin,name,displayName:names[id]+' · '+name,accent,muzzle:accent,slots:{},
      finish:{color:tint,metalness:.82,roughness:.22,emissive:accent,emissiveIntensity:skin==='eclipse'?.09:.19}});
  }
  return result;
}

// Optical axis in the same millimetre grip frame as the receiver.
export const zeusOptic=Object.freeze({station:43,height:172});

// A finish of the original five-star card. No new save tier or stat boost.
// Renderer variant 8 shares the five-star Deep Abyss card and its stats.
export const dragonOptic=Object.freeze({station:75,height:138});
export const isDragon=(id,skin,rank)=>id==='ak'&&skin==='eclipse'&&rank===8;
export const isForged=(id,skin,rank)=>isDragon(id,skin,rank)||id==='cfv_m4a1'&&skin==='thunder'&&rank===7;

// Both weapons in the Thunder pack share the final form, independently unlocked.
export const isZeus=(id,skin,rank)=>skin==='thunder'&&rank===7&&(id==='cfv_m4a1'||id==='cfv_deagle');
