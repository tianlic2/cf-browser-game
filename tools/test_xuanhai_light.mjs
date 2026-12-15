// Node 22+, no renderer. Keep this independent of the baker's chart builder.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
import {inflateSync} from 'node:zlib';
import {visibilityCharts} from '../scripts/transport_palace_bake.js';

const vendor=new URL('../vendor/three/',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`
  export function resolve(spec,context,next){
    const path=spec==='three'?'build/three.module.js':spec.startsWith('three/addons/')?spec.replace('three/addons/','examples/jsm/'):null;
    return path?{url:'${vendor}'+path,shortCircuit:true}:next(spec,context);
  }
`));
const {Texture,NoColorSpace,LinearFilter}=await import('three');
const {createPalace}=await import('../scripts/transport_palace.js');
const context=new Proxy({createImageData(w,h){return {data:new Uint8Array(w*h*4)}}},{get:(a,k)=>a[k]||(()=>context)});
globalThis.document={createElement:()=>({getContext:()=>context})};

// The baker writes RGB8, one IDAT and PNG Sub filtering on every row.
const png=readFileSync(new URL('../assets/transport-materials/xuanhai-light.png',import.meta.url));
assert.equal(png.subarray(0,16).toString('hex'),'89504e470d0a1a0a0000000d49484452');
const width=png.readUInt32BE(16),height=png.readUInt32BE(20),stride=1+3*width;
assert.equal(width,1536);
assert.deepEqual([...png.subarray(24,29)],[8,2,0,0,0]);
assert.equal(png.toString('ascii',37,41),'IDAT');
const rows=inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
assert.equal(rows.length,height*stride);
for(let i=0;i<rows.length;i+=stride){
  assert.equal(rows[i],1);
  for(let j=i+4;j<i+stride;j++)rows[j]+=rows[j-3];
}
function rgb(u,v){
  const i=Math.floor(v)*stride+1+3*Math.floor(u);
  return [...rows.subarray(i,i+3)];
}
const hall=(x,z)=>rgb((x+12)*1024/24,(z+12)*1024/24);
const suite=(x,z)=>rgb(1024+(x-12)*512/10.4,(z+8)*800/16);
const lit=hall(0,-3),stairs=hall(4,2),bed=suite(17,4.75),window=suite(19,0);
// Check the five added charts at physical locations, including occlusion
// under the seating and next to a garden planter. Empty pixels are black.
const stalls=(x,z)=>rgb((x+22)*1024/44,1344+(z-12)*444/19);
const garden=(x,z)=>rgb(768+(x+12)*512/24,1960+(z+12)*512/24);
assert.ok(stalls(0,20)[0]>220 && stalls(-5.5,21.9)[0]<135);
// Sample the rear foot of the rounded planter (11.52 m + 0.19 m radius)
// and check that the open floor in front receives considerably more light.
assert.ok(garden(10.1,0)[1]>95 && garden(-11.69,8.5)[0]<140);
assert.ok(garden(-10.8,8.5)[0]>garden(-11.69,8.5)[0]+80);
assert.ok(rgb(384,1788+2*332/19)[0]>210,'Theatre boxes');
for(const x of [1024,1280])assert.ok(rgb(x+8.5*256/10,1344+307)[0]>220,'Library floor');
for(const [bright,dark] of [[lit,stairs],[window,bed]]){
  // R contact visibility, G daylight aperture, B direct sun.
  assert.ok(bright[0]>220&&bright[1]>100&&bright[2]>180, `Missing daylight: ${bright}`);
  assert.ok(dark[0]<155&&dark[1]<45&&dark[2]<30, `Missing occlusion: ${dark}`);
}
// A separate RG16 packed depth field projects the window onto furniture.
function depth(x,z){
  const dx=22.272-x;
  const [hi,lo]=rgb((z+.412*dx+8)*64,1024+(.029+.368*dx)*80);
  return (hi*256+lo)*12/65535;
}
assert.ok(depth(17,4.75)<5&&depth(19,0)>3.3,'Window depth disagrees with floor shadows');

