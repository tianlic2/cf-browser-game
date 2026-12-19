import * as THREE from 'three';
import {makeBlobShadow} from './blobshadow.js';

export class BrowseCharacter {
  constructor({rig,holder}){
    this.rig=rig;
    this.motion={unarmed:true};
    for(const m of rig.meshes)m.receiveShadow=true;
    this.root = new THREE.Group();
    this.root.name = 'browse-visitor';
    this.body = new THREE.Group();
    this.hinge = new THREE.Group();
    // Pitch and bank around the hips instead of rotating about the soles.
    this.hinge.position.y = .95;
    this.body.position.y = -.95;
    this.root.add(this.hinge);
    this.hinge.add(this.body);
    this.body.add(holder);
    this.floorOffset = holder.position.y;
    this.holder = holder;
    this.shadow = makeBlobShadow(.75, .6);
    this.root.add(this.shadow);
  }

  reset(player) {
    this.root.visible = true;
    this.root.rotation.y = player.yaw + Math.PI;
    this.air = this.gait = this.cruise = this.bank = this.clock = 0;
    this.hinge.rotation.set(0,0,0);
    this.root.position.copy(player.pos);
  }

  update(dt, player, flying, velocity) {
    const ease = rate => 1 - Math.exp(-dt * rate);
    const horizontal = Math.hypot(velocity.x, velocity.z);
    let turn = 0;
    if (horizontal > .08) {
      const diff = Math.atan2(velocity.x, velocity.z) - this.root.rotation.y;
      turn = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.root.rotation.y += turn * ease(flying ? 6 : 12);
    }
    this.clock += dt;
    this.air += (Number(flying) - this.air) * ease(flying ? 6 : 9);
    this.gait += (Math.min(1, horizontal / 1.3) - this.gait) * ease(10);
    this.cruise += ((flying ? Math.min(1, horizontal / 7) : 0) - this.cruise) * ease(4);
    this.bank += (THREE.MathUtils.clamp(turn, -.55, .55) * this.cruise - this.bank) * ease(5);
    const s=this.motion;
    s.speed=horizontal;
    s.moved=horizontal*dt;
    s.airborne=flying;
    s.jumpPhase=.43;
    s.glide=this.cruise;
    this.rig.animate(dt,s);
    const climb = THREE.MathUtils.clamp(velocity.y / 7, -1, 1);
    const pitch = this.cruise * .97 - climb * this.air * .18;
    this.hinge.rotation.x += (pitch - this.hinge.rotation.x) * ease(7);
    this.hinge.rotation.z = -this.bank;
    this.root.position.copy(player.pos);
    this.holder.position.y = this.floorOffset;
    this.hinge.position.y = .95 + this.air * (.21 + .035 * Math.sin(this.clock * 2.1));
    this.root.updateMatrixWorld(true);
    this.shadow.visible=!flying&&player.onGround;
  }
}
