// Shuanglin, a late-autumn temple in a wooded ravine. Metres, Y up.
// Lazy-loaded when the temple is selected.
import * as T from 'three';
import {indexMasonry} from './ruins_geometry.js';
import { makeKit } from './foundry_kit.js';
import { indexStaticBrushes } from './brush_collision.js?v=ruins-1';
import { templeFinish } from './ruins_finish.js';
import { gate } from './ruins_gate.js';
import { buildSanctum } from './ruins_sanctum.js';
import { hallDaylight } from './ruins_daylight.js';
import { buildBelfry } from './ruins_bell.js';
import { plantForest, trees } from './ruins_forest.js';

import { cloister, walls, relics } from './ruins_court.js';
import { overgrowth } from './ruins_ivy.js';
import { memorial } from './ruins_memorial.js';

import { buildLibrary } from './ruins_library.js';
import { buildGrotto } from './ruins_grotto.js';
import { reclining, loadCarving } from './ruins_reclining.js';
import { templeEvents } from './ruins_events.js?v=ruins-wards-1';
import { graveyard, buildHeights } from './ruins_heights.js';
import { loadPalaceCarving } from './ruins_palace_icon.js';
import { buildPalace } from './ruins_palace.js';
import { templeWards } from './ruins_wards.js';

const bounds={hw:36,hl:39};
const sunPosition=[-46,65,33];

export async function buildRuinsMap(scene,onProgress=()=>{},audio){
  const world=new T.Group();world.name='ruins-temple';
  const root=new T.Group();root.name='ruins-grounds';world.add(root);
  const colliders=[],obstacles=[],topdown=[];
  const skyURL=new URL('../assets/transport-materials/sky/',import.meta.url);
  const [{materials,bake},carving,statue,sky]=await Promise.all([templeFinish(),loadCarving(),loadPalaceCarving(),new T.CubeTextureLoader()
    .loadAsync(['px','nx','py','ny','pz','nz'].map(face=>new URL(face+'.webp',skyURL).href))]);
  sky.colorSpace=T.SRGBColorSpace;onProgress(.26);
  const k=makeKit(root,materials,colliders,obstacles,topdown);
  // The builder is also used by the mill. Only reuse the mesh batching,
  // not the factory's material categories, labels or world coordinates.
  const close=(id,solid=true)=>{
    const part=k.flush(id,solid,indexMasonry);part.name='ruins-'+id;
    for(const mesh of part.children){
      const mat=mesh.material.name;
      mesh.userData.impactSurface=['red','wood','teal'].includes(mat)?'wood':
        ['bronze','gold'].includes(mat)?'metal':'stone';
      if(id==='court')mesh.castShadow=false;
    }
  };
  // Cut both the visible court and its collision at the same edges.
  // The west vault supplies its own roof, stair treads and submerged bed.
  for(const [a,b,c,d] of [[-28,28,-39,-19.5],[-28,28,-3.5,39],
      [-28,-22.5,-19.5,-3.5],[-13.5,28,-19.5,-3.5]]){
    k.hit((a+b)*.5,-.15,(c+d)*.5,b-a,.3,d-c);
    k.face([[a,0,d],[b,0,d],[b,0,c],[a,0,c]],'court');
  }
  // Continue the hillside behind the other three walls, never over the abyss.
  for(const [a,b,c,d] of [[-90,-28,-90,90],[-28,28,39,90],[-28,28,-90,-39]])
    k.face([[a,0,d],[b,0,d],[b,0,c],[a,0,c]],'court');
  close('court');
  gate(k);close('gate');
  const updateIcon=await buildSanctum(k,root,obstacles);close('sanctum');
  const updateLibrary=buildLibrary(k,root);close('library');
  const updateDust=hallDaylight(root,sunPosition);
  onProgress(.52);
  buildBelfry(k,close);close('belfry');
  memorial(k);close('memorial');
  cloister(k);close('cloister');
  walls(k);relics(k);close('walls');
  const updateFigure=reclining(root,obstacles,materials.stone,carving);
  const updatePool=buildGrotto(k,root);close('grotto');
  // Keep the opposite sides in separate batches for frustum culling.
  graveyard(k);close('pagodas');
  const updateHeights=buildHeights(k,root);close('heights');
  for(const [x,z,r,h] of trees){
    const trunk=k.hit(x,h*.25,z,2*r,h*.5,2*r);
    trunk.walkable=false;trunk.roundedFootprint=false;
    trunk.planes=[[0,1,0,h*.5],[0,-1,0,0]];
    for(let i=0;i<12;i++){
      const c=Math.cos(i*Math.PI/6),s=Math.sin(i*Math.PI/6);
      trunk.planes.push([c,0,s,c*x+s*z+r]);
    }
  }
  const forest=await plantForest(root,colliders);
  obstacles.push(forest.trunks);overgrowth(root);onProgress(.83);
  bake(colliders);
  // Keep underground masonry out of the outdoor contact/vegetation bake.
  const updatePalace=await buildPalace(world,materials,colliders,obstacles,{levels:statue,leaf:updateIcon.carving.leaf});
  indexStaticBrushes(colliders,bounds);
  const player=[[0,0,35],[-3,0,34],[3,0,34],[-5.7,0,35],[5.7,0,35],[0,0,37]];
  const enemy=[-21,-16,-11,-6,-2,2,6,12,17,22].flatMap(x=>[[x,0,-33.5],[x,0,-36.7]]);
  const siteEvents=templeEvents(root,audio,updatePalace.wheel);
  const wards=templeWards(root,world.getObjectByName('ruins-palace'),siteEvents.chime);
  world.updateMatrixWorld(true);scene.add(world);onProgress(1);
  return {name:'霜林荒寺',source:'ruins',siteEvents,wards,visuals:[world],colliders,obstacles,topdown,bounds,
    spawns:{player,enemy},spawnYaws:{player:player.map(([x])=>Math.atan2(x,17))},
    // Restore the last footing below the lowest actual slab (-16.2 m).
    floorY:-21,voidY:-17.5,stepHeight:.45,navigationMaxHeight:4.09,navigationStep:.5,navigationLinkClimb:.46,
    footSupportRadius:.1,smoothGroundTransitions:true,groundSnap:.19,
    uphillViewRecovery:3.6,downhillViewRecovery:3.6,
    beforeRender:updatePalace.beforeRender,
    update(t,dt,camera){
      // Both arms turn before this depth. Neither has line of sight
      // to the courtyard. Keep the ravine visible during fall recovery.
      root.visible=!camera||camera.position.y> -4.05||camera.position.x>21;
      if(root.visible){
        forest.update(t);updateIcon(camera);updateDust(t);
        updateFigure(camera);updateLibrary(t);updateHeights(t);
      }
      siteEvents.update(t,camera);
      // Let the pool reset its crossing detector even when we leave the grotto.
      updatePool(t,dt,camera);
      updatePalace(t,camera);
      wards.update(t,camera);
    },
    environment:sky,background:sky,fog:new T.FogExp2(0xd3d5ca,.016),
    renderLook:{sunPosition,sunIntensity:3.93,sunColor:0xffdfae,exposure:1.09,
      hemiIntensity:1.65,hemiSky:0xe0efff,hemiGround:0xaea08a}};
}
