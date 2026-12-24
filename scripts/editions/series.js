import * as T from 'three';

export function seriesEffects(scene,mark){
  const slots=Array.from({length:4},mark);
  let cursor=0,streak=0,last=-Infinity;
  return {
    award(pos,time,head){
      const slot=slots[cursor++%slots.length];
      streak=time-last<4?Math.min(streak+1,3):1;
      // Snapshot the event once. Neither a moving body nor a moving
      // camera can move this origin or rescale it after the event.
      slot.mesh.position.copy(pos);
      slot.mesh.position.y+=head?1.72:1.38;
      slot.mesh.scale.setScalar(1.92+.14*(streak-1));
      slot.start=last=time;
      slot.age.value=0;slot.tier.value=streak;slot.critical.value=head?1:0;scene.add(slot.mesh);
    },
    update(time,camera){
      for(const slot of slots){
        if(!slot.mesh.parent)continue;
        const age=(time-slot.start)/1.02;
        if(age<0||age>=1){slot.mesh.removeFromParent();continue}
        slot.age.value=age;slot.mesh.quaternion.copy(camera.quaternion);
      }
    },
    pulse:time=>Math.exp(-4.6*Math.abs(time-last)),
    clear(){last=-Infinity;streak=0;for(const slot of slots)slot.mesh.removeFromParent()}
  };
}
