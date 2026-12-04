import * as THREE from 'three';

let uniformMaps;

function acquireMaps() {
  if (uniformMaps) return uniformMaps;
  const loader = new THREE.TextureLoader();
  const tasks = [];
  const read = (name, repeat = false) => {
    let texture;
    tasks.push(new Promise((resolve, reject) => {
      const url = new URL('../assets/transport-materials/fox-uniform/' + name, import.meta.url);
      texture = loader.load(url.href, resolve, undefined, reject);
      texture.name = 'transport-uniform-' + name;
      texture.colorSpace = THREE.NoColorSpace;
      texture.anisotropy = 8;
      if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    }));
    return texture;
  };
  const relief = read('body-relief.webp');
  const finish = read('body-finish.webp');
  const yarn = read('yarn-slopes.webp', true);
  const ready = Promise.all(tasks).catch(error => {
    uniformMaps = undefined;
    throw error;
  });
  // Callers may install the material before awaiting explicit map warm-up.
  ready.catch(() => {});
  uniformMaps = { relief, finish, yarn, ready };
  return uniformMaps;
}

export function loadTransportUniformSurface() {
  return acquireMaps().ready;
}

const yarnNormal = THREE.ShaderChunk.normal_fragment_maps.replace(
  'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
  'vec4 bodyResponse = texture2D(normalMap, vNormalMapUv);\nvec3 mapN = bodyResponse.xyz * 2. - 1.;'
).replace(
  'mapN.xy *= normalScale;',
  `// Follow the UV island and the broad shape of the crease. A twill cell
   // spans twelve warp/weft crossings. The generated mip chain averages its
   // slopes, then footprint attenuation removes unresolved thread contrast.
   vec2 yarnUV = vNormalMapUv * vec2(47., 53.) + mapN.xy * .085;
   vec4 stitches = texture2D(uFoxYarn, yarnUV) * 2. - 1.;
   float knit = smoothstep(.72, .98, texelRoughness.a);
   vec2 fibreSlope = mix(stitches.rg, stitches.ba, knit);
   vec2 threadWidth = fwidth(yarnUV) * 12.;
   float resolved = 1. - smoothstep(.36, .95, max(threadWidth.x, threadWidth.y));
   float threadDye = bodyResponse.a * 2. - 1.;
   float textile = texelRoughness.r;
   float wovenDye = dot(fibreSlope, vec2(.26, -.21)) * textile * resolved;
   diffuseColor.rgb *= 1. + wovenDye + .56*threadDye;
   diffuseColor.rgb += vec3(.045,.034,.022)*max(threadDye,0.);
   float dyeShadow = 1. - smoothstep(.03,.19,dot(diffuseColor.rgb,vec3(.213,.715,.072)));
   diffuseColor.rgb += vec3(.012,.009,.005) * textile * dyeShadow;
   mapN.xy += fibreSlope * texelRoughness.r * (.40 + .11 * knit) * resolved;
   mapN.xy *= normalScale;`
);

// The caller supplies a transport-specific clone of the original body material.
// Keep its colour / emissive and all original UVs, alpha and skinning behaviour.
export function applyTransportUniformSurface(material) {
  const maps = acquireMaps();
  material.normalMap = maps.relief;
  material.normalScale.set(1, 1);
  material.roughnessMap = maps.finish;
  material.roughness = 1;
  material.metalness = 1;
  material.metalnessMap = null;
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.uFoxYarn = { value: maps.yarn };
    shader.fragmentShader = 'uniform sampler2D uFoxYarn;\n' + shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * texelRoughness.b;')
      .replace('#include <normal_fragment_maps>', yarnNormal)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // Brushing across a fold lifts the edge of cotton and knit under
        // the light actually reaching it, including its current shadow.
        float fibreEdge = pow(1. - saturate(dot(geometryViewDir, geometryNormal)), 3.);
        vec3 textileLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        reflectedLight.indirectSpecular += textileLight * (.23 * fibreEdge * texelRoughness.r);`);
  };
  material.customProgramCacheKey = () => key + '-transport-fox-uniform-2';
  material.needsUpdate = true;
  return material;
}
