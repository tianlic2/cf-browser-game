import * as THREE from 'three';

export function createCanvasYarnMap() {
  const size=128, height=new Float32Array(size*size), pixels=new Uint8Array(size*size*4);
  const turn=2*Math.PI;
  for(let row=0;row<size;row++)for(let column=0;column<size;column++) {
    const horizontal=(column+.5)/size, vertical=(row+.5)/size;
    const warp=16*horizontal+.11*Math.sin(turn*(2*vertical+horizontal))+.08*Math.sin(turn*5*horizontal);
    const weft=14*vertical+.13*Math.sin(turn*(horizontal-vertical))+.07*Math.sin(turn*4*vertical);
    const topWarp=(Math.floor(warp)+Math.floor(weft))%2===0;
    const warpCrown=.5-.5*Math.cos(turn*warp), weftCrown=.5-.5*Math.cos(turn*weft);
    const warpHeight=warpCrown*(topWarp?.62+.38*weftCrown:.60);
    const weftHeight=weftCrown*(topWarp?.60:.62+.38*warpCrown);
    height[row*size+column]=Math.max(warpHeight,weftHeight);
  }
  for(let row=0;row<size;row++)for(let column=0;column<size;column++){
    const index=row*size+column, offset=index*4;
    const left=height[row*size+(column+size-1)%size], right=height[row*size+(column+1)%size];
    const down=height[((row+size-1)%size)*size+column], up=height[((row+1)%size)*size+column];
    pixels[offset]=Math.round(128+(left-right)*100);
    pixels[offset+1]=Math.round(128+(down-up)*100);
    pixels[offset+2]=Math.round(255*height[index]);
    pixels[offset+3]=255;
  }
  const texture=new THREE.DataTexture(pixels,size,size);
  texture.name='transport-canvas-yarn';
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps=true;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

export function addCanvasYarn(shader, texture) {
  shader.uniforms.uCanvasYarn={value:texture};
  shader.fragmentShader='uniform sampler2D uCanvasYarn;\n'+shader.fragmentShader.replace(
    '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 clothPanel=fract(vNormalMapUv*2.);
    vec2 clothUv=(clothPanel-.0078125)/.984375;
    float yarnAmount=smoothstep(.14,.68,texelRoughness.r)*(1.-smoothstep(2.2,5.8,length(vViewPosition)));
    vec2 yarnUv=vNormalMapUv*vec2(132.,148.);
    vec2 yarnDx=dFdx(yarnUv), yarnDy=dFdy(yarnUv);
    vec2 atlasTile=floor(vNormalMapUv*2.);
    float seamSpan=max(fwidth(clothUv.x),.00006);
    vec2 yarnSlope=vec2(0.);
    if(yarnAmount>.001){
      #if __VERSION__ >= 300
        vec3 yarn=textureGrad(uCanvasYarn,yarnUv,yarnDx,yarnDy).rgb;
      #else
        vec3 yarn=texture2D(uCanvasYarn,yarnUv).rgb;
      #endif
      float yarnRelief=yarn.b-.498;
      yarnSlope=(yarn.rg-vec2(.502))*1.12;
      diffuseColor.rgb*=1.+.58*yarnRelief*yarnAmount;
      roughnessFactor=clamp(roughnessFactor+.075*yarnRelief*yarnAmount,.28,1.);
      float seamColumn=atlasTile.y>.5 ? mix(.28,.72,atlasTile.x) : mix(.34,.77,atlasTile.x);
      float seamDelta=clothUv.x-seamColumn-.0025*sin((1.-clothUv.y)*6.283+atlasTile.x+2.*(1.-atlasTile.y));
      float seamDistance=abs(abs(seamDelta+.003)-.006);
      float thread=1.-smoothstep(.00019,.00048+seamSpan,seamDistance);
      float stitch=.5+.5*cos(6.283*(clothUv.y*312.+.5*step(0.,seamDelta+.003)));
      thread*=smoothstep(.14,.56,stitch)*yarnAmount*(1.-smoothstep(.0005,.0014,seamSpan));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.29+vec3(.018,.014,.009),thread);
    }`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    #ifdef USE_NORMALMAP_TANGENTSPACE
      normal=normalize(normal+tbn*vec3(yarnSlope*yarnAmount,0.));
    #endif`);
}
