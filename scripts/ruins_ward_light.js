// Gilt mandorlas. A fine lotus border follows the silhouette of the shield,
// leaving the face, robes and the gilded relief underneath legible.
import * as T from 'three';

// The short contact ripples can be recycled independently of each shell.
// Times are in game seconds so pausing also freezes the fade.
const life=.9, hold=1.2, fade=.8;
const vertexShader=/* glsl */`
  attribute float wardNumber, wardOpacity;
  varying vec3 localPoint, localEye, worldPoint;
  varying float ward, size, opacity;
  void main() {
    vec3 radii=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
    vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
    worldPoint=world.xyz;
    localPoint=position;
    localEye=(cameraPosition-instanceMatrix[3].xyz)/radii;
    size=clamp(radii.y*.48,.35,1.75);
    ward=wardNumber;
    opacity=wardOpacity;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;

const fragmentShader=/* glsl */`
  uniform float clockTime;
  uniform vec4 impacts[4], numbers, power;
  varying vec3 localPoint, localEye, worldPoint;
  varying float ward, size, opacity;

  float thread(float x,float width,float aa) {
    return (1.-smoothstep(width,width+aa,abs(x)))*min(1.,2.*width/aa);
  }
  void main() {
    vec3 p=normalize(localPoint);
    vec3 eye=normalize(localEye);
    vec3 side=normalize(cross(vec3(0.,1.,0.),eye)+vec3(.00001,0.,0.));
    float mu=max(0.,dot(p,normalize(localEye-p)));
    float depth=mu*mu;
    float aa=clamp(fwidth(depth),.001,.09);
    float phase=clockTime*.82+ward*.71;
    float breath=.92+.08*sin(phase);
    float theta=atan(dot(p,cross(eye,side)),dot(p,side)+.000001);
    float petals=pow(.5+.5*cos(theta*24.),.65);
    float fine=1.-smoothstep(.008,.085,aa);
    // Two engraved contours, overlapping petal tips, and small points of
    // light in the valleys. Keep the pattern quiet on distant wall figures.
    float edge=exp(-depth*22.)*.52+exp(-depth*5.)*.14;
    float gold=thread(depth-.024,.004,aa)*.55+thread(depth-.101,.0035,aa)*.38;
    gold+=fine*(thread(depth-(.106+.091*petals),.003,aa)*.46
           +thread(depth-(.107+.052*petals),.002,aa)*.29
           +exp(-3100.*pow(abs(depth-.222),2.))*pow(petals,14.)*.43);
    float sheen=pow(.5+.5*cos(6.*theta-clockTime*.49),6.);
    float light=(edge+gold*(.78+sheen*.42)+.012+.011*pow(1.-mu,2.))*breath;
    float hit=0.;
    float pixel=clamp(length(fwidth(worldPoint))/size,.002,.09);
    for(int i=0;i<4;i++) {
      float age=(clockTime-impacts[i].w)/.9;
      if(abs(numbers[i]-ward)<.25 && age>=0. && age<1.) {
        float t=1.-(1.-age)*(1.-age);
        vec3 offset=worldPoint-impacts[i].xyz;
        float r=length(offset)/size;
        float wave=abs(r-1.24*t-.014);
        float wake=abs(r-.83*t);
        // Eight petals open at the point of contact between the two rings.
        vec2 tangent=(mat3(viewMatrix)*offset).xy;
        float phi=atan(tangent.y,tangent.x+.000001);
        float bloom=t*(.53+.55*pow(.5+.5*cos(8.*phi),.6));
        float lotus=thread(r-bloom,.009,pixel)*smoothstep(.02,.14,t);
        float glow=exp(-r*4.8-age*6.)*1.16;
        hit+=power[i]*(1.-age)*(1.-age)*(glow+.62*exp(-wave*55.)+
             .27*exp(-wave*7.)+.46*lotus+.23*exp(-wake*69.)+.22*exp(-wake*14.)+.18*edge);
      }
    }
    // A close approach should not turn the whole screen gold.
    float closeFade=smoothstep(.02,.40,distance(cameraPosition,worldPoint));
    vec3 tint=mix(vec3(1.,.58,.175),vec3(1.,.84,.47),min(1.,gold+hit));
    float attenuation=ward<2.5?1.:.61;
    gl_FragColor=vec4(tint,opacity*closeFade*min(.94,light*attenuation+min(hit,1.)));
  }`;

export function wardLight(grounds,palace,layout) {
  const impacts=Array.from({length:4},()=>new T.Vector4(0,0,0,-10));
  const numbers=new T.Vector4(-1,-1,-1,-1), power=new T.Vector4();
  const clockTime={value:0};
  const material=new T.ShaderMaterial({
    name:'ruins-gold-leaf-ward',vertexShader,fragmentShader,
    uniforms:{clockTime,impacts:{value:impacts},numbers:{value:numbers},power:{value:power}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false
  });
  const matrix=new T.Matrix4();
  const litAt=new Float64Array(layout.length);
  const batches=[],owner=[];
  function batch(parent,name,indices,segments) {
    const g=new T.SphereGeometry(1,segments,segments/2);
    const tags=new T.InstancedBufferAttribute(new Float32Array(indices),1);
    const opacity=new T.InstancedBufferAttribute(new Float32Array(indices.length),1);
    g.setAttribute('wardNumber',tags);
    g.setAttribute('wardOpacity',opacity);
    const mesh=new T.InstancedMesh(g,material,indices.length);
    const group={mesh,tags,opacity,active:new Set(),underground:parent===palace};
    batches.push(group);
    mesh.name='ruins-ward-'+name;
    for(const [slot,i] of indices.entries()) {
      owner[i]=group;
      const {center,radii}=layout[i];
      mesh.setMatrixAt(slot,matrix.makeScale(...radii).setPosition(...center));
    }
    mesh.raycast=()=>{}; // One exact query covers all instances regardless of culling.
    mesh.renderOrder=3;
    mesh.computeBoundingSphere();
    mesh.count=0;
    mesh.visible=false;
    parent.add(mesh);
    return group;
  }
  const large=[],votives=[];
  for(const [i,w] of layout.entries()) {
    if(w.zone==='grounds')batch(grounds,w.id,[i],96);
    else if(w.id==='palace')large.push(i);
    else votives.push(i);
  }
  batch(palace,'palace',large,112);
  const relief=batch(palace,'votives',votives,32);
  // Only struck statues enter the draw list. Keep independent timers even
  // when a statue leaves the frustum or the four ripple slots wrap around.
  const frustum=new T.Frustum(), projection=new T.Matrix4();
  const bounds=[];
  for(const i of votives){
    const {center,radii}=layout[i];
    bounds[i]=new T.Box3().setFromCenterAndSize(new T.Vector3(...center),
      new T.Vector3(...radii).multiplyScalar(2));
  }
  let camera=null;
  function refresh(group) {
    const {mesh,tags,opacity,active,underground}=group;
    const hidden=underground&&camera&&camera.position.y>=-3.1;
    const cull=group===relief&&camera&&!hidden;
    if(cull){
      camera.updateWorldMatrix(true,false);
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    let count=0,dirty=false,changed=false;
    for(const index of active){
      const age=clockTime.value-litAt[index];
      if(age>=hold+fade){active.delete(index);continue;}
      if(hidden||(cull&&!frustum.intersectsBox(bounds[index])))continue;
      if(tags.getX(count)!==index){
        const {center,radii}=layout[index];
        mesh.setMatrixAt(count,matrix.makeScale(...radii).setPosition(...center));
        tags.setX(count,index);
        dirty=true;
      }
      const alpha=Math.fround(1-T.MathUtils.smoothstep(age,hold,hold+fade));
      if(opacity.getX(count)!==alpha){
        opacity.setX(count,alpha);
        changed=true;
      }
      count++;
    }
    mesh.count=count;
    mesh.visible=count>0;
    if(dirty)mesh.instanceMatrix.needsUpdate=tags.needsUpdate=true;
    if(changed)opacity.needsUpdate=true;
  }
  let cursor=0;
  return {
    get time(){return clockTime.value;},
    get active(){return impacts.filter(v=>clockTime.value-v.w<life).length;},
    update(t,view) {
      clockTime.value=t;
      camera=view;
      for(const group of batches)if(group.active.size)refresh(group);
    },
    pulse(index,point,strength) {
      litAt[index]=clockTime.value;
      const group=owner[index];
      group.active.add(index);
      refresh(group); // Hits can arrive after the map update, before rendering.
      impacts[cursor].set(point.x,point.y,point.z,clockTime.value);
      numbers.setComponent(cursor,index);
      power.setComponent(cursor,strength);
      cursor=(cursor+1)%impacts.length;
    },
    reset(){
      for(const {active,mesh} of batches){
        active.clear();
        mesh.count=0;
        mesh.visible=false;
      }
      for(const v of impacts)v.w=-10;
      camera=null;
      cursor=0;
    }
  };
}
