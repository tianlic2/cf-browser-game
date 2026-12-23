// Standalone checks for ranks II-IV. No GL or DOM required: art is lazy.
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const {createOriginalView}=await import('../scripts/original_armory.js');
const {weapons}=await import('../scripts/progression.js');
const {evolutionRig}=await import('../scripts/evolution.js');
const {zoneId}=await import('../scripts/original_forging.js');

let total=0,samples=0,peak=0;
for(const [id,{base}] of Object.entries(weapons)){
  const view=createOriginalView(id),apply=evolutionRig(view);
  const stock=view.parts.map(m=>m.material);
  const mag=view.body.getObjectByName('magazine');
  const zones=new Set(),valid=new Set(Object.values(zoneId));
  for(const {geometry:g} of view.parts){
    const tags=g.attributes.serviceZone;
    assert.equal(tags.count,g.attributes.position.count);
    assert(tags.array instanceof Uint8Array);
    for(let i=0;i<tags.count;i+=3){
      const z=tags.getX(i);
      assert(valid.has(z)&&z===tags.getX(i+1)&&z===tags.getX(i+2));
      zones.add(z);
    }
  }
  for(const key of ['bare','frame','cover','fore','trim','mag',id==='cfv_deagle'?'grip':'rear'])
    assert(zones.has(zoneId[key]),id+' missing '+key);
  assert.equal(zones.has(zoneId.optic),id==='barrett');
  const programs=new Set(),sets=[];
  for(let lv=2;lv<=4;lv++){
    apply(base,lv,0,0,0);
    const extra=[];
    view.body.traverseVisible(m=>{if(m.isMesh&&!view.parts.includes(m))extra.push(m)});
    assert.equal(extra.length,2);
    const shoe=extra.find(m=>m.parent.parent===mag),fixed=extra.find(m=>m.parent.parent===view.body);
    assert(shoe&&fixed);
    let triangles=0;
    for(const m of extra){
      const g=m.geometry;
      triangles+=g.attributes.position.count/3;
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      assert.ok(g.attributes.normal.array.every(Number.isFinite));
      assert(m.material.isMeshStandardMaterial&&!m.material.transparent);
    }
    peak=Math.max(peak,triangles);
    assert(triangles<11000,id+' '+triangles);
    view.parts.forEach(({material:m},i)=>{
      assert.equal(m.name,'service-'+id+'-'+lv);
      assert(m.isMeshStandardMaterial&&m.normalMap&&m.roughnessMap);
      assert.equal(m.normalMap,stock[i].normalMap);
      assert.equal(m.roughnessMap,stock[i].roughnessMap);
      assert(m.padCenters&&m.padCenters!==stock[i].padCenters);
      programs.add(m.customProgramCacheKey());
    });
    sets.push(view.parts.map(m=>m.material));
    let travel=0;
    for(const clip of ['select','reload','fire']){
      for(let frame=0;frame<=16;frame++){
        view.sample(clip,frame/16*view.duration(clip));
        view.root.updateMatrixWorld(true);
        assert(shoe.matrixWorld.equals(mag.matrixWorld)&&fixed.matrixWorld.equals(view.body.matrixWorld));
        travel=Math.max(travel,mag.position.length());
        samples++;
      }
    }
    assert(travel>.05);
    total++;
  }
  assert.equal(programs.size,1);
  for(let i=0;i<3;i++){
    apply(base,i+2,1,0,0);
    view.parts.forEach(({material},j)=>assert.equal(material,sets[i][j]));
  }
  apply(base,1,0,0,0);
  view.parts.forEach(({material},j)=>assert.equal(material,stock[j]));
  view.body.traverseVisible(m=>{if(m.isMesh)assert(view.parts.includes(m))});
}
console.log('PASS',total,'field finishes,',samples,'poses, 2 added meshes, maximum',peak,'added triangles');
