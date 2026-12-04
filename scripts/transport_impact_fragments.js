import * as THREE from 'three';

const LIMIT=32;
const LENGTH_AXIS=new THREE.Vector3(1,0,0);
const envelope=THREE.MathUtils.smoothstep;
const cabinetPaint=new THREE.Color(0xa5aaa3);

function chipGeometry(paint) {
  const outline=paint ?
    [[-.50,-.16],[-.19,-.5],[.28,-.36],[.5,.09],[.18,.47],[-.36,.32]] :
    [[-.50,-.13],[-.19,-.43],[.29,-.27],[.50,.31],[.03,.45],[-.37,.24]];
  const crown=outline.map(([along,across])=>[along,across,paint?along*along*1.1:.20]);
  const ridge=paint?[.04,.02,.27]:[-.10,.04,.72];
  const underside=crown.map(([along,across,high])=>[along,across,paint?high-.17:-.18]);
  const undersidePoint=paint?[.04,.02,.1]:[-.1,.04,-.25];
  const positions=[],colors=[],coated=[];
  const color=new THREE.Color();
  const triangle=(first,second,third,hex,faceCoat=0)=>{
    positions.push(...first,...second,...third);
    color.setHex(hex);
    for(let corner=0;corner<3;corner++){
      colors.push(color.r,color.g,color.b);
      if(paint)coated.push(faceCoat);
    }
  };
  for(let side=0;side<outline.length;side++){
    const next=(side+1)%outline.length;
    const top=paint?0xffffff:side%3===1?0xb38758:0xc09769;
    const edge=paint?0xb9b5a3:0x976e47;
    triangle(crown[side],crown[next],ridge,top,1);
    triangle(underside[next],underside[side],undersidePoint,paint?0x564e42:0x9f7953);
    triangle(crown[next],crown[side],underside[side],edge);
    triangle(underside[side],underside[next],crown[next],edge);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  if(paint)geometry.setAttribute('flakeCoat',new THREE.Float32BufferAttribute(coated,1));
  geometry.computeVertexNormals();
  return geometry;
}

export class TransportImpactFragments {
  constructor(scene,paint) {
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:paint?.44:.88,
      metalness:paint?.22:0,envMapIntensity:paint?.55:.25});
    if(paint){
      // Only the outer face carries the container livery. As the flake
      // turns, a broken edge and a dull underside catch the scene light.
      material.onBeforeCompile=shader=>{
        shader.vertexShader='attribute float flakeCoat;\n'+shader.vertexShader.replace(
          '#include <color_vertex>','#include <color_vertex>\nvColor.rgb=mix(color.rgb,vColor.rgb,flakeCoat);');
      };
      material.customProgramCacheKey=()=>'transport-enamel-flake-1';
    }
    this.mesh=new THREE.InstancedMesh(chipGeometry(paint),material,LIMIT);
    this.mesh.name=paint?'transport-impact-enamel':'transport-impact-splinters';
    this.mesh.visible=false;
    this.mesh.count=0;
    this.mesh.frustumCulled=false;
    this.mesh.receiveShadow=true;
    this.mesh.raycast=()=>{};
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0,new THREE.Color());
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
    this.paint=paint;
    this.cursor=0;
    this.pose=new THREE.Object3D();
    this.rotation=new THREE.Quaternion();
    this.chips=Array.from({length:LIMIT},()=>({
      position:new THREE.Vector3(),velocity:new THREE.Vector3(),orientation:new THREE.Quaternion(),
      spinAxis:new THREE.Vector3(),size:new THREE.Vector3(),shade:new THREE.Color(),time:1,life:0
    }));
  }

  emit(point,normal,grain,velocity,coatTint) {
    const chip=this.chips[this.cursor];
    this.cursor=(this.cursor+1)%LIMIT;
    chip.time=0;chip.life=(this.paint?.27:.42)+Math.random()*.19;
    chip.position.copy(point).addScaledVector(grain,(Math.random()-.5)*.026).addScaledVector(normal,.012);
    chip.velocity.copy(velocity);
    chip.orientation.setFromUnitVectors(LENGTH_AXIS,grain);
    chip.orientation.multiply(this.rotation.setFromAxisAngle(LENGTH_AXIS,Math.random()*Math.PI*2));
    chip.spinAxis.copy(normal).addScaledVector(grain,Math.random()-.5).normalize();
    chip.spin=(Math.random()<.5?-1:1)*(7+Math.random()*(this.paint?18:12));
    const length=(this.paint?.027:.046)+Math.random()*(this.paint?.028:.044);
    chip.size.set(length,length*(this.paint?.46:.13)*(1+Math.random()*.52),length*(this.paint?.14:.12));
    chip.shade.setScalar(.72+Math.random()*.28);
    if(this.paint)chip.shade.multiply(coatTint??cabinetPaint);
    this.mesh.visible=true;
  }

  update(dt) {
    if(!this.mesh.visible)return;
    const drag=Math.exp(-(this.paint?3.9:1.75)*dt);
    let count=0;
    for(const chip of this.chips){
      if(chip.time>=chip.life)continue;
      chip.time+=dt;
      if(chip.time>=chip.life)continue;
      chip.velocity.multiplyScalar(drag);chip.velocity.y-=9.8*dt;
      chip.position.addScaledVector(chip.velocity,dt);
      chip.orientation.premultiply(this.rotation.setFromAxisAngle(chip.spinAxis,chip.spin*dt));
      this.pose.position.copy(chip.position);
      this.pose.quaternion.copy(chip.orientation);
      this.pose.scale.copy(chip.size).multiplyScalar(1-envelope(chip.time/chip.life,.70,1));
      this.pose.updateMatrix();
      this.mesh.setMatrixAt(count,this.pose.matrix);
      this.mesh.setColorAt(count,chip.shade);
      count++;
    }
    this.mesh.count=count;
    this.mesh.visible=count>0;
    this.mesh.instanceMatrix.needsUpdate=true;
    this.mesh.instanceColor.needsUpdate=true;
  }

  clear() {
    for(const chip of this.chips)chip.time=chip.life;
    this.mesh.visible=false;this.mesh.count=0;
  }
}
