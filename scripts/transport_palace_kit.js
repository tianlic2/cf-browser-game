import * as THREE from 'three';
import {boxBrush} from './transport_refit_layout.js?v=xuanhai-theatre-glass-1';

// Architectural coordinates. Every mesh, planar reflection and support brush
// shares this origin. The original ship and its sky probes remain unscaled.
export const palaceY=-15.65, palaceZ=41;
const finishes=['metal','gold','wood','stone','fabric','porcelain','rug','leaf','crystal','glow','glass'];
const cube=new THREE.BoxGeometry(),pipes=new Map();
const up=new THREE.Vector3(0,1,0);

// Bake all finishes together. Keep clear glass separate for the depth pass.
// Use indexed buffers even for the fine strands on the pendants.
function batch(){
  const pos=[],norm=[],tints=[],kinds=[],indices=[];
  const v=new THREE.Vector3(),n=new THREE.Vector3(),tint=new THREE.Color(),normal=new THREE.Matrix3();
  function add(g,color,kind,m){
    const a=g.attributes,i=g.index,offset=pos.length/3;
    if(!a.normal)g.computeVertexNormals();
    if(m)normal.getNormalMatrix(m);
    tint.set(color);
    for(let j=0;j<a.position.count;j++){
      v.fromBufferAttribute(a.position,j);n.fromBufferAttribute(a.normal,j);
      if(m){v.applyMatrix4(m);n.applyNormalMatrix(normal);}
      pos.push(v.x,v.y,v.z);norm.push(n.x,n.y,n.z);
      tints.push(tint.r,tint.g,tint.b);kinds.push(kind);
    }
    for(let j=0;j<(i?.count??a.position.count);j++)indices.push(offset+(i?i.getX(j):j));
  }
  function finish(){
    if(!pos.length)return null;
    const g=new THREE.BufferGeometry();
    for(const [name,array,size] of [['position',pos,3],['normal',norm,3],['tint',tints,3],['kind',kinds,1]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(array,size));
    g.setIndex(indices);g.computeBoundingSphere();
    return g;
  }
  return {add,finish};
}

export function palaceKit(name,materials,colliders){
  const group=new THREE.Group();group.name='palace-'+name;
  const solid=batch(),glass=batch(),lights=[],shadows=[];
  const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),a=new THREE.Vector3(),b=new THREE.Vector3(),dir=new THREE.Vector3(),scale=new THREE.Vector3();
  function add(g,color,finish='metal',m){
    const kind=finishes.indexOf(finish);
    if(kind<0)throw Error('unknown palace finish '+finish);
    (kind===10?glass:solid).add(g,color,kind,m);
  }
  function collide(x0,x1,y0,y1,z0,z1,walkable=true,color=0x76603e){
    if(!(x1>x0&&y1>y0&&z1>z0))throw Error('Invalid palace brush '+[x0,x1,y0,y1,z0,z1]);
    const brush=boxBrush(x0,x1,y0+palaceY,y1+palaceY,z0+palaceZ,z1+palaceZ,walkable);
    brush.refit='palace-'+name;brush.paint=color;colliders.push(brush);
    return brush;
  }
  function box(x,y,z,w,h,d,hex,physical=false,finish='metal'){
    add(cube,hex,finish,matrix.makeScale(w,h,d).setPosition(x,y,z));
    if(physical)return collide(x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2,true,hex);
  }
  function pipe(start,end,r,hex,finish='metal',segments=8){
    if(!pipes.has(segments))pipes.set(segments,new THREE.CylinderGeometry(1,1,1,segments));
    a.fromArray(start);b.fromArray(end);dir.subVectors(b,a);
    const h=dir.length();if(h<1e-6)return;
    matrix.compose(a.lerp(b,.5),q.setFromUnitVectors(up,dir.normalize()),scale.set(r,h,r));
    add(pipes.get(segments),hex,finish,matrix);
  }
  function light(x,y,z,hex,radius,power=1){
    lights.push([new THREE.Vector4(x,y,z,1/(radius*radius)),new THREE.Color(hex).multiplyScalar(power)]);
  }
  function shadow(x,y,z,rx,rz,opacity=.55){shadows.push([x,y,z,rx,rz,opacity]);}
  function finish(floor=false){
    for(const source of [solid,glass]){
      const geometry=source.finish();if(!geometry)continue;
      const mesh=new THREE.Mesh(geometry,materials.surface(lights,source===glass,floor,group.name,geometry.attributes.position.count));
      mesh.name=group.name+(source===glass?'-glass':'-surface');mesh.userData.decorative=true;
      group.add(mesh);
    }
    if(shadows.length){
      const p=[],t=[];
      for(const [x,y,z,rx,rz,opacity] of shadows)for(const [u,v] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
        p.push(x+u*rx,y+.005,z+v*rz);t.push(u,v,opacity);
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('falloff',new THREE.Float32BufferAttribute(t,3));
      const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,
        vertexShader:'attribute vec3 falloff;varying vec3 f;void main(){f=falloff;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec3 f;void main(){float s=max(1.-dot(f.xy,f.xy),0.);gl_FragColor=vec4(.045,.024,.01,s*s*f.z);}'}));
      mesh.name=group.name+'-contact';mesh.userData.decorative=true;mesh.renderOrder=1;group.add(mesh);
    }
    return group;
  }
  return {group,add,box,pipe,collide,light,shadow,finish,shadeFloor:materials.shadeFloor};
}
