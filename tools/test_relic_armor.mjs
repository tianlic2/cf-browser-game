// Run from the public game root with node tools/test_relic_armor.mjs
import assert from 'node:assert/strict';
import {register} from 'node:module';
register(new URL('./three_test_loader.mjs',import.meta.url),import.meta.url);
const T=await import('three');
const {FoxSoldierRig,loadFoxSoldier}=await import('../scripts/fox_soldier.js');
const {isHeadshotIntersection}=await import('../scripts/head_hit.js');
const {setEnemyMuzzleTexture}=await import('../scripts/enemy_model.js');
const {distantPatrolGeometry}=await import('../scripts/sentinel_uniform.js');
const {dies}=await import('../scripts/relic_relief.js');
const {createOriginalWorld}=await import('../scripts/original_armory.js');
await loadFoxSoldier();
setEnemyMuzzleTexture(new T.Texture());
const rig=new FoxSoldierRig(),other=new FoxSoldierRig();
const skeleton=rig.skeleton, names=['patrol','knight','pioneer'], stats={};
rig.setRifle(createOriginalWorld('cfv_m4a1'),'cfv_m4a1');
for(const id of names){
  rig.setAppearance(id);
  other.setAppearance(id);
  assert.equal(rig.skeleton,skeleton);
  assert.equal(rig.meshes.length,3);
  const counts=[0,0,0,0],stamps=new Set();
  for(const [k,m] of rig.meshes.entries()){
    const g=m.geometry,far=distantPatrolGeometry(g);
    assert.equal(g,other.meshes[k].geometry);
    assert.equal(m.skeleton,skeleton);
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
    const {uv,uv1}=g.attributes;
    for(let i=0;i<uv.count;i++){
      const stamp=Math.floor(uv1.getY(i)/8);
      if(stamp){
        assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1);
        stamps.add(stamp);
      }
    }
    for(const h of [g,far])assert.ok(h.index.array.every(i=>i<g.attributes.position.count));
    for(const [j,n] of [...g.userData.ranges,far.index.count].entries())counts[j]+=n/3;
    const {skinWeight:w,skinIndex:b}=g.attributes;
    for(let i=0;i<w.count;i++){
      assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-5);
      assert.ok(b.getX(i)<skeleton.bones.length&&b.getY(i)<skeleton.bones.length);
      if(k===2)assert.equal(b.getX(i),15);
    }
  }
  const expected=id==='knight'?[dies.rose,dies.bevor,dies.tracery,dies.brocade,dies.standard,dies.sallet]:
    id==='pioneer'?[dies.shell,dies.jaw,dies.visor]:[];
  assert.deepEqual(stamps,new Set(expected));
  assert.ok(counts[0]<60000&&counts[3]<12000&&counts.every((n,i)=>i===0||n<counts[i-1]));
  stats[id]=counts;
  assert.ok(counts[3]>0&&counts[3]<counts[0]);
  const helmet=rig.detachHelmet();
  assert.ok(helmet&&helmet.radius>0&&Number.isFinite(helmet.radius));
  assert.equal(rig.detachHelmet(),null);
  rig.reset();
  assert.ok(rig.helmetAnchor.visible&&rig.meshes[2].visible);
}
const caster=new T.Raycaster();
let rays=0,hits=0,heads=0;
for(const pose of [{},{crouching:true,aim:1},{speed:4.5,moved:.075,moveForward:1},{reload:.55}]){
  for(let j=0;j<44;j++)rig.animate(1/60,pose);
  rig.root.updateMatrixWorld(true);
  for(const angle of [0,1.34,3.14]){
    caster.ray.direction.set(Math.sin(angle),0,Math.cos(angle)).negate();
    let ref;
    for(const id of names){
      rig.setAppearance(id);
      const scan=[];
      for(let y=.04;y<1.98;y+=.061)for(let x=-.39;x<=.401;x+=.059){
        caster.ray.origin.set(x*Math.cos(angle),y,-x*Math.sin(angle)).addScaledVector(caster.ray.direction,-3);
        const hit=caster.intersectObjects(rig.meshes,false)[0];
        scan.push(hit?[hit.distance,isHeadshotIntersection(hit)]:null);
        if(id==='patrol'){
          rays++;if(hit)hits++;if(hit&&isHeadshotIntersection(hit))heads++;
        }
      }
      if(!ref)ref=scan;else assert.deepEqual(scan,ref);
    }
  }
}
assert.ok(heads>0&&hits>heads&&rays>hits);
console.log({stats,rays,hits,heads});
