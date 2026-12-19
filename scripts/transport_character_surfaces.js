import { patrolUniform } from './sentinel_uniform.js';
const variants=new WeakMap();
export async function loadTransportCharacterSurfaces(){
  patrolUniform();
}
export function setTransportFoxSurface(mesh,enabled,lightMaterial){
  if(!mesh.isSkinnedMesh||!mesh.userData.patrol)return;
  let entry=variants.get(mesh);
  if(enabled&&lightMaterial&&entry?.lighting!==lightMaterial){
    const base=entry?.base||mesh.material;
    const lit=base.clone();
    lit.emissive=base.emissive;
    lightMaterial(lit);
    entry={base,lit,lighting:lightMaterial};
    variants.set(mesh,entry);
  }
  if(entry)mesh.material=enabled&&lightMaterial?entry.lit:entry.base;
}
