import * as THREE from 'three';
import { buildTransportRayScene, transportRayBoundsGLSL } from './transport_ray_reflections.js?v=ship-daylight-1';

const ACTOR_LIMIT = 16;
const POSED_ACTOR_LIMIT = 4;
const BODY_SEGMENTS = [
  ['Pelvis','Neck',.165], ['Head','Head_end',.11],
  ['L_Thigh','L_Calf',.09], ['L_Calf','L_Foot',.068], ['L_Foot','L_Toe0',.065],
  ['R_Thigh','R_Calf',.09], ['R_Calf','R_Foot',.068], ['R_Foot','R_Toe0',.065],
  ['L_UpperArm','L_Forearm',.065], ['L_Forearm','L_Hand',.054],
  ['R_UpperArm','R_Forearm',.065], ['R_Forearm','R_Hand',.054]
];
const COVERAGE_DISTANCE = 64;
const traceFragment = `
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform sampler2D receiverDepth, bounds, faces;
uniform sampler2DArray atlas;
uniform mat4 inverseProjection;
uniform vec3 sunDirection;
uniform bool stratified;
uniform vec4 actors[${ACTOR_LIMIT}];
uniform sampler2D poseSegments;
uniform int poseRows[${ACTOR_LIMIT}];
uniform int actorCount, nodeCount;
in vec2 uv;
out vec4 result;
${transportRayBoundsGLSL}

bool actorBlocks(vec3 origin, vec3 ray, vec4 actor) {
  // Closest point between the ray and the interior of a vertical capsule.
  vec3 fromBase = origin - actor.xyz;
  float radius = .28;
  float low = radius, high = actor.w - radius;
  float t = -dot(fromBase.xz, ray.xz) / max(dot(ray.xz, ray.xz), 1e-5);
  float y = clamp(fromBase.y + max(t, 0.) * ray.y, low, high);
  vec3 fromAxis = fromBase - vec3(0., y, 0.);
  vec3 closest = fromAxis + max(0., -dot(fromAxis, ray)) * ray;
  return dot(closest, closest) < radius * radius;
}

bool posedActorBlocks(vec3 origin, vec3 ray, int row) {
  for (int segment = 0; segment < ${BODY_SEGMENTS.length}; segment++) {
    vec4 start = texelFetch(poseSegments, ivec2(segment * 2, row), 0);
    vec3 end = texelFetch(poseSegments, ivec2(segment * 2 + 1, row), 0).xyz;
    vec3 axis = end - start.xyz;
    vec3 fromStart = origin - start.xyz;
    vec3 across = axis - ray * dot(axis, ray);
    float along = clamp(dot(fromStart, across) / max(1e-7, dot(across, across)), 0., 1.);
    vec3 separation = fromStart - along * axis;
    if (dot(separation, ray) > 0.) {
      along = clamp(dot(fromStart, axis) / max(1e-7, dot(axis, axis)), 0., 1.);
      separation = fromStart - along * axis;
    }
    separation -= min(0., dot(separation, ray)) * ray;
    if (dot(separation, separation) < start.w * start.w) return true;
  }
  return false;
}

float sunVisibility(vec3 position, vec3 ray) {
  vec3 origin = position + ray * .028;
  for (int i = 0; i < ${ACTOR_LIMIT}; i++) {
    if (i >= actorCount) break;
    int row = poseRows[i];
    if (row < 0) {
      if (actorBlocks(origin, ray, actors[i])) return 0.;
    } else {
      vec3 fromActor = origin - actors[i].xyz;
      vec3 separation = fromActor - min(dot(fromActor, ray), 0.) * ray;
      if (dot(separation, separation) < actors[i].w * actors[i].w &&
          posedActorBlocks(origin, ray, row)) return 0.;
    }
  }
  vec3 inverseDir = (step(0., ray) * 2. - 1.) / max(vec3(1e-6), abs(ray));
  int node = 0;
  for (int stepIndex = 0; stepIndex < 384; stepIndex++) {
    if (node >= nodeCount) return 1.;
    vec4 lo = fetchPacked(bounds, node * 2), hi = fetchPacked(bounds, node * 2 + 1);
    if (!overlaps(origin, inverseDir, lo.xyz - .001, hi.xyz + .001, 90.)) {
      node = int(lo.w);
      continue;
    }
    node++;
    if (hi.w < 0.) continue;
    int leaf = int(hi.w);
    for (int j = 0; j < 5; j++) {
      if (j >= leaf % 8) break;
      int index = (leaf / 8 + j) * 6;
      vec4 a = fetchPacked(faces, index);
      vec4 b = fetchPacked(faces, index + 1), c = fetchPacked(faces, index + 2);
      vec3 p = cross(ray, c.xyz);
      float det = dot(b.xyz, p);
      if (abs(det) < 1e-7) continue;
      vec3 fromA = origin - a.xyz;
      float u = dot(fromA, p) / det;
      if (u < 0. || u > 1.) continue;
      vec3 q = cross(fromA, b.xyz);
      float v = dot(ray, q) / det;
      if (v < 0. || u + v > 1.) continue;
      float distance = dot(c.xyz, q) / det;
      if (distance < .015 || distance > 90.) continue;
      float alphaTest = fetchPacked(faces, index + 5).z;
      if (alphaTest > 0.) {
        vec4 offsets = fetchPacked(faces, index + 3);
        vec2 texUV = vec2(b.w, c.w) + offsets.xy * u + offsets.zw * v;
        if (textureLod(atlas, vec3(texUV, a.w), 0.).a < alphaTest) continue;
      }
      return 0.;
    }
  }
  return -1.;
}

void main() {
  result = vec4(0.);
  float depth = texture(receiverDepth, uv).r;
  if (depth >= 1.) return;
  vec2 subpixel = .5 / vec2(textureSize(receiverDepth, 0));
  vec2 uvA = uv + vec2(-subpixel.x, -subpixel.y);
  vec2 uvB = uv + vec2(subpixel.x, -subpixel.y);
  vec2 uvC = uv + vec2(0., subpixel.y);
  vec4 p = inverseProjection * vec4(uv * 2. - 1., depth * 2. - 1., 1.);
  float distance = 1. / p.w;
  if (distance <= 0. || distance >= ${COVERAGE_DISTANCE}.) return;
  vec3 position = p.xyz * distance;
  vec3 side = normalize(cross(sunDirection, vec3(0., 1., 0.)));
  vec3 up = cross(sunDirection, side);
  // Three fixed directions give a stable penumbra during camera motion.
  vec3 originA = position, originB = position, originC = position;
  if (stratified) {
    vec4 pointA = inverseProjection * vec4(uvA * 2. - 1., texture(receiverDepth, uvA).r * 2. - 1., 1.);
    vec4 pointB = inverseProjection * vec4(uvB * 2. - 1., texture(receiverDepth, uvB).r * 2. - 1., 1.);
    vec4 pointC = inverseProjection * vec4(uvC * 2. - 1., texture(receiverDepth, uvC).r * 2. - 1., 1.);
    float tolerance = .035 + distance * .018;
    if (abs(1. / pointA.w - distance) < tolerance) originA = pointA.xyz / pointA.w;
    if (abs(1. / pointB.w - distance) < tolerance) originB = pointB.xyz / pointB.w;
    if (abs(1. / pointC.w - distance) < tolerance) originC = pointC.xyz / pointC.w;
  }
  float a = sunVisibility(originA, normalize(sunDirection + side * .014));
  float b = sunVisibility(originB, normalize(sunDirection - side * .007 + up * .012));
  float c = sunVisibility(originC, normalize(sunDirection - side * .007 - up * .012));
  if (min(a, min(b, c)) < 0.) return;
  float code = floor(distance * (65535. / ${COVERAGE_DISTANCE}.) + .5);
  result = vec4((a + b + c) / 3., floor(code / 256.) / 255., mod(code, 256.) / 255., 1.);
}`;

