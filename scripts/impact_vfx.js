import {Breakage} from './field_breakage.js';
import {impactDust} from './impact_dust.js';
import { enemyRoundProfile, enemyExposure } from './enemy_ballistics.js?v=approach-1';
import { createTracerMaterial, bindTracer } from './enemy_tracer_material.js?v=muzzle-ray-3';
import { createImpactMarks } from './impact_marks.js?v=surface-scars-2';

import * as THREE from "three";

const TRACER_HEAD_START=.42;

// Shared procedural textures keep the effects crisp without loading a separate
// image for every shot. The alpha edges are deliberately uneven, not circles.
function texture(size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d"), size);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  return map;
}

function raggedPath(ctx, cx, cy, radius, count, seed) {
  let n = seed;
  const rand = () => { n = (Math.imul(n, 1664525) + 1013904223) | 0; return (n >>> 0) / 4294967296; };
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2;
    const r = radius * (0.77 + rand() * 0.42);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

function fleckTexture() {
  return texture(32, ctx => {
    ctx.fillStyle='white';
    ctx.beginPath();ctx.moveTo(1,14);ctx.lineTo(15,9);ctx.lineTo(31,15);
    ctx.lineTo(23,20);ctx.lineTo(9,19);ctx.closePath();ctx.fill();
  });
}

function sparkTexture() {
  return texture(64, ctx => {
    const tail = ctx.createLinearGradient(3,0,61,0);
    tail.addColorStop(0,'rgba(245,117,45,0)');
    tail.addColorStop(.65,'rgba(255,204,130,.73)');
    tail.addColorStop(.9,'#fff7df');
    tail.addColorStop(1,'rgba(255,237,196,.22)');
    ctx.fillStyle = tail;
    ctx.beginPath(); ctx.moveTo(3,32); ctx.lineTo(52,24);
    ctx.quadraticCurveTo(67,32,52,40); ctx.closePath(); ctx.fill();
  });
}

function dustTexture() {
  return texture(128, ctx => {
    // Overlapping, translucent lobes keep the edge porous as the puff expands.
    for (let i = 0; i < 23; i++) {
      const a = i * 2.39996, d = Math.sqrt(i/23)*34;
      const x = 64 + Math.cos(a)*d, y = 64 + Math.sin(a)*d*.78;
      const radius = 16 + 8*(1+Math.cos(i*3.17));
      const g = ctx.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0,'rgba(255,255,255,.30)');
      g.addColorStop(.58,'rgba(246,244,236,.13)');
      g.addColorStop(1,'rgba(245,243,235,0)');
      ctx.fillStyle = g; ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
    }
  });
}

function dropletTexture() {
  return texture(64, (ctx, s) => {
    const c = s / 2;
    raggedPath(ctx, c, c, 25, 17, 301);
    const fill = ctx.createRadialGradient(c - 7, c - 9, 2, c, c, 28);
    fill.addColorStop(0, "rgba(119,25,27,.94)");
    fill.addColorStop(.58, "rgba(76,13,15,.96)");
    fill.addColorStop(1, "rgba(43,8,10,0)");
    ctx.fillStyle = fill;
    ctx.fill();
  });
}

