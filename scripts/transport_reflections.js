import * as THREE from 'three';
import {outerEnd,sheerAt} from './transport_refit_layout.js';
import { createTransportRayReflections } from './transport_ray_reflections.js?v=voyage-2';
import { createReflectedLight, reflectedLightGLSL } from './transport_reflected_light.js?v=ship-daylight-1';

// One small, linear-HDR cache serves whichever horizontal surface the camera
// can actually see. Original BSP proxies keep this pass independent of the
// fine crate/cabinet/fastener geometry used by the main camera.
export function createTransportReflections(proxies,background,environment,rainCover,filmUniforms,renderLook,worldSun,skyAccess) {
  const root=new THREE.Group();root.name='transport-wet-reflections';
  const reflected=new THREE.Scene();reflected.add(proxies);
  const mirror=new THREE.PerspectiveCamera(),matrix=new THREE.Matrix4();
  const target=new THREE.WebGLRenderTarget(1024,576,{type:THREE.HalfFloatType,depthBuffer:true,
    minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true});
  target.texture.name='transport-planar-reflection';target.texture.colorSpace=THREE.LinearSRGBColorSpace;
  reflected.background=background;reflected.environment=environment;
  reflected.fog=new THREE.Fog(0xb4bdc1,42,185);
  reflected.add(new THREE.HemisphereLight(renderLook.hemiSky,renderLook.hemiGround,renderLook.hemiIntensity));
  const sun=new THREE.DirectionalLight(renderLook.sunColor,renderLook.sunIntensity);
  sun.position.fromArray(renderLook.sunPosition);
  reflected.add(sun);
  const actors=new Map(),normal=new THREE.Vector3(0,1,0),clip=new THREE.Plane(),clipVector=new THREE.Vector4(),corner=new THREE.Vector4();
  const eye=new THREE.Vector3(),look=new THREE.Vector3(),up=new THREE.Vector3(),forward=new THREE.Vector3();
  const oldViewport=new THREE.Vector4(),oldScissor=new THREE.Vector4();
  const lastEye=new THREE.Vector3(Infinity,0,0),lastDirection=new THREE.Vector3();
  const active={value:0},texture={value:target.texture},projection={value:matrix},texel={value:new THREE.Vector2(1/1024,1/576)};
  const lighting=createReflectedLight(renderLook,worldSun,skyAccess);
  for(const proxy of proxies.children){
    if(!proxy.geometry.attributes.normal)proxy.geometry.computeVertexNormals();
    const coating=proxy.material.userData.shipCoating;
    proxy.material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,lighting.uniforms);
      if(coating){
        shader.vertexShader='attribute vec3 shipCoating; varying vec3 vShipCoating;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nvShipCoating=255.*shipCoating;');
        if(coating.side)shader.uniforms.uFreightWear={value:coating.wear};
        shader.fragmentShader='varying vec3 vShipCoating;\n'+
          (coating.side?'uniform sampler2D uFreightWear;\n':'')+shader.fragmentShader.replace(
            '#include <map_fragment>',`#include <map_fragment>
            diffuseColor.rgb=reflectedCoating(diffuseColor.rgb,vShipCoating,
              ${coating.side?'1.-texture2D(uFreightWear,vMapUv).r':'1.-smoothstep(.32,.56,sampledDiffuseColor.g)'});`);
      }
      const varyings='varying vec3 vReflectedWorld;\nvarying vec3 vReflectedNormal;\n';
      shader.vertexShader=varyings+shader.vertexShader.replace(
        '#include <project_vertex>',`#include <project_vertex>
        vReflectedWorld=(modelMatrix*vec4(transformed,1.)).xyz;
        vReflectedNormal=mat3(modelMatrix)*normal;`);
      shader.fragmentShader=varyings+reflectedLightGLSL+'\n'+shader.fragmentShader.replace(
        'vec3 outgoingLight = reflectedLight.indirectDiffuse;',`
        vec3 face=normalize(vReflectedNormal);
        if(dot(face,cameraPosition-vReflectedWorld)<0.)face=-face;
        vec3 outgoingLight=reflectedPaint(diffuseColor.rgb,lightMapTexel.rgb,vReflectedWorld,face);`);
    };
    proxy.material.customProgramCacheKey=()=>'transport-reflected-paint-bounce-2'+
      (coating?(coating.side?'-panel':'-door'):'');
  }
  const ray=createTransportRayReflections(proxies,background,rainCover,filmUniforms,lighting.uniforms,renderLook,environment);
  let rayRequested=false, lastRenderer;
  let last=-Infinity,plane=0,frames=0,calls=0,triangles=0,enabled=true;
  let captureFailures=0,lastCaptureError='',failureReported=false;

  function attach(material,kind) {
    const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      Object.assign(shader.uniforms,{uHarbourReflection:texture,uHarbourProjection:projection,uHarbourMode:active,uHarbourTexel:texel});
      shader.vertexShader='varying vec3 vHarbourReflectionPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 harbourPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          harbourPosition=instanceMatrix*harbourPosition;
        #endif
        vHarbourReflectionPosition=(modelMatrix*harbourPosition).xyz;`);
      shader.fragmentShader=`varying vec3 vHarbourReflectionPosition;
        uniform sampler2D uHarbourReflection;uniform mat4 uHarbourProjection;
        uniform float uHarbourMode;uniform vec2 uHarbourTexel;\n`+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 harbourNormal=inverseTransformDirection(normal,viewMatrix);
        vec3 harbourEye=normalize(cameraPosition-vHarbourReflectionPosition);
        float harbourFresnel=.02+.98*pow(1.-clamp(dot(harbourNormal,harbourEye),0.,1.),5.);
        vec4 projectedHarbour=uHarbourProjection*vec4(vHarbourReflectionPosition,1.);
        vec2 harbourUv=projectedHarbour.xy/max(.0001,projectedHarbour.w);
        float harbourEdge=min(min(harbourUv.x,harbourUv.y),min(1.-harbourUv.x,1.-harbourUv.y));
        float rayMode=${kind==='deck'?'step(2.5,uHarbourMode)':'0.'};
        float harbourValid=smoothstep(.005,.045,harbourEdge)*step(.001,projectedHarbour.w)
          *max(rayMode,1.-step(.1,abs(uHarbourMode-${kind==='deck'?'1.':'2.'})));
        harbourUv+=harbourNormal.xz*${kind==='deck'?'.003*(1.-rayMode)':'.016'};
        float harbourSpread=${kind==='deck'?'mix(1.9,6.8,roughnessFactor)':'5.'};
        float harbourMip=${kind==='deck'?'mix(.45,2.5,roughnessFactor)':'1.5'};
        vec2 blur=uHarbourTexel*mix(harbourSpread,mix(.65,1.5,roughnessFactor),rayMode);
        float sampleMip=mix(harbourMip,mix(.15,1.15,roughnessFactor),rayMode);
        vec4 harbourSample=(texture2D(uHarbourReflection,harbourUv+blur,sampleMip)+
          texture2D(uHarbourReflection,harbourUv-blur,sampleMip))*.5;
        // A missed/uncleared capture texel must not paint a dark tile onto
        // the deck. Half-float overflow/NaN also fails these comparisons.
        bool harbourFinite=all(greaterThanEqual(harbourSample,vec4(0.))) &&
          all(lessThanEqual(harbourSample,vec4(65504.)));
        if(!harbourFinite) harbourSample=vec4(0.);
        harbourValid*=smoothstep(.015,.15,harbourSample.a);
        float harbourCoverage=${kind==='deck'?`wetFilm
          *(1.-smoothstep(.04,.10,abs(vHarbourReflectionPosition.y-.0254)))
          *mix(.31,1.,smoothstep(.43,.95,contact))`:'1.'};
        float harbourAmount=harbourValid*harbourCoverage*(${kind==='deck'?'.035+.48':'.08+.50'}*harbourFresnel);
        ${kind==='deck'?`
        if(rayMode>.5){
          float grazing=1.-clamp(dot(harbourNormal,harbourEye),0.,1.);
          float geometryHit=smoothstep(.77,.96,harbourSample.a);
          float wetGloss=pow(harbourCoverage,.58);
          float hitCoverage=smoothstep(.30,.73,harbourSample.a);
          harbourAmount=harbourValid*hitCoverage*wetGloss*
            (.20+.74*pow(grazing,2.1))*mix(.60,1.,geometryHit);
        }
        `:''}
        outgoingLight=mix(outgoingLight,harbourSample.rgb,clamp(harbourAmount,0.,mix(.52,.66,rayMode)));
        #include <opaque_fragment>`);
    };
    material.customProgramCacheKey=()=>key+'-transport-reflection-'+kind+'-wet-film-4';
  }
  function visible(o){for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;}
  function capture(renderer,scene,camera,force=false,frameMs,enemies){
    if(!enabled){active.value=0;return;}
    // A map switch invalidates the world shadow. Let the first main draw
    // populate it before displaying a reflection shaded by that depth map.
    if(!force && worldSun?.castShadow && renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate){
      active.value=0;last=-Infinity;return;
    }
    lastRenderer=renderer;
    if(!renderer.extensions.has('EXT_color_buffer_float')&&target.texture.type!==THREE.UnsignedByteType)target.texture.type=THREE.UnsignedByteType;
    const width=Math.min(1024,Math.max(256,Math.ceil(renderer.domElement.width*.75/128)*128));
    const height=Math.min(576,Math.max(144,Math.round(width*renderer.domElement.height/renderer.domElement.width/32)*32));
    if(width!==target.width||height!==target.height){target.setSize(width,height);texel.value.set(1/width,1/height);last=-Infinity;}
    const now=performance.now()/1000;camera.getWorldDirection(forward);
    // An aft-facing camera on the cargo apron can still see a wet deck.
    const seaView=camera.position.y>1.6&&((Math.abs(camera.position.x)>(sheerAt(camera.position.z)-3.18)&&forward.x*Math.sign(camera.position.x)>.35)||
      (Math.abs(camera.position.z)>outerEnd-3&&forward.z*Math.sign(camera.position.z)>.25));
    let mode=seaView?2:rayRequested&&!ray.reason?3:1;
    const y=seaView?-3.42:.0254;
    const changed=mode!==plane||lastEye.distanceToSquared(camera.position)>.04||lastDirection.dot(forward)<.998||
      (mode===3 && ray.actorsMoving());
    if(!force&&mode===plane&&now-last<(changed?1/24:1/12))return;
    if(camera.position.y<=y+.08){active.value=0;return;}
    const previousTarget=renderer.getRenderTarget(),previousTone=renderer.toneMapping,previousAuto=renderer.autoClear;
    const previousClip=renderer.clippingPlanes,previousShadow=renderer.shadowMap.enabled,previousXR=renderer.xr.enabled;
    const previousScissor=renderer.getScissorTest();renderer.getViewport(oldViewport);renderer.getScissor(oldScissor);
    const beforeCalls=renderer.info.render.calls,beforeTriangles=renderer.info.render.triangles;
    let output=target;
    try{
      lighting.update(previousShadow);
      renderer.clippingPlanes=[];renderer.shadowMap.enabled=false;
      renderer.xr.enabled=false;renderer.autoClear=true;renderer.toneMapping=THREE.NoToneMapping;
      renderer.setScissorTest(false);
      if(mode===3){
        if(ray.render(renderer,scene,camera,frameMs,enemies)){
          output=ray.target;
          setProjection(camera);
        }else mode=1;
      }
      if(mode!==3){
        if(plane===3)ray.suspend(renderer);
        capturePlanar(renderer,scene,camera,y);
      }
      texture.value=output.texture;texel.value.set(1/output.width,1/output.height);
      plane=mode;last=now;lastEye.copy(camera.position);lastDirection.copy(forward);
      active.value=mode;frames++;calls=renderer.info.render.calls-beforeCalls;triangles=renderer.info.render.triangles-beforeTriangles;
      lastCaptureError='';failureReported=false;
    }catch(error){
      // capturePlanar already changed the projection before drawing. An old
      // texture paired with that new projection is no longer a valid cache.
      // Keep the base surface until a complete capture can be published.
      active.value=0;last=-Infinity;
      captureFailures++;lastCaptureError=String(error?.message || error);
      if(!failureReported){
        console.warn('Transport reflection capture failed; using the base surface.',error);
        failureReported=true;
      }
      // Continue the normal world/viewmodel draw in the caller this frame.
    }finally{
      renderer.setRenderTarget(previousTarget);renderer.setViewport(oldViewport);renderer.setScissor(oldScissor);renderer.setScissorTest(previousScissor);
      renderer.clippingPlanes=previousClip;renderer.shadowMap.enabled=previousShadow;
      renderer.xr.enabled=previousXR;renderer.autoClear=previousAuto;renderer.toneMapping=previousTone;
    }
  }
  function setProjection(camera) {
    matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
  }
  function capturePlanar(renderer,scene,camera,y) {
    eye.copy(camera.position);eye.y=2*y-eye.y;
    look.copy(camera.position).add(forward);look.y=2*y-look.y;
    up.copy(camera.up).transformDirection(camera.matrixWorld);up.reflect(normal);
    mirror.position.copy(eye);mirror.up.copy(up);mirror.lookAt(look);mirror.near=camera.near;mirror.far=camera.far;
    mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirror.updateMatrixWorld(true);
    setProjection(mirror);
    // Oblique near plane clips the water/deck itself without adding a clipping
    // shader variant to every animated character and material.
    clip.set(normal,-y-.012).applyMatrix4(mirror.matrixWorldInverse);
    clipVector.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const e=mirror.projectionMatrix.elements;
    corner.set((Math.sign(clipVector.x)+e[8])/e[0],(Math.sign(clipVector.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    clipVector.multiplyScalar(2/clipVector.dot(corner));
    e[2]=clipVector.x;e[6]=clipVector.y;e[10]=clipVector.z+1;e[14]=clipVector.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    scene.updateMatrixWorld(true);
    for(const clone of actors.values())clone.visible=false;
    scene.traverse(o=>{
      if(!o.isSkinnedMesh||o.name==='enemy-yellow-outline'||!visible(o))return;
      o.getWorldPosition(eye);if(eye.distanceToSquared(camera.position)>24*24)return;
      let clone=actors.get(o);
      if(!clone){
        // Runtime hit regions keep object references in userData. Construct a
        // render-only skin, avoiding Object3D.copy's JSON userData cloning.
        clone=new THREE.SkinnedMesh(o.geometry,o.material);clone.bindMode=o.bindMode;
        clone.bindMatrix.copy(o.bindMatrix);clone.bindMatrixInverse.copy(o.bindMatrixInverse);
        clone.matrixAutoUpdate=false;clone.frustumCulled=false;reflected.add(clone);actors.set(o,clone);
      }
      clone.material=o.material;
      clone.matrix.copy(o.matrixWorld);clone.visible=true;clone.skeleton=o.skeleton;
      clone.morphTargetInfluences=o.morphTargetInfluences;
    });
    reflected.backgroundIntensity=scene.backgroundIntensity;
    renderer.setRenderTarget(target);renderer.render(reflected,mirror);
  }
  const rayStatus=()=>({requested:rayRequested,active:active.value===3,reduced:ray.reduced,reason:ray.reason});
  const stats=()=>({frames,mode:active.value,width:texture.value.image.width,height:texture.value.image.height,
    calls,triangles,actors:actors.size,proxies:proxies.children.length,enabled,captureFailures,lastCaptureError,ray:{...ray.stats(),...rayStatus()}});
  root.userData.capture=capture;root.userData.stats=stats;
  root.userData.setEnabled=value=>{enabled=!!value;if(!enabled)active.value=0;last=-Infinity;};
  return {root,attach,capture,stats,rayStatus,
    setRayTracing(value){
      if(rayRequested===!!value)return;
      rayRequested=!!value;
      ray.reset(lastRenderer);
      active.value=0;last=-Infinity;
    },
    prepare(renderer,scene,camera){
      const warm=new THREE.PerspectiveCamera(camera.fov,camera.aspect,camera.near,camera.far);
      warm.position.set(7,1.7,-15);warm.lookAt(7,1.5,-2);warm.updateMatrixWorld(true);
      capture(renderer,scene,warm,true);last=-Infinity;
    },reset(){active.value=0;last=-Infinity;ray.suspend(lastRenderer);}};
}
