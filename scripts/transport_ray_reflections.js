import * as THREE from 'three';
import { createTransportActorReflections } from './transport_actor_reflections.js?v=ship-daylight-1';
import { deckFilmGLSL } from './transport_damp.js?v=shared-film-1';
import { reflectedLightGLSL } from './transport_reflected_light.js?v=ship-daylight-1';

const DECK_Y = .0254;
const DATA_WIDTH = 512;
const STRIDE = 24;
const LEAF_SIZE = 5;
const MAX_NODES = 384;

function squaredGradient(ab,ac,bb,bc,cc,det) {
  return (cc*ab*ab+bb*ac*ac-2*bc*ab*ac)/det;
}

function packTexture(values) {
  const height = Math.ceil(values.length / (DATA_WIDTH * 4));
  const data = new Float32Array(DATA_WIDTH * height * 4);
  data.set(values);
  const texture = new THREE.DataTexture(data, DATA_WIDTH, height, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return texture;
}

function packMaterials(maps, size, coatings) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  const data = new Uint8Array(size * size * 4 * maps.length);
  for (const [index, map] of maps.entries()) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    if (map?.image) {
      if (map.flipY) ctx.setTransform(1, 0, 0, -1, 0, size);
      ctx.drawImage(map.image, 0, 0, size, size);
    } else {
      ctx.fillStyle = '#949ca0';
      ctx.fillRect(0, 0, size, size);
    }
    const rgba=ctx.getImageData(0,0,size,size).data;
    const coating=coatings[index];
    // These two batches are opaque. Their otherwise unused atlas alpha can
    // hold the original paint coverage through the same mip chain as colour.
    if(coating?.side){
      ctx.drawImage(coating.wear.image,0,0,size,size);
      const wear=ctx.getImageData(0,0,size,size).data;
      for(let i=0;i<rgba.length;i+=4)rgba[i+3]=255-wear[i];
    }else if(coating){
      const mask=new Uint8Array(256);
      for(let g=0;g<256;g++){
        const linear=THREE.ColorManagement.toWorkingColorSpace(new THREE.Color(0,g/255,0),THREE.SRGBColorSpace).g;
        mask[g]=Math.round(255*(1-THREE.MathUtils.smoothstep(linear,.32,.56)));
      }
      for(let i=0;i<rgba.length;i+=4)rgba[i+3]=mask[rgba[i+1]];
    }
    data.set(rgba, index * size * size * 4);
  }
  const texture = new THREE.DataArrayTexture(data, size, size, maps.length);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function buildTransportRayScene(proxies, includeLowerSurfaces = false) {
  proxies.updateWorldMatrix(true, true);
  const triangleData = [];
  const triangles = [];
  const maps = [], coatings = [];
  const vertex = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const uv = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  const lightUV = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  const edgeAB=new THREE.Vector3(),edgeAC=new THREE.Vector3();
  const atlasSize=includeLowerSurfaces?64:128;
  let lightMap;
  for (const mesh of proxies.children) {
    const position = mesh.geometry.attributes.position;
    const texCoord = mesh.geometry.attributes.uv;
    const bakedCoord = mesh.geometry.attributes.uv1;
    const alphaTest = mesh.material.alphaTest;
    const map = mesh.material.map;
    const coating=!includeLowerSurfaces && mesh.material.userData.shipCoating;
    const colours=coating?mesh.geometry.attributes.shipCoating.array:null;
    const layer = maps.length;
    maps.push(map);
    coatings.push(coating);
    lightMap ??= mesh.material.lightMap;
    if (map?.matrixAutoUpdate) map.updateMatrix();
    for (let start=0; start<position.count; start+=3) {
      for (let v=0; v<3; v++) vertex[v].fromBufferAttribute(position,start+v).applyMatrix4(mesh.matrixWorld);
      const [a,b,c] = vertex;
      const lo = [Math.min(a.x,b.x,c.x),Math.min(a.y,b.y,c.y),Math.min(a.z,b.z,c.z)];
      const hi = [Math.max(a.x,b.x,c.x),Math.max(a.y,b.y,c.y),Math.max(a.z,b.z,c.z)];
      // The reflection ray starts just above this plane and only travels up.
      if (!includeLowerSurfaces && hi[1] <= DECK_Y + .018) continue;
      for (let v=0; v<3; v++) {
        uv[v].fromBufferAttribute(texCoord,start+v);
        if (map) uv[v].applyMatrix3(map.matrix);
        lightUV[v].fromBufferAttribute(bakedCoord,start+v);
      }
      const [ua,ub,uc] = uv;
      const [la,lb,lc] = lightUV;
      // Chart scale determines how many atlas texels a reflected pixel covers.
      // The shadow-only caller uses the cutout alpha and never reads this field.
      let texelsPerMetre=0;
      if(!includeLowerSurfaces){
        edgeAB.subVectors(b,a);edgeAC.subVectors(c,a);
        const bb=edgeAB.lengthSq(),cc=edgeAC.lengthSq(),bc=edgeAB.dot(edgeAC);
        const det=Math.max(1e-12,bb*cc-bc*bc);
        const gradU=squaredGradient(ub.x-ua.x,uc.x-ua.x,bb,bc,cc,det);
        const gradV=squaredGradient(ub.y-ua.y,uc.y-ua.y,bb,bc,cc,det);
        texelsPerMetre=atlasSize*Math.sqrt(Math.max(0,gradU,gradV));
      }
      triangles.push({offset:triangleData.length,lo,hi,center:lo.map((x,i)=>(x+hi[i])*.5)});
      // A negative tag identifies an opaque painted face. Three 8-bit
      // multipliers fit exactly in a float; cutout shadow data stays intact.
      const colourOffset=start*3;
      const faceTag=colours?-(1+colours[colourOffset]*65536+colours[colourOffset+1]*256+colours[colourOffset+2]):alphaTest;
      triangleData.push(
        a.x,a.y,a.z,layer,
        b.x-a.x,b.y-a.y,b.z-a.z,ua.x,
        c.x-a.x,c.y-a.y,c.z-a.z,ua.y,
        ub.x-ua.x,ub.y-ua.y,uc.x-ua.x,uc.y-ua.y,
        la.x,la.y,lb.x-la.x,lb.y-la.y,
        lc.x-la.x,lc.y-la.y,faceTag,texelsPerMetre
      );
    }
  }

  const nodes = [];
  const ordered = new Float32Array(triangles.length * STRIDE);
  let nextTriangle = 0;
  function subdivide(items) {
    const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
    const cmin = [Infinity,Infinity,Infinity], cmax = [-Infinity,-Infinity,-Infinity];
    for (const tri of items) {
      for (let axis=0;axis<3;axis++) {
        min[axis]=Math.min(min[axis],tri.lo[axis]);
        max[axis]=Math.max(max[axis],tri.hi[axis]);
        cmin[axis]=Math.min(cmin[axis],tri.center[axis]);
        cmax[axis]=Math.max(cmax[axis],tri.center[axis]);
      }
    }
    const node = nodes.length;
    nodes.push(...min,0,...max,-1);
    if (items.length <= LEAF_SIZE) {
      // Start and length are exact integers in the shared floating-point texture.
      nodes[node+7] = nextTriangle * 8 + items.length;
      for (const tri of items) {
        for (let j=0;j<STRIDE;j++) ordered[nextTriangle*STRIDE+j]=triangleData[tri.offset+j];
        nextTriangle++;
      }
    } else {
      const extent = cmax.map((n,i)=>n-cmin[i]);
      const axis = extent.indexOf(Math.max(...extent));
      items.sort((a,b)=>a.center[axis]-b.center[axis]);
      const middle = items.length >> 1;
      subdivide(items.slice(0,middle));
      subdivide(items.slice(middle));
    }
    // Preorder traversal skips the full subtree on a bounds miss.
    nodes[node+3] = nodes.length / 8;
  }
  if (!triangles.length || !lightMap) throw new Error('Empty transport reflection scene');
  subdivide(triangles);
  return {
    bounds:packTexture(nodes), faces:packTexture(ordered), atlas:packMaterials(maps,atlasSize,coatings), lightMap,
    triangles:triangles.length, nodes:nodes.length/8
  };
}