function bloodCloudTexture() {
  return texture(128, (ctx, size) => {
    const center = size/2;
    const g = ctx.createRadialGradient(center,center,5,center,center,58);
    g.addColorStop(0, "rgba(97,25,27,.46)");
    g.addColorStop(.48, "rgba(79,24,25,.2)");
    g.addColorStop(1, "rgba(74,22,23,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0,0,size,size);
  });
}

// Convert a fraction of the projected streak to metres along the shot.
// Used only for the first exposure and its short fading tail.
function playerTraceDistance(tracer, fraction) {
  const p = THREE.MathUtils.clamp(fraction, 0, 1);
  return tracer.distance * (p * tracer.startDepth) /
    ((1 - p) * tracer.endDepth + p * tracer.startDepth);
}

export class ImpactVfx {
  constructor(scene, camera = null, audio=null) {
    this.breakage=new Breakage(scene,camera,audio);
    this.camera = camera;
    this.detailRay = new THREE.Raycaster();
    this.instanceWorld = new THREE.Matrix4();
    this.screenVelocity = new THREE.Vector3();
    this.scene = scene;
    this.normalMatrix = new THREE.Matrix3();
    this.viewRotation = new THREE.Matrix3();
    this.up = new THREE.Vector3(0, 0, 1);
    this.markCursor = 0;
    this.markCount = 0;
    // 弹孔使用单个 InstancedMesh 循环覆写：持续交火时画面能留下足够多的战斗痕迹，
    // 但不会为每一发永久增加一个 Mesh / draw call。每个实例单独计时，
    // 末段逐渐透明并从提交列表删除，低频射击也不会把旧弹痕永久留在地图上。
    this.markLimit = 144;
    this.markLife = 10;
    this.markFade = 2;
    this.marks = Array.from({ length: this.markLimit }, (_,slot) => ({
      slot, matrix: new THREE.Matrix4(), t: Infinity, life: 0, tile: 0, sky: 1, lamp: 0, wet: 0,
      bakedU:0, bakedV:0, bakedGain:0,
    }));
    this.markSurface = createImpactMarks(this.markLimit);
    const {geometry:markGeometry, material:markMaterial}=this.markSurface;
    this.markOpacity = new THREE.InstancedBufferAttribute(
      new Float32Array(this.markLimit), 1,
    );
    this.markOpacity.setUsage(THREE.DynamicDrawUsage);
    markGeometry.setAttribute("instanceOpacity", this.markOpacity);
    this.markTiles = new THREE.InstancedBufferAttribute(new Float32Array(this.markLimit), 1);
    this.markTiles.setUsage(THREE.DynamicDrawUsage);
    markGeometry.setAttribute("instanceTile", this.markTiles);
    this.markMesh = new THREE.InstancedMesh(
      markGeometry, markMaterial, this.markLimit,
    );
    this.markMesh.receiveShadow = true;
    this.markMesh.count = 0;
    this.markMesh.name = "bullet-impact-marks";
    this.markMesh.frustumCulled = false;
    this.markMesh.renderOrder = 1;
    this.markMesh.raycast = () => {};
    this.markMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.markMesh);

    const drop = dropletTexture();
    const bloodHaze = bloodCloudTexture();
    const dust = dustTexture();
    this.sparkMap = sparkTexture();
    this.dustMap = dust;
    this.powder=impactDust(scene,camera);
    this.fleckMap = fleckTexture();
    this.particles = [];
    for (let i = 0; i < 96; i++) {
      const material = new THREE.SpriteMaterial({
        map: i < 48 ? drop : i < 64 ? bloodHaze : dust,
        transparent: true, depthWrite: false, opacity: 0,
      });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      scene.add(sprite);
      this.particles.push({ sprite, t: 1, life: 0, vel: new THREE.Vector3(), gravity: 0, size: 0, grow: 0, kind: i < 48 ? "drop" : i < 64 ? "bloodHaze" : "dust" });
    }

    // The two presentations reuse the same forty moving slots.
    this.tracerCursor = 0;this.pendingImpacts=[];this.dischargeSeed=0;
    this.tracerGeometry=new THREE.PlaneGeometry(1,1);
    this.enemyTracerMaterial=createTracerMaterial();
    this.playerTracerMaterial=createTracerMaterial(true);
    this.smokeOrigin=new THREE.Vector3();
    this.smokeVelocity=new THREE.Vector3();
    this.tracers = [];
    this.tracerUp = new THREE.Vector3(0, 1, 0);
    this.tracerMid = new THREE.Vector3();
    this.tracerHead = new THREE.Vector3();
    this.tracerTail = new THREE.Vector3();
    this.tracerVector = new THREE.Vector3();
    for (let i = 0; i < 40; i++) {
      const mesh = new THREE.Mesh(this.tracerGeometry, this.playerTracerMaterial);
      mesh.raycast=()=>{};
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      const tracer={
        mesh, tailPhase:0, headPhase:1, opacity:1,
        start: new THREE.Vector3(), dir: new THREE.Vector3(),
        end: new THREE.Vector3(),
        distance: 0, t: 1, life: 0, speed: 0, segment: 0, radius: 0,
      };
      mesh.onBeforeRender=(renderer,scene,camera,geometry,activeMaterial)=>{
        if(activeMaterial===this.enemyTracerMaterial||activeMaterial===this.playerTracerMaterial)
          bindTracer(renderer,camera,tracer,activeMaterial);
      };
      this.tracers.push(tracer);
    }
  }

  _syncMarks() {
    let visible = 0;
    for (const mark of this.marks) {
      if (mark.t >= mark.life) continue;
      const fadeAt = Math.max(0, mark.life - this.markFade);
      const opacity = mark.t <= fadeAt ? 1 : Math.max(0, (mark.life - mark.t) / this.markFade);
      this.markMesh.setMatrixAt(visible, mark.matrix);
      this.markOpacity.setX(visible, opacity);
      this.markSurface.heat.setX(visible,mark.ionised?mark.ionised*(.08+.92*Math.max(0,1-mark.t/.68)):0);
      this.markTiles.setX(visible, mark.tile);
      this.markSurface.state.setXYZW(visible, mark.slot, mark.sky, mark.lamp, mark.wet);
      this.markSurface.baked.setXYZ(visible,mark.bakedU,mark.bakedV,mark.bakedGain);
      visible++;
    }
    this.markCount = visible;
    this.markMesh.count = visible;
    this.markMesh.instanceMatrix.needsUpdate = true;
    this.markOpacity.needsUpdate = true;
    this.markSurface.heat.needsUpdate=true;
    this.markTiles.needsUpdate = true;
    this.markSurface.state.needsUpdate = true;
    this.markSurface.baked.needsUpdate = true;
  }

  _placeTracer(tracer,previousTime=tracer.t) {
    let head, tail, travel;
    if (tracer.kind === 'player') {
      // The leading point advances in metres, independent of perspective.
      // Let the muzzle afterimage catch up over 32 ms (61 ms for signature trails), then keep only
      // the last few milliseconds of travel on longer shots.
      head = Math.min(tracer.distance, tracer.initial + tracer.speed * tracer.t);
      tail = Math.min(playerTraceDistance(tracer, tracer.t / (tracer.style?.061:.032)),
        Math.max(0, head - tracer.segment));
    } else {
      travel = enemyExposure(tracer, this.camera, previousTime*tracer.speed+TRACER_HEAD_START,
        tracer.t*tracer.speed+TRACER_HEAD_START);
      head = Math.min(tracer.distance, travel);
      tail = Math.max(0, travel - tracer.segment);
    }
    if (tail >= tracer.distance || head <= tail + .002) {
      tracer.mesh.visible = false;
      return;
    }
    this.tracerTail.copy(tracer.start).addScaledVector(tracer.dir,tail);
    this.tracerHead.copy(tracer.start).addScaledVector(tracer.dir,head);
    const length=this.tracerHead.distanceTo(this.tracerTail);
    this.tracerMid.copy(this.tracerHead).add(this.tracerTail).multiplyScalar(.5);
    tracer.exposedHead=head;
    tracer.exposedTail=tail;
    tracer.mesh.position.copy(this.tracerMid);
    tracer.mesh.quaternion.setFromUnitVectors(this.tracerUp,
      this.tracerVector.copy(this.tracerHead).sub(this.tracerTail).normalize());
    tracer.mesh.scale.set(tracer.radius, length, tracer.radius);
    if(tracer.kind==='enemy'){
      // Show just the leading portion at emission, then let the luminous
      // head disappear at contact while the existing tail catches up.
      tracer.tailPhase=1-(travel-tail)/tracer.segment;
      tracer.headPhase=1-(travel-head)/tracer.segment;
    }else{
      // The tail catches up as the head fades at contact. The
      // projectile never crosses its impact even if a frame skips contact.
      tracer.tailPhase=0;
      tracer.headPhase=1;
      tracer.opacity=1-THREE.MathUtils.smoothstep(tracer.t,tracer.arrivalTime,tracer.life);
    }
    tracer.mesh.visible = true;
  }

  tracer(start, end, kind = "player",options={}) {
    const distance=start.distanceTo(end);
    if(distance<.08)return;
    const item = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length;
    item.start.copy(start);item.end.copy(end);
    item.dir.copy(end).sub(start);
    item.distance = distance;
    item.dir.multiplyScalar(1 / item.distance);
    item.kind=kind;
    item.style=kind==='player'?(options.style||0):0;
    item.seed=item.style?(this.dischargeSeed=this.dischargeSeed%4093+1):0;
    const profile=enemyRoundProfile(options.weaponId);
    item.speed=options.speed||profile.speed;
    item.radius=profile.radius;
    item.opacity=1;
    if(kind==='enemy'){
      item.segment=profile.segment;
      item.mesh.material=this.enemyTracerMaterial;
      item.arrivalTime=Math.max(0,distance-TRACER_HEAD_START)/item.speed;
      item.life=(distance+item.segment-TRACER_HEAD_START)/item.speed;
    }else{
      item.mesh.material=this.playerTracerMaterial;
      item.startDepth=options.startDepth ?? 1;
      item.endDepth=options.endDepth ?? 1;
      // Sample at most 1.5 ms of travel at launch, so even a shot
      // shorter than one frame is visible without moving beyond the hit.
      item.initial=Math.min(playerTraceDistance(item,.56), item.speed*.0015);
      item.segment=Math.min(distance*.25, profile.segment);
      item.arrivalTime=(distance-item.initial)/item.speed;
      item.life=item.style?Math.max(.056,item.arrivalTime+.037):Math.max(.027, item.arrivalTime+.012);
    }
    item.t=0;
    this._placeTracer(item);
    return item;
  }

  surfaceAtArrival(hit,solid,direction,delay,onArrival){
    if(this.pendingImpacts.length>=48)this.pendingImpacts.shift();
    this.pendingImpacts.push({hit,solid,direction:direction.clone(),delay,onArrival});
  }

  normal(hit, incomingDirection = null) {
    if (!hit?.face || !hit.object?.matrixWorld) return null;
    let world = hit.object.matrixWorld;
    if (hit.instanceId != null && hit.object.isInstancedMesh) {
      hit.object.getMatrixAt(hit.instanceId, this.instanceWorld);
      world = this.instanceWorld.premultiply(world);
    }
    this.normalMatrix.getNormalMatrix(world);
    const normal = hit.face.normal.clone().applyMatrix3(this.normalMatrix).normalize();
    // DoubleSide 射线可以命中三角形的背面，镜像导入还会翻转绕序。
    // 可视贴花必须朝向子弹来处：法线与入射方向同向时就翻转。
    if (incomingDirection && normal.dot(incomingDirection) > 0) normal.multiplyScalar(-1);
    return normal;
  }

  ionFlash(point,normal,direction=1,heat=1){
    if(this.camera&&point.distanceToSquared(this.camera.position)>1600)return;
    for(let i=0;i<6;i++){
      const velocity=normal.clone().multiplyScalar(direction*(.47+Math.random()*1.35));
      velocity.x+=Math.random()*2.8-1.4;
      velocity.z+=Math.random()*2.8-1.4;
      velocity.y+=Math.random()*2.3-.24;
      const chip=this.emit('dust',point,velocity,.043+Math.random()*.064,.084+.112*Math.random(),6,'metal');
      if(chip)chip.sprite.material.color.setHex(heat<0?(i%3?0xff4906:0xffdd72):i===0?0xffc879:i%2?0x449dff:0xbbfaff);
    }
  }
  surface(hit, bullet = true, incomingDirection = null,ionised=false,energy=1) {
    // Decorative sheets and battens can sit just in front of the resolved box.
    // Look back along this shot only within its surface skin, after gameplay resolved it.
    if (bullet && hit.object.impactLayers && incomingDirection) {
      const ray = this.detailRay;
      const skin = Math.min(.32,hit.distance ?? .32);
      ray.ray.origin.copy(hit.point).addScaledVector(incomingDirection,-skin);
      ray.ray.direction.copy(incomingDirection);
      ray.far = skin + .25;
      hit = ray.intersectObjects(hit.object.impactLayers,false)[0] ?? hit;
    }
    const n = this.normal(hit, incomingDirection);
    if (!n) return;
    const info = hit.object.userData;
    const surface = info.impactSurfaceAt?.(hit.uv) ?? info.impactSurface ??
      (info.bulletMaterial === 'wood' ? 'wood' : 'stone');
    const pos = hit.point.clone().addScaledVector(n, .006);
    const stage=this.breakage.hit(hit,n,incomingDirection,surface,energy);
    if(stage<0){
      // No floating bullet holes after the receiver has disappeared.
      if(ionised)this.ionFlash(pos,n,1,ionised);
      return surface;
    }
    if (bullet) {
      if(ionised)this.ionFlash(pos,n,1,ionised);
      const q = new THREE.Quaternion().setFromUnitVectors(this.up,n);
      let angle = Math.random() * Math.PI * 2;
      if (surface === 'wood' || surface === 'cloth') {
        // Vertical crate planks and woven sides have a persistent local direction.
        const localUp = new THREE.Vector3(0,1,0);
        if (info.impactGrainAxis && hit.instanceId != null) {
          localUp.copy(info.impactGrainAxis).transformDirection(this.instanceWorld);
        }
        localUp.applyQuaternion(q.clone().invert());
        if (Math.hypot(localUp.x,localUp.y)>.1) angle = Math.atan2(-localUp.x,localUp.y);
        angle += (Math.random()-.5)*.25;
      }
      let stretch=1;
      if(surface==='metal' && incomingDirection){
        const incidence=Math.abs(n.dot(incomingDirection));
        if(incidence<.70){
          const path=incomingDirection.clone().applyQuaternion(q.clone().invert());
          angle=Math.atan2(-path.x,path.y);
          stretch=1+.72*(1-incidence/.70);
        }
      }
      q.multiply(new THREE.Quaternion().setFromAxisAngle(this.up,angle));
      const size = (.15 + Math.random()*.045) * (surface==='cloth' ? .85 : 1)
        * (1+.216*Math.max(0,stage-1));
      if(surface==='wood'&&stage>1)stretch=1+.13*stage;
      const mark = this.marks[this.markCursor];
      if(this.markSurface.stamp(mark,this.markCursor,hit,q,size,surface,info.impactFinish,false,this.markLighting,n,stretch)){
        mark.t = 0;mark.ionised=Number(ionised);
        mark.life = stage>1?this.markLife+stage*5:this.markLife;
        this.markCursor = (this.markCursor + 1) % this.markLimit;
        this._syncMarks();
      }
    }
    if (bullet && (surface === 'metal' || surface === 'wood' || surface === 'stone')) {
      this.impactBurst(surface,pos,n,incomingDirection,info.impactGrainAxis);
      return surface;
    }
    if (bullet) {
      for (let i=0; i<2; i++) {
        const v=n.clone().multiplyScalar(.5+Math.random());
        v.x+=(Math.random()-.5)*.8; v.y+=Math.random()*.6;
        this.emit("dust",pos,v,.028,.25+Math.random()*.12,2,surface);
      }
    }
    this.puff(pos,n,surface,false);
    return surface;
  }

  impactBurst(surface,pos,n,incoming,grainAxis) {
    const metal = surface==='metal', wood = surface==='wood';
    // One tangent fan per impact, with individual spread inside it. At grazing
    // angles its axis follows the shot across the wall; head-on fans vary.
    const tangent = incoming ? incoming.clone() : new THREE.Vector3();
    tangent.addScaledVector(n,-tangent.dot(n));
    const grazing = Math.min(1,tangent.length());
    if (wood && grainAxis) {
      tangent.copy(grainAxis).transformDirection(this.instanceWorld);
      tangent.addScaledVector(n,-tangent.dot(n));
    } else if (grazing<.18 || wood) {
      tangent.set(Math.random()-.5,wood ? .8 : Math.random()-.5,Math.random()-.5);
      tangent.addScaledVector(n,-tangent.dot(n));
    }
    if (tangent.lengthSq()<.0001) tangent.set(1,0,0).addScaledVector(n,-n.x);
    tangent.normalize();
    if (wood && Math.random()<.5) tangent.negate();
    const across = new THREE.Vector3().crossVectors(n,tangent);
    const energy = Math.random();
    const count = (metal ? 2 : 1) + Math.floor(energy*(metal ? 5 : 4));
    // Behind penetrated crates, distant bursts read as a few specks. Keep
    // their longer-lived debris from displacing the nearer impact.
    const distant = this.camera && this.camera.position.distanceToSquared(pos)>144;
    for (let i=0; i<(distant ? Math.min(count,2) : count); i++) {
      const speed = .4+Math.random()*(metal?3.2:1.9);
      const v = n.clone().multiplyScalar((.32+Math.random()*.80)*speed);
      const fan = (Math.random()-.5)*(metal?1.85:1.6);
      v.addScaledVector(tangent,Math.cos(fan)*speed*(.48+grazing*.8));
      v.addScaledVector(across,Math.sin(fan)*speed);
      v.y += (metal?.2:.36)+Math.random()*.42;
      const size = metal ? .020+speed*.017 : .014+Math.random()*.046;
      const life = metal ? .06+speed*.04+Math.random()*.07 : .24+size*3+Math.random()*.17;
      this.emit("dust",pos,v,size,life,metal?5.0:wood?7.2:9.1,surface);
    }
    if (!metal) this.powder.spray(pos,n,incoming,wood);
    else if (!distant && energy>.79) this.puff(pos,n,surface,false);
  }

  muzzleSmoke(pos,dir) {
    // The narrow jet outruns the softer gas at the crown, then drag and
    // buoyancy take over. One pair per discharge, including shotguns.
    for (const jet of [true,false]) {
      const vel=this.smokeVelocity.copy(dir).multiplyScalar(jet?1.75:.47);
      vel.y+=jet?.18:.40;
      vel.x+=(Math.random()-.35)*.24;
      const p=this.emit('dust',pos,vel,jet?.095:.12,(jet?.53:.72)+Math.random()*.18,0);
      if (!p) continue;
      p.alpha=jet?.58:.44;
      p.grow=jet?3.7:2.7;
      p.sprite.material.color.setHex(jet?0xc2c8c9:0xa6adaf);
      p.sprite.material.opacity=0;
    }
  }

  puff(pos,n,surface,distant) {
    const wood = surface==='wood', mineral = surface==='stone';
    // Feed an existing young plume at nearby hits. Its age keeps advancing
    // so repeated shots cannot freeze the plume or pin it to the crosshair.
    const nearby = this.particles.find(p=>p.kind==='dust' && !p.fragment &&
      p.dustSurface===surface && p.t<p.life && p.t<.38 && p.sprite.position.distanceToSquared(pos)<.14);
    if (nearby) {
      nearby.size = Math.min(.43,nearby.size+.037);
      nearby.alpha = Math.min(.65,nearby.alpha+.065);
      nearby.life = Math.min(1.1,nearby.life+.09);
      nearby.vel.addScaledVector(n,.035);
      return;
    }
    const v=n.clone().multiplyScalar(.18+Math.random()*.23);
    v.x+=.10; v.y+=.16+Math.random()*.22;
    const size = (mineral?.22:wood?.17:.09)*(.83+Math.random()*.45);
    const p = this.emit('dust',pos,v,size,(wood || mineral ? .72 : .38)+Math.random()*.22,0);
    if (!p) return;
    p.dustSurface = surface;
    p.alpha = (mineral?.58:wood?.50:.25)*(distant?.55:1);
    p.sprite.material.color.setHex(wood?0xb09a79:mineral?0xb5b0a2:0x97968b);
  }

  emit(kind, point, velocity, size, life, gravity, fragment = null) {
    let p = this.particles.find(item=>item.kind===kind && item.t>=item.life);
    if (!p && kind==='dust' && this.camera && this.camera.position.distanceToSquared(point)<16) {
      // Reclaim the faintest finished-looking or distant fleck, never a fresh local puff.
      let best=.7;
      for (const item of this.particles) {
        if (item.kind!=='dust') continue;
        const rank=item.t/item.life+(this.camera.position.distanceToSquared(item.sprite.position)>144 ? .7 : 0);
        if (rank>best) { best=rank; p=item; }
      }
    }
    if (!p) return;
    p.fragment = fragment;
    p.dustSurface = null;
    p.aspect = fragment==='metal' ? .23+Math.random()*.22 : fragment ? .30+Math.random()*.65 : 1;
    p.spin = fragment==='wood' || fragment==='stone' ? (Math.random()-.5)*21 : 0;
    if (kind==="dust") {
      const material = p.sprite.material;
      material.map = fragment==='metal' ? this.sparkMap : fragment ? this.fleckMap : this.dustMap;
      material.color.setHex(({metal:0xffe4ab,wood:0xbf976b,cloth:0x999680,stone:0xafa99b})[fragment] ?? 0xffffff);
      if (fragment==='wood' || fragment==='stone') material.color.multiplyScalar(.65+Math.random()*.65);
      material.blending = fragment==='metal' ? THREE.AdditiveBlending : THREE.NormalBlending;
    }
    p.sprite.position.copy(point);
    if (kind !== "dust") {
      p.sprite.position.x += (Math.random() - .5) * .045;
      p.sprite.position.y += (Math.random() - .5) * .045;
      p.sprite.position.z += (Math.random() - .5) * .045;
    }
    p.vel.copy(velocity);
    p.size = size;
    p.life = life;
    p.t = 0;
    p.gravity = gravity;
    p.grow = fragment ? -.55 : kind === "drop" ? .7 : 1.65;
    p.alpha = fragment || kind === "drop" ? .9 : .60;
    p.sprite.material.opacity = p.alpha;
    p.sprite.material.rotation = Math.random() * Math.PI * 2;
    p.sprite.scale.set(size, size*p.aspect,1);
    p.sprite.visible = true;
    return p;
  }

  blood(point, shotDir) {
    const dir = shotDir.clone().normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    for (let i = 0; i < 10; i++) {
      // Entrance spatter is visible in front of the target; a smaller portion
      // follows the projectile and can be occluded by the body.
      const v = dir.clone().multiplyScalar((i < 6 ? -1 : 1) * (.6 + Math.random() * 1.2));
      v.addScaledVector(side, (Math.random() - .5) * 4.2);
      v.y += (Math.random() - .25) * 2.0;
      this.emit("drop", point, v, .025 + Math.random() * .023, .23 + Math.random() * .18, 5.8);
    }
    this.emit("bloodHaze", point.clone().addScaledVector(dir, -.04),
      dir.clone().multiplyScalar(-.25), .18, .2, 0);
  }

  headshot(point, shotDir) {
    const dir = shotDir.clone().normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    for (let i = 0; i < 5; i++) {
      const v = dir.clone().multiplyScalar((i < 2 ? -1 : 1) * (1.4 + Math.random() * 1.1));
      v.addScaledVector(side, (Math.random() - .5) * 3.8);
      v.y += .55 + Math.random() * .9;
      this.emit("drop", point, v, .022 + Math.random() * .024, .22 + Math.random() * .13, 5.8);
    }
  }

  update(dt) {
    let marksChanged = false;
    for (const mark of this.marks) {
      if (mark.t >= mark.life) continue;
      if(mark.ionised&&mark.t<.68)marksChanged=true;
      mark.t = Math.min(mark.life, mark.t + dt);
      if (mark.t > mark.life - this.markFade) marksChanged = true;
    }
    if (marksChanged) this._syncMarks();
    for(let i=this.pendingImpacts.length-1;i>=0;i--){
      const p=this.pendingImpacts[i];p.delay-=dt;
      if(p.delay<=0){
        this.pendingImpacts.splice(i,1);
        const contact=this.surface(p.hit,p.solid,p.direction);
        p.onArrival?.(contact);
      }
    }
    for (const tracer of this.tracers) {
      // A terminal exposure is held for one render only. Long pauses and
      // pool cleanup must never resurrect a shot or delay its impact.
      if (tracer.t >= tracer.life) { tracer.mesh.visible=false;continue; }
      const previous=tracer.t;
      tracer.t+=dt;
      const contact=tracer.kind==='enemy' && previous<tracer.arrivalTime && dt<=.05;
      if (tracer.t >= tracer.life && !contact) tracer.mesh.visible=false;
      else this._placeTracer(tracer,previous);
    }
    this.breakage.update(dt);
    this.powder.update(dt);
    if (this.camera) this.viewRotation.setFromMatrix4(this.camera.matrixWorldInverse);
    for (const p of this.particles) {
      if (p.t >= p.life) continue;
      p.t += dt;
      if (p.t >= p.life) { p.sprite.visible = false; continue; }
      if (p.kind==='dust') {
        const drag=p.fragment==='metal'?3.5:p.fragment?1.3:2.1;
        p.vel.multiplyScalar(Math.exp(-drag*dt));
        if (!p.fragment) { p.vel.y+=.34*dt; p.vel.x+=.10*dt; }
      }
      p.vel.y -= p.gravity * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      const f = p.t / p.life;
      const size = p.size * (1 + p.grow * f);
      const mat = p.sprite.material;
      p.sprite.scale.set(size,size*p.aspect,1);
      if (p.fragment==='metal') {
        // Hot, fast streaks contract into dim embers instead of fading at a fixed length.
        if (this.camera) {
          this.screenVelocity.copy(p.vel).applyMatrix3(this.viewRotation);
          mat.rotation=Math.atan2(this.screenVelocity.y,this.screenVelocity.x);
          const speed=Math.hypot(this.screenVelocity.x,this.screenVelocity.y);
          p.sprite.scale.x=size*(.24+Math.min(1.9,speed*.64))*(1-.45*f);
        }
        mat.color.setRGB(1,1-.72*f,.73*(1-f));
      } else if (p.spin) {
        mat.rotation+=p.spin*dt;
        p.sprite.scale.y*=.29+.71*Math.abs(Math.cos(p.t*p.spin*1.32));
      }
      if (p.kind==='dust' && !p.fragment) {
        const appear=Math.min(1,p.t/.065);
        mat.opacity=p.alpha*appear*(1-f)**1.35;
      } else {
        mat.opacity=p.alpha*(1-f)**(p.fragment==='metal' ? .77 : 1.25);
      }
    }
  }

  clear() {
    this.breakage.reset();
    this.powder.clear();
    this.markCursor = 0;
    for (const mark of this.marks) { mark.t = Infinity; mark.life = 0; }
    this._syncMarks();
    this.pendingImpacts.length=0;
    for (const tracer of this.tracers) { tracer.t = tracer.life; tracer.mesh.visible = false; }
    for (const p of this.particles) { p.t = p.life; p.sprite.visible = false; }
  }

  stats() {
    return {
      marks: this.markCount,
      powder: this.powder.count(),
      active: this.particles.filter((p) => p.t < p.life).length,
      splinters:0,paintChips:0,
      tracers: this.tracers.filter((p) => p.mesh.visible).length,
    };
  }
}
