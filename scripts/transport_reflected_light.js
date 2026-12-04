import * as THREE from 'three';
import { shipDaylightGLSL } from './transport_bounce_field.js';

// Both reflection paths shade the visible face in linear space. Reuse the
// current world's sun depth map, including its bias and orthographic bounds.
export const reflectedSunGLSL = `
uniform sampler2D uReflectedShadow;
uniform mat4 uReflectedShadowMatrix;
uniform vec2 uReflectedShadowSize;
uniform vec3 uReflectedSun, uReflectedSunlight, uReflectedSky, uReflectedGround;
uniform float uReflectedShadowReady, uReflectedShadowBias;
float reflectedSunVisibility(vec3 world,vec3 face){
  if(uReflectedShadowReady<.5)return 1.;
  vec4 projected=uReflectedShadowMatrix*vec4(world+.025*face,1.);
  vec3 p=projected.xyz/projected.w;
  if(any(lessThan(p,vec3(0.))) || any(greaterThan(p,vec3(1.))))return 1.;
  vec2 size=uReflectedShadowSize;
  vec2 tile=p.xy*size-.5, f=fract(tile);
  float lit=0.;
  for(int i=0;i<4;i++){
    vec2 corner=vec2(mod(float(i),2.),floor(float(i)*.5));
    vec2 weight=mix(1.-f,f,corner);
    vec4 bytes=texture2D(uReflectedShadow,(floor(tile)+corner+.5)/size);
    float depth=dot(bytes,(255./256.)/vec4(16777216.,65536.,256.,1.));
    lit+=weight.x*weight.y*step(p.z+uReflectedShadowBias,depth);
  }
  return lit;
}
`;

export const reflectedLightGLSL = reflectedSunGLSL + shipDaylightGLSL + `
vec3 reflectedCoating(vec3 paint,vec3 colourBytes,float coverage){
  return paint*mix(vec3(1.),colourBytes/64.,coverage);
}
vec3 reflectedPaint(vec3 albedo,vec3 baked,vec3 world,vec3 face){
  float cosine=max(0.,dot(face,uReflectedSun));
  vec3 sky=mix(uReflectedGround,uReflectedSky,.5+.5*face.y);
  vec3 diffuse=sky*(.20+.32*baked)+.34*baked;
  if(cosine>0.)diffuse+=uReflectedSunlight*(.31831*cosine*reflectedSunVisibility(world,face));
  return albedo*(diffuse+.31831*cargoBounce(world,face));
}`;

export function createReflectedLight(look,light,skyAccess) {
  const uniforms={
    uShipSkyAccess:{value:skyAccess},
    uReflectedShadow:{value:null},uReflectedShadowMatrix:{value:new THREE.Matrix4()},
    uReflectedShadowSize:{value:new THREE.Vector2(1,1)},
    uReflectedShadowReady:{value:0},uReflectedShadowBias:{value:0},
    uReflectedSun:{value:new THREE.Vector3(...look.sunPosition).normalize()},
    uReflectedSunlight:{value:new THREE.Color(look.sunColor).multiplyScalar(look.sunIntensity)},
    uReflectedSky:{value:new THREE.Color(look.hemiSky).multiplyScalar(look.hemiIntensity)},
    uReflectedGround:{value:new THREE.Color(look.hemiGround).multiplyScalar(look.hemiIntensity)}
  };
  return {uniforms,update(shadowsEnabled){
    const shadow=light?.shadow;
    uniforms.uReflectedShadowReady.value=shadowsEnabled && shadow?.map ? 1 : 0;
    if(shadow?.map){
      uniforms.uReflectedShadow.value=shadow.map.texture;
      uniforms.uReflectedShadowSize.value.set(shadow.map.width,shadow.map.height);
      uniforms.uReflectedShadowMatrix.value.copy(shadow.matrix);
      uniforms.uReflectedShadowBias.value=shadow.bias;
    }
  }};
}
