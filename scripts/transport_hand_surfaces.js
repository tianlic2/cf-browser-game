import * as THREE from 'three';

const records = new Map();
const maps = new Map();
let active = false;
let ready = false;
let loading;

function detailMap(name) {
  const url = new URL('../assets/transport-materials/view-hands/' + name + '.webp', import.meta.url);
  return new THREE.TextureLoader().loadAsync(url.href).then(texture=>{
    texture.name = 'transport-view-' + name;
    texture.flipY = false;
    if(name==='grain-weave')texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
  });
}

const standardNormal = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;';
const packedNormal = THREE.ShaderChunk.normal_fragment_maps.replace(standardNormal,`
  vec2 handXY = texture2D(normalMap,vNormalMapUv).rb*2.0-1.0;
  vec3 mapN = vec3(handXY,sqrt(max(.01,1.-dot(handXY,handXY))));
`);

// The older local viewmodels have different UV packing. The Festa finger
// strip has an actual leather cap over exposed fingers. Barrett replaces
// the forearm with a blue sleeve; the M4A1-C has bare skin on that island.
const legacySkin = {
  'exposed-arm':'1.',
  'finger':'smoothstep(.29,.34,vMapUv.y)',
  'mixed-arm':'smoothstep(.009,.052,diffuseColor.r-diffuseColor.b)',
};
function legacyFinish(shader,role) {
  const skin=legacySkin[role] || '0.';
  const cloth=role==='uniform-arm'?'(1.-smoothstep(.535,.565,vMapUv.x))':'0.';
  const detailNormal=THREE.ShaderChunk.normal_fragment_maps.replace(standardNormal,`
    vec4 grain=texture2D(normalMap,vMapUv*${['uniform-arm','mixed-arm'].includes(role)?'18.':'7.'})*2.-1.;
    vec2 slope=mix(grain.rg*mix(.59,.18,viewSkin),grain.ba*.68,viewCloth);
    vec3 mapN=vec3(slope,sqrt(max(.01,1.-dot(slope,slope))));`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float viewSkin=${skin}, viewCloth=${cloth};
      float viewLuma=dot(diffuseColor.rgb,vec3(.213,.715,.072));
      diffuseColor.rgb+=mix(vec3(.011,.012,.014),vec3(.002,.001,.0006),viewSkin)
        *(1.-smoothstep(.012,.17,viewLuma));`)
    .replace('#include <normal_fragment_maps>',detailNormal)
    .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(
      mix(.56,.45,smoothstep(.015,.16,viewLuma)),.58,viewSkin);
      roughnessFactor=mix(roughnessFactor,.87,viewCloth);`);
}

function applySurface(record, enabled) {
  const {material, role, original} = record;
  if(record.enabled===enabled)return;
  record.enabled = enabled;
  if(enabled) {
    const gr=role.startsWith('gr-');
    const details=maps.get(gr?role:'grain-weave');
    material.normalMap = details;
    material.roughnessMap = gr?details:null;
    material.roughness = 1;
    material.metalness = 0;
    material.normalScale.setScalar(1);
    material.onBeforeCompile = function(shader, renderer) {
      original.compile.call(this,shader,renderer);
      if(!gr){legacyFinish(shader,role);return;}
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',packedNormal)
        .replace('#include <map_fragment>',`#include <map_fragment>
          // Old diffuse sheets bake shadows into yarn valleys down to absolute black.
          // Restore the dark dye's reflectance while retaining the original logos.
          float sourceLight=dot(diffuseColor.rgb,vec3(.213,.715,.072));
          diffuseColor.rgb+=${role==='gr-glove'?'vec3(.017,.018,.020)':'vec3(.003,.004,.006)'}
            *(1.-smoothstep(.012,.19,sourceLight));`);
    };
    material.customProgramCacheKey = () => original.key + '-ship-hand-' + role + '-1';
  } else {
    material.normalMap=original.normalMap;material.roughnessMap=original.roughnessMap;
    material.roughness=original.roughness;material.metalness=original.metalness;
    material.normalScale.copy(original.normalScale);
    material.onBeforeCompile=original.compile;material.customProgramCacheKey=original.keyFunction;
  }
  material.needsUpdate=true;
}

export function registerTransportHandMaterial(material,role) {
  if(!role || !material.isMeshStandardMaterial || material.normalMap || material.roughnessMap || records.has(material))return;
  const record={material,role,enabled:false,original:{normalMap:material.normalMap,roughnessMap:material.roughnessMap,
    roughness:material.roughness,metalness:material.metalness,normalScale:material.normalScale.clone(),
    compile:material.onBeforeCompile,key:material.customProgramCacheKey(),keyFunction:material.customProgramCacheKey}};
  records.set(material,record);
  if(active && ready)applySurface(record,true);
}

export function setTransportHandSurfaces(enabled) {
  active=!!enabled;
  if(!active) {
    for(const record of records.values())applySurface(record,false);
    return Promise.resolve(false);
  }
  if(!loading) {
    const roles=['gr-glove','gr-sleeve','grain-weave'];
    loading=Promise.allSettled(roles.filter(name=>!maps.has(name)).map(async name=>{
      maps.set(name,await detailMap(name));
    })).then(results=>{
      const failure=results.find(result=>result.status==='rejected');
      if(failure)throw failure.reason;
      ready=true;
      return true;
    }).catch(error=>{
      loading=null;
      console.warn('运输船手部细节贴图加载失败，将继续使用原材质',error);
      return false;
    });
  }
  return loading.then(loaded=>{
    if(loaded && active)for(const record of records.values())applySurface(record,true);
    return loaded && active;
  });
}