const receiverFragment = `
uniform sampler2D uShipRayMask;
uniform mat4 uShipRayProjection;
uniform vec2 uShipRaySize;
uniform float uShipRayActive;
float shipRayFilter(float x) {
  x = abs(x);
  float tail=max(0.,2.-x);
  return x < 1. ? 2./3. - x*x + .5*x*x*x : tail*tail*tail/6.;
}
float shipRayVisibility(vec3 position, float raster) {
  if (uShipRayActive < .5) return raster;
  vec4 p = uShipRayProjection * vec4(position, 1.);
  if (p.w <= 0. || p.w >= ${COVERAGE_DISTANCE}.) return raster;
  vec2 coord = (p.xy / p.w * .5 + .5) * uShipRaySize - .5;
  if (any(lessThan(coord, vec2(0.))) || any(greaterThanEqual(coord, uShipRaySize - 1.))) return raster;
  vec2 base = floor(coord), f = fract(coord);
  float weight = 0., visibility = 0.;
  for (int i = 0; i < 16; i++) {
    vec2 offset = vec2(float(i % 4) - 1., float(i / 4) - 1.);
    vec2 sampleUV = (base + offset + .5) / uShipRaySize;
    if (any(lessThan(sampleUV,vec2(0.))) || any(greaterThan(sampleUV,vec2(1.)))) continue;
    vec4 sampleValue = texture2D(uShipRayMask, sampleUV);
    float sampleDepth = dot(sampleValue.gb, vec2(65280., 255.)) * (${COVERAGE_DISTANCE}. / 65535.);
    float range = .11 + p.w * .031;
    vec2 delta = offset - f;
    float w = shipRayFilter(delta.x) * shipRayFilter(delta.y) * sampleValue.a *
      (1. - smoothstep(range * .4, range, abs(sampleDepth - p.w)));
    weight += w;
    visibility += w * sampleValue.r;
  }
  if (weight < .01) return raster;
  return mix(raster, visibility / weight, .94 * smoothstep(.01, .45, weight) * (1. - smoothstep(48., 63., p.w)));
}`;

