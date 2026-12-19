import { makeFinish } from './atelier.js';
import { editionSkins } from './catalog.js';

// Both high and low detail meshes carry workshop coordinates. No per-model
// UV inference or dependence on the orientation of the catalog thumbnail.
export function finishWorld(root,id,skin,enemy){
  if(!editionSkins(id).some(item=>item.id===skin))return;
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry.attributes.atelierPos)return;
    const mat=makeFinish(id,skin,mesh.material);
    if(enemy)mat.color.multiplyScalar(.72);
    mesh.material=mat;
  });
}
