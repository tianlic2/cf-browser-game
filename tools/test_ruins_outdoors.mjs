import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {outdoorBatches}=await import('../scripts/ruins_outdoors.js');
const {FoxSoldierRig,loadFoxSoldier}=await import('../scripts/fox_soldier.js');
await loadFoxSoldier();

const root=new T.Group(),rig=new FoxSoldierRig(),actor={group:new T.Group(),rig};
const camera=new T.PerspectiveCamera(65,16/9,.05,110),renderer={shadowMap:{}};
const originals=rig.meshes.map(o=>o.geometry);
const atlas=new T.Texture(),leaves=new T.MeshLambertMaterial({map:atlas,alphaTest:.31});
const wall=new T.MeshStandardMaterial();
function patch(name,material,x,z){
  const geometry=new T.PlaneGeometry(5,30,40,50);
  geometry.rotateX(-Math.PI/2).translate(x,0,z);
  geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3).fill(1),3));
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;mesh.receiveShadow=true;
  const group=new T.Group();group.name='ruins-'+name.split('-')[0];
  group.add(mesh);root.add(group);
  return mesh;
}
const grove=patch('ruins-understorey',leaves,0,0);
const gate=patch('gate-stone',wall,5,8),hall=patch('sanctum-stone',wall,5,-20);
const original=grove.geometry,gateGeometry=gate.geometry;
const skipped=patch('ruins-meadow',leaves,30,0);skipped.visible=false;
root.updateMatrixWorld(true);
const pass=outdoorBatches(root);
assert.equal(atlas.userData.estateFilter,4);
actor.group.position.z=-48;
const frustum=new T.Frustum(),proj=new T.Matrix4(),tri=new T.Box3(),p=new T.Vector3();
let reduced=0,checked=0,index;
for(let i=0;i<18;i++){
  camera.position.set(0,1.6,0);camera.rotation.set(-.27,Math.PI*i/9,0,'YXZ');
  pass.begin(renderer,camera,[actor]);
  try{
    assert(!hall.visible);assert(!skipped.visible);
    assert(!gate.visible||gate.geometry!==gateGeometry);
    const g=grove.geometry,ids=g.index;
    if(grove.visible){
      index??=ids;
      assert.equal(ids,index);assert.equal(ids.version,0);
      assert.equal(g.attributes.position,original.attributes.position);
      if(g.drawRange.count<original.index.count)reduced++;
    }
    const drawn=new Set();
    if(grove.visible)for(let j=g.drawRange.start;j<g.drawRange.start+g.drawRange.count;j+=3)
      drawn.add(ids.array[j]+','+ids.array[j+1]+','+ids.array[j+2]);
    frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(let j=0;j<original.index.count;j+=3){
      tri.makeEmpty();
      const face=original.index.array.subarray(j,j+3);
      for(const id of face)tri.expandByPoint(p.fromBufferAttribute(original.attributes.position,id));
      if(frustum.intersectsBox(tri.expandByScalar(.27))){
        assert(drawn.has(face.join(',')),'no missing visible or wind-displaced triangles');checked++;
      }
    }
    for(const [k,mesh] of rig.meshes.entries()){
      const far=mesh.geometry;
      assert.notEqual(far,originals[k]);
      assert.equal(far.attributes.skinWeight,originals[k].attributes.skinWeight);
      assert(far.index.count>0&&far.index.count<originals[k].userData.ranges[2]);
      if(!i)assert(far.index.array.every(n=>n<far.attributes.position.count));
    }
  }finally{pass.restore();}
  assert.equal(grove.geometry,original);assert.equal(gate.geometry,gateGeometry);
  assert(gate.visible&&hall.visible&&!skipped.visible);
  for(const [k,m] of rig.meshes.entries())assert.equal(m.geometry,originals[k]);
}
assert(reduced>0&&checked>0);
for(const [distance,fov,shadow,enabled] of [[10,65,false,true],[57,16,false,true],[55,65,true,true],[55,65,false,false]]){
  actor.group.position.z=-distance;camera.fov=fov;camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate=shadow;root.visible=enabled;
  pass.begin(renderer,camera,[actor]);
  for(const [k,m] of rig.meshes.entries())assert.equal(m.geometry,originals[k]);
  if(shadow||!enabled)assert.equal(grove.geometry,original);
  pass.restore();
}
root.visible=true;hall.parent.visible=false;
pass.begin(renderer,camera);
assert.equal(gate.geometry,gateGeometry,'hidden wing must never enter the merged geometry');
pass.restore();
console.log('Outdoor rendering passed:',{checked,reduced,angles:18});

