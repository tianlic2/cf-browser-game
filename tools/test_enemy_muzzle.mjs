// Exercise the real weapon GLBs, Fox animations, pooled actor and flash.
// No renderer is needed. Only image decoding and fabric painting are stubbed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
register(new URL('./three_test_loader.mjs',import.meta.url),import.meta.url);
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {FBXLoader}=await import('three/addons/loaders/FBXLoader.js');
const {setEnemyMuzzleTexture}=await import('../scripts/enemy_model.js');
const {buildGunCatalog,enemyModel,worldModel}=await import('../scripts/guncatalog.js');
const {FoxSoldierRig,loadFoxSoldier}=await import('../scripts/fox_soldier.js?v=npc-natural-2');
const {Enemy}=await import('../scripts/enemies.js');
const bytes=file=>{
  const b=readFileSync(new URL('../assets/'+file,import.meta.url));
  return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
};
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:4,height:4});
globalThis.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){},
  putImageData(){},setLineDash(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
})})};
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture();
T.TextureLoader.prototype.load=()=>new T.Texture();
FBXLoader.prototype.loadAsync=async function(){return this.parse(bytes('local/fox_npc/fox.fbx'),'')};
await loadFoxSoldier();
setEnemyMuzzleTexture(new T.Texture());

// Surveyed barrel ends in the 0.92 m hand mount, including Barrett's
// off-centre original model and M4's lower magazine. Units are metres.
const models={
  ak:['ak/ak47',-.0102,.0734],
  cfv_m4a1:['m4a1_conv/world',-.0003,.0563],
  barrett:['barrett/world',-.0241,.0694],
};
const guns={};
for(const [id,[path]] of Object.entries(models)){
  guns[id]=(await new GLTFLoader().parseAsync(bytes('classic/'+path+'.glb'),'')).scene;
}
buildGunCatalog(guns);
let checked=0, maxError=0;
{
  const actor=new Enemy(new T.Scene(),0,0);
  assert(actor.rig instanceof FoxSoldierRig);
  const rig=actor.rig;
  for(const [id,[,x,y]] of Object.entries(models)){
    const rifle=enemyModel(id);
    assert.equal(enemyModel(id).userData.enemyMuzzle,rifle.userData.enemyMuzzle);
    assert.equal(worldModel(id).userData.enemyMuzzle,undefined);
    for(const sign of [-1,1]){
      actor.reset(13*sign,-6,{gunId:id,rifle});
      actor.group.position.y=3;
      actor.group.rotation.y=1.76*sign;
      assert(!rig.muzzleFlash.visible);
      assert(rig.muzzleLocal.distanceTo(new T.Vector3(x,y,.466))<.0002,id+' muzzle');
      const state={aim:1,aimPitch:.18*sign,crouching:sign<0,speed:0,moved:0,dead:false};
      for(let i=0;i<48;i++)rig.animate(1/60,state);
      const dir=rig.mount.getWorldDirection(new T.Vector3());
      assert(dir.y*sign<-.12,FoxSoldierRig.name+' barrel must follow target elevation');
      actor.recoil();
      const shot=actor.muzzleWorld(new T.Vector3());
      assert(rig.muzzleFlash.visible);
      const flash=rig.muzzleFlash.getWorldPosition(new T.Vector3());
      maxError=Math.max(maxError,shot.distanceTo(flash));
      assert(maxError<1e-6,FoxSoldierRig.name+' stale muzzle transform');
      checked++;
    }
  }
  actor.reset(0,0,{rifle:null});
  assert.deepEqual(rig.muzzleLocal.toArray(),[0,.02,.49]);
}
console.log('PASS',checked,'pooled muzzle poses. Max flash/trace error (m)',maxError);
