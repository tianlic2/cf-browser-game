import { BufferAttribute } from 'three';
import { makeFinish } from './atelier.js';
import { editionPacks } from './catalog.js';
import { project, projectFrame } from './projection.js';

// GLB mesh-local -> the same design space as the idle first-person gun.
// Calibrated from matching surface points, before the catalog scales and
// turns its clones. The Deagle slide is pitched, the AK bolt is on the
// opposite side and the axe is authored on an oblique axis.
const frames = {
  cfv_m4a1: [
    -.0016011, -.0151148,  1.2181947, .5003629,
     .0086022,-3.7109204,  -.0448040, .5477396,
    14.5059884,-.0171538,   .0086525, .0013324,
  ],
  cfv_deagle: [
     .0350726,  .4724790, 3.3487555, .4836085,
    -.0542294,-6.0727238,  .8224123, .4298056,
    29.6224549,-.3572171, -.3434811, .0444607,
  ],
  ak: [
      .0004169,  .0044879, 1.2195937, .4997011,
      .0035514,-4.1989606,  .0191078, .5006301,
    -22.4482082,-.0097827, -.0011567, .0009557,
  ],
  knife: [
    1.5919570,   .4897987, -.3310463, .4876889,
    -.8700285,   .2764972,-3.7747592, .3717740,
    8.5411261,-30.6064038,-4.2105056,-.1973240,
  ],
};

const paintedGeometry = new WeakMap();

function geometryFor(source, id) {
  // Each of the five public GLBs has a single shared mesh. Leave its
  // factory geometry alone and reuse one projection for all the finishes.
  const cached = paintedGeometry.get(source);
  if (cached) return cached;
  const {position, uv} = source.attributes;
  const data = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; ++i) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    // Barrett's world vertices are the idle pose in centimetres.
    const point = id === 'barrett'
      ? project(id, x*.01, y*.01, z*.01)
      : projectFrame(frames[id], x, y, z);
    // The world M4 has a lower magazine. Its UV island distinguishes the
    // 108 magazine vertices from the well occupying the same bounds.
    if (id === 'cfv_m4a1' && z > .013 && z < .098 && y < .033 &&
        uv.getX(i) > .56 && uv.getY(i) > .45 && uv.getY(i) < .677) {
      point[0] -= .003266;
      point[1] -= .083899;
      point[2] -= .008869;
    }
    data.set(point, i * 3);
  }
  const result = source.clone();
  result.setAttribute('atelierPos', new BufferAttribute(data, 3));
  paintedGeometry.set(source, result);
  return result;
}

export function finishWorld(root, id, skin, enemy) {
  if (id !== 'barrett' && !frames[id]) return;
  if (!editionPacks.some(p => p.skin === skin && (p.primary === id || p.secondary === id || id === 'knife'))) return;
  root.traverse(mesh => {
    if (!mesh.isMesh || !mesh.geometry.attributes.uv) return;
    // Restore the detail texture removed by the fallback colour pass.
    // An untextured substitute (classic AK failed to load) keeps that pass.
    const map = mesh.userData.baseMat?.map || mesh.material.map;
    if (!map) return;
    const stock = mesh.material.map === map ? mesh.material : Object.assign(mesh.material.clone(), {map});
    mesh.geometry = geometryFor(mesh.geometry, id);
    mesh.material = makeFinish(id, skin, stock);
    if (enemy) mesh.material.color.multiplyScalar(.72);
  });
}
