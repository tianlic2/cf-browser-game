// Sentinel. All joints, bind stations, motion and materials originate in the
// project. +Z is forward. 'Bip01_*' names keep the ship's animated light
// blockers working without a second set of invisible targets.
import {ActiveBalance} from './active_balance.js';
import * as T from '../vendor/three/build/three.module.js';
import {indexPatrol} from './sentinel_picking.js';
import {offsets, patrolUniform, patrolOutfit, dressPatrol} from './sentinel_uniform.js';
import {stepClock,footstep,resetGait} from './npc_gait.js';
import {breathing} from './fox_idle.js';

const {smoothstep,clamp}=T.MathUtils;
const V=(...args)=>new T.Vector3(...args),Q=()=>new T.Quaternion();
const DOWN=V(0,-1,0),a=V(),b=V(),c=V(),tmp=Q(),euler=new T.Euler();
const TAU=Math.PI*2;
let flashMap;
export function setEnemyMuzzleTexture(texture){ flashMap=texture; }
export const RIFLE_LEN=.92;
export async function preparePatrol(){
  patrolUniform();
  for(const id of ['knight','pioneer']){
    if(typeof window!=='undefined')await new Promise(r=>setTimeout(r,0));
    patrolOutfit(id);
  }
  return true;
}

function patrolMaterial(i,tint,maps,band){
  const mat=new T.MeshStandardMaterial({
    color:i?0xffffff:tint,vertexColors:true,...maps,
    roughness:1,metalness:1,envMapIntensity:i?.79:.44,
    normalScale:new T.Vector2().setScalar(i?.17:.63),
  });
  dressPatrol(mat,band);
  return mat;
}

// A detached helmet uses the same finish but a rigid, two-sided shader.
// Hold one material reference so removing the last prop cannot evict its
// linked program between headshots. Live drops still own their tint and hit flash.
let rigidHelmet;
export function helmetForWarmup(){
  const {parts,maps}=patrolUniform();
  if(!rigidHelmet){
    rigidHelmet=patrolMaterial(2,0xffffff,maps,{value:new T.Color()});
    rigidHelmet.side=T.DoubleSide;
  }
  return new T.Mesh(parts[2],rigidHelmet);
}

function joint(parent,name,x=0,y=0,z=0){
  const bone=new T.Bone();
  bone.name='Bip01_'+name;bone.position.set(x,y,z);
  parent.add(bone);
  return bone;
}

// Solve two fixed-length bones in their common parent space. Project the
// preferred elbow/knee direction onto the plane normal to the end target.
function solve(upper,lower,target,pole){
  const first=-lower.position.y,second=-lower.children[0].position.y;
  a.subVectors(target,upper.position);
  const reach=clamp(a.length(),Math.abs(first-second)+.001,first+second-.0001);
  a.normalize();
  b.copy(pole).addScaledVector(a,-a.dot(pole)).normalize();
  const along=(first*first+reach*reach-second*second)/(2*reach);
  const height=Math.sqrt(Math.max(0,first*first-along*along));
  c.copy(a).multiplyScalar(along).addScaledVector(b,height);
  upper.quaternion.setFromUnitVectors(DOWN,c.normalize());
  c.copy(a).multiplyScalar(reach-along).addScaledVector(b,-height);
  lower.quaternion.setFromUnitVectors(DOWN,c.normalize())
    .premultiply(tmp.copy(upper.quaternion).invert());
}

function wrist(arm,target,rotation){
  solve(arm.sh,arm.el,target,arm.pole);
  tmp.copy(arm.sh.quaternion).multiply(arm.el.quaternion).invert();
  arm.hd.quaternion.copy(tmp).multiply(rotation);
}

// Short contact lobes under planted soles complement the room's wider
// shared character shadow. On a fall they track the actual body axis.
const contactPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const contactMatrix=new T.Matrix4();
let contactMaterial;
function contacts(){
  if(!contactMaterial){
    const n=64,alpha=new Uint8Array(n*n*4);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const d=((x-31.5)**2+(y-31.5)**2)/1024;
      alpha[(y*n+x)*4+3]=Math.round(178*Math.max(0,1-d)**2.35);
    }
    const map=new T.DataTexture(alpha,n,n);map.needsUpdate=true;
    map.magFilter=map.minFilter=T.LinearFilter;
    contactMaterial=new T.MeshBasicMaterial({map,depthWrite:false,transparent:true,toneMapped:false});
  }
  const mesh=new T.InstancedMesh(contactPlane,contactMaterial,3);
  mesh.name='patrol-contact';mesh.frustumCulled=false;mesh.raycast=()=>{};
  return mesh;
}
function patch(mesh,i,x,z,yaw,w,d,floor=0){
  contactMatrix.makeRotationY(yaw).scale(c.set(w,1,d)).setPosition(x,.012+floor,z);
  mesh.setMatrixAt(i,contactMatrix);
  mesh.instanceMatrix.needsUpdate=true;
}

