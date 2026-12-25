// Shuanglin, a late-autumn palace in a wooded ravine. Metres, Y up.
// Lazy-loaded when the palace is selected.
import * as T from 'three';
import {cloisterProps} from './field_breakage.js';
import {outdoorBatches} from './ruins_outdoors.js';
import {indexMasonry} from './ruins_geometry.js?v=palace-2';
import { makeKit } from './foundry_kit.js';
import { indexStaticBrushes } from './brush_collision.js?v=ruins-1';
import { estateFinish } from './ruins_finish.js?v=palace-3';
import { gate } from './ruins_gate.js?v=palace-2';
import { buildSanctum } from './ruins_sanctum.js?v=palace-3';
import { hallDaylight } from './ruins_daylight.js?v=palace-3';
import { buildBelfry } from './ruins_bell.js?v=palace-5';
import { plantForest, trees } from './ruins_forest.js?v=palace-4';
import {mountainRanges} from './ruins_ridges.js';

import { cloister, walls, courtDetails } from './ruins_court.js?v=palace-5';
import { overgrowth } from './ruins_ivy.js?v=palace-3';
import { memorial } from './ruins_memorial.js?v=palace-2';

import { buildLibrary } from './ruins_library.js?v=palace-2';
import { buildGrotto, courtThickness } from './ruins_grotto.js?v=palace-5';
import { estateEvents } from './ruins_events.js?v=palace-2';
import { buildHeights } from './ruins_heights.js?v=palace-6';
import { buildPalace } from './ruins_palace.js?v=palace-5';

import {reliefMaps,courtRelief} from './ruins_relief.js?v=palace-5';
import {bakeHallOcclusion,shadeHall,rasterField} from './ruins_hall_occlusion.js?v=palace-3';
import {joinery} from './ruins_joinery.js?v=palace-3';
import {dawn} from './ruins_dawn.js?v=palace-3';

const bounds={hw:36,hl:39};
const sunPosition=[-53,32,-58];

