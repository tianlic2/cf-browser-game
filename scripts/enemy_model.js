// Sentinel. All joints, bind stations, motion and materials originate in the
// project. +Z is forward. 'Bip01_*' names keep the ship's animated light
// blockers working without a second set of invisible targets.
import * as T from '../vendor/three/build/three.module.js';
import {offsets, patrolUniform} from './sentinel_uniform.js';
import {stepClock,footstep} from './npc_gait.js';
import {breathing} from './fox_idle.js';

const {smoothstep,clamp}=T.MathUtils;
const V=(...args)=>new T.Vector3(...args),Q=()=>new T.Quaternion();
const DOWN=V(0,-1,0),a=V(),b=V(),c=V(),tmp=Q(),euler=new T.Euler();
const TAU=Math.PI*2;
let flashMap;
export function setEnemyMuzzleTexture(texture){ flashMap=texture; }
export const RIFLE_LEN=.92;
export async function preparePatrol(){ patrolUniform();return true; }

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
function patch(mesh,i,x,z,yaw,w,d){
  contactMatrix.makeRotationY(yaw).scale(c.set(w,1,d)).setPosition(x,.012,z);
  mesh.setMatrixAt(i,contactMatrix);
  mesh.instanceMatrix.needsUpdate=true;
}

const stepCycle=Object.freeze({duration:1});
let count=0;
export class SoldierRig{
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
    const tint=[0xffffff,0xdfe8f3,0xffebd2,0xd5ded3][Math.floor(4*this.seed)];
    for(const [i,g] of parts.entries()){
      const mat=new T.MeshStandardMaterial({
        color:i?0xffffff:tint,vertexColors:true,...maps,
        roughness:1,metalness:1,envMapIntensity:i?.79:.44,
        normalScale:new T.Vector2().setScalar(i?.17:.63),
      });
      const mesh=new T.SkinnedMesh(g,mat);
      mesh.name=mat.name=['sentinel-patrol-coat','sentinel-respirator','sentinel-helmet'][i];
      mesh.userData={part:i?'head':'body',patrol:true,
        headRegion:{bone:this.headBone,axisRoot:this.fox,headBoneIndex:15}};
      mesh.frustumCulled=false;
      mesh.boundingSphere=new T.Sphere(V(0,.83,0),1.52);
      (i===2?this.helmetAnchor:this.fox).add(mesh);
      mesh.bind(this.skeleton,new T.Matrix4());
      this.meshes.push(mesh);this.mats.push(mat);
      if(i)this.headMats.push(mat);
    }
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