// One shared index per skin island, no proxy hit meshes. Only the draw
// uses a reduced range. Restore it before collision and helmet extraction.
// At scope FOV the detail threshold moves out with magnification.
function drawPatrol(renderer,scene,camera,g){
  const scale=camera.projectionMatrix.elements[5];
  const distance=a.setFromMatrixPosition(this.matrixWorld)
    .distanceTo(b.setFromMatrixPosition(camera.matrixWorld))/scale;
  const close=this.detail===0 ? 2.43 : 2.07;
  const far=this.detail===2 ? 4.85 : 5.55;
  this.detail=distance<close ? 0 : distance<far ? 1 : 2;
  this.range=g.drawRange.count;
  g.drawRange.count=g.userData.ranges[this.detail];
}
function restorePatrol(renderer,scene,camera,g){
  g.drawRange.count=this.range;
}

const stepCycle=Object.freeze({duration:1});
let count=0;
export class SoldierRig{
  static fallContact=.54;

  constructor(rifle){
    this.source='sentinel-patrol';
    this.nativeDeath=true;
    this.root=new T.Group();this.root.name='sentinel';
    this.fox=this.foxHolder=new T.Group();this.root.add(this.fox);
    this.pelvis=joint(this.fox,'Pelvis',0,.95);
    this.spine=joint(this.pelvis,'Spine',0,.06);
    this.chest=joint(this.spine,'Spine2',0,.28);
    this.neck=joint(this.chest,'Neck',0,.22);
    this.head=this.headBone=joint(this.neck,'Head',0,.185,.031);
    joint(this.head,'Head_end',0,.118);
    this.bones=[this.pelvis,this.chest,this.neck];
    this.contact=contacts();this.root.add(this.contact);
    this.legs=[];this.arms=[];
    for(const side of [-1,1]){
      const k=side===1?'L_':'R_';
      const sh=joint(this.chest,k+'UpperArm',.180*side,.179);
      const el=joint(sh,k+'Forearm',0,-.32);
      const hd=joint(el,k+'Hand',0,-.29);
      const hip=joint(this.pelvis,k+'Thigh',side*.1,-.04);
      const knee=joint(hip,k+'Calf',0,-.42);
      const ankle=joint(knee,k+'Foot',0,-.40);
      joint(ankle,k+'Toe0',0,-.06,.14);
      this.arms.push({side,sh,el,hd,target:V(),pole:V(.6*side,-1,-.36),rotation:Q()});
      this.legs.push({side,hip,knee,ankle,target:V(),pole:V(.12*side,0,1),pitch:0,yaw:0});
      this.bones.push(sh,el,hd,hip,knee,ankle);
    }
    [this.legR,this.legL]=this.legs;
    [this.armR,this.armL]=this.arms;
    this.hand=this.armR.hd;
    this.bones.push(this.head);
    this.skeleton=new T.Skeleton(this.bones,offsets.map(([x,y,z])=>new T.Matrix4().makeTranslation(-x,-y,-z)));
    const {parts,maps,supports}=patrolUniform();
    this.supports=supports;
    this.meshes=[];this.mats=[];this.headMats=[];
    this.helmetAnchor=new T.Group();
    this.fox.add(this.helmetAnchor);
    this.seed=(count++*.61803398875)%1;
    this.band={value:new T.Color()};
    const tint=[0xfffdfa,0xc3d8f2,0xffe1bd,0xc4d6b4][Math.floor(4*this.seed)];
    for(const [i,g] of parts.entries()){
      const mat=patrolMaterial(i,tint,maps,this.band);
      const mesh=new T.SkinnedMesh(g,mat);
      mesh.receiveShadow=true;
      mesh.name=mat.name=['sentinel-patrol-coat','sentinel-respirator','sentinel-helmet'][i];
      mesh.userData={part:i?'head':'body',patrol:true,
        headRegion:{bone:this.headBone,axisRoot:this.fox,headBoneIndex:15}};
      mesh.detail=0;
      mesh.onBeforeRender=drawPatrol;mesh.onAfterRender=restorePatrol;
      mesh.boundingSphere=new T.Sphere(V(0,.83,0),1.8);
      (i===2?this.helmetAnchor:this.fox).add(mesh);
      mesh.bind(this.skeleton,new T.Matrix4());
      indexPatrol(mesh);
      this.meshes.push(mesh);this.mats.push(mat);
      if(i)this.headMats.push(mat);
    }
    this.tint=tint;
    this.appearance='patrol';
    this.helmetMeshes=[this.meshes[2]];
    this.mount=new T.Group();
    this.chest.add(this.mount);
    if(flashMap){
      this.muzzleFlash=new T.Sprite(new T.SpriteMaterial({
        map:flashMap,color:0xffc876,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      }));
      this.muzzleFlash.scale.set(.30,.30,1);this.mount.add(this.muzzleFlash);
    }
    this.muzzleLocal=this.muzzleFlash?.position||V();
    this.grip=V();this.support=V();this.mag=V();
    this.clasp=V();this.magRotation=Q();
    this.setRifle(rifle);
    this.baseAction={time:0,getClip:()=>stepCycle};
    this.fallBones=[...this.bones,this.spine];
    this.preFall=this.fallBones.map(Q);
    this.balance=new ActiveBalance();
    this.impulses=Array.from({length:3},()=>({age:1}));
    this.response={};
    this.fallStart=V();this.focus=Q();
    this.reset();
  }