export async function buildRuinsMap(scene,onProgress=()=>{},audio,compact=false){
  const world=new T.Group();world.name='ruins-estate';
  const root=new T.Group();root.name='ruins-grounds';world.add(root);
  const colliders=[],obstacles=[],topdown=[];
  const skyURL=new URL('../assets/transport-materials/sky/',import.meta.url);
  const [{materials,bake,field,quality,prepareRender},sheets,ridges,schist,sky]=await Promise.all([estateFinish(),
    reliefMaps(),mountainRanges(sunPosition,compact),
    new T.TextureLoader().loadAsync(new URL('../assets/lingyin/ruins-schist.webp',import.meta.url).href),
    new T.CubeTextureLoader()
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
    k.hit((a+b)*.5,-courtThickness/2,(c+d)*.5,b-a,courtThickness,d-c);
    k.face([[a,0,d],[b,0,d],[b,0,c],[a,0,c]],'court');
  }
  // Continue the hillside behind the other three walls, never over the abyss.
  for(const [a,b,c,d] of [[-90,-28,-90,90],[-28,28,39,90],[-28,28,-90,-39]])
    k.face([[a,0,d],[b,0,d],[b,0,c],[a,0,c]],'court');
  close('court');
  gate(k);close('gate');
  // Keep the high relief and its ray tree separate from the main structure.
  const details=makeKit(root,materials,colliders,obstacles,topdown);
  const craft=joinery(details,sheets[3].map);
  await buildSanctum(k,root,craft);close('sanctum');
  const eaves=details.flush('joinery',true,indexMasonry);
  eaves.name='ruins-joinery';
  craft.finish(eaves,obstacles);
  const hall=[...root.getObjectByName('ruins-sanctum').children,...eaves.children];
  shadeHall(hall,bakeHallOcclusion(hall));
  const updateLibrary=buildLibrary(k,root);close('library');
  const updateDust=hallDaylight(root,sunPosition,quality);
  onProgress(.52);
  buildBelfry(k,close);close('belfry');
  memorial(k);close('memorial');
  const bars=[];cloister(k,bars);close('cloister');
  const fragile=cloisterProps(root,obstacles,materials,bars);
  walls(k);courtDetails(k);close('walls');
  const updatePool=buildGrotto(k,root);close('grotto');
  const updateHeights=buildHeights(k,root,schist);close('heights');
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
  // Exclude foliage, cloth, water, the swinging bell and movable props.
  // Only the kit batches are already expressed in world coordinates.
  const masonry=['gate','sanctum','joinery','cloister','belfry','library','walls','grotto']
    .flatMap(id=>root.getObjectByName('ruins-'+id).children.filter(o=>o.name.startsWith(id+'-')))
    .filter(o=>o.isMesh && !o.material.transparent);
  field.value=rasterField(masonry,[180,60,240],3,[90,12,120],'ruins-estate-coverage');
  bake(colliders);
  // Keep underground masonry out of the outdoor contact/vegetation bake.
  const updatePalace=buildPalace(world,materials,colliders,obstacles,sheets,quality);
  courtRelief(root,sheets,obstacles);
  root.add(ridges);
  dawn(root,sunPosition,sky);
  indexStaticBrushes(colliders,bounds);
  const player=[[0,0,35],[-3,0,34],[3,0,34],[-5.7,0,35],[5.7,0,35],[0,0,37]];
  const enemy=[-21,-16,-11,-6,-2,2,6,12,17,22].flatMap(x=>[[x,0,-33.5],[x,0,-36.7]]);
  const siteEvents=estateEvents(root,audio,updatePalace.wheel);
  world.updateMatrixWorld(true);scene.add(world);onProgress(1);
  // Use foot height, not camera height. The same XZ can be a timber
  // balcony, the courtyard or a lower gallery.
  function footMaterialAt(x,y,z){
    if(y> -3.6&&y< -3.11&&x< -13.5&&x> -19.2&&z< -6.98&&z> -18.8)return 'water';
    if((x>27.98&&Math.abs(z)<16.2&&y>-.25)||
       (x>2.4&&z< -12.82&&z> -24.9&&y>(x<15?1.29:.01)))return 'wood';
    if(Math.abs(y)<.1){
      for(const [tx,tz,,,reach] of trees){
        if((x-tx)**2+(z-tz)**2<(reach*.55)**2)return 'grit';
      }
    }
    return 'stone';
  }
  return {name:'霜林遗宫',source:'ruins',fragile,siteEvents,footMaterialAt,visuals:[world],colliders,obstacles,topdown,bounds,
    spawns:{player,enemy},spawnYaws:{player:player.map(([x])=>Math.atan2(x,17))},
    // Restore the last footing below the lowest actual slab (-16.2 m).
    floorY:-21,voidY:-17.5,stepHeight:.45,navigationMaxHeight:4.09,navigationStep:.5,navigationLinkClimb:.46,
    footSupportRadius:.1,smoothGroundTransitions:true,groundSnap:.19,
    uphillViewRecovery:3.6,downhillViewRecovery:3.6,
    setQuality(level){
      quality.value=level;
      root.getObjectByName('ruins-lit-air').visible=level>0;
      root.getObjectByName('ruins-sunlit-dust').visible=level>0;
    },
    prepareRender,beforeRender:updatePalace.beforeRender,
    outdoor:outdoorBatches(root),
    update(t,dt,camera){
      // Both arms turn before this depth. Neither has line of sight
      // to the courtyard. Keep the ravine visible during fall recovery.
      root.visible=!camera||camera.position.y> -4.05||camera.position.x>21;
      if(root.visible){
        forest.update(t);updateDust(t);
        updateLibrary(t);updateHeights(t);
      }
      siteEvents.update(t,camera);
      // Let the pool reset its crossing detector even when we leave the grotto.
      updatePool(t,dt,camera);
      updatePalace(t,camera);
    },
    environment:sky,background:sky,fog:new T.FogExp2(0x9bafc6,.0164),
    renderLook:{sunPosition,sunIntensity:5.17,sunColor:0xffdab1,exposure:1.065,
      hemiIntensity:1.94,hemiSky:0xc3dafb,hemiGround:0xa28d7b}};
}
