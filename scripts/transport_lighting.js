import * as THREE from 'three';
import { addCompartmentIrradiance } from './transport_compartments.js?v=voyage-2';
import { shipDaylightGLSL } from './transport_bounce_field.js';
import { addTransportAir } from './transport_sun_air.js';

// The brightest opening in the display panorama is at 16 degrees elevation.
export const transportSunPosition=[-40.28,27.56,87.28];

// Atlas of sky visibility at 0.6 m intervals. Red integrates the entire
// upper hemisphere; green weights rays toward the bright break in the clouds.
export function lightTransportSurfaces(roots,atlas,roomLight,cloudClock) {
  const materials=new Set(), interiorMaterials=new Set();
  const box=new THREE.Box3();
  for(const root of roots) {
    root.updateWorldMatrix(true,true);
    root.traverse(o=>{
      if(!o.material?.isMeshStandardMaterial)return;
      materials.add(o.material);
      if(interiorMaterials.has(o.material))return;
      box.setFromObject(o);
      if(box.min.y<3.49 && box.max.y>-.12 &&
          ((box.min.z<45.25 && box.max.z>36.35) || (box.min.z< -37.66 && box.max.z> -46.56)))
        interiorMaterials.add(o.material);
    });
  }
  for(const material of materials)
    lightTransportMaterial(material,atlas,roomLight,{ cloudClock, interior:interiorMaterials.has(material) });
}

export function lightTransportMaterial(material,atlas,roomLight,{ cloudClock, interior = false, character = false }) {
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
  const deck=material.name==='transportship/texture_95';
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.uShipCloudClock=cloudClock;
    shader.uniforms.uShipSkyAccess={value:atlas};
    shader.vertexShader='varying vec3 vShipLightPosition;\n'+shader.vertexShader.replace(
      '#include <worldpos_vertex>',`#include <worldpos_vertex>
      vec4 samplePos=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        samplePos=instanceMatrix*samplePos;
      #endif
      vShipLightPosition=(modelMatrix*samplePos).xyz;`);
    shader.fragmentShader=`varying vec3 vShipLightPosition;
      uniform float uShipCloudClock;
      ${shipDaylightGLSL}
      `+shader.fragmentShader.replace('#include <lights_fragment_maps>',`
      #include <lights_fragment_maps>
      vec3 outward=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
      vec3 probe=clamp((vShipLightPosition+.26*outward-vec3(-18.,-6.,-48.))/.6,
                       vec3(0.),vec3(60.,34.,160.));
      float layer=floor(probe.y);
      vec2 access=mix(skyLayer(probe.xz,layer),skyLayer(probe.xz,min(34.,layer+1.)),fract(probe.y));
      // Beyond the old capture volume use the open-sky hemisphere, never
      // the edge texels baked through the old closed end walls.
      float outsideAtlas=smoothstep(44.4,47.5,abs(vShipLightPosition.z));
      outsideAtlas=max(outsideAtlas,smoothstep(15.6,18.3,abs(vShipLightPosition.x)));
      access=mix(access,vec2(.83,.60),outsideAtlas*smoothstep(-.6,-.08,vShipLightPosition.y));
      float sky=smoothstep(0.,.85,access.r);
      float facing=max(0.,dot(outward,vec3(-.4028,.2756,.8728)));
      // Project to the deck along the sunlight so a cloud crosses a stack
      // and its surroundings together. Cabin fixtures retain their own light.
      vec2 cloud=vShipLightPosition.xz-vec2(-.4028,.8728)*vShipLightPosition.y/.2756
                 +vec2(2.4,-.97)*uShipCloudClock;
      float cover=.54*sin(dot(cloud,vec2(.21,.09)))+.32*sin(dot(cloud,vec2(.16,-.28)))
                 +.14*sin(dot(cloud,vec2(.57,.32)));
      float shade=smoothstep(-.15,.77,cover);
      reflectedLight.directDiffuse*=1.-.32*shade;
      reflectedLight.directSpecular*=1.-.32*shade;
      // Interior bounce provides a floor. The warm sky lobe is visible only
      // where the surface faces the opening and rays can escape towards it.
      irradiance*=mix(vec3(.45,.46,.47),vec3(.96,1.0,1.07),sky);
      irradiance+=vec3(.72,.45,.22)*access.g*(.23+.77*facing)*(1.-.24*shade);
      // Sample skylight 1.2 m above the deck surface, where the probe
      // clears the low surface voxels. Existing cargo contact blocks it.
      float betweenStacks=1.-smoothstep(28.,30.5,abs(vShipLightPosition.z));
      float aboveDeck=1.-smoothstep(1.05,2.85,vShipLightPosition.y);
      if(betweenStacks*aboveDeck>.001 && vShipLightPosition.y>-.12){
        float airAccess=skyLayer(probe.xz,12.).r;
        float skyBounce=smoothstep(.075,.22,airAccess)*(1.-smoothstep(.31,.67,airAccess));
        float receiving=${deck?'deckFlat*deckLevel*mix(.46,1.,smoothstep(.42,.93,contact))':
          'mix(.28,.48,max(0.,outward.y))'};
        irradiance+=vec3(.82,.98,1.17)*betweenStacks*aboveDeck*skyBounce*receiving;
      }
      irradiance+=cargoBounce(vShipLightPosition,outward);
      #ifdef USE_ENVMAP
        radiance*=mix(.32,1.,sky);
        iblIrradiance*=mix(.45,1.,sky);
      #endif`);
    if(interior || character)addCompartmentIrradiance(shader,roomLight,character);
    addTransportAir(shader);
  };
  material.customProgramCacheKey=()=>key+'-ship-daylight-clouds'+(deck?'-deck':'')+
    (interior?'-tween-deck-lighting-3':'')+(character?'-character-bounce':'');
}

