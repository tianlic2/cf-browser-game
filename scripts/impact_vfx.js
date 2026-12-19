import { enemyRoundProfile, enemyExposure } from './enemy_ballistics.js?v=approach-1';
import { createEnemyTracerMaterial, bindEnemyTracer } from './enemy_tracer_material.js?v=approach-1';
import { createImpactMarks } from './impact_marks.js?v=surface-scars-2';
import { TransportImpactFragments } from './transport_impact_fragments.js?v=coat-flake-1';
import { cargoPaintAtHit } from './transport_stack_paint.js?v=coat-flake-1';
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

function waterBeadTexture() {
  return texture(48, ctx=>{
    const bead=ctx.createRadialGradient(21,20,2,24,24,20);
    bead.addColorStop(0,'rgba(174,202,212,.10)');
    bead.addColorStop(.58,'rgba(96,131,147,.29)');
    bead.addColorStop(.83,'rgba(222,236,239,.82)');
    bead.addColorStop(1,'rgba(204,227,237,0)');
    ctx.fillStyle=bead;ctx.fillRect(0,0,48,48);
    const glint=ctx.createRadialGradient(18,15,0,18,15,6);
    glint.addColorStop(0,'white');glint.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=glint;ctx.fillRect(10,7,16,16);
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

export class ImpactVfx {
  constructor(scene, camera = null) {
    this.camera = camera;
    this.detailRay = new THREE.Raycaster();
    this.instanceWorld = new THREE.Matrix4();
    this.screenVelocity = new THREE.Vector3();
    this.fragmentNdc=new THREE.Vector3();
    this.fragmentPaint=new THREE.Color();
    this.woodFragments=null;
    this.paintFragments=null;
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
    this.waterMap = waterBeadTexture();
    this.dustMap = dust;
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
    this.tracerCursor = 0;this.pendingImpacts=[];
    this.tracerGeometry = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
    this.enemyTracerGeometry=new THREE.PlaneGeometry(1,1);
    this.enemyTracerMaterial=createEnemyTracerMaterial();
    this.tracerGeometry.setAttribute('color',new THREE.Float32BufferAttribute(
      new Float32Array(this.tracerGeometry.attributes.position.count*3).fill(1),3));
    this.smokeOrigin=new THREE.Vector3();
    this.smokeVelocity=new THREE.Vector3();
    this.tracers = [];
    this.tracerUp = new THREE.Vector3(0, 1, 0);
    this.tracerMid = new THREE.Vector3();
    this.tracerHead = new THREE.Vector3();
    this.tracerTail = new THREE.Vector3();
    this.tracerControl = new THREE.Vector3();
    this.tracerVector = new THREE.Vector3();
    for (let i = 0; i < 40; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffd28a, vertexColors:true, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.tracerGeometry, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      const tracer={
        mesh, playerMaterial:material, tailPhase:0, headPhase:1,
        start: new THREE.Vector3(), dir: new THREE.Vector3(),
        end: new THREE.Vector3(), launchDir: new THREE.Vector3(),
        pathPoints:Array.from({length:13},()=>new THREE.Vector3()),
        pathLengths:new Float32Array(13),curved:false,
        distance: 0, t: 1, life: 0, speed: 0, segment: 0, radius: 0,
      };
      mesh.onBeforeRender=(renderer,scene,camera,geometry,activeMaterial)=>{
        if(activeMaterial===this.enemyTracerMaterial)bindEnemyTracer(renderer,camera,tracer,activeMaterial);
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
      this.markTiles.setX(visible, mark.tile);
      this.markSurface.state.setXYZW(visible, mark.slot, mark.sky, mark.lamp, mark.wet);
      this.markSurface.baked.setXYZ(visible,mark.bakedU,mark.bakedV,mark.bakedGain);
      visible++;
    }
    this.markCount = visible;
    this.markMesh.count = visible;
    this.markMesh.instanceMatrix.needsUpdate = true;
    this.markOpacity.needsUpdate = true;
    this.markTiles.needsUpdate = true;
    this.markSurface.state.needsUpdate = true;
    this.markSurface.baked.needsUpdate = true;
  }

  _placeTracer(tracer,previousTime=tracer.t) {
    const now=tracer.t*tracer.speed+TRACER_HEAD_START;
    const travel=tracer.kind==='enemy'
      ? enemyExposure(tracer,this.camera,previousTime*tracer.speed+TRACER_HEAD_START,now)
      : now;
    const head = Math.min(tracer.distance, travel);
    const tail = Math.max(0, travel - tracer.segment);
    if (tail >= tracer.distance || head <= tail + .002) {
      tracer.mesh.visible = false;
      return;
    }
    this._tracerPoint(tracer,tail,this.tracerTail);
    this._tracerPoint(tracer,head,this.tracerHead);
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
      tracer.mesh.material.opacity=.72*Math.min(1,Math.max(0,(tracer.life-tracer.t)/.045));
    }
    tracer.mesh.visible = true;
  }

  _tracerPoint(tracer,distance,out){
    if(!tracer.curved)return out.copy(tracer.start).addScaledVector(tracer.dir,distance);
    const lengths=tracer.pathLengths,points=tracer.pathPoints;
    let i=1;while(i<lengths.length-1&&lengths[i]<distance)i++;
    const a=lengths[i-1],b=lengths[i],f=b>a?(distance-a)/(b-a):0;
    return out.copy(points[i-1]).lerp(points[i],f);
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
    item.curved=!!options.launchDirection;
    if(item.curved){
      item.launchDir.copy(options.launchDirection).normalize();
      const chord=item.distance;
      const controlDistance=Math.min(5.5,chord*.45,Math.max(.25,chord*.22));
      this.tracerControl.copy(item.start).addScaledVector(item.launchDir,controlDistance);
      let total=0;
      for(let i=0;i<item.pathPoints.length;i++){
        const t=i/(item.pathPoints.length-1),u=1-t,p=item.pathPoints[i];
        p.copy(item.start).multiplyScalar(u*u)
          .addScaledVector(this.tracerControl,2*u*t).addScaledVector(item.end,t*t);
        if(i)total+=p.distanceTo(item.pathPoints[i-1]);
        item.pathLengths[i]=total;
      }
      item.distance=total;
    }
    item.kind = kind;
    if(kind==='enemy'){
      const profile=enemyRoundProfile(options.weaponId);
      item.speed=options.speed||profile.speed;item.segment=profile.segment;item.radius=profile.radius;
      item.mesh.geometry=this.enemyTracerGeometry;item.mesh.material=this.enemyTracerMaterial;
      item.arrivalTime=Math.max(0,item.distance-TRACER_HEAD_START)/item.speed;
      item.life=(item.distance+item.segment-TRACER_HEAD_START)/item.speed;
    }else{
      item.speed=235;item.segment=1.65;item.radius=.009;
      item.mesh.geometry=this.tracerGeometry;
      item.mesh.material=item.playerMaterial;
      item.life=Math.min(.32,Math.max(.055,(item.distance+item.segment-TRACER_HEAD_START)/item.speed));
      item.mesh.material.color.setHex(0xffd28a);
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

  surface(hit, bullet = true, incomingDirection = null) {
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
    const wet=bullet && this.transportCombat && surface==='metal' && n.y>.8 &&
      info.wetImpactAt?.(hit.point);
    const contact=bullet && this.transportCombat ? {
      point:hit.point, surface:wet?'wet-steel':surface,
      incidence:incomingDirection?Math.min(1,Math.abs(n.dot(incomingDirection))):1
    } : undefined;
    const pos = hit.point.clone().addScaledVector(n, .006);
    let grain=null;
    if(contact && surface==='wood'){
      grain=new THREE.Vector3(0,1,0);
      if(info.impactGrainAxis){
        grain.copy(info.impactGrainAxis).transformDirection(hit.instanceId!=null?this.instanceWorld:hit.object.matrixWorld);
      }else{
        const textureV=THREE.MathUtils.euclideanModulo(hit.uv?.y??.5,1);
        if(Math.abs(n.y)>.9)grain.set(1,0,0);
        else if(Math.min(textureV,1-textureV)<110/2048)grain.set(n.z,0,-n.x);
      }
      grain.addScaledVector(n,-grain.dot(n)).normalize();
    }
    if (bullet) {
      const q = new THREE.Quaternion().setFromUnitVectors(this.up,n);
      let angle = Math.random() * Math.PI * 2;
      if (surface === 'wood' || surface === 'cloth') {
        // Vertical crate planks and woven sides have a persistent local direction.
        const localUp = new THREE.Vector3(0,1,0);
        if(grain)localUp.copy(grain);
        else if (info.impactGrainAxis && hit.instanceId != null) {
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
      const size = (.15 + Math.random()*.045) * (surface==='cloth' ? .85 : 1);
      const mark = this.marks[this.markCursor];
      if(this.markSurface.stamp(mark,this.markCursor,hit,q,size,surface,info.impactFinish,wet,this.markLighting,n,stretch)){
        mark.t = 0;
        mark.life = this.markLife;
        this.markCursor = (this.markCursor + 1) % this.markLimit;
        this._syncMarks();
      }
    }
    if(wet){
      const material=hit.object.material;
      material.userData.addWetImpact?.(hit.point);
      this.wetMaterial=material;
      this.waterSplash(pos,incomingDirection);
      return contact;
    }
    if (bullet && (surface === 'metal' || surface === 'wood' || surface === 'stone')) {
      const coat=surface==='metal' && this.transportCombat ? cargoPaintAtHit(hit,this.fragmentPaint) : null;
      this.impactBurst(surface,pos,n,incomingDirection,info.impactGrainAxis,grain,
        info.precisionKind==='folded-cabinet-louvres' || !!coat,coat);
      return contact;
    }
    if (bullet) {
      for (let i=0; i<2; i++) {
        const v=n.clone().multiplyScalar(.5+Math.random());
        v.x+=(Math.random()-.5)*.8; v.y+=Math.random()*.6;
        this.emit("dust",pos,v,.028,.25+Math.random()*.12,2,surface);
      }
    }
    this.puff(pos,n,surface,false);
    return contact;
  }

  waterSplash(point,incoming) {
    const count=this.camera && this.camera.position.distanceToSquared(point)>144 ? 3 : 6;
    const phase=Math.random()*Math.PI*2;
    for(let index=0;index<count;index++){
      const angle=phase+(index+Math.random()*.5)*Math.PI*2/count;
      const spread=.36+Math.random()*.65, lift=.45+Math.random()*1.10;
      const velocity=new THREE.Vector3(Math.cos(angle)*spread+(incoming?.x??0)*.48,lift,
        Math.sin(angle)*spread+(incoming?.z??0)*.48);
      const bead=this.emit('dust',point,velocity,.025+Math.random()*.022,.38,9.8,'water');
      if(bead)bead.waterLevel=point.y;
    }
  }

  impactBurst(surface,pos,n,incoming,grainAxis,worldGrain=null,painted=false,coat=null) {
    const metal = surface==='metal', wood = surface==='wood';
    // One tangent fan per impact, with individual spread inside it. At grazing
    // angles its axis follows the shot across the wall; head-on fans vary.
    const tangent = incoming ? incoming.clone() : new THREE.Vector3();
    tangent.addScaledVector(n,-tangent.dot(n));
    const grazing = Math.min(1,tangent.length());
    if(worldGrain)tangent.copy(worldGrain);
    else if (wood && grainAxis) {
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
    let count = (metal ? 2 : 1) + Math.floor(energy*(metal ? 5 : 4));
    // Behind penetrated crates, distant bursts read as a few specks. Keep
    // their longer-lived debris from displacing the nearer impact.
    const distant = this.camera && this.camera.position.distanceToSquared(pos)>144;
    let chips=null;
    if(this.transportCombat && (worldGrain || painted) && this.camera && !distant){
      const ndc=this.fragmentNdc.copy(pos).project(this.camera);
      if(Math.abs(ndc.x)<1.12 && Math.abs(ndc.y)<1.12 && Math.abs(ndc.z)<=1){
        if(wood)chips=this.woodFragments??=new TransportImpactFragments(this.scene,false);
        else chips=this.paintFragments??=new TransportImpactFragments(this.scene,true);
        if(wood)count=Math.max(3,count);
      }
    }
    for (let i=0; i<(distant ? Math.min(count,2) : count); i++) {
      const speed = .4+Math.random()*(metal?3.2:1.9);
      const v = n.clone().multiplyScalar((.32+Math.random()*.80)*speed);
      const fan = (Math.random()-.5)*(metal?1.85:1.6);
      v.addScaledVector(tangent,Math.cos(fan)*speed*(.48+grazing*.8));
      v.addScaledVector(across,Math.sin(fan)*speed);
      v.y += (metal?.2:.36)+Math.random()*.42;
      const size = metal ? .020+speed*.017 : .014+Math.random()*.046;
      const life = metal ? .06+speed*.04+Math.random()*.07 : .24+size*3+Math.random()*.17;
      if(chips && (wood || i%2===1))chips.emit(pos,n,worldGrain??tangent,v,coat);
      else this.emit("dust",pos,v,size,life,metal?5.0:wood?7.2:9.1,surface);
    }
    if (!metal || (!distant && energy>.79)) this.puff(pos,n,surface,distant);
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
      material.map = fragment==='metal' ? this.sparkMap : fragment==='water' ? this.waterMap : fragment ? this.fleckMap : this.dustMap;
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
    this.woodFragments?.update(dt);
    this.paintFragments?.update(dt);
    let marksChanged = false;
    for (const mark of this.marks) {
      if (mark.t >= mark.life) continue;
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
      if(p.fragment==='water' && p.vel.y<0 && p.sprite.position.y<=p.waterLevel){
        p.t=p.life;p.sprite.visible=false;continue;
      }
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
    this.woodFragments?.clear();
    this.paintFragments?.clear();
    this.wetMaterial?.userData.clearWetImpacts?.();
    this.wetMaterial=null;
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
      active: this.particles.filter((p) => p.t < p.life).length,
      splinters:this.woodFragments?.mesh.count??0,paintChips:this.paintFragments?.mesh.count??0,
      tracers: this.tracers.filter((p) => p.mesh.visible).length,
    };
  }
}