  setRifle(template,id){
    this.gunId=id||'ak';
    this.rifle?.removeFromParent();
    this.rifle=template?.clone(true)||null;
    if(this.rifle)this.mount.add(this.rifle);
    this.magazine=this.rifle?.getObjectByName('magazine')||null;
    const points=template?.userData.originalAnchors;
    if(points){
      // World assets face -Z in their own frame; all the contacts, the
      // emitter and the actual weapon undergo the same half-turn.
      // Clone may have decomposed a half-turn to (PI,0,PI). Replacing
      // only rotation.y in that representation would reverse the rifle.
      this.rifle.rotation.set(0,Math.PI,0);
      const convert=(out,[x,y,z])=>out.set(-x,y,-z);
      convert(this.grip,points.right);convert(this.support,points.left);
      convert(this.mag,points.mag);convert(this.muzzleLocal,points.muzzle);
    }else{
      this.grip.set(0,0,0);this.support.set(.012,.043,.288);
      this.mag.set(0,-.033,.117);
      this.muzzleLocal.fromArray(template?.userData.enemyMuzzle||[0,.085,.60]);
    }
  }

  setAppearance(id){
    if(id===this.appearance)return;
    const kit=patrolOutfit(id);
    this.appearance=id;
    this.supports=kit.supports;
    this.mats[0].color.setHex(id==='patrol'?this.tint:0xffffff);
    for(let i=0;i<this.meshes.length;i++)this.meshes[i].geometry=kit.parts[i];
  }

  setFriendly(friendly){
    this.band.value.setHex(friendly?0x37c1ff:0xcb4922);
  }

  reset(){
    this.setFriendly(false);
    this.helmetAnchor.visible=true;this.mount.visible=true;
    this.helmetMeshes[0].visible=true;
    this.clock=this.seed*4.2;
    resetGait(this);
    this.phase=this.move=this.sprint=this.motionSide=this.air=this.crouchBlend=0;
    this.motionForward=1;this.kick=this.flashLife=0;
    this.blind=0;
    this.deathTime=0;this.dying=false;
    this.balance.reset();
    this.nextImpulse=0;
    for(const hit of this.impulses)hit.age=1;
    this.setFlash(0);
    this.animate(0,{});
  }

  setFlash(k){
    for(const m of this.mats){
      const hot=this.headMats.includes(m)?1:.5;
      m.emissive.setRGB(.85*k*hot,.025*k,.025*k);
    }
  }

  recoil(power=1){
    if(this.dying)return;
    this.kick=Math.max(this.kick,power);this.flashLife=.075;
    if(this.muzzleFlash){
      this.muzzleFlash.material.rotation=Math.random()*TAU;
      this.muzzleFlash.scale.setScalar(.30*(.85+.25*power));
    }
    this.animate(0,this._lastPose);
  }

  muzzleBody(out){
    out.copy(this.muzzleLocal);
    for(let p=this.mount;p!==this.root;p=p.parent){
      p.updateMatrix();out.applyMatrix4(p.matrix);
    }
    return out;
  }

