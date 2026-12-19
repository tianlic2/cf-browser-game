// A stride is a pair of contacts. The stance foot travels backwards at
// ground speed. Its recovery arc is eased, with a bent knee after toe-off.
import {MathUtils} from '../vendor/three/build/three.module.js';
const {clamp,smoothstep}=MathUtils;
const TAU=Math.PI*2;

export function stepClock(rig,dt,s){
  const air=!!s.airborne, speed=Math.max(0,s.speed||0);
  const crouched=!!s.crouching&&!air;
  const walk=speed<.22?0:1;
  const easing=-Math.expm1(-dt*16);
  rig.move+=(walk-rig.move)*easing;
  rig.sprint+=(smoothstep(speed,1.3,4.7)-rig.sprint)*easing;
  rig.crouchBlend+=(Number(crouched)-rig.crouchBlend)*-Math.expm1(-dt*15);
  rig.motionSide+=(clamp(s.moveSide||0,-1,1)-rig.motionSide)*easing;
  rig.motionForward+=(clamp(s.moveForward??1,-1,1)-rig.motionForward)*easing;
  const lateral=Math.abs(rig.motionSide);
  const stepRun=rig.sprint*(1-.53*rig.crouchBlend);
  // Shorten the contact window when running. Running therefore spends part
  // of a stride airborne, but still has an exact foot plant in each half.
  rig.stance=.535-.241*stepRun;
  rig.stride=(1.20+1.18*stepRun)*(1-.29*rig.crouchBlend)*(1-.25*lateral);
  // A zero-time recoil sample must not spend the previous movement twice.
  if(dt>0&&!air&&walk){
    const travelled=Number.isFinite(s.moved)?Math.max(0,s.moved):speed*dt;
    rig.phase=(rig.phase+TAU*travelled/rig.stride)%TAU;
  }
  // The combat code uses these identifiers to debounce heel-strike audio.
  rig.baseName=air?'jump':crouched?(walk?'crouchrun':'crouch-calm'):
    !walk?'idle-calm':speed<1.9?'walk':'run.001';
  rig.baseAction.time=rig.phase/TAU;
  rig.air=air?Math.sin(Math.PI*clamp(s.jumpPhase??.5,0,1)):0;
}

export function footstep(rig,leg){
  const side=leg.side;
  const p=(rig.phase/TAU+(side===1?.5:0))%1;
  const t=clamp((p-rig.stance)/(1-rig.stance),0,1);
  const lift=Math.sin(Math.PI*t);
  const travel=(.5*rig.stance-p+smoothstep(t,0,1))*rig.stride;
  const move=rig.move*(1-rig.air),c=rig.crouchBlend;
  // An outward recovery on the crossing step keeps ankles separated.
  const spread=side*(.148+.019*c+.025*lift*move);
  const stepX=clamp(travel*rig.motionSide,-.13,.13);
  leg.target.set(
    spread+stepX*move,
    .10+move*lift*lift*(.115+.22*rig.sprint*(1-t))+
      rig.air*(side<0?.18:.31),
    (.097+(side<0?.183:.082)*c)*side*(1-.79*move)+travel*move*rig.motionForward+
      rig.air*(side<0?-.27:.14)
  );
  const roll=(rig.motionForward<0?-1:1);
  leg.pitch=move*lift*lift*(.24+.52*rig.sprint)*roll+rig.air*(side<0?.92:.26);
  // Account for the long toe when the returning boot pitches down.
  const overhang=Math.sin(leg.pitch)*(leg.pitch>0?.21:-.098);
  leg.target.y=Math.max(leg.target.y,.10*Math.cos(leg.pitch)+overhang);
  leg.yaw=side*(.12+.18*c)+rig.motionSide*move*.45;
}
