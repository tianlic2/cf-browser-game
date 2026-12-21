// +Z forward. Move the socket beneath the planted foot, never the actor.
// All travel consumed here has already passed navigation and collisions.
import {MathUtils} from '../vendor/three/build/three.module.js';
const {clamp,smoothstep}=MathUtils;
const TAU=Math.PI*2;
const restZ=(side,c)=>side*(.108+(side<0?.156:.081)*c);

export function resetGait(rig){
  rig.rollIn=rig.drive=rig.brake=rig.bank=rig.pivot=rig.landing=0;
  rig.replant=null;rig.wasAir=false;rig.stanceTime=0;
  for(const leg of rig.legs){
    leg.x=leg.side*.15;leg.z=restZ(leg.side,0);
    leg.pitch=leg.raise=leg.ground=0;leg.yaw=leg.side*.14;
    leg.down=true;leg.swing=false;
  }
}

export function stepClock(rig,dt,s){
  const air=!!s.airborne,speed=Math.max(0,s.speed||0);
  const walk=speed>.17,crouched=!!s.crouching&&!air;
  const ease=-Math.expm1(-dt*16);
  const dx=clamp(s.moveSide||0,-1,1),dz=clamp(s.moveForward??1,-1,1);
  const travelled=dt>0?(Number.isFinite(s.moved)?Math.max(0,s.moved):speed*dt):0;
  const turn=clamp(s.turnRate||0,-6,6);
  const yaw=turn*dt,cos=Math.cos(yaw),sin=Math.sin(yaw);
  const weight=-Math.expm1(-dt*9);
  // The feet change direction first, the centre of mass follows. Filtered
  // velocity difference supplies the push on acceleration and braking.
  rig.brake+=(clamp((speed*dz-rig.drive)*.55,-1,1)-rig.brake)*ease;
  rig.bank+=(clamp((speed*dx-rig.rollIn)*.57+turn*speed*.045,-1,1)-rig.bank)*ease;
  rig.drive+=(speed*dz-rig.drive)*weight;
  rig.rollIn+=(speed*dx-rig.rollIn)*weight;
  rig.pivot+=(turn-rig.pivot)*weight;
  rig.move+=(Number(walk)-rig.move)*ease;
  rig.sprint+=(smoothstep(speed,1.25,4.85)-rig.sprint)*ease;
  rig.stanceTime=clamp(rig.stanceTime+dt*(crouched?3.8:-3.35),0,1);
  rig.crouchBlend=smoothstep(rig.stanceTime,0,1);
  rig.motionSide+=(dx-rig.motionSide)*ease;
  rig.motionForward+=(dz-rig.motionForward)*ease;
  const lateral=Math.abs(rig.motionSide),run=rig.sprint*(1-.52*rig.crouchBlend);
  rig.stride=(1.18+1.28*run)*(1-.27*rig.crouchBlend)*(1-.18*lateral);
  // On a pure strafe the boots cannot cross through one another. Shorten
  // stance before contact to fit the available width.
  rig.width=.15+.035*rig.crouchBlend+.063*lateral-.04*run*(1-lateral);
  rig.stance=Math.min(.54-.252*run,
    2*(rig.width-.052)/(rig.stride*Math.max(.01,lateral)));
  if(!air&&walk)rig.phase=(rig.phase+TAU*travelled/rig.stride)%TAU;
  rig.baseName=air?'jump':crouched?(walk?'crouchrun':'crouch-calm'):
    !walk?'idle-calm':speed<1.9?'walk':'run.001';
  rig.baseAction.time=rig.phase/TAU;
  rig.air=air?Math.sin(Math.PI*clamp(s.jumpPhase??.5,0,1)):0;
  if(!dt)return;
  if(!air&&rig.wasAir)rig.landing=1;
  rig.wasAir=air;
  rig.landing*=Math.exp(-dt*12);
  let need=0,next=null;
  for(const leg of rig.legs){
    if(!air){
      const x=leg.x*cos-leg.z*sin-travelled*dx;
      leg.z=leg.z*cos+leg.x*sin-travelled*dz;
      leg.x=x;leg.yaw-=yaw;
    }
    // If the torso turns at rest, step the displaced boot around its
    // planted partner. Finish a lifted step before moving the other foot.
    const side=leg.side,c=rig.crouchBlend;
    const error=Math.hypot(leg.x-side*(.15+.035*c),leg.z-restZ(side,c))+
      .23*Math.abs(leg.yaw-side*(.14+.18*c));
    const score=leg.down?error-.074:1+leg.raise;
    if(score>need){next=leg;need=score}
  }
  if(air||walk)rig.replant=null;
  else if(!rig.replant&&next){
    rig.replant=next;next.step=0;
    next.fromX=next.x;next.fromZ=next.z;next.fromYaw=next.yaw;
    next.fromY=next.raise;next.fromPitch=next.pitch;
  }
  // The manager seats the root on the new tread after posing. Measure
  // against that tread already on this frame, including the step edge.
  const nav=s.ground,root=s.origin;
  const probe=!air&&nav?.heightAt&&root;
  const floor=probe?nav.heightAt(root.x,root.z,root.y):0;
  for(const leg of rig.legs){
    const side=leg.side,c=rig.crouchBlend;
    const p=(rig.phase/TAU+(side===1?.5:0))%1;
    const t=clamp((p-rig.stance)/(1-rig.stance),0,1);
    const toe=Math.sin(Math.PI*t),m=rig.move;
    const width=.15+.035*c;
    const rest=restZ(side,c),neutral=side*(.14+.18*c);
    if(air){
      leg.swing=false;leg.down=false;
      leg.x=width*side;
      leg.z+=(rest+rig.air*(side<0?-.335:.12)-leg.z)*ease;
      leg.raise+=(rig.air*(side<0?.19:.33)-leg.raise)*ease;
      leg.pitch=rig.air*(side<0?.84:.22);leg.yaw=neutral;
    }else if(!walk){
      leg.swing=false;
      if(!leg.down&&leg!==rig.replant){
        leg.raise=Math.max(0,leg.raise-1.25*dt);
        leg.pitch*=1-ease;
        if(leg.raise===0){leg.pitch=0;leg.down=true}
      }
      if(leg===rig.replant){
        leg.step=Math.min(1,leg.step+dt*(5.4+.66*Math.abs(turn)));
        // Finish at contact, including a sub-frame remainder on a pivot.
        if(leg.step>.992)leg.step=1;
        const k=smoothstep(leg.step,0,1);
        leg.x=leg.fromX+(side*width-leg.fromX)*k;
        leg.z=leg.fromZ+(rest-leg.fromZ)*k;
        leg.yaw=leg.fromYaw+(neutral+.046*turn-leg.fromYaw)*k;
        leg.raise=leg.fromY*(1-k)+.052*Math.sin(Math.PI*k);
        leg.pitch=leg.fromPitch*(1-k);
        leg.down=leg.step>=1;
        if(leg.down){leg.raise=0;rig.replant=null}
      }
    }else if(t>0){
      // Swing from the actual toe-off point. Maintain opposite fore/aft
      // offsets while strafing, leaving clearance for the trailing boot.
      if(!leg.swing){
        leg.swing=true;leg.fromX=leg.x;leg.fromZ=leg.z;
        leg.fromYaw=leg.yaw;leg.fromY=leg.raise;
      }
      const k=smoothstep(t,0,1),lift=toe*toe;
      // Match ground velocity just before touchdown, so the boot does
      // not scrub forward for the last few milliseconds of recovery.
      const reach=(.5*rig.stance+(1-p)*t**12)*rig.stride*m;
      const leadX=side*rig.width+reach*rig.motionSide;
      const leadZ=rest*(1-.92*m+.79*lateral*m)+reach*rig.motionForward;
      leg.x=leg.fromX+(leadX-leg.fromX)*k+side*.028*lift;
      leg.z=leg.fromZ+(leadZ-leg.fromZ)*k;
      leg.yaw=leg.fromYaw+(neutral+rig.motionSide*.51+.047*turn-leg.fromYaw)*k;
      leg.raise=leg.fromY*(1-k)+lift*(.094+.246*run*(1-t))*(1-.57*lateral)*(.57+.43*smoothstep(speed,.2,1.6));
      leg.pitch=rig.motionForward*((.32+.66*run)*lift*(1.44-t)-.22*Math.sin(Math.PI*t**4));
      leg.down=false;
    }else{
      // A step can cross the heel-strike boundary between render frames.
      // Place the contact once and retain it in world space during stance.
      if(leg.swing){
        const reach=(rig.stance*.5-p)*rig.stride*m;
        leg.x=side*rig.width+reach*rig.motionSide;
        leg.z=rest*(1-.92*m+.79*lateral*m)+reach*rig.motionForward;
      }
      leg.down=true;leg.swing=false;leg.raise=leg.pitch=0;
    }
    // Reach limiter only engages on extreme changes of heading, e.g.
    // collisions or a reversal before the back foot has recovered.
    leg.x=side*clamp(leg.x*side,.048,.424);
    leg.z=clamp(leg.z,-.395,.386);
    leg.yaw=clamp(leg.yaw,-1.14,1.14);
    // Probe the same walkable layer as the controller. Ignore sharp drops
    // and unrelated surfaces above the shin, including tabletop cover.
    let ground=0;
    if(probe){
      const h=nav.heightAt(root.x+leg.x*s.yawCos+leg.z*s.yawSin,
        root.z+leg.z*s.yawCos-leg.x*s.yawSin,floor)-floor;
      if(Math.abs(h)<.235)ground=h;
    }
    leg.ground=ground;
  }
}

export function footstep(rig,leg){
  // Account for the nearer edge of the sole as the toe peels off and the
  // heel rolls down. The planted foot has zero pitch, exactly .10m high.
  const toe=Math.sin(leg.pitch)*(leg.pitch>0?.211:-.099);
  leg.target.set(leg.x,Math.max(.10+leg.raise,.10*Math.cos(leg.pitch)+toe)+leg.ground,leg.z);
}
