import * as THREE from 'three';

// Reuse a short ring of contact bursts. The caller already identified the
// supported wet surface. No particle objects, timers or per-frame uploads.
export function createDeckSpray(clock) {
  const count=8,beads=24,g=new THREE.BufferGeometry();
  const origin=new THREE.BufferAttribute(new Float32Array(count*beads*3),3);
  const launch=new THREE.BufferAttribute(new Float32Array(count*beads*4),4);
  g.setAttribute('position',origin);g.setAttribute('launch',launch);
  const mesh=new THREE.Points(g,new THREE.ShaderMaterial({
    uniforms:{clock},depthWrite:false,transparent:true,
    vertexShader:`uniform float clock;attribute vec4 launch;varying float alpha;
    void main(){
      float age=max(0.,clock-launch.w);
      vec3 delta=age*launch.xyz;delta.y-=4.905*age*age;
      vec4 eye=modelViewMatrix*vec4(position+delta,1.);
      alpha=.81*smoothstep(0.,.022,delta.y)*(1.-smoothstep(3.,13.,-eye.z));
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(7.*launch.y/max(.5,-eye.z),1.,7.);
    }`,
    fragmentShader:`varying float alpha;
    void main(){
      vec2 uv=gl_PointCoord-.5;
      gl_FragColor=vec4(.82,.91,.97,alpha*(1.-smoothstep(.08,.5,length(uv))));
    }`,
  }));
  mesh.name='transport-wet-foot-spray';mesh.frustumCulled=false;mesh.raycast=()=>{};
  let cursor=0,until=0;
  function reset(){cursor=0;until=0;mesh.visible=false;g.setDrawRange(0,0);}
  function emit(point,strength){
    const power=.56+.52*Math.min(1.2,strength);
    for(let i=0;i<beads;i++){
      const k=cursor*beads+i,a=k*2.39996,dx=Math.cos(a),dz=Math.sin(a);
      const speed=power*(.7+1.45*((i*7)%17)/17);
      origin.setXYZ(k,point.x+dx*.064,point.y+.009,point.z+dz*.12);
      launch.setXYZW(k,dx*speed,power*(.65+1.03*((i*3)%13)/13),dz*speed,clock.value);
    }
    origin.needsUpdate=launch.needsUpdate=true;
    g.setDrawRange(0,Math.max(g.drawRange.count,(cursor+1)*beads));
    cursor=(cursor+1)%count;until=clock.value+.42;mesh.visible=true;
  }
  reset();
  return {mesh,emit,reset,update(){if(mesh.visible&&clock.value>until)reset();}};
}
