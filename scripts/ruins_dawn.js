import * as T from 'three';

// Keep the broad cloud formations in the environment cube, but use
// a cooler horizon and a directional aureole for the visible sky.
export function dawn(root,sun,sky){
  const axis=new T.Vector3(...sun).normalize();
  const dome=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{axis:{value:axis},clouds:{value:sky}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform samplerCube clouds;
      uniform vec3 axis;
      void main(){
        vec3 v=normalize(ray);
        vec3 cloud=textureCube(clouds,vec3(-v.x,v.yz)).rgb;
        float veil=dot(cloud,vec3(.3,.56,.14));
        float d=max(0.,dot(v,axis));
        vec3 sky=mix(vec3(.46,.59,.77),vec3(.088,.157,.266),smoothstep(.09,.86,v.y));
        sky*=.24+1.02*veil;
        sky+=vec3(1.,.68,.36)*(.23*pow(d,6.)+1.61*pow(d,94.)+12.*pow(d,1040.));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.name='ruins-morning-sky';dome.frustumCulled=false;dome.renderOrder=100;root.add(dome);
}