const vertexShader = `
precision highp float;
in vec3 position;
out vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy,0.,1.);
}`;

export const transportRayBoundsGLSL = `
vec4 fetchPacked(sampler2D data, int index) {
  return texelFetch(data,ivec2(index % ${DATA_WIDTH},index / ${DATA_WIDTH}),0);
}

bool overlaps(vec3 origin,vec3 inverseDir,vec3 lo,vec3 hi,float nearest) {
  vec3 a=(lo-origin)*inverseDir;
  vec3 b=(hi-origin)*inverseDir;
  vec3 entry=min(a,b), exit=max(a,b);
  return max(.015,max(entry.x,max(entry.y,entry.z))) <= min(nearest,min(exit.x,min(exit.y,exit.z)));
}`;

const fragmentShader = `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
#define texture2D texture
uniform sampler2D uBounds, uFaces, uBaked, uRainCover;
uniform sampler2DArray uAtlas;
uniform samplerCube uSky;
uniform mat4 uInverseViewProjection;
uniform vec3 uEye;
uniform float uSkyIntensity,uPixelAngle;
uniform int uNodeCount;
uniform sampler2D uActorReflectionColor,uActorReflectionDepth;
uniform mat4 uActorMirrorVP,uActorMirrorInvVP;
uniform vec4 uActorBounds[3];
uniform int uActorCount;
in vec2 vNdc;
out vec4 rayColour;

${transportRayBoundsGLSL}
${deckFilmGLSL}
${reflectedLightGLSL}

// The actor layer holds the current visible skin in mirror-camera space.
// Reproject along the local water ray, then accept only a surface within
// the ray's pixel footprint. The static BVH can still replace a nearer hit.
bool actorSurface(vec3 origin,vec3 ray,float distanceToDeck,vec4 bounds,
                  inout float nearest,inout vec3 radiance) {
  vec3 toCenter=bounds.xyz-origin;
  float along=dot(toCenter,ray);
  vec3 offset=toCenter-ray*along;
  float chord2=bounds.w*bounds.w-dot(offset,offset);
  if(chord2<=0.)return false;
  float chord=sqrt(chord2);
  if(along+chord<=.01 || along-chord>=nearest)return false;
  float travel=max(.01,along);
  for(int i=0;i<3;i++){
    vec4 clip=uActorMirrorVP*vec4(origin+travel*ray,1.);
    if(clip.w<=0.)break;
    vec2 uv=clip.xy/clip.w*.5+.5;
    if(any(lessThan(uv,vec2(0.))) || any(greaterThanEqual(uv,vec2(1.))))break;
    ivec2 size=textureSize(uActorReflectionDepth,0),pixel=ivec2(uv*vec2(size));
    float depth=texelFetch(uActorReflectionDepth,pixel,0).r;
    if(depth>=1.)break;
    vec2 center=(vec2(pixel)+.5)/vec2(size);
    vec4 p=uActorMirrorInvVP*vec4(center*2.-1.,depth*2.-1.,1.);
    vec3 delta=p.xyz/p.w-origin;
    travel=dot(delta,ray);
    if(travel<=.01 || travel>=nearest || abs(travel-along)>chord+.04)break;
    vec3 separation=delta-travel*ray;
    float footprint=max(.012,uPixelAngle*(distanceToDeck+travel));
    if(dot(separation,separation)<=footprint*footprint){
      vec4 skin=texelFetch(uActorReflectionColor,pixel,0);
      if(skin.a<=.01)break;
      nearest=travel;
      radiance=skin.rgb;
      return true;
    }
  }
  return false;
}

void main() {
  rayColour=vec4(0.);
  vec4 p=uInverseViewProjection*vec4(vNdc,.5,1.);
  vec3 primary=normalize(p.xyz/p.w-uEye);
  if (primary.y>=-.015) return;
  float distanceToDeck=(${DECK_Y}-uEye.y)/primary.y;
  if (distanceToDeck<=0. || distanceToDeck>55.) return;
  vec3 hitDeck=uEye+primary*distanceToDeck;
  vec2 rainUV=(hitDeck.xz+vec2(18.,49.))/vec2(36.,98.);
  if (any(lessThan(rainUV,vec2(0.))) || any(greaterThan(rainUV,vec2(1.)))) return;
  vec2 rain=texture(uRainCover,rainUV).rg;
  if (rain.r*40.-4.-hitDeck.y>.45 || rain.g<.13) return;

  vec3 origin=hitDeck+vec3(0.,.018,0.);
  // Follow the slope of the wet film before tracing, so rain moves the
  // actual intersection instead of sliding a captured reflection image.
  vec2 slope=shipFilmSlope(hitDeck.xz);
  vec3 filmNormal=normalize(vec3(slope.x,1.,slope.y));
  vec3 ray=reflect(primary,filmNormal);
  ray=normalize(vec3(ray.x,max(ray.y,.012),ray.z));
  vec3 inverseDir=(step(0.,ray)*2.-1.)/max(vec3(1e-6),abs(ray));
  float nearest=75.;
  vec3 radiance=texture(uSky,vec3(-ray.x,ray.y,ray.z)).rgb*uSkyIntensity;
  bool actorHit=false;
  for(int i=0;i<3;i++){
    if(i>=uActorCount)break;
    if(actorSurface(origin,ray,distanceToDeck,uActorBounds[i],nearest,radiance))actorHit=true;
  }
  bool hit=false;
  vec3 faceNormal=vec3(0.), albedo=vec3(0.);
  vec2 bakedUV=vec2(0.);
  int node=0;
  for (int stepIndex=0;stepIndex<${MAX_NODES};stepIndex++) {
    if (node>=uNodeCount) break;
    vec4 lo=fetchPacked(uBounds,node*2), hi=fetchPacked(uBounds,node*2+1);
    if (!overlaps(origin,inverseDir,lo.xyz-.001,hi.xyz+.001,nearest)) {
      node=int(lo.w);
      continue;
    }
    node++;
    if (hi.w<0.) continue;
    int leaf=int(hi.w);
    int count=leaf % 8;
    for (int j=0;j<${LEAF_SIZE};j++) {
      if (j>=count) break;
      int index=(leaf/8+j)*6;
      vec4 a=fetchPacked(uFaces,index);
      vec4 b=fetchPacked(uFaces,index+1), c=fetchPacked(uFaces,index+2);
      vec3 crossDir=cross(ray,c.xyz);
      float det=dot(b.xyz,crossDir);
      if (abs(det)<1e-7) continue;
      vec3 fromA=origin-a.xyz;
      float u=dot(fromA,crossDir)/det;
      if (u<0. || u>1.) continue;
      vec3 crossEdge=cross(fromA,b.xyz);
      float v=dot(ray,crossEdge)/det;
      if (v<0. || u+v>1.) continue;
      float t=dot(c.xyz,crossEdge)/det;
      if (t<.015 || t>=nearest) continue;
      vec4 tex=fetchPacked(uFaces,index+3);
      vec4 lm=fetchPacked(uFaces,index+4), extra=fetchPacked(uFaces,index+5);
      vec2 uv=vec2(b.w,c.w)+tex.xy*u+tex.zw*v;
      float mip=log2(max(1.,(t+distanceToDeck)*uPixelAngle*extra.w));
      vec4 paint=textureLod(uAtlas,vec3(uv,a.w),mip);
      if(extra.z<0.){
        float tag=-extra.z-1.;
        vec3 colourBytes=vec3(floor(tag/65536.),mod(floor(tag/256.),256.),mod(tag,256.));
        paint.rgb=reflectedCoating(paint.rgb,colourBytes,paint.a);
      }else if (paint.a<extra.z) continue;
      bakedUV=lm.xy+lm.zw*u+extra.xy*v;
      faceNormal=cross(b.xyz,c.xyz)*sign(det);
      albedo=paint.rgb;
      nearest=t;
      hit=true;
    }
  }
  // Reject unfinished traversals instead of using a possibly occluded hit.
  if (node<uNodeCount) return;
  if(hit)radiance=reflectedPaint(albedo,textureLod(uBaked,bakedUV,0.).rgb,
                                origin+nearest*ray,normalize(faceNormal));
  // Alpha also records geometry versus sky for the coverage-aware composite.
  rayColour=vec4(radiance,(hit || actorHit)?1.:.75);
}`;

