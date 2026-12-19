// Protocol v1 uses the original short names for shot timing and damage.
// Local loadouts use the same IDs as the public models, audio and finishes.
export function roomWeaponId(id) {
  return id === 'cfv_m4a1' ? 'm4' : id === 'cfv_deagle' ? 'deagle' : id;
}
export function publicWeaponId(id) {
  return id === 'm4' ? 'cfv_m4a1' : id === 'deagle' ? 'cfv_deagle' : id;
}