  reset(){
    this.helmetAnchor.visible=true;this.mount.visible=true;
    this.helmetMeshes[0].visible=true;
    this.clock=this.seed*4.2;
    this.phase=this.move=this.sprint=this.motionSide=this.air=this.crouchBlend=0;
    this.motionForward=1;this.kick=this.flashLife=0;
    this.blind=0;
    this.deathTime=0;this.dying=false;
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
    mat.side=T.DoubleSide;
    group.add(new T.Mesh(g,mat));group.position.copy(vertex);
    this.helmetAnchor.visible=source.visible=false;
    return {group,radius};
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
    if(s.dead)return this.fall(dt,s.deathDirection);
    if(this.dying)this.reset();
    this._lastPose=s;
    stepClock(this,dt,s);
    this.blind+=((s.blind||0)-this.blind)*-Math.expm1(-14*dt);
    const breath=breathing(this.clock), c=this.crouchBlend;
    const move=this.move*(1-this.air), run=move*this.sprint;
    const flinch=clamp(s.flinch||0,0,1),aim=clamp(s.aim||0,0,1);
    const yaw=.087*Math.sin(this.phase)*move;
    const roll=clamp((s.turnRate||0)*.025,-.13,.13)*move;
    const sideShift=.029*Math.sin(this.phase-.6)*move;
    const pitch=s.aimPitch||0;
    const z=-.106*c;
    let hipY=.946-.372*c-.024*aim-.023*move-.028*run-.015*Math.cos(this.phase*2)*move;
    this.contact.visible=!s.airborne;
    this.contact.count=0;
    for(const leg of this.legs){
      footstep(this,leg);
      if(leg.target.y<.144)patch(this.contact,this.contact.count++,leg.target.x,
        leg.target.z+.052,leg.yaw,.4,.605);
      const dx=leg.target.x-sideShift-leg.side*.1*Math.cos(yaw);
      const dz=leg.target.z-z+leg.side*.1*Math.sin(yaw);
      // A planted ankle is never pulled up to accommodate an unreachable
      // stride. Lower the hips enough to leave the knee slightly flexed.
      hipY=Math.min(hipY,.04+leg.target.y+Math.sqrt(Math.max(0,.816**2-dx*dx-dz*dz)));
    }
    this.pelvis.position.set(sideShift,hipY,z);
    this.pelvis.rotation.set(0,yaw,0);
    const pelvisInv=this.focus.copy(this.pelvis.quaternion).invert();
    for(const leg of this.legs){
      leg.target.sub(this.pelvis.position).applyQuaternion(pelvisInv);
      leg.pole.set(leg.side*(.21+.085*c)+this.motionSide*.43,0,1);
      solve(leg.hip,leg.knee,leg.target,leg.pole);
      tmp.copy(this.pelvis.quaternion).multiply(leg.hip.quaternion).multiply(leg.knee.quaternion).invert();
      leg.ankle.rotation.set(leg.pitch,leg.yaw,0,'YXZ');
      leg.ankle.quaternion.premultiply(tmp);
    }
    const lean=.028+.164*c+.125*run+.019*this.air+.067*aim+.012*breath-.15*flinch;
    this.spine.rotation.set(lean,-yaw*1.16-.315*aim-.154*(1-aim),.018*Math.sin(this.phase)*move+roll);
    this.chest.rotation.set(-.04*this.kick+.07*this.blind,-.085*flinch,flinch*.086);
    this.neck.rotation.set(-lean*.67+pitch*.45,.14*aim+.08*(1-aim),-roll*.68);
    this.head.rotation.set(-lean*.26+pitch*.4-.15*flinch-.61*(s.glide||0),
      .175*aim+.074*(1-aim)+.126*(s.scan||0)*Math.sin(s.scanPhase||0),-.062*aim);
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
    this.mount.position.set(-.057+.034*reload,
      .093+.127*aim-.054*reload+.002*breath+.009*run*Math.cos(this.phase*2),
      (long?.164:.221)+.018*reload-.027*this.kick);
    const low=(1-aim)*(.234+.11*run);
    this.mount.rotation.set((s.aimPitch||0)+low-.049*this.kick-.25*reload+.32*blind,
      .17*reload+(.32+.1*run)*(1-aim),-.27*reload-.027*run*Math.sin(this.phase),'YXZ');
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
        arm.rotation.multiply(this.magRotation)
          .multiply(tmp.setFromEuler(euler.set(-1.37*release,0,-.63*release-1.1*cover)));
      }
      arm.pole.set(arm.side*((left?.56:1.04)+.15*run),-1,-.56);
      wrist(arm,target,arm.rotation);
    }
    this.mount.updateMatrix();
  }

  fall(dt,direction='back'){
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
    const wave=Math.sin(Math.PI*t),rotation=smoothstep(t,.045,.94);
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
    for(let i=0;i<this.fallBones.length;i++){
      const bone=this.fallBones[i];
      const f=bone===this.pelvis?rotation:smoothstep(t,0,.71);
      bone.quaternion.slerp(this.preFall[i],1-f);
    }
    this.pelvis.position.copy(this.fallStart);
    this.pelvis.position.x+=dx*rotation*.46;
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
    this.pelvis.position.y+=(t===1?.002:.009)-low;
    this.contact.count=3;
    this.contact.visible=true;
    const angle=Math.atan2(dx,dz);
    patch(this.contact,0,dx*rotation*.55,dz*rotation*.55,angle,.64,.64+rotation*.78);
    patch(this.contact,1,dx*rotation*1.05,dz*rotation*1.05,angle,.49,.62);
    patch(this.contact,2,-dx*rotation*.16,-dz*rotation*.16,angle,.58,.64+rotation*.34);
  }
}
