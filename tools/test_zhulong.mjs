import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {createOriginalView}=await import('../scripts/original_armory.js');
const {evolutionRig,evolutionMotion}=await import('../scripts/evolution.js');
const {isForged}=await import('../scripts/editions/catalog.js');
const {stage,createProgress,cardFor,title}=await import('../scripts/progression.js');
const {signature}=await import('../scripts/ultimate.js');
const id='ak',skin='eclipse',db=new Map(),store={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
const p=createProgress(store);
assert.ok(!p.ownsForm(id,skin,8));
p.importSave(JSON.stringify({version:1,xp:{ak:20000,cfv_m4a1:20000,cfv_deagle:0,barrett:0}}));
assert.equal(p.look(id,skin),7);
assert.equal(cardFor(id,skin,8),cardFor(id,skin,7));
assert.ok(p.choose(id,skin,8));
assert.equal(createProgress(store).look(id,skin),8);
assert.ok(!p.choose('cfv_m4a1','thunder',8));
assert.ok(!p.choose(id,skin,9));
assert.equal(title(id,8,skin),'烛龙');
assert.equal(signature(id,skin,8).id,10);
assert.ok(isForged(id,skin,8)&&!isForged(id,skin,7));
const view=createOriginalView(id),stock=view.parts.map(o=>o.geometry);
const apply=evolutionRig(view,{value:new T.Matrix3()});
view.sample('idle_0',0);
apply(skin,8,0,0,2);
const mag=view.body.getObjectByName('magazine'),optic=view.body.getObjectByName('dragon-sight');
const plates=Array.from({length:5},(_,i)=>view.body.getObjectByName('dragon-scale-'+i));
for(const [i,m] of view.parts.entries()){
  assert.notEqual(stock[i],m.geometry);
  assert.equal(m.geometry.name,'zhulong-'+m.name);
}
let vertices=0,draws=0;
view.body.traverseVisible(m=>{
  if(!m.isMesh)return;
  for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
  vertices+=m.geometry.attributes.position.count;draws++;
});
assert.ok(draws<=12&&vertices<120000);
const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <opaque_fragment>',uniforms:{}};
view.gun.material.onBeforeCompile(shader);
const state=shader.uniforms.breath.value;
const positions=new Set();
for(const n of [0,3,5,8,10]){
  for(let i=0;i<22;i++)apply(skin,8,n*3+i*.1,stage(n),2);
  positions.add(plates.map(o=>o.position.y.toFixed(3)).join());
}
assert.equal(positions.size,5);
view.zeusShade=1;view.zeusDisplay=1;
apply(skin,8,34,4,2);assert.ok(state.y>.3&&state.z>1);
view.zeusAim=1;apply(skin,8,35,4,2);
assert.ok(plates.every(m=>m.position.y===0));
view.body.updateWorldMatrix(true,true);
const dir=new T.Vector3(0,0,-1).transformDirection(view.body.matrixWorld);
const axis=optic.getWorldPosition(new T.Vector3()).addScaledVector(dir,-.217);
const ray=new T.Raycaster(axis,dir,0,.9),solid=[];
view.body.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)solid.push(o)});
assert.equal(ray.intersectObjects(solid,false).length,0);
view.zeusAim=0;view.zeusDisplay=0;apply(skin,8,36,4,0);
assert.deepEqual(state.toArray(),[0,0,0,1]);
for(const clip of ['reload','select']){
  for(let i=0;i<=100;i++){
    view.sample(clip,i*.01*view.duration(clip),{empty:true});
    evolutionMotion(view,skin,8);apply(skin,8,37+i*.016,2,2);
    view.root.updateMatrixWorld(true);
    if(clip==='reload')assert.ok(view.anchors.mag.quaternion.angleTo(mag.quaternion)<1e-6);
    view.body.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  }
}
apply('classic',1,42,0,0);
assert.ok(!plates[0].parent.visible);
for(const [i,m] of view.parts.entries())assert.equal(stock[i],m.geometry);
console.log('PASS Zhulong unlock, 5 steps, night, sight, 202 poses, restore',{vertices,draws});
