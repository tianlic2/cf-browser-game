import * as THREE from 'three';
import {boxBrush} from './transport_refit_layout.js';

// All three sections use the same paint/steel and original ship maps. Bake
// transforms and colour variation once, one draw per section and finish.
export function createRefitKit(name, sources, colliders) {
  const group=new THREE.Group();
  group.name='transport-'+name;
  const cube=new THREE.BoxGeometry(),cylinders=new Map(),buffers=new Map();
  const matrix=new THREE.Matrix4(),normalMatrix=new THREE.Matrix3();
  const q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  const a=new THREE.Vector3(),b=new THREE.Vector3(),dir=new THREE.Vector3();
  const vertex=new THREE.Vector3(),normal=new THREE.Vector3(),tint=new THREE.Color();
  const scale=new THREE.Vector3();
  function add(geometry,color,finish='steel',transform=null,boxDimensions=null) {
    let batch=buffers.get(finish);
    if(!batch){
      batch={position:[],normal:[],uv:[],color:[],indices:[]};
      buffers.set(finish,batch);
    }
    const offset=batch.position.length/3;
    const attrs=geometry.attributes,idx=geometry.index;
    if(transform)normalMatrix.getNormalMatrix(transform);
    tint.set(color);
    const tile=(color>>>4)%4;
    for(let i=0;i<attrs.position.count;i++){
      vertex.fromBufferAttribute(attrs.position,i);
      normal.fromBufferAttribute(attrs.normal,i);
      if(transform){vertex.applyMatrix4(transform);normal.applyNormalMatrix(normalMatrix);}
      batch.position.push(vertex.x,vertex.y,vertex.z);
      batch.normal.push(normal.x,normal.y,normal.z);
      batch.color.push(tint.r,tint.g,tint.b);
      let u=attrs.uv?.getX(i)??0,v=attrs.uv?.getY(i)??0;
      if(boxDimensions && finish!=='canvas' && finish!=='wood'){
        const span=finish==='deck'?8.453:finish==='wall'?3.2:1.5;
        u*= (Math.abs(normal.x)>.9?boxDimensions.z:boxDimensions.x)/span;
        v*= (Math.abs(normal.y)>.9?boxDimensions.z:boxDimensions.y)/span;
      }
      // The original sheet atlas is a 2x2 set of different physical tarps.
      // Keep the inset gutter, including on the curved hold pallet.
      if(finish==='canvas'){
        const gutter=1/128;
        u=(tile%2+gutter+u*(1-2*gutter))*.5;
        v=(1-Math.floor(tile/2)+gutter+v*(1-2*gutter))*.5;
      }
      batch.uv.push(u,v);
    }
    for(let j=0;j<(idx?.count??attrs.position.count);j++)batch.indices.push(offset+(idx?idx.getX(j):j));
  }
  function collide(x0,x1,y0,y1,z0,z1,walkable=true,color=0x68777d) {
    if(!(x1>x0&&y1>y0&&z1>z0))throw new Error(name+' invalid solid: '+[x0,x1,y0,y1,z0,z1]);
    const brush=boxBrush(x0,x1,y0,y1,z0,z1,walkable);
    brush.refit=name;brush.paint=color;
    colliders.push(brush);
    return brush;
  }
  function box(x,y,z,w,h,d,color,solid=false,finish='steel'){
    scale.set(w,h,d);
    matrix.makeScale(w,h,d).setPosition(x,y,z);
    add(cube,color,finish,matrix,scale);
    if(solid){
      const brush=collide(x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2,true,color);
      brush.finish=finish;
      return brush;
    }
  }
  function block(x0,x1,y0,y1,z0,z1,color,solid=true,finish='steel'){
    return box((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0,color,solid,finish);
  }
  function pipe(start,end,r,color,finish='steel',segments=8) {
    let geo=cylinders.get(segments);
    if(!geo){geo=new THREE.CylinderGeometry(1,1,1,segments);cylinders.set(segments,geo);}
    a.fromArray(start);b.fromArray(end);
    dir.subVectors(b,a);
    const length=dir.length();
    if(length<1e-6)return;
    q.setFromUnitVectors(up,dir.normalize());
    matrix.compose(a.lerp(b,.5),q,scale.set(r,length,r));
    add(geo,color,finish,matrix);
  }
  function rail(start,end,h=1.05,color=0xdba63c) {
    const [x,y,z]=start,[X,Y,Z]=end;
    const n=Math.max(1,Math.ceil(Math.hypot(x-X,z-Z)/1.65));
    for(const level of [.5,1])pipe([x,y+h*level,z],[X,Y+h*level,Z],level===1?.034:.022,color);
    for(let j=0;j<=n;j++){
      const u=j/n,px=x+(X-x)*u,pz=z+(Z-z)*u,py=y+(Y-y)*u;
      pipe([px,py,pz],[px,py+h,pz],.03,color);
      box(px,py+.021,pz,.125,.042,.125,0x48545c);
      pipe([px,py+.04,pz],[px,py+.12,pz],.045,0x627078);
    }
    // Follow sloping stringers without a large square wall at the low end.
    const slices=Math.max(1,Math.ceil(Math.abs(y-Y)/.34));
    for(let j=0;j<slices;j++){
      const u=j/slices,v=(j+1)/slices;
      const x0=x+(X-x)*u,x1=x+(X-x)*v,z0=z+(Z-z)*u,z1=z+(Z-z)*v;
      const y0=y+(Y-y)*u,y1=y+(Y-y)*v;
      collide(Math.min(x0,x1)-.033,Math.max(x0,x1)+.033,Math.min(y0,y1),Math.max(y0,y1)+h,
        Math.min(z0,z1)-.033,Math.max(z0,z1)+.033,false,color);
    }
  }
  function finish(){
    for(const [key,batch] of buffers) {
      const geo=new THREE.BufferGeometry();
      for(const attr of ['position','normal','color','uv'])
        geo.setAttribute(attr,new THREE.Float32BufferAttribute(batch[attr],attr==='uv'?2:3));
      geo.setIndex(batch.indices);
      const src=sources[key];
      const m=key==='glow'?new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
        new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,
          map:src?.map??null,normalMap:src?.normalMap??sources.detail?.normal??null,
          normalScale:new THREE.Vector2().setScalar(src?.normalMap ? .58 : .28),
          roughnessMap:src?.roughnessMap??null,roughness:src?.roughnessMap?1:.46,
          envMapIntensity:key==='steel'?.59:.36,metalness:key==='steel'?.32:.055});
      kit.shade?.(m,key);
      const mesh=new THREE.Mesh(geo,m);
      mesh.name=group.name+'-'+key;
      mesh.castShadow=mesh.receiveShadow=key!=='glow';
      mesh.userData.impactSurface=key==='canvas'?'cloth':key==='wood'?'wood':'metal';
      if(key==='wood')mesh.userData.bulletMaterial='wood';
      if(key==='glow')mesh.userData.decorative=true;
      group.add(mesh);
    }
    buffers.clear();
    return group;
  }
  const kit={group,add,box,block,pipe,collide,rail,finish};
  return kit;
}
