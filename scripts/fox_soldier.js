// Keep this entry point for existing modes, hit detection and network peers.
import {SoldierRig,preparePatrol} from './enemy_model.js';
export {SoldierRig as FoxSoldierRig,preparePatrol as loadFoxSoldier};
export function cloneFoxForVisit(){
  const rig=new SoldierRig(null);
  rig.mount.visible=false;
  return {rig,actor:rig.fox,holder:rig.root};
}
