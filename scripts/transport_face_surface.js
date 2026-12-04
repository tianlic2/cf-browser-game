import * as THREE from 'three';

const surfaces = new Map();
let loading;
function textureFor(kind) {
  if (surfaces.has(kind)) return surfaces.get(kind);
  // Shared identity is stable for pooled enemies and their mirrored meshes,
  // including a character created while the map's images are still loading.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d');
  const pixel = ctx.createImageData(1, 1);
  pixel.data.set([128, 128, 230, 128]);
  ctx.putImageData(pixel, 0, 0);
  const texture = new THREE.Texture(canvas);
  texture.name = 'transport-fox-' + kind + '-response';
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  surfaces.set(kind, texture);
  return texture;
}

export function loadTransportFaceSurface() {
  if (loading) return loading;
  const loader = new THREE.ImageLoader();
  loading = Promise.all(['face', 'hair'].map(async kind => {
    const texture = textureFor(kind);
    if (texture.userData.ready) return;
    const url = new URL('../assets/transport-materials/fox/' + kind + '-response.webp', import.meta.url);
    texture.image = await loader.loadAsync(url.href);
    texture.userData.ready = true;
    texture.needsUpdate = true;
  })).catch(error => {
    loading = null;
    throw error;
  });
  return loading;
}

const stockDirectDiffuse = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
// The source iris spans about ten atlas texels. Keep the painted lid opening
// and gaze, resolving the pigment below the separately lit corneal normal.
const irisPigment = `
  vec2 eyePixel = vec2(vNormalMapUv.x, 1. - vNormalMapUv.y) * 256.;
  vec2 irisCentre = eyePixel.x < 128. ? vec2(98.45,131.3) : vec2(156.8,131.7);
  vec2 iris = (eyePixel - irisCentre) / vec2(5.05,5.15);
  float irisRadius = length(iris);
  vec2 eyeFootprint = fwidth(eyePixel);
  float resolvedEye = 1. - smoothstep(.65,2.5,max(eyeFootprint.x,eyeFootprint.y));
  if (irisRadius < 1.12 && foxSurface.b < .38 && resolvedEye > 0.) {
    float angle = atan(iris.y, iris.x + .00001);
    float radial = .5 + .5 * sin(22.*angle + 2.2*sin(9.*angle) + 7.*irisRadius);
    float fibres = radial * (.62 + .38 * sin(13.*angle - 6.*irisRadius));
    vec3 pigment = mix(vec3(.058,.035,.025), vec3(.122,.079,.055), fibres);
    float limbalRing = smoothstep(.72,.90,irisRadius);
    pigment *= (1. - .53*limbalRing) * mix(.49,1.08,smoothstep(-.58,.48,iris.y));
    pigment = mix(vec3(.005,.0043,.0038),pigment,smoothstep(.29,.46,irisRadius));
    float aperture = 1. - smoothstep(.22,.38,foxSurface.b);
    float weight = aperture * (1. - smoothstep(.9,1.12,irisRadius)) * resolvedEye;
    diffuseColor.rgb = mix(diffuseColor.rgb, pigment, weight*.9);
  }`;
const skinLights = THREE.ShaderChunk.lights_physical_pars_fragment.replace(stockDirectDiffuse, stockDirectDiffuse + `
  // A narrow warm diffuse lobe softens the skin terminator. The incident
  // light already contains shadow visibility, including in the wet mirror.
  float wrap = saturate((dot(geometryNormal, directLight.direction) + .22) / 1.22);
  reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor) *
    vec3(.43,.18,.09) * foxDermalWeight * max(0., wrap - dotNL);`);

export function createTransportFaceMaterial(source, kind = 'face') {
  const skin = kind === 'face';
  const material = source.clone();
  material.name = 'transport-fox-' + kind;
  material.color = source.color;
  material.emissive = source.emissive;
  material.normalMap = textureFor(kind);
  material.roughness = 1;
  material.metalness = 0;
  material.envMapIntensity = skin ? .77 : .60;
  const sourceKey = source.customProgramCacheKey();
  material.customProgramCacheKey = () => sourceKey + '-transport-head-response-' + kind + '-2';
  material.onBeforeCompile = function(shader, renderer) {
    source.onBeforeCompile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 foxSurface = texture2D(normalMap, vNormalMapUv);
        diffuseColor.rgb *= .5 + foxSurface.a;
        ${skin ? irisPigment : ''}
        ${skin ? `foxDermalWeight = smoothstep(.025,.13,diffuseColor.r - diffuseColor.b) *
          smoothstep(.29,.49,foxSurface.b);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= foxSurface.b;`)
      .replace('#include <normal_fragment_maps>', `
        vec2 foxSlope = foxSurface.rg * 2. - 1.;
        vec3 foxTangentNormal = vec3(foxSlope, sqrt(max(.001,1.-dot(foxSlope,foxSlope))));
        ${skin ? `float cornea = (1.-smoothstep(.22,.38,foxSurface.b)) *
          (1.-smoothstep(.84,1.42,irisRadius)) * resolvedEye;
          foxTangentNormal = normalize(mix(foxTangentNormal,
            normalize(vec3(iris * vec2(.82,-.80),1.)),cornea));` : ''}
        normal = normalize(tbn * foxTangentNormal);`);
    if (skin) shader.fragmentShader = 'float foxDermalWeight;\n' + shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', skinLights);
  };
  return material;
}