export function createTransportRayLighting(proxies, sunPosition) {
  const depthScene = new THREE.Scene();
  const screen = new THREE.Scene();
  const quadCamera = new THREE.Camera();
  const projection = new THREE.Matrix4();
  const inverseProjection = new THREE.Matrix4();
  const sunDirection = new THREE.Vector3().fromArray(sunPosition).normalize();
  const mask = { value: null };
  const size = { value: new THREE.Vector2(1, 1) };
  const active = { value: 0 };
  const packedActors = Array.from({ length: ACTOR_LIMIT }, () => new THREE.Vector4());
  const poseRows = new Int32Array(ACTOR_LIMIT);
  const poseData = new Float32Array(POSED_ACTOR_LIMIT * BODY_SEGMENTS.length * 8);
  const poses = new THREE.DataTexture(poseData, BODY_SEGMENTS.length * 2, POSED_ACTOR_LIMIT,
    THREE.RGBAFormat, THREE.FloatType);
  poses.needsUpdate = true;
  const boneCache = new WeakMap();
  const candidates = [];
  const bounds = new THREE.Box3(), jointPosition = new THREE.Vector3(), extent = new THREE.Vector3();
  let posedCount = 0;
  const viewport = new THREE.Vector4(), scissor = new THREE.Vector4();
  let depth, target, trace, packed, lastRenderer, query, timer;
  let requested = false, reduced = false, reason = '', frames = 0;
  let slowFrames = 0, slowGPU = 0, last = -Infinity, gpuMs = null;

  function attach(roots) {
    const materials = new Set();
    for (const root of roots) root.traverse(object => {
      if (object.material?.isMeshStandardMaterial) materials.add(object.material);
    });
    for (const material of materials) {
      const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
      material.onBeforeCompile = function(shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms.uShipRayMask = mask;
        shader.uniforms.uShipRaySize = size;
        shader.uniforms.uShipRayProjection = { value: projection };
        shader.uniforms.uShipRayActive = active;
        const chunk = shader.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin);
        shader.fragmentShader = receiverFragment + chunk.replace(
          'getDirectionalLightInfo( directionalLight, directLight );',
          'getDirectionalLightInfo( directionalLight, directLight );\nvec3 shipUnshadowed = directLight.color;'
        );
        const start = shader.fragmentShader.indexOf('vec3 shipUnshadowed');
        const direct = shader.fragmentShader.indexOf('RE_Direct(', start);
        if (start < 0 || direct < 0) throw new Error('Transport ray lighting requires the directional light shader chunk');
        shader.fragmentShader = shader.fragmentShader.slice(0, direct) + `
          if (uShipRayActive > .5) {
            float raster = clamp(dot(directLight.color, shipUnshadowed) / max(dot(shipUnshadowed, shipUnshadowed), 1e-6), 0., 1.);
            directLight.color = shipUnshadowed * shipRayVisibility(vShipLightPosition, raster);
          }
        ` + shader.fragmentShader.slice(direct);
      };
      material.customProgramCacheKey = () => key + '-transport-ray-sun-1';
    }
  }

  function init(renderer, gl) {
    if (!renderer.capabilities.isWebGL2 || gl.isContextLost() ||
        gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) < proxies.children.length ||
        renderer.capabilities.maxTextureSize < 512 || !gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision) return false;
    packed = buildTransportRayScene(proxies, true);
    depth = new THREE.WebGLRenderTarget(1, 1, {
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
    });
    depth.depthTexture.minFilter = depth.depthTexture.magFilter = THREE.NearestFilter;
    const receivers = new THREE.Group();
    receivers.scale.copy(proxies.scale);
    const opaque = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    for (const source of proxies.children) {
      const material = source.material.alphaTest ? new THREE.MeshDepthMaterial({
        side: THREE.DoubleSide, map: source.material.map, alphaTest: source.material.alphaTest
      }) : opaque;
      receivers.add(new THREE.Mesh(source.geometry, material));
    }
    depthScene.add(receivers);
    target = new THREE.WebGLRenderTarget(1, 1, {
      depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter
    });
    target.texture.name = 'transport-ray-sun';
    mask.value = target.texture;
    trace = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: `in vec3 position; out vec2 uv;
        void main() { uv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: traceFragment,
      uniforms: {
        receiverDepth: { value: depth.depthTexture }, bounds: { value: packed.bounds },
        faces: { value: packed.faces }, atlas: { value: packed.atlas },
        nodeCount: { value: packed.nodes }, inverseProjection: { value: inverseProjection },
        sunDirection: { value: sunDirection }, stratified: { value: false },
        actors: { value: packedActors }, actorCount: { value: 0 },
        poseSegments: { value: poses }, poseRows: { value: poseRows }
      }
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), trace);
    quad.frustumCulled = false;
    screen.add(quad);
    timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    return true;
  }

  function suspend() {
    active.value = 0;
    last = -Infinity;
    if (query) lastRenderer.getContext().deleteQuery(query);
    query = null;
  }

  function packActors(enemies, eye) {
    candidates.length = 0;
    for (const enemy of enemies) {
      if (!enemy.dead && enemy.group.visible && enemy.group.position.distanceToSquared(eye) <= 70 * 70)
        candidates.push(enemy);
    }
    candidates.sort((left,right)=>left.group.position.distanceToSquared(eye)-right.group.position.distanceToSquared(eye));
    const count = Math.min(candidates.length, ACTOR_LIMIT);
    posedCount = 0;
    for (let index = 0; index < count; index++) {
      const enemy = candidates[index], feet = enemy.group.position;
      packedActors[index].set(feet.x, feet.y, feet.z, enemy.crouching ? 1.30 : 1.78);
      poseRows[index] = -1;
      const model = enemy.rig?.fox;
      if (!model || reduced || posedCount >= POSED_ACTOR_LIMIT || feet.distanceToSquared(eye) > 24 * 24) continue;
      if (!boneCache.has(model)) {
        const bones = BODY_SEGMENTS.map(([start,end])=>[
          model.getObjectByName('Bip01_'+start), model.getObjectByName('Bip01_'+end)
        ]);
        boneCache.set(model,bones.every(pair=>pair.every(Boolean)) ? bones : null);
      }
      const bones = boneCache.get(model);
      if (!bones) continue;
      model.updateWorldMatrix(true,true);
      bounds.makeEmpty();
      let offset = posedCount * BODY_SEGMENTS.length * 8;
      for (let segment = 0; segment < bones.length; segment++) {
        for (const joint of bones[segment]) {
          jointPosition.setFromMatrixPosition(joint.matrixWorld);
          jointPosition.toArray(poseData,offset);
          poseData[offset+3] = BODY_SEGMENTS[segment][2];
          bounds.expandByPoint(jointPosition);
          offset += 4;
        }
      }
      bounds.getCenter(jointPosition);
      const radius = bounds.getSize(extent).length() * .5 + .17;
      packedActors[index].set(jointPosition.x,jointPosition.y,jointPosition.z,radius);
      poseRows[index] = posedCount++;
    }
    if (posedCount) poses.needsUpdate = true;
    trace.uniforms.actorCount.value = count;
  }

  function capture(renderer, camera, frameMs, enemies) {
    if (!requested || reason) return;
    const gl = renderer.getContext();
    lastRenderer = renderer;
    if (gl.isContextLost()) { reason = 'unsupported'; suspend(); return; }
    if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) {
        gpuMs = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
        slowGPU = gpuMs > 13 ? slowGPU + 1 : Math.max(0, slowGPU - 1);
      }
      gl.deleteQuery(query);
      query = null;
    }
    if (Number.isFinite(frameMs)) slowFrames = frameMs > 48 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (Math.max(slowFrames, slowGPU) >= 10) {
      if (reduced) { reason = 'performance'; suspend(); return; }
      reduced = true;
      slowFrames = slowGPU = 0;
    }
    const now = performance.now();
    if (now - last < (reduced ? 50 : 1000 / 30)) return;
    const oldTarget = renderer.getRenderTarget(), oldAuto = renderer.autoClear;
    const oldScissor = renderer.getScissorTest(), oldXR = renderer.xr.enabled;
    const oldError = renderer.debug.onShaderError;
    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    let measuring = false;
    try {
      if (!target && !init(renderer, gl)) { reason = 'unsupported'; return; }
      renderer.debug.onShaderError = (...args) => {
        reason = 'unsupported';
        oldError?.(...args);
      };
      const width = Math.min(reduced ? 224 : 448, Math.max(112, Math.round(renderer.domElement.width * .35)));
      const height = Math.max(36, Math.min(reduced ? 126 : 252, Math.round(width / camera.aspect)));
      const depthScale = reduced ? 1 : 2;
      if (target.width !== width || target.height !== height || depth.width !== width * depthScale) {
        depth.setSize(width * depthScale, height * depthScale);
        target.setSize(width, height);
        size.value.set(width, height);
      }
      trace.uniforms.stratified.value = !reduced;
      packActors(enemies,camera.position);
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      inverseProjection.copy(projection).invert();
      renderer.autoClear = true;
      renderer.xr.enabled = false;
      renderer.setScissorTest(false);
      if (timer && !query && !gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) {
        query = gl.createQuery();
        if (query) {
          gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
          measuring = true;
        }
      }
      renderer.setRenderTarget(depth);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { reason = 'unsupported'; return; }
      renderer.render(depthScene, camera);
      renderer.setRenderTarget(target);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { reason = 'unsupported'; return; }
      renderer.render(screen, quadCamera);
      if (!reason) { active.value = 1; frames++; last = now; }
    } catch (error) {
      reason = 'unsupported';
      console.warn('Transport ray-traced sun fell back to raster shadows', error);
    } finally {
      if (measuring) gl.endQuery(timer.TIME_ELAPSED_EXT);
      if (reason) suspend();
      renderer.debug.onShaderError = oldError;
      renderer.setRenderTarget(oldTarget);
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(oldScissor);
      renderer.xr.enabled = oldXR;
      renderer.autoClear = oldAuto;
    }
  }

  return {
    attach, capture, suspend,
    get active() { return !!active.value; },
    setEnabled(value) {
      if (requested === value) return;
      requested = value;
      reason = '';
      reduced = false;
      gpuMs = null;
      slowFrames = slowGPU = 0;
      suspend();
    },
    status: () => ({ requested, active: !!active.value, reason, frames, reduced, gpuMs,
      width: target?.width ?? 0, height: target?.height ?? 0,
      triangles: packed?.triangles ?? 0, actors: trace?.uniforms.actorCount.value ?? 0, posedActors: posedCount })
  };
}