// A wide patch leaves holes between visible areas in the static index.
// Check the individual draw groups, not just the enclosing draw range.
{
  const field=new T.Group(),mat=new T.MeshLambertMaterial();
  const grid=new T.PlaneGeometry(62,62,210,210).rotateX(-Math.PI/2);
  const patch=new T.Mesh(grid,mat);
  patch.name='ruins-meadow';patch.receiveShadow=true;field.add(patch);
  const clouds=new T.CubeTexture(),scene=new T.Scene();
  const dome=new T.Mesh(new T.SphereGeometry(),new T.ShaderMaterial({uniforms:{clouds:{value:clouds}}}));
  dome.name='ruins-morning-sky';field.add(dome);scene.add(field);scene.background=clouds;
  field.updateMatrixWorld(true);
  const batches=outdoorBatches(field);
  camera.position.set(4,1.6,6);camera.fov=59;camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate=false;
  let splits=0,saved=0,drawn=0,stable;
  const vertices=grid.attributes.position,mask=new Uint8Array(vertices.count*2);
  // In a PlaneGeometry the top-left or bottom-left vertex starts each
  // triangle. The direction of the second edge distinguishes the two.
  const key=(ids,j)=>ids[j]*2+Number(ids[j+1]===ids[j]+1);
  for(let i=0;i<32;i++){
    camera.rotation.set(-.2,Math.PI*i/16,0,'YXZ');
    batches.begin(renderer,camera,[],scene);
    try{
      assert.equal(scene.background,null);
      const {groups,index,drawRange}=patch.geometry;
      stable??=index;
      assert.equal(index,stable);assert.equal(index.version,0);
      assert(groups.length<=4);
      if(groups.length){
        assert.equal(patch.material[0],mat);splits++;
      }
      mask.fill(0);
      let last=drawRange.start;
      for(const r of groups.length?groups:[drawRange]){
        assert(r.start>=last&&r.count>0&&r.start+r.count<=drawRange.start+drawRange.count);
        saved+=(r.start-last)/3;
        last=r.start+r.count;
        for(let j=r.start;j<last;j+=3)mask[key(index.array,j)]=1;
      }
      frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const ids=grid.index.array;
      for(let j=0;j<ids.length;j+=3){
        tri.makeEmpty();
        for(let k=j;k<j+3;k++)tri.expandByPoint(p.fromBufferAttribute(vertices,ids[k]));
        if(!frustum.intersectsBox(tri.expandByScalar(.27)))continue;
        assert(mask[key(ids,j)],'visible triangle lost inside a split draw');drawn++;
      }
    }finally{batches.restore();}
    assert.equal(patch.material,mat);assert.equal(patch.geometry,grid);
    assert.equal(scene.background,clouds);
  }
  assert(drawn>0&&splits>0&&saved>0);
  dome.visible=false;
  batches.begin(renderer,camera,[],scene);
  assert.equal(scene.background,clouds);
  batches.restore();
  console.log('Static range coverage passed',{drawn,splits,saved});

  const shadow=new T.DirectionalLight().shadow;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.capabilities={isWebGL2:false};
  batches.prepareSun(renderer,shadow);assert.equal(shadow.map,null);
  renderer.capabilities.isWebGL2=true;
  batches.prepareSun(renderer,shadow);
  const target=shadow.map;
  assert.equal(target.depthTexture.compareFunction,T.LessEqualCompare);
  assert.equal(target.depthTexture.minFilter,T.LinearFilter);
  batches.prepareSun(renderer,shadow);assert.equal(shadow.map,target);
  const shader={uniforms:{},fragmentShader:T.ShaderLib.lambert.fragmentShader};
  mat.onBeforeCompile(shader,renderer);
  assert.equal(shader.uniforms.estateSun.value,target.depthTexture);
  assert.match(shader.fragmentShader,/filteredSun\( directionalLightShadow/);
  // All 16 binary texel patterns across 101 sub-texel offsets, per axis.
  for(let i=0;i<=100;i++)for(let bits=0;bits<16;bits++){
    const f=i/100,a=2-f,b=1+f;
    const [l,m,n,r]=[0,1,2,3].map(k=>(bits>>k)&1);
    const expected=(1-f)*l+m+n+f*r;
    const sample=(x,y,u)=>x*(1-u)+y*u;
    const actual=a*sample(l,m,1/a)+b*sample(n,r,f/b);
    assert(Math.abs(expected-actual)<1e-6);
  }
  console.log('Depth filtering weights, fallback and target reuse passed');
}

// Large solid rectangles can hide a whole grove patch. A walk proxy
// spanning a hole, an edge of a bay or a single triangle cannot.
{
  const roots=new T.Group();
  const wall=new T.MeshStandardMaterial({name:'brick',side:T.DoubleSide});
  function panel(x,w){
    const g=new T.PlaneGeometry(w,4).translate(x,2,-2);
    const mesh=new T.Mesh(g,wall),bay=new T.Group();
    mesh.name='walls-brick';bay.name='ruins-walls';
    bay.add(mesh);roots.add(bay);
    return mesh;
  }
  function plant(x,y){
    const m=new T.Mesh(new T.PlaneGeometry(.35,.4).translate(x,y,-9),new T.MeshLambertMaterial());
    m.name='ruins-understorey';roots.add(m);return m;
  }
  const left=panel(-3.5,5),right=panel(3.5,5);
  const hidden=plant(-7,1.2),opening=plant(0,1),edge=plant(-4.4,1),high=plant(-7,13);
  roots.updateMatrixWorld(true);
  const test=outdoorBatches(roots),eye=new T.PerspectiveCamera(115,2,.05,110);
  const gpu={shadowMap:{}};
  eye.position.set(0,1.6,0);
  function check(culled){
    test.begin(gpu,eye);
    try{
      assert.equal(hidden.visible,!culled);
      assert(opening.visible&&edge.visible&&high.visible,'keep openings, wind margins and crowns');
    }finally{test.restore();}
    assert(hidden.visible);
  }
  check(true);
  // Reuse only within the conservative eye box, including a rapid flick.
  eye.position.set(.12,1.49,-.12);eye.rotation.y=.23;check(true);
  eye.rotation.y=0;eye.position.set(0,1.6,0);
  left.parent.visible=false;check(false);left.parent.visible=true;check(true);
  roots.remove(left.parent);check(false);roots.add(left.parent);check(true);
  wall.transparent=true;check(false);wall.transparent=false;check(true);
  gpu.clippingPlanes=[new T.Plane()];check(false);gpu.clippingPlanes=[];check(true);
  gpu.shadowMap.needsUpdate=true;check(false);gpu.shadowMap.needsUpdate=false;check(true);
  eye.position.set(1.65,1.6,0);check(false);
  eye.position.set(0,1.6,0);check(true);
  // A pair with the same four corners but a shared side leaves a hole.
  left.geometry.setIndex([0,1,2,0,1,3]);
  const bad=outdoorBatches(roots);
  bad.begin(gpu,eye);
  try{assert(hidden.visible);}finally{bad.restore();}
  console.log('PASS exact wall faces, opening, disconnected wall, view margins and conservative eye reuse');
}

// Orbit the actual three ridge meshes, including the -pi/pi boundary.
// All visible triangles must fit one contiguous, nonduplicated index range.
{
  const {readFileSync}=await import('node:fs');
  const {ridgeGeometry}=await import('../scripts/ruins_ridges.js');
  const bytes=readFileSync(new URL('../assets/lingyin/ruins-ridges.u8',import.meta.url));
  const source=ridgeGeometry(new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2));
  const estate=new T.Group(),hill=new T.Mesh(source,new T.MeshBasicMaterial());
  hill.name='ruins-mountain-ridges';estate.add(hill);
  estate.updateMatrixWorld(true);
  const gpu={shadowMap:{}},pass=outdoorBatches(estate),eye=new T.PerspectiveCamera(75,16/9,.08,1200);
  const {position,uv}=source.attributes,base=source.index.array,boxes=new Map();
  const face=(ids,i)=>(ids[i]*65536+ids[i+1])*65536+ids[i+2];
  assert.ok(position.count<65535&&base.length/3<18000);
  for(let i=0;i<position.count;i++){
    const point=p.fromBufferAttribute(position,i);
    assert.ok(Number.isFinite(point.y)&&Math.hypot(point.x,point.z)>55);
    assert.ok(uv.getY(i)>=0&&uv.getY(i)<=1);
  }
  for(let i=0;i<base.length;i+=3){
    const bounds=new T.Box3();
    for(let j=0;j<3;j++)bounds.expandByPoint(p.fromBufferAttribute(position,base[i+j]));
    boxes.set(face(base,i),bounds);
  }
  assert.equal(boxes.size,base.length/3);
  let wrapped=0,visible=0,maxCount=0;
  for(let i=0;i<96;i++){
    eye.position.set(...[[32,1.62,-1],[0,2.9,-10],[-23,1.62,35],[19,5.4,-25]][i%4]);
    eye.fov=[75,30,59][i%3];eye.updateProjectionMatrix();
    eye.rotation.set(.21+.18*Math.cos(i),Math.PI*i/48,0,'YXZ');
    pass.begin(gpu,eye);
    try{
      const draw=hill.geometry,{start,count}=draw.drawRange;
      assert(hill.visible&&draw!==source&&count>0&&count<=base.length);
      assert.equal(draw.groups.length,0);
      assert.equal(draw.attributes.position,position);
      assert.equal(draw.index.version,0);
      if(start+count>base.length)wrapped++;
      maxCount=Math.max(maxCount,count);
      const submitted=new Set();
      for(let j=start;j<start+count;j+=3)submitted.add(face(draw.index.array,j));
      assert.equal(submitted.size,count/3);
      frustum.setFromProjectionMatrix(proj.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
      for(const [id,bounds] of boxes)if(frustum.intersectsBox(bounds)){
        assert(submitted.has(id),'missing ridge sector at turn '+i);
        visible++;
      }
    }finally{pass.restore();}
    assert(hill.visible&&hill.geometry===source);
  }
  assert(wrapped>0&&visible>0&&maxCount<base.length);
  console.log('PASS 96 ridge views, %d wrapped, %d visible faces, peak %d/%d submitted',
    wrapped,visible,maxCount/3,base.length/3);
}
