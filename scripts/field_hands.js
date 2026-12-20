// One continuous set of gloves across all eight original tools. The hand lofts,
// four materials and curved sleeves are from this project's HBR-7 workshop.
// Everything here is expressed in metres in the view scene.
import * as T from 'three';
import {createGlove,createSleeve} from './field_gloves.js';
import {originalWeaponIds,weaponAnchors} from './original_armory.js';

const V=T.Vector3;
export const ARM_ANCHORS=Object.fromEntries(originalWeaponIds.map(id=>{
  const a=weaponAnchors(id);return [id,{r:a.right,l:a.left,m:a.mag,s:1}];
}));
export const ELBOWS={r:[.24,-.34,.08],l:[-.26,-.34,.08]}, MAGWELL=new V(0,-.06,-.12);
function limb(left) {
  const glove=createGlove(left),sleeve=createSleeve(left),grp=new T.Group();
  grp.add(glove.hand);glove.hand.userData.viewArms=true;
  const grip=new Float32Array(5), articulation={grip};
  let lastOpen=-2,lastBlend=-2,lastTrigger=-2,lastId=null,lastRack=-2,lastSafe=-2,lastLift=-2;
  const wrist=new V(), step=new V();
  const twist=new T.Quaternion(),axis=new V(1,0,0);
  const overhand=new T.Quaternion().setFromEuler(new T.Euler(.07,-.09,-.18));
  return {grp,sleeve,wrist,pose(view,anchor){
    const p=view.pose,id=view.id;
    const sidearm=id==='cfv_deagle', hatchet=id==='knife', round=['frag','flash','smoke'].includes(id);
    const blend=left?p.leftGrip:(round?1:0), trigger=left?0:p.trigger;
    const open=left?p.leftOpen:p.rightOpen;
    const rack=(left?p.leftRack:p.rightRack)||0,safe=left?0:p.indexSafe||0;
    const lift=!left&&(id==='ak'||id==='barrett')?
      (1-Math.exp(-anchor.position.x*58))*(1-rack):0;
    if(id!==lastId||open!==lastOpen||blend!==lastBlend||trigger!==lastTrigger||
       rack!==lastRack||safe!==lastSafe||lift!==lastLift){
      // Unhook the opposing thumb first, then the index. The little and
      // ring fingers make contact first on the return stroke.
      for(let i=0;i<5;i++){
        const lead=i===4?.19:.12-i*.04;
        grip[i]=T.MathUtils.smoothstep(1-open,lead,.80+lead);
      }
      articulation.id=id;articulation.rack=rack;articulation.safe=safe;articulation.lift=lift;
      glove.pose(blend,trigger,articulation);
      lastId=id;lastOpen=open;lastBlend=blend;lastTrigger=trigger;lastRack=rack;lastSafe=safe;lastLift=lift;
    }
    anchor.matrixWorld.decompose(grp.position,grp.quaternion,grp.scale);
    if(left){
      const near=(1-blend)*(1-rack);
      if(sidearm){
        step.set(.032,.017,.034).multiplyScalar(near);
        twist.identity().slerp(overhand,near);grp.quaternion.multiply(twist);
      }else if(hatchet||round)step.set(-.056,-.025,.008).multiplyScalar(near);
      else if(id==='cfv_m4a1')step.set(.008,.021,0).multiplyScalar(near*T.MathUtils.smoothstep(1-near,.2,.6));
      else step.set(id==='ak'?.009:.008,id==='ak'?.012:id==='barrett'?.014:.021,0).multiplyScalar(near);
      grp.position.add(step.applyQuaternion(grp.quaternion));
    } else if(sidearm) {grp.quaternion.multiply(twist.setFromAxisAngle(axis,.205));grp.position.add(step.set(0,-.002,.008).applyQuaternion(grp.quaternion));
    } else if(round) {
      grp.position.add(step.set(id==="frag"?0:-.004,0,0).applyQuaternion(grp.quaternion));
      if(id!=="frag")grp.scale.set(.92,1,.88);
    }
    grp.updateMatrix();
    wrist.copy(glove.wrist).applyMatrix4(grp.matrix);
    sleeve.update(wrist);
  }};
}
export class FieldHands {
  constructor(scene){
    this.root=new T.Group();this.root.name='Range / operator hands';
    this.armL=limb(true);this.armR=limb(false);
    for(const arm of [this.armL,this.armR]){
      this.root.add(arm.grp,arm.sleeve.mesh);
      arm.grp.userData.viewArms=arm.sleeve.mesh.userData.viewArms=true;
    }
    this.hasLeft=this.handsReady=true;this.anchorL=new V();this.magL={visible:false};
    this.root.visible=false;scene.add(this.root);
  }
  configure(id){if(ARM_ANCHORS[id])this.anchorL.fromArray(ARM_ANCHORS[id].l)}
  sample(view){
    this.root.visible=true;
    this.magL.visible=view.pose.leftGrip>.6;
    this.armL.pose(view,view.anchors.left);this.armR.pose(view,view.anchors.right);
    this.root.updateMatrixWorld(true);
  }
  armTip(side){return (side==='l'?this.armL:this.armR).wrist.clone()}
}