const atlas=new Texture({width,height});
for(const texture of [atlas,null]){
  const scene=createPalace({colliders:[]},texture);
  assert.equal(scene.root.getObjectByName('palace-signage'),undefined);
  assert.equal(scene.root.getObjectByName('xuanhai-enamel'),undefined);
  scene.update(1,{position:{x:0,y:-14,z:41}});
  let offset=0;
  const expected={};
  for(const part of ['gallery','salon','suite','skydeck','ascent','library','theatre']){
    const name='palace-'+part;
    const mesh=scene.root.getObjectByName(name+'-surface');
    const count=mesh.geometry.attributes.position.count;
    expected[name]=[offset,count];
    assert.equal(mesh.material.uniforms.rowStart.value,texture?offset:-1,name);
    offset+=count;
  }
  assert.deepEqual(visibilityCharts,expected,'Rebuild the atlas with node tools/bake_xuanhai.mjs');
  assert.equal(height,2496+Math.ceil(offset/width));
  scene.root.traverse(mesh=>{
    const u=mesh.material?.uniforms;
    if(!u?.lightAtlas)return;
    assert.equal(u.lightAtlas.value,texture);
    assert.equal(u.baked.value,!!texture);
    if(u.rowStart&&(!texture||mesh.name.endsWith('-glass')))assert.equal(u.rowStart.value,-1);
  });
}
assert.equal(atlas.flipY,false);
assert.equal(atlas.colorSpace,NoColorSpace);
assert.equal(atlas.generateMipmaps,false);
assert.equal(atlas.minFilter,LinearFilter);
console.log('Xuanhai light atlas passed',{width,height,lit,stairs,bed,window});

// The theatre windows must reveal the room on the other side. Test the
// rendered triangles independently of the solid, invisible gameplay wall.
{
  const {DoubleSide,Raycaster,Vector3}=await import('three');
  const data={colliders:[]};
  const {root,update}=createPalace(data);
  const at=(x,y,z)=>new Vector3(x,y,z).add(root.position);
  update(1,{position:at(0,1.62,10)});
  root.updateMatrixWorld(true);
  for(const name of ['palace-panorama','xuanhai-sunset-panorama'])
    assert.ok(!root.getObjectByName(name),'Old sea backdrop remains: '+name);
  const sea=root.getObjectByName('xuanhai-conservatory-ocean');
  const vertices=sea.geometry.attributes.position;
  assert.ok(vertices.count>0,'Missing west-facing sea view');
  for(let i=0;i<vertices.count;i++)
    assert.ok(vertices.getX(i)<-11.8,'Sea backdrop inside the ship');

  const opaque=[],glass=[];
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    if(!mesh.material.transparent)opaque.push(mesh);
    if(mesh.name==='palace-gallery-glass')glass.push(mesh);
  });
  assert.equal(glass.length,1);
  assert.ok(glass[0].material.transparent);
  assert.equal(glass[0].material.side,DoubleSide);
  function ray(from,to){
    const dir=to.clone().sub(from),length=dir.length();
    return new Raycaster(from,dir.normalize(),0,length);
  }
  const windows=[-6.3,-3.76,0,3.76,6.3].map(x=>[x,1.62]);
  for(let i=0;i<8;i++)windows.push([(i-3.5)*2.965,9.5]);
  for(const [x,y] of windows){
    const pane=at(x,y,12.085);
    assert.ok(data.colliders.some(c=>c.refit==='palace-gallery'&&Math.abs(pane.x-c.x)<c.hx&&
      Math.abs(pane.z-c.z)<c.hz&&pane.y>c.y0&&pane.y<c.h),`No collision at window ${x},${y}`);
    for(const side of [-1,1]){
      const r=ray(at(x,y,12.085-side),at(x,y,12.085+side));
      const label=`Window ${x},${y} toward ${side>0?'theatre':'atrium'}`;
      const blocker=r.intersectObjects(opaque,false)[0];
      assert.ok(!blocker,`${label} blocked by ${blocker?.object.name}`);
      const panes=r.intersectObjects(glass,false);
      assert.ok(panes.length&&panes.every(h=>h.point.distanceTo(pane)<.001),label+' missing or misaligned glazing');
    }
  }
  // A hole into empty space must not pass. Look at the stage from both
  // decks, then back towards the atrium chandelier and conservatory ceiling.
  for(const [from,to,name] of [
    [at(0,1.62,10),at(0,5.6,30),'palace-theatre-surface'],
    [at(1.4825,9.57,10.55),at(0,5.6,30),'palace-theatre-surface'],
    [at(0,1.62,13.85),at(0,6,0),'palace-crown-surface'],
    [at(0,2.52,26.6),at(1.8,10.8,8),'palace-gallery-surface']
  ]){
    const hit=ray(from,to).intersectObjects(opaque,false)[0];
    assert.equal(hit?.object.name,name);
    assert.ok(hit.point.distanceTo(to)<1,`Sightline to ${name} cut short at ${hit.point.toArray()}`);
  }
  console.log('Xuanhai theatre sightlines passed',{windows:windows.length});
}
