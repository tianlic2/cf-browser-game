import { createTransportFaceMaterial, loadTransportFaceSurface } from './transport_face_surface.js';
import { applyTransportUniformSurface, loadTransportUniformSurface } from './transport_uniform_surface.js';

const variants = new WeakMap();
let surfacesReady = false;

export async function loadTransportCharacterSurfaces() {
  await Promise.all([loadTransportFaceSurface(), loadTransportUniformSurface()]);
  surfacesReady = true;
}

export function setTransportFoxSurface(mesh, enabled, lightMaterial) {
  const part = mesh.userData.part;
  if (!mesh.isSkinnedMesh || (part !== 'body' && part !== 'head')) return;
  let entry = variants.get(mesh);
  if (enabled && surfacesReady && !entry) {
    const original = mesh.material;
    let enhanced;
    if (part === 'body') {
      const cloth = original.clone();
      cloth.name = 'transport-fox-uniform';
      cloth.emissive = original.emissive; // The rig animates this per-character hit colour.
      cloth.bumpMap = null;
      // The Fox body's shared vertex buffer also contains the face and hair.
      // Three uses the FBX material groups only for an array of materials.
      enhanced = [applyTransportUniformSurface(cloth)];
    } else {
      enhanced = [createTransportFaceMaterial(original[0]), createTransportFaceMaterial(original[1], 'hair')];
    }
    for (const material of enhanced) lightMaterial?.(material);
    entry = { original, enhanced };
    variants.set(mesh, entry);
  }
  if (entry) mesh.material = enabled ? entry.enhanced : entry.original;
}
