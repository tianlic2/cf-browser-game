import * as THREE from 'three';

// Small, depth-tested light haloes. One batch per chamber, also seen in the
// reflections. Each core lies inside its own shade, not on a screen overlay.
export function fixtureLight(group,cabin=false){
  const centres=[],corners=[],indices=[];
  function add(x,y,z,w,h,gain,pull=.14){
    const b=centres.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      centres.push(x,y,z);
      corners.push(u*w,v*h,gain,pull);
    }
    indices.push(b,b+1,b+2,b,b+2,b+3);
  }
  if(cabin){
    for(const z of [-2.65,4.4])add(16.82,3.91,z,1.54,1.13,.28,.55);
    for(const s of [-1,1])add(17.15+s*2.576,1.855,6.664,.81,.9,.345,.24);
    for(const s of [-1,1])add(12.496,2.047,5.691+s*1.056,.41,.71,.33,.1);
    add(14.285,1.653,-3.71,.78,.68,.31,.27);
  }else{
    for(const s of [-1,1]){
      for(const y of [1.94,6.44]){
        for(const z of [-8.1,-2.69,2.69,8.1])add(s*11.119,y,z,.73,1.36,.347);
        for(const z of [-7.42,7.42])add(s*8.519,y,z,.73,1.36,.347);
      }
      for(const [y,x,z] of [[3.975,9.59,10.14],[7.425,10.05,10.60]]){
        for(let i=-3;i<=3;i++){
          add(s*x,y,i*2.87,.51,.48,.23,.07);
          add(i*2.98,y,s*z,.51,.48,.23,.07);
        }
      }
      for(const y of [4.24,7.69])add(s*7.01,y,7.89,1.45,.88,.25,.714);
      add(s*8.975,1.58,-3.34,1.,.79,.31,.32);
      add(s*7.01,3.83,7.89,1.19,.62,.25,.4);
    }
    for(const [x,z] of [[-5.99,4.91],[8.935,2.924]])add(x,1.58,z,1.,.79,.31,.32);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(centres,3));
  g.setAttribute('flare',new THREE.Float32BufferAttribute(corners,4));
  g.setIndex(indices);
  const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec4 flare;
      varying vec2 uvHalo;
      varying float gain;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        uvHalo=sign(flare.xy);
        gain=flare.z*smoothstep(.32,1.48,-p.z);
        p.xyz-=normalize(p.xyz)*flare.w;
        p.xy+=flare.xy;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 uvHalo;
      varying float gain;
      void main(){
        float d=length(uvHalo);
        float energy=.52*gain*(exp(-d*4.7)+.19*exp(-d*2.4))*(1.-smoothstep(.7,1.,d));
        gl_FragColor=vec4(1.,.585,.232,energy);
      }`
  }));
  mesh.name=cabin?'xuanhai-suite-lamplight':'xuanhai-gallery-lamplight';
  mesh.renderOrder=3;
  mesh.userData.decorative=true;
  group.add(mesh);
}