export function createTransportRayReflections(proxies, sky, rainCover, filmUniforms, lightingUniforms, renderLook, environment) {
  const actors=createTransportActorReflections(renderLook,environment,lightingUniforms);
  const viewProjection = new THREE.Matrix4();
  const inverseViewProjection = new THREE.Matrix4();
  const screen = new THREE.Scene();
  const ortho = new THREE.Camera();
  const geometry = new THREE.PlaneGeometry(2,2);
  let packed, material, target, timer, pendingQuery;
  let lowResolution=false, framebufferReady=false;
  let reason='', slowGPU=0, slowFrame=0, frames=0, cost=null;

  function disposeQuery(gl) {
    if (pendingQuery) gl.deleteQuery(pendingQuery);
    pendingQuery = null;
  }

  function init(renderer) {
    const gl=renderer.getContext();
    if (!renderer.capabilities.isWebGL2 || gl.isContextLost()) {
      reason='unsupported';
      return false;
    }
    const layers=gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS);
    if (layers<proxies.children.length || renderer.capabilities.maxTextureSize<DATA_WIDTH ||
        !gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision) {
      reason='unsupported';
      return false;
    }
    packed=buildTransportRayScene(proxies);
    timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    material=new THREE.RawShaderMaterial({
      glslVersion:THREE.GLSL3,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false,
      uniforms:{
        uBounds:{value:packed.bounds},uFaces:{value:packed.faces},uAtlas:{value:packed.atlas},
        uBaked:{value:packed.lightMap},uRainCover:{value:rainCover},uSky:{value:sky},
        uInverseViewProjection:{value:inverseViewProjection},uEye:{value:new THREE.Vector3()},
        uSkyIntensity:{value:1},uPixelAngle:{value:0},uNodeCount:{value:packed.nodes},
        ...filmUniforms,...lightingUniforms,...actors.uniforms
      }
    });
    const quad=new THREE.Mesh(geometry,material);
    quad.frustumCulled=false;
    screen.add(quad);
    target=new THREE.WebGLRenderTarget(320,180,{
      type:renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType,
      depthBuffer:false,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true
    });
    target.texture.name='transport-ray-reflection';
    return true;
  }

  function budget(gl, frameMs) {
    if (pendingQuery && gl.getQueryParameter(pendingQuery,gl.QUERY_RESULT_AVAILABLE)) {
      const disjoint=gl.getParameter(timer.GPU_DISJOINT_EXT);
      if (!disjoint) cost=gl.getQueryParameter(pendingQuery,gl.QUERY_RESULT)/1e6;
      disposeQuery(gl);
      if (!disjoint) slowGPU=cost>13?slowGPU+1:Math.max(0,slowGPU-1);
    }
    if (Number.isFinite(frameMs) && frameMs>0) {
      slowFrame=frameMs>48?slowFrame+1:Math.max(0,slowFrame-1);
    }
    if (Math.max(slowGPU,slowFrame)<8) return;
    if (lowResolution) reason='performance';
    lowResolution=true;
    slowGPU=slowFrame=0;
  }

  function render(renderer, scene, camera, frameMs, enemies) {
    if (reason) return false;
    try {
      if (!target && !init(renderer)) return false;
      const gl=renderer.getContext();
      if (gl.isContextLost()) { reason='unsupported'; return false; }
      budget(gl,frameMs);
      if (reason) return false;
      const limit=lowResolution?192:320;
      const width=Math.min(limit,Math.max(112,Math.round(renderer.domElement.width*.24)));
      const height=Math.min(lowResolution?108:180,Math.max(64,Math.round(width/camera.aspect)));
      if (target.width!==width || target.height!==height) {
        target.setSize(width,height);
        framebufferReady=false;
      }
      viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      inverseViewProjection.copy(viewProjection).invert();
      material.uniforms.uEye.value.copy(camera.position);
      material.uniforms.uPixelAngle.value=2/(height*camera.projectionMatrix.elements[5]);
      material.uniforms.uSkyIntensity.value=scene.backgroundIntensity;
      renderer.setRenderTarget(target);
      if (!framebufferReady) {
        framebufferReady=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
        if (!framebufferReady) { reason='unsupported'; return false; }
      }
      const previousError=renderer.debug.onShaderError;
      renderer.debug.onShaderError=(...args)=>{
        reason='unsupported';
        previousError?.(...args);
      };
      let measuring=false;
      try {
        if (timer && !pendingQuery) {
          pendingQuery=gl.createQuery();
          if (pendingQuery) {
            gl.beginQuery(timer.TIME_ELAPSED_EXT,pendingQuery);
            measuring=true;
          }
        }
        if(lowResolution || !enemies?.length)actors.reset();
        else {
          actors.capture(renderer,camera,enemies,width,height);
          renderer.setRenderTarget(target);
        }
        renderer.render(screen,ortho);
      } finally {
        if (measuring) gl.endQuery(timer.TIME_ELAPSED_EXT);
        renderer.debug.onShaderError=previousError;
      }
      if (reason) return false;
      frames++;
      return true;
    } catch {
      reason='unsupported';
      return false;
    } finally {
      if (reason) disposeQuery(renderer.getContext());
      if (reason) actors.reset();
      if (reason==='unsupported' && target) {
        screen.clear();
        target.dispose();material.dispose();
        packed.bounds.dispose();packed.faces.dispose();packed.atlas.dispose();
        packed=material=target=null;
        framebufferReady=false;
      }
    }
  }

  return {
    render,
    actorsMoving: () => actors.moving(),
    reset(renderer) {
      actors.reset();
      if (renderer) disposeQuery(renderer.getContext());
      reason='';slowGPU=slowFrame=0;cost=null;lowResolution=false;
    },
    suspend(renderer) {
      actors.reset();
      if (renderer) disposeQuery(renderer.getContext());
      slowGPU=slowFrame=0;
    },
    get reason() { return reason; },
    get reduced() { return lowResolution; },
    get target() { return target; },
    stats:()=>({frames,triangles:packed?.triangles??0,nodes:packed?.nodes??0,
      width:target?.width??0,height:target?.height??0,gpuMs:cost,reduced:lowResolution,reason,actors:actors.stats()})
  };
}