// Sample the same ambient visibility as the hull at the player's eye. Called
// alongside the sun test on movement, with smoothing applied by the viewmodel.
export function createTransportSkyProbe(atlas) {
  const canvas=document.createElement('canvas');
  const {width,height}=atlas.image;
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(atlas.image,0,0);
  const pixels=ctx.getImageData(0,0,width,height).data;
  function red(x,y,z){
    return pixels[((Math.floor(y/8)*161+z)*width+(y%8)*61+x)*4]/255;
  }
  const sampleSky=(wx,wy,wz)=>{
    const x=THREE.MathUtils.clamp((wx+18)/.6,0,60),y=THREE.MathUtils.clamp((wy+6)/.6,0,34);
    const z=THREE.MathUtils.clamp((wz+48)/.6,0,160);
    const x0=Math.floor(x),y0=Math.floor(y),z0=Math.floor(z);
    const x1=Math.min(60,x0+1),z1=Math.min(160,z0+1);
    const mix=THREE.MathUtils.lerp;
    const plane=k=>mix(mix(red(x0,k,z0),red(x1,k,z0),x-x0),
                       mix(red(x0,k,z1),red(x1,k,z1),x-x0),z-z0);
    const outer=Math.max(THREE.MathUtils.smoothstep(Math.abs(wz),44.4,47.5),
      THREE.MathUtils.smoothstep(Math.abs(wx),15.6,18.3));
    return mix(mix(plane(y0),plane(Math.min(34,y0+1)),y-y0),.83,
      outer*THREE.MathUtils.smoothstep(wy,-.6,-.08));
  };
  // Viewmodels receive low-frequency fill from all six probe directions.
  // Read the same packed texels as the world without a GPU readback.
  function bounceCorner(layer,face,x,z,channel,fx,fz){
    const i=((805+97*face+z)*width+41*layer+x)*4+channel;
    const across=x<40?4:0, next=z<96?width*4:0;
    const mix=THREE.MathUtils.lerp;
    const encoded=mix(mix(pixels[i],pixels[i+across],fx),
      mix(pixels[i+next],pixels[i+next+across],fx),fz)/255;
    return 2.*encoded*encoded;
  }
  sampleSky.bounceAt=(wx,wy,wz,outColor)=>{
    const { clamp, smoothstep, lerp }=THREE.MathUtils;
    const edge=(1-smoothstep(Math.abs(wz),35,38.4))*(1-smoothstep(wy,7.2,8.14))*
      smoothstep(wy,-.30,-.02)*(1-smoothstep(Math.abs(wx),14.5,16));
    outColor.setRGB(0,0,0);
    if(edge<=.001)return outColor;
    const x=clamp((wx+16)/.8,0,40),y=clamp((wy-.14)/.8,0,9.999),z=clamp((wz+38.4)/.8,0,96);
    const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
    let r=0,g=0,b=0;
    for(let face=0;face<6;face++){
      for(let c=0;c<3;c++){
        const value=lerp(bounceCorner(iy,face,ix,iz,c,x-ix,z-iz),
          bounceCorner(iy+1,face,ix,iz,c,x-ix,z-iz),y-iy);
        if(c===0)r+=value;
        else if(c===1)g+=value;
        else b+=value;
      }
    }
    return outColor.setRGB(r*edge/6,g*edge/6,b*edge/6);
  };
  return sampleSky;
}

