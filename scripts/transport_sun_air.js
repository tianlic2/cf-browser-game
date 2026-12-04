import { shipSkySamplingGLSL } from './transport_bounce_field.js';

// Low-angle daylight scattered by the humid air around the open cargo lanes.
// RGB in the sky grid carries open sky, warm sky and direct solar visibility.
// Sample in metres along the sightline; the nearest opaque surface terminates
// the integral. Sampling positions do not jitter when the camera is stationary.
const airFragment = `
  vec3 shipAirRadiance(vec3 light, vec3 eye, vec3 surface) {
    vec3 sight = surface - eye;
    float lengthToSurface = length(sight);
    if (lengthToSurface < .55) return light;
    vec3 dir = sight / lengthToSurface;
    vec3 inverseDir = (2. * step(vec3(0.), dir) - 1.) / max(abs(dir), vec3(.00001));
    vec3 nearPlane = (vec3(-18.,-.15,-38.) - eye) * inverseDir;
    vec3 farPlane = (vec3(18.,13.,38.) - eye) * inverseDir;
    vec3 lo = min(nearPlane,farPlane), hi = max(nearPlane,farPlane);
    float start = max(0.,max(lo.x,max(lo.y,lo.z)));
    float end = min(lengthToSurface,min(hi.x,min(hi.y,hi.z)));
    if (end <= start) return light;
    float ds = (end-start)/8.;
    vec3 delta = ds*dir;
    vec3 point = eye + (start+.5*ds)*dir;
    float mass=0., sunMass=0., skyMass=0.;
    for (int i=0;i<8;i++) {
      vec3 grid = clamp((point-vec3(-18.,-6.,-48.))/.6,vec3(0.),vec3(60.,34.,160.));
      float layer = floor(grid.y);
      vec3 access = mix(shipSkySample(grid.xz,layer),shipSkySample(grid.xz,min(layer+1.,34.)),fract(grid.y));
      float edge = smoothstep(0.,2.5,18.-abs(point.x)) * smoothstep(0.,2.8,38.-abs(point.z));
      float density = edge * (1.-smoothstep(2.,13.,point.y));
      mass += density;
      sunMass += density * access.b;
      skyMass += density * access.r;
      point += delta;
    }
    // Single-scattering approximation. Strong forward scattering shows the
    // breaks between stacked cargo against backlit surfaces; shadowed paths
    // receive only the sky that is actually visible from their air samples.
    const float g = .64;
    float mu = dot(dir,vec3(-.4028,.2756,.8728));
    float angle = max(.01,1.+g*g-2.*g*mu);
    float phase = (1.-g*g) / (angle*sqrt(angle));
    vec3 inscatter = vec3(.25,.34,.47)*skyMass +
      vec3(.78,.62,.44)*min(phase,5.8)*sunMass;
    float extinction = 1.-exp(-.0052 * ds*mass);
    return mix(light,inscatter/max(.00001,mass),extinction);
  }
`;

export function addTransportAir(shader, toneMapped = true) {
  // Reflected actors also use their normal surface shaders. The HDR mirror
  // colour must not integrate the viewer's optical path a second time.
  const apply = 'gl_FragColor.rgb=shipAirRadiance(gl_FragColor.rgb,cameraPosition,vShipLightPosition);';
  shader.fragmentShader = shader.fragmentShader.replace('void main() {',airFragment+'\nvoid main() {')
    .replace('#include <tonemapping_fragment>',
      (toneMapped ? '#ifdef TONE_MAPPING\n'+apply+'\n#endif' : apply)+'\n#include <tonemapping_fragment>');
}

// Sea, signs and the open wire fence don't use the hull's diffuse shader.
// Their visible fragments still sit behind the same column of illuminated air.
export function attachTransportAir(material, atlas) {
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = function(shader,renderer) {
    previous.call(this,shader,renderer);
    shader.uniforms.uShipSkyAccess = {value:atlas};
    shader.vertexShader = 'varying vec3 vShipLightPosition;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 airPosition = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          airPosition = instanceMatrix * airPosition;
        #endif
        vShipLightPosition = (modelMatrix * airPosition).xyz;`);
    shader.fragmentShader = 'varying vec3 vShipLightPosition;\n' + shipSkySamplingGLSL + shader.fragmentShader;
    addTransportAir(shader,material.toneMapped);
  };
  material.customProgramCacheKey = () => key+'-open-deck-air';
}
