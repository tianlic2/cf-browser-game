import * as THREE from 'three';
import { reflectedSunGLSL } from './transport_reflected_light.js?v=ship-daylight-1';

const ACTORS = 3;
const MAX_DISTANCE = 24;
const DECK_Y = .0254;
const MAX_GUN_DRAWS = 5;
const MAX_GUN_TRIANGLES = 9000;

function visibleInHierarchy(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

function gunParts(rifle) {
  const meshes = [];
  let draws = 0, triangles = 0;
  rifle.traverse(node => {
    if (!node.isMesh || node.isInstancedMesh || node.isBatchedMesh) return;
    const length = node.geometry.index?.count ?? node.geometry.attributes.position?.count ?? 0;
    if (!length) return;
    draws += Array.isArray(node.material) ? node.geometry.groups.length : 1;
    triangles += length / 3;
    meshes.push(node);
  });
  return draws <= MAX_GUN_DRAWS && triangles <= MAX_GUN_TRIANGLES ? meshes : [];
}

export function createTransportActorReflections(renderLook, environment, lightingUniforms) {
  const scene = new THREE.Scene(), mirror = new THREE.PerspectiveCamera();
  scene.environment = environment;
  scene.add(new THREE.HemisphereLight(renderLook.hemiSky, renderLook.hemiGround, renderLook.hemiIntensity));
  const sun = new THREE.DirectionalLight(renderLook.sunColor, renderLook.sunIntensity);
  sun.position.fromArray(renderLook.sunPosition);
  scene.add(sun);
  const uniforms = {
    uActorReflectionColor: { value: null }, uActorReflectionDepth: { value: null },
    uActorMirrorVP: { value: new THREE.Matrix4() }, uActorMirrorInvVP: { value: new THREE.Matrix4() },
    uActorBounds: { value: Array.from({length: ACTORS}, () => new THREE.Vector4()) },
    uActorCount: { value: 0 }, uActorMirrorEnabled: { value: 0 },
  };
  const candidates = [], captured = [], proxies = new WeakMap(), rifles = new WeakMap();
  const materials = new WeakMap();
  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
  const direction = new THREE.Vector3(), eye = new THREE.Vector3();
  const previousClear = new THREE.Color(), viewport = new THREE.Vector4(), scissor = new THREE.Vector4();
  const actorMeshes = new THREE.Group();
  scene.add(actorMeshes);
  let target, checked = false, unavailable = false;
  let frames = 0, actors = 0, guns = 0, calls = 0, triangles = 0;

  function reset() {
    uniforms.uActorMirrorEnabled.value = 0;
    uniforms.uActorCount.value = 0;
    captured.length = 0;
    actors = guns = calls = triangles = 0;
    if (actorMeshes.children.length) actorMeshes.clear();
  }

  function reflectedMaterial(source) {
    if (!lightingUniforms || !(source.isMeshStandardMaterial || source.isMeshPhongMaterial ||
        source.isMeshLambertMaterial)) return source;
    if (materials.has(source)) return materials.get(source);
    const material = source.clone();
    material.color = source.color;
    material.emissive = source.emissive;
    const key = source.customProgramCacheKey();
    material.onBeforeCompile = function(shader, renderer) {
      source.onBeforeCompile.call(this, shader, renderer);
      Object.assign(shader.uniforms, lightingUniforms);
      shader.vertexShader = 'varying vec3 vMirrorActorWorld;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\nvMirrorActorWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
      const direct = 'getDirectionalLightInfo( directionalLight, directLight );';
      shader.fragmentShader = 'varying vec3 vMirrorActorWorld;\n' + reflectedSunGLSL + '\n' + shader.fragmentShader
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin)
        .replace(direct, direct + '\ndirectLight.color *= reflectedSunVisibility(vMirrorActorWorld, inverseTransformDirection(normal,viewMatrix));');
    };
    material.customProgramCacheKey = () => key + '-ship-mirror-actor-sun-1';
    materials.set(source, material);
    return material;
  }

  function addProxy(source, foxPart) {
    if (!visibleInHierarchy(source)) return;
    let entry = proxies.get(source);
    if (!entry) {
      const proxy = source.isSkinnedMesh ? new THREE.SkinnedMesh(source.geometry, source.material) :
        new THREE.Mesh(source.geometry, source.material);
      if (source.isSkinnedMesh) {
        proxy.bindMode = source.bindMode;
        proxy.bindMatrix.copy(source.bindMatrix);
        proxy.bindMatrixInverse.copy(source.bindMatrixInverse);
        proxy.skeleton = source.skeleton;
        proxy.boundingSphere = new THREE.Sphere();
      }
      proxy.matrixAutoUpdate = false;
      proxy.frustumCulled = false;
      entry = { proxy, material: null };
      proxies.set(source, entry);
    }
    const proxy = entry.proxy;
    if (entry.material !== source.material) {
      proxy.material = Array.isArray(source.material) ? source.material.map(reflectedMaterial) :
        foxPart ? [reflectedMaterial(source.material)] : reflectedMaterial(source.material);
      entry.material = source.material;
    }
    proxy.matrix.copy(source.matrixWorld);
    proxy.matrixWorldNeedsUpdate = true;
    proxy.morphTargetInfluences = source.morphTargetInfluences;
    actorMeshes.add(proxy);
  }

  function capture(renderer, camera, enemies, width, height) {
    reset();
    if (unavailable || !enemies?.length || !renderer.capabilities.isWebGL2) return false;
    camera.getWorldPosition(eye);
    if (eye.y <= DECK_Y + .06) return false;
    camera.getWorldDirection(direction);
    direction.y = -direction.y;
    mirror.position.set(eye.x, 2 * DECK_Y - eye.y, eye.z);
    mirror.up.setFromMatrixColumn(camera.matrixWorld, 1);
    mirror.up.y = -mirror.up.y;
    mirror.lookAt(direction.add(mirror.position));
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirror.near = camera.near;
    mirror.far = camera.far;
    mirror.updateMatrixWorld(true);
    uniforms.uActorMirrorVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    uniforms.uActorMirrorInvVP.value.copy(uniforms.uActorMirrorVP.value).invert();
    frustum.setFromProjectionMatrix(uniforms.uActorMirrorVP.value);
    candidates.length = 0;
    for (const actor of enemies) {
      if (!actor?.rig?.fox || actor.dead || !actor.group.parent || !visibleInHierarchy(actor.group) ||
          actor.group.position.distanceToSquared(eye) > MAX_DISTANCE * MAX_DISTANCE) continue;
      sphere.center.copy(actor.group.position);
      sphere.center.y += .85;
      sphere.radius = 1.55;
      if (sphere.center.y + sphere.radius <= DECK_Y || !frustum.intersectsSphere(sphere)) continue;
      candidates.push(actor);
    }
    candidates.sort((left, right) => left.group.position.distanceToSquared(eye) -
      right.group.position.distanceToSquared(eye));
    for (const actor of candidates) {
      if (actors >= ACTORS) break;
      const rig = actor.rig;
      actor.group.updateWorldMatrix(true, true);
      const initialMeshes = actorMeshes.children.length;
      for (const mesh of rig.meshes) {
        if (mesh.isSkinnedMesh && mesh.userData.part) addProxy(mesh, true);
      }
      if (actorMeshes.children.length === initialMeshes) continue;
      if (rig.rifle && rig.mount.visible) {
        if (!rifles.has(rig.rifle)) rifles.set(rig.rifle, gunParts(rig.rifle));
        const initialGunMeshes = actorMeshes.children.length;
        for (const mesh of rifles.get(rig.rifle)) addProxy(mesh, false);
        if (actorMeshes.children.length > initialGunMeshes) guns++;
      }
      const feet = actor.group.position;
      uniforms.uActorBounds.value[actors++].set(feet.x, feet.y + .85, feet.z, 1.55);
      captured.push(actor);
    }
    if (!actors) return false;

    if (!target) {
      target = new THREE.WebGLRenderTarget(1, 1, {
        type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
        depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
        minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
      });
      target.texture.colorSpace = THREE.LinearSRGBColorSpace;
      target.texture.name = 'transport-actor-reflection-color';
      target.depthTexture.name = 'transport-actor-reflection-depth';
      uniforms.uActorReflectionColor.value = target.texture;
      uniforms.uActorReflectionDepth.value = target.depthTexture;
    }
    const actorWidth = Math.min(320, Math.max(1, Math.round(width)));
    const actorHeight = Math.min(180, Math.max(1, Math.round(height)));
    if (actorWidth !== target.width || actorHeight !== target.height) {
      target.setSize(actorWidth, actorHeight);
      checked = false;
    }
    const previousTarget = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
    const previousAuto = renderer.autoClear, previousScissor = renderer.getScissorTest();
    const previousShadow = renderer.shadowMap.enabled, previousXR = renderer.xr.enabled;
    const previousTone = renderer.toneMapping;
    renderer.getClearColor(previousClear);
    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    try {
      renderer.xr.enabled = false;
      renderer.shadowMap.enabled = false;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.autoClear = false;
      renderer.setScissorTest(false);
      renderer.setRenderTarget(target);
      if (!checked) {
        const gl = renderer.getContext();
        checked = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        if (!checked) { unavailable = true; reset(); return false; }
      }
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      const beforeCalls = renderer.info.autoReset ? 0 : renderer.info.render.calls;
      const beforeTriangles = renderer.info.autoReset ? 0 : renderer.info.render.triangles;
      renderer.render(scene, mirror);
      calls = renderer.info.render.calls - beforeCalls;
      triangles = renderer.info.render.triangles - beforeTriangles;
      uniforms.uActorMirrorEnabled.value = 1;
      uniforms.uActorCount.value = actors;
      frames++;
      return true;
    } finally {
      renderer.setRenderTarget(previousTarget);
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(previousScissor);
      renderer.setClearColor(previousClear, alpha);
      renderer.autoClear = previousAuto;
      renderer.toneMapping = previousTone;
      renderer.shadowMap.enabled = previousShadow;
      renderer.xr.enabled = previousXR;
    }
  }
  const moving = () => captured.some(actor => !actor.dead && actor.group.visible &&
    (actor.motionSpeed > .12 || actor.airborne || Math.abs(actor.turnRate || 0) > .3));
  return { capture, uniforms, reset, moving, stats: () => ({
    active: !!uniforms.uActorMirrorEnabled.value, unavailable, frames, actors, guns, calls, triangles,
    width: target?.width ?? 0, height: target?.height ?? 0,
  }) };
}