// Separate nearby blockers from elevated ones in the cached sun map. Looking
// for tall beams over the whole penumbra also catches light just outside a
// thin beam, where a blocker search at the centre would otherwise miss it.
export function softenTransportCargoShadow(shader) {
  const helper = `
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    float shipShadow(sampler2D depths, vec2 size, float bias, float unusedRadius, vec4 projected) {
      vec3 p = projected.xyz / projected.w;
      vec3 dx = dFdx(p), dy = dFdy(p);
      float det = dx.x*dy.y-dx.y*dy.x;
      float safeDet=(det<0.?-1.:1.)*max(abs(det),1e-10);
      vec2 slope = abs(det)>1e-10
        ? vec2(dx.z*dy.y-dx.y*dy.z,dx.x*dy.z-dx.z*dy.x)/safeDet : vec2(0.);
      if(any(lessThan(p,vec3(0.))) || any(greaterThan(p,vec3(1.)))) return 1.;
      // The ship's orthographic shadow camera covers 110 x 77 metres and
      // 239.5 metres in depth. Compare against the receiving plane at each tap.
      vec2 slopePerTexel = clamp(slope/size,vec2(-.0015),vec2(.0015));
      vec2 uv = p.xy*size-.5;
      vec2 f = fract(uv);
      float contact = 0.;
      for(int i=0;i<4;i++){
        vec2 corner=vec2(float(i%2),float(i/2));
        vec2 offset=corner-f;
        float depth=unpackRGBAToDepth(texture2D(depths,p.xy+offset/size));
        float gap=(p.z+bias+dot(slopePerTexel,offset)-depth)*239.5;
        vec2 w=mix(1.-f,f,corner);
        contact+=w.x*w.y*step(0.,gap)*(1.-smoothstep(1.2,12.,gap));
      }
      if(contact>.999) return 0.;
      float distant=0.,weight=0.;
      for(int i=0;i<24;i++){
        float angle=float(i)*2.39996323;
        float r=sqrt((float(i)+.5)/24.);
        vec2 offset=vec2(cos(angle),sin(angle))*r*.55/vec2(110.,77.);
        float depth=unpackRGBAToDepth(texture2D(depths,p.xy+offset));
        float gap=(p.z+bias+dot(slopePerTexel,offset*size)-depth)*239.5;
        float w=1.-.85*r*r;
        distant+=w*smoothstep(1.2,12.,gap);
        weight+=w;
      }
      return 1.-min(1.,contact+distant/weight);
    }
    #endif`;
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',
    '#include <shadowmap_pars_fragment>\n'+helper).replace('#include <lights_fragment_begin>',
    THREE.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap','shipShadow( directionalShadowMap'));
}

// A single capped ray from the eye toward the sun sets the key-light level
// for both hands and weapon. Clip against actual convex hulls (including the
// recently reshaped cargo roofs). The renderer smooths transitions at edges.
export function createTransportSunProbe(colliders) {
  const dir=new THREE.Vector3(...transportSunPosition).normalize();
  const solids=colliders.filter(c=>c.h-c.y0>.045 && c.h>-.4 && c.planes?.length);
  const reach=90;
  return (x,y,z)=>{
    for(const c of solids) {
      if(c.h<y || c.y0>y+reach*dir.y ||
        c.x-c.hx>x || c.x+c.hx<x+reach*dir.x ||
        c.z+c.hz<z || c.z-c.hz>z+reach*dir.z)continue;
      let enter=.03,exit=reach;
      for(const [nx,ny,nz,d] of c.planes) {
        const room=d-nx*x-ny*y-nz*z;
        const rate=nx*dir.x+ny*dir.y+nz*dir.z;
        if(Math.abs(rate)<1e-7) {
          if(room<0){exit=-1;break;}
        } else if(rate>0)exit=Math.min(exit,room/rate);
        else enter=Math.max(enter,room/rate);
        if(exit<enter)break;
      }
      if(exit>=enter)return 0;
    }
    return 1;
  };
}