  detachHelmet(){
    if(!this.helmetAnchor.visible)return null;
    this.root.updateWorldMatrix(true,true);
    const source=this.helmetMeshes[0];
    const g=source.geometry.clone(),vertex=V();
    // Every helmet vertex belongs to the head joint, so the prop can be
    // transformed once instead of sampling its entire deformed surface.
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(this.head.matrixWorld,this.skeleton.boneInverses[15]));
    g.deleteAttribute('skinIndex');g.deleteAttribute('skinWeight');
    g.computeBoundingBox();g.boundingBox.getCenter(vertex);
    const radius=g.boundingBox.getSize(V()).y*.5;
    g.translate(-vertex.x,-vertex.y,-vertex.z);
    const group=new T.Group(),mat=this.mats[2].clone();
    dressPatrol(mat,this.band);mat.side=T.DoubleSide;
    group.add(new T.Mesh(g,mat));group.position.copy(vertex);
    this.helmetAnchor.visible=source.visible=false;
    return {group,radius};
  }

  reactToShot(point,dir,yaw,damage,head,axe){
    const h=this.impulses[this.nextImpulse++%this.impulses.length];
    const c=Math.cos(yaw),s=Math.sin(yaw),chest=this.chest.matrixWorld.elements;
    const lever=point ? clamp(((point.x-chest[12])*c-(point.z-chest[14])*s)/.26,-1,1) : 0;
    h.leg=!head && point && point.y<this.pelvis.matrixWorld.elements[13]+.03;
    h.head=head;
    h.axe=axe;
    h.y=dir.y||0;
    h.x=c*dir.x-s*dir.z;
    h.z=s*dir.x+c*dir.z;
    h.torque=.46*h.x-h.z*lever;
    h.gain=clamp(.46+damage*.013,.50,1.2);
    this.balance.strike(h,lever,yaw);
    h.age=axe?0:1;
  }

  stepResponse(dt){
    const balance=this.balance;
    balance.advance(dt);
    const q=balance.q;
    let pitch=q[0],roll=q[1],turn=q[2],nod=q[3],tip=q[4],sink=q[5],dx=q[6],dz=q[7],cut=false;
    for(const h of this.impulses){
      if(h.age>=.41)continue;
      const t=h.age+=dt;
      if(h.axe){
        if(t>=.41)continue;
        cut=true;
        // Catch at the shoulder, transfer weight onto the planted leg, then
        // recover past neutral. A strike to the head leads the shoulders.
        const heavy=h.axe==='heavy',up=Math.max(0,h.y),down=Math.max(0,-h.y);
        const u=t-(h.head ? .026 : 0);
        const body=smoothstep(u,0,heavy ? .078 : .058)*(1-smoothstep(u,.086,.255))
          -.13*smoothstep(u,.18,.27)*(1-smoothstep(u,.27,.38));
        const v=t-(h.head ? 0 : .029);
        const neck=smoothstep(v,0,.049)*(1-smoothstep(v,.072,.205))
          -.19*smoothstep(v,.132,.222)*(1-smoothstep(v,.222,.34));
        const load=smoothstep(t,h.leg ? 0 : .025,heavy ? .142 : .11)*(1-smoothstep(t,.145,heavy ? .405 : .35));
        const bend=body*(h.leg ? .42 : 1)*(heavy ? 1.28 : 1);
        const snap=neck*(h.head ? .43 : h.leg ? .065 : .18);
        roll-=.38*bend*h.x;
        pitch+=bend*(.21*h.z-.30*h.y);
        turn+=bend*.47*h.torque;
        tip-=snap*h.x;
        nod+=snap*(.66*h.z-1.16*h.y);
        sink+=load*(h.leg ? .148 : heavy ? .18 : .038+.084*down-.067*up);
        dx+=load*h.x*(h.leg ? .047 : .094);
        dz+=load*h.z*(heavy ? .124 : .074);
        continue;
      }
    }
    const r=this.response;
    const leanLimit=cut ? .35 : .22,twistLimit=cut ? .43 : .26;
    r.wrist=q[8];r.stock=q[9];
    r.dx=clamp(dx,-.105,.105);
    r.dz=clamp(dz,-.105,.105);
    r.pitch=clamp(pitch,-leanLimit,leanLimit);
    r.roll=clamp(roll,-leanLimit,leanLimit);
    r.turn=clamp(turn,-twistLimit,twistLimit);
    r.sink=Math.min(cut ? .19 : .12,sink);
    r.nod=clamp(nod,-.37,.37);
    r.tip=clamp(tip,-.37,.37);
    return r;
  }

  animate(dt,s){
    dt=Math.max(0,dt);
    this.clock+=dt;
    this.kick*=Math.exp(-dt*11);
    this.flashLife=Math.max(0,this.flashLife-dt);
    if(this.muzzleFlash){
      this.muzzleFlash.visible=this.flashLife>0;
      this.muzzleFlash.material.opacity=this.flashLife/.075;
    }
    if(s.dead)return this.fall(dt,s.deathDirection,s);
    if(this.dying)this.reset();
    const r=this.stepResponse(dt);
    this._lastPose=s;
    stepClock(this,dt,s);
    this.blind+=((s.blind||0)-this.blind)*-Math.expm1(-14*dt);
    const breath=breathing(this.clock), c=this.crouchBlend;
    const move=this.move*(1-this.air), run=move*this.sprint;
    const flinch=clamp(s.flinch||0,0,1),aim=clamp(s.aim||0,0,1);
    // Transfer load onto the stance leg before the shoulders counter-rotate.
    const cycle=this.phase+.18;
    const lateral=this.motionSide*move,turn=clamp(this.pivot*.061,-.21,.21);
    const shift=Math.sin(this.clock*1.23+this.seed*TAU)*(1-move)*(1-aim);
    const yaw=.113*Math.cos(cycle-.38)*move-.23*lateral-turn*.68;
    const roll=clamp(-this.bank*.094-turn*.32,-.14,.14)*move;
    const sideShift=r.dx-.034*Math.sin(cycle)*move+.013*shift+.014*this.bank;
    const pitch=s.aimPitch||0;
    const z=r.dz-.106*c-.015*this.brake;
    const compression=Math.cos(2*cycle-1.67);
    let hipY=.946-.372*c-.032*aim-.019*move-.026*run-
      (.013*move+.016*run)*compression-.045*this.landing-.013*Math.abs(this.bank);
    this.contact.visible=!s.airborne;
    this.contact.count=0;
    for(const leg of this.legs){
      footstep(this,leg);
      if(leg.target.y-leg.ground<.14)patch(this.contact,this.contact.count++,leg.target.x,
        leg.target.z+.052,leg.yaw,.38,.57,leg.ground);
      const dx=leg.target.x-sideShift-leg.side*.1*Math.cos(yaw);
      const dz=leg.target.z-z+leg.side*.1*Math.sin(yaw);
      // A planted ankle is never pulled up to accommodate an unreachable
      // stride. Lower the hips enough to leave the knee slightly flexed.
      hipY=Math.min(hipY,.04+leg.target.y+Math.sqrt(Math.max(0,.816**2-dx*dx-dz*dz)));
    }
    hipY-=((s.duck||0)*.125+r.sink)*(1-.61*c)*(1-this.air);
    // The physical foot origin rises during a tuck. Fold the hips around
    // the tucked knees so the torso keeps following its ballistic arc.
    hipY-=s.kneeLift||0;
    this.pelvis.position.set(sideShift,hipY,z);
    this.pelvis.rotation.set(0,yaw,0);
    const pelvisInv=this.focus.copy(this.pelvis.quaternion).invert();
    for(const leg of this.legs){
      leg.target.sub(this.pelvis.position).applyQuaternion(pelvisInv);
      leg.pole.set(leg.side*(.24+.125*c)+lateral*.61+turn,0,1);
      solve(leg.hip,leg.knee,leg.target,leg.pole);
      tmp.copy(this.pelvis.quaternion).multiply(leg.hip.quaternion).multiply(leg.knee.quaternion).invert();
      leg.ankle.rotation.set(leg.pitch,leg.yaw,0,'YXZ');
      leg.ankle.quaternion.premultiply(tmp);
    }
    const lean=.065+.148*c+.153*run+.046*this.brake+.033*this.air+
      .084*aim+.011*breath-.153*flinch+.052*this.landing;
    const sway=.024*Math.sin(cycle)*move;
    this.spine.rotation.set(lean,-yaw*1.08-.31*aim-.163*(1-aim)-turn*.33,sway+roll);
    this.chest.rotation.set(-.042*this.kick+.07*this.blind+.018*compression*move,
      -.085*flinch-.052*Math.cos(cycle)*move*(1-.69*aim),flinch*.086-.012*shift);
    this.neck.rotation.set(-lean*.65+pitch*.45,.14*aim+.08*(1-aim)+turn*.28,-roll*.63);
    // Look into the turn, then settle on the sights. Check the well on
    // reload with a short delay rather than following the support wrist.
    const check=smoothstep(s.reload||0,.11,.32)*(1-smoothstep(s.reload||0,.64,.86));
    this.head.rotation.set(-lean*.26+pitch*.4-.15*flinch-.61*(s.glide||0)+check*.22+.05*run,
      .17*aim+.083*(1-aim)+turn*.52+.126*(s.scan||0)*Math.sin(s.scanPhase||0),
      .077*aim-.48*sway-.24*roll+.027*shift);
    this.spine.rotation.x+=.47*r.pitch+.14*(s.duck||0);
    this.neck.rotation.x+=.095*(s.duck||0);
    // Positive roll tips the head toward local -X.
    this.spine.rotation.z-=(s.dodge||0)*.138;
    this.spine.rotation.z+=.47*r.roll;
    this.chest.rotation.x+=.53*r.pitch;
    this.chest.rotation.z+=.53*r.roll;
    this.chest.rotation.y+=r.turn;
    this.neck.rotation.x+=r.nod;
    this.neck.rotation.z+=r.tip;
    this.head.rotation.y-=.42*r.turn;
    if(s.unarmed)this.visitPose(s);
    else this.weaponPose(s,aim,run,breath);
  }

  visitPose(s){
    const glide=s.glide||0;
    for(const arm of this.arms){
      const swing=arm.side*.26*Math.cos(this.phase)*this.move*(1-this.air);
      arm.sh.rotation.set(swing+.13+.35*glide,0,arm.side*(.12+.39*this.air+.49*glide));
      arm.el.rotation.set(-.4-.21*this.move+.25*this.air,0,0);
      arm.hd.rotation.set(-.19,arm.side*1.22,0);
    }
  }

  magazinePose(p){
    // All points below are relative to the right palm in +Z-forward space.
    // First slide straight out of the well. Once clear, roll the magazine
    // towards the support arm and briefly tuck it into the carrier.
    const withdrawn=smoothstep(p,.205,.33)*(1-smoothstep(p,.64,.78));
    const swing=smoothstep(p,.28,.395)*(1-smoothstep(p,.566,.692));
    const tuck=smoothstep(p,.34,.453)*(1-smoothstep(p,.51,.62));
    this.clasp.copy(this.mag);this.magRotation.identity();
    const mag=this.magazine;
    if(!withdrawn){
      if(mag){mag.position.set(0,0,0);mag.quaternion.identity();}
      return;
    }
    this.clasp.y-=(this.gunId==='barrett'?.195:.163)*withdrawn;
    this.clasp.x+=.095*swing;
    this.clasp.z+=.022*withdrawn;
    this.magRotation.setFromEuler(euler.set(
      (this.gunId==='ak'?.39:.10)*swing,-.46*swing,.39*swing));
    if(tuck){
      // Aim for the open chest pocket irrespective of rifle pitch or aim.
      a.set(.115,-.102,.222).sub(this.mount.position)
        .applyQuaternion(tmp.copy(this.mount.quaternion).invert());
      this.clasp.lerp(a,tuck);
    }
    if(!mag)return;
    // The parent's half turn negates X and Z. Rotate about the actual
    // clasp point, then translate it to the position used by the arm IK.
    const q=this.magRotation;
    mag.quaternion.set(-q.x,q.y,-q.z,q.w);
    a.copy(this.mag).applyQuaternion(q).sub(this.clasp);
    mag.position.set(a.x,-a.y,a.z);
  }

  weaponPose(s,aim,run,breath){
    const p=s.reload||0,blind=this.blind;
    // Reach for the inserted magazine, drop to the rig, return to the well
    // and seat the replacement. Only the free hand leaves the weapon.
    const reload=smoothstep(p,0,.18)*(1-smoothstep(p,.78,1));
    const release=smoothstep(p,.052,.198)*(1-smoothstep(p,.79,.93));
    const long=this.support.z>.34;
    const chestInv=this.focus.copy(this.pelvis.quaternion).multiply(this.spine.quaternion)
      .multiply(this.chest.quaternion).invert();
    const free=(1-aim)*(1-reload);
    const carry=free*run,arc=Math.sin(this.phase-.48);
    const swayGain=(1-this.air)*this.move*(1-.73*aim)*(1-reload);
    this.mount.position.set(-.068+.018*aim+.032*reload+.014*swayGain*arc,
      .098+.144*aim-.054*reload+.003*breath+.012*swayGain*Math.cos(this.phase*2-.91)-.026*carry,
      (long?.158:.208)+.018*reload-.027*this.kick-.016*carry);
    const low=(1-aim)*.253+.22*carry;
    this.mount.rotation.set((s.aimPitch||0)+low-.049*this.kick-.25*reload+.32*blind+
        .025*swayGain*Math.sin(2*this.phase-.77)+.033*this.landing,
      .17*reload+.30*(1-aim)+.17*carry-.035*swayGain*arc-.028*free*this.pivot,
      -.27*reload-.074*swayGain*arc-.156*carry-.038*this.bank,'YXZ');
    const response=this.response;
    this.mount.rotation.x+=.54*response.pitch+response.sink+response.stock;
    this.mount.rotation.y+=.75*response.turn+response.wrist;
    this.mount.rotation.z+=response.roll+.37*response.turn;
    this.mount.quaternion.premultiply(chestInv);
    this.magazinePose(p);
    for(const arm of this.arms){
      const left=arm.side>0;
      const target=arm.target.copy(left?this.support:this.grip);
      if(left)target.lerp(this.clasp,release);
      target.applyQuaternion(this.mount.quaternion).add(this.mount.position);
      arm.rotation.copy(this.mount.quaternion);
      if(left){
        const cover=blind*(1-release);
        target.lerp(a.set(.039,.365,.18),cover);
        // Rotate the palm around the M4 vertical grip. The longer rifles
        // are cradled under a horizontal fore-end.
        const grip=this.gunId==='cfv_m4a1'?-1.51*(1-cover):0;
        arm.rotation.multiply(this.magRotation)
          .multiply(tmp.setFromEuler(euler.set(grip*(1-release)-1.37*release,0,-.63*release-1.1*cover)));
      }
      arm.pole.set(arm.side*((left?.56:1.04)+.15*run),-1,-.56);
      wrist(arm,target,arm.rotation);
    }
    this.mount.updateMatrix();
  }

  fall(dt,direction='back',state={}){
    if(!this.dying){
      this.dying=true;
      this.mount.visible=false;
      this.fallStart.copy(this.pelvis.position);
      this.fallBones.forEach((bone,i)=>this.preFall[i].copy(bone.quaternion));
    }
    if(this.deathTime>=.7)return;
    this.deathTime=Math.min(.7,this.deathTime+dt);
    const t=this.deathTime/.7;
    const dx=direction==='left'?1:direction==='right'?-1:0;
    const dz=dx?0:direction==='forward'?1:-1;
    const seconds=this.deathTime,heavy=state.lift>0,head=state.headshot;
    const p=Math.min(1,seconds/SoldierRig.fallContact);
    const rise=smoothstep(seconds,.033,.115);
    const release=smoothstep(seconds,.04,.19)*(1-smoothstep(seconds,.27,.51));
    const variation=state.variation??(this.seed*2-1);
    const rollSide=variation>0?1:-1;
    const wave=Math.sin(Math.PI*(heavy?p:t));
    const rotation=heavy ? smoothstep(p,head ? .115 : .055,1) : smoothstep(t,.045,.94);
    const snap=heavy ? smoothstep(seconds,0,.075)*(1-smoothstep(seconds,.09,.31)) : 0;
    const whip=heavy ? smoothstep(seconds,.034,.16)*(1-smoothstep(seconds,.16,.46)) : 0;
    const land=heavy ? Math.sin(Math.PI*smoothstep(seconds,SoldierRig.fallContact,.70)) : 0;
    this.pelvis.rotation.set(dz*(Math.PI/2-.025),.04,-dx*(Math.PI/2-.03),'ZXY');
    this.spine.rotation.set((dz<0?-.043:.096*dz)+.17*wave,-.11,-.08*dx);
    this.chest.rotation.set(-.024*dz,.06,.16*wave);
    this.neck.rotation.set((dz<0?-.28:.037*dz),.33*dz,-.31*dx);
    this.head.rotation.set(-.02,.47*dz+.18*dx,.1*dx);
    for(const leg of this.legs){
      const sign=leg.side,fold=sign===1?.14:.39;
      leg.hip.rotation.set(-fold-.72*wave+(dz<0?.133:dz>0?.114:0),0,
        dx?.014*dx:sign*(sign>0?.19:.33));
      leg.knee.rotation.set(fold*1.91+1.04*wave,0,0);
      leg.ankle.rotation.set(.12+.23*sign,.58*sign,0);
    }
    for(const arm of this.arms){
      const sign=arm.side;
      arm.sh.rotation.set(dx?(dx===sign?-1.42:-.61):(dz>0?-.45:.41),.13*sign,
        dx?(dx===sign?-.055:.14)*dx:sign*(sign<0?.45:1.03));
      arm.el.rotation.set(dx?(dx===sign?-.77:-.84):(dz>0?.30:-.19),0,dx?(dx===sign?.043:.0)*dx:sign*.21);
      arm.hd.rotation.set(-.47,.91*sign,-.15);
    }
    // Vary the resting silhouette before blending, so even a running or
    // crouched victim starts exactly from the last visible pose.
    if(!dx){
      this.head.rotation.y+=.29*variation;
      for(const arm of this.arms){
        arm.sh.rotation.z+=variation*.24;
        arm.el.rotation.z+=arm.side*.15*variation;
      }
      for(const leg of this.legs){
        const bend=.095*leg.side*variation;
        leg.hip.rotation.x-=bend;
        leg.knee.rotation.x+=2*bend;
        leg.hip.rotation.z+=.09*variation;
      }
    }
    for(let i=0;i<this.fallBones.length;i++){
      const bone=this.fallBones[i];
      const f=bone===this.pelvis?rotation:smoothstep(heavy?p:t,0,.71);
      bone.quaternion.slerp(this.preFall[i],1-f);
    }
    if(heavy){
      // Head leads the shoulder girdle. The pelvis lags, limbs trail and
      // the chin comes back in on the first ground contact.
      const lead=snap*(head ? .46 : .10);
      this.head.rotation.x+=dz*lead*.38;
      this.neck.rotation.x+=dz*lead*.62+.13*land;
      this.neck.rotation.z-=dx*lead;
      this.spine.rotation.x+=dz*.19*whip;
      this.spine.rotation.z-=dx*.19*whip;
      this.chest.rotation.x+=dz*(.14*whip+(head ? .05 : .17)*snap);
      this.chest.rotation.z-=dx*(.14*whip+(head ? .05 : .17)*snap);
      this.chest.rotation.y+=rollSide*(.19*whip-.042*land);
      for(const leg of this.legs){
        const side=leg.side*rollSide;
        leg.hip.rotation.x+=side*.31*release-.095*land+.22*dz*release;
        leg.hip.rotation.z+=.18*dx*release+leg.side*.12*wave;
        leg.ankle.rotation.x+=.26*release*side;
        leg.knee.rotation.x+=(.10-.28*side)*release+(.14+.09*side)*land;
      }
      for(const arm of this.arms){
        const spread=arm.side*rollSide;
        arm.sh.rotation.z+=arm.side*((.43+.14*spread)*whip+.07*land);
        arm.sh.rotation.x+=(.31+.17*spread)*release;
        arm.hd.rotation.z+=arm.side*(.32*release+.16*land);
        arm.el.rotation.x-=.28*wave*(1+.38*arm.side*rollSide);
      }
    }
    this.pelvis.position.copy(this.fallStart);
    this.pelvis.position.x+=dx*rotation*.46;
    if(heavy){
      // Lag the hips slightly while the upper body takes the load.
      this.pelvis.position.x-=dx*.055*whip;
      this.pelvis.position.z-=dz*.055*whip;
    }
    this.pelvis.position.z+=dz*rotation*.42;
    // Follow the contact envelope throughout the fall. Compute the exact
    // minimum once at rest, then preserve it through the corpse hold.
    this.root.updateWorldMatrix(true,true);
    let low=Infinity;
    for(let k=0;k<this.meshes.length;k++){
      const m=this.meshes[k];
      if(!m.visible)continue;
      m.bindMatrixInverse.copy(m.matrixWorld).invert();
      const full=t===1,indices=this.supports[k];
      const n=full?m.geometry.attributes.position.count:indices.length;
      for(let j=0;j<n;j++)low=Math.min(low,m.getVertexPosition(full?j:indices[j],a).y);
    }
    const grounded=this.pelvis.position.y+(t===1?.002:.009)-low;
    // Follow a ballistic arc until the support envelope takes over.
    const initial=state.startHeight||0;
    const height=(state.lift||0)*(.72+.28*clamp(this.fallStart.y/.91,0,1));
    const flight=(this.fallStart.y+initial)*(1-p)+.20*p+4*height*p*(1-p);
    const lifted=initial>0 ? flight : this.fallStart.y+(flight-this.fallStart.y)*rise;
    this.pelvis.position.y=heavy ? Math.max(grounded,lifted) :
      grounded+initial*(1-p*p);
    const clearance=this.pelvis.position.y-grounded;
    this.contact.count=3;
    this.contact.visible=clearance<.075;
    const angle=Math.atan2(dx,dz);
    patch(this.contact,0,dx*rotation*.55,dz*rotation*.55,angle,.64,.64+rotation*.78);
    patch(this.contact,1,dx*rotation*1.05,dz*rotation*1.05,angle,.49,.62);
    patch(this.contact,2,-dx*rotation*.16,-dz*rotation*.16,angle,.58,.64+rotation*.34);
  }
}
