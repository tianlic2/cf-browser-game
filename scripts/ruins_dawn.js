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
        vec3 sky=mix(vec3(.81,.95,1.13),vec3(.124,.237,.42),smoothstep(.09,.86,v.y));
        sky*=.54+.78*veil;
        sky+=vec3(1.,.68,.36)*(.37*pow(d,5.)+2.9*pow(d,87.)+10.*pow(d,1250.));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.name='ruins-morning-sky';dome.frustumCulled=false;dome.renderOrder=100;root.add(dome);

  // Sheaves of light through the two broken eaves. Each strip turns about
  // the sun vector, fades at both ends and is depth-tested against the map.
  const coords=[],uv=[],power=[],index=[];
  for(const [x,y,z,length,width,strength] of [
    [-1.3,0,5.1,14,1.38,.094],[-.52,0,4.92,14,.245,.126],
    [-1.81,0,4.7,14,.28,.089],[-.7,.05,-3.5,14,2.6,.127],[1,.1,-3.1,15,.39,.116],[-1.7,0,-4.1,15,.63,.144],
    [2.9,0,-1.8,17,1.04,.068],[-3.4,0,2.2,14,1.95,.074],[-2.65,0,2.5,13,.26,.115],
    [-.6,1.28,-12.6,8.1,.84,.12],[.2,1.28,-12.2,8,.19,.104],[-2,1.28,-11,8,1.26,.067],
    [-17.7,-3,-11,7,1.12,.066],[-17.1,-3,-10.7,7,.26,.091]]){
    const i=coords.length/3;
    for(const h of [0,1])for(const side of [-1,1]){
      coords.push(x+axis.x*h*length,y+axis.y*h*length,z+axis.z*h*length);
      uv.push(side,h);power.push(width,strength);
    }
    index.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  const g=new T.BufferGeometry();
  for(const [name,array,size] of [['position',coords,3],['uv',uv,2],['power',power,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,size));
  g.setIndex(index);
  const shafts=new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{axis:{value:axis}},
    vertexShader:`
      attribute vec2 power;
      uniform vec3 axis;
      varying vec4 profile;
      void main(){
        vec3 side=cross(cameraPosition-position,axis);
        vec3 p=position+side/max(.01,length(side))*uv.x*power.x*(1.-.53*uv.y);
        vec4 eye=viewMatrix*vec4(p,1.);
        profile=vec4(uv,power.y,-eye.z);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec4 profile;
      void main(){
        float f=1.-smoothstep(.0,1.,abs(profile.x));
        f*=smoothstep(0.,.34,profile.y)*(1.-smoothstep(.64,1.,profile.y));
        f*=smoothstep(.6,3.7,profile.w)*(1.-smoothstep(16.,34.,profile.w));
        gl_FragColor=vec4(1.,.785,.496,f*profile.z);
      }`
  }));
  shafts.material.forceSinglePass=true;
  shafts.name='ruins-eave-rays';shafts.renderOrder=2;root.add(shafts);
}
