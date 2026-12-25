import * as T from 'three';
import {brushCandidates,brushTop,brushContainsPoint} from './brush_collision.js?v=ruins-1';

const V=T.Vector3,UP=new V(0,1,0),Z=new V(0,0,1);
const pose=new T.Object3D(),removed=new T.Matrix4().makeTranslation(0,-500,0);
const CAP=72,CELLS=64;
function instances(root,geometry,material,items,name){
  const mesh=new T.InstancedMesh(geometry,material,items.length);
  mesh.name=name;mesh.receiveShadow=true;
  for(const [i,p] of items.entries()){
    if(!p.center.isVector3)p.center=new V().copy(p.center);
    p.i=i;p.mesh=mesh;p.broken=false;
    pose.position.copy(p.center);pose.rotation.set(0,p.yaw||0,0);
    pose.scale.set(p.w||1,p.h||1,p.d||1);
    pose.updateMatrix();p.matrix=pose.matrix.clone();
    mesh.setMatrixAt(i,p.matrix);
  }
  mesh.computeBoundingSphere();root.add(mesh);
  return mesh;
}

// The glass sits over a closed recess. Index the facade plane instead
// of adding hundreds of windows to every AI or projectile ray.
export function glazing(root,panels,finish){
  const grid=new Map();
  const cell=(x,z)=>Math.floor(x/4)*4096+Math.floor(z/4);
  const panes=[];
  for(const {center,yaw,w,h,count} of panels){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(let j=0;j<count;j++)for(let row=0;row<2;row++){
      const u=w*((j+.5)/count-.5),v=row?.33*h:-.17*h;
      const p={center:new V(center[0]+c*u,center[1]+v,center[2]-s*u),yaw,c,s,
        w:w/count,h:h*(row?.34:.66),d:.018,kind:'glass'};
      panes.push(p);
      const radius=.5*p.w+.22;
      for(let x=p.center.x-radius;x<=p.center.x+radius+4;x+=4)
        for(let z=p.center.z-radius;z<=p.center.z+radius+4;z+=4){
          const key=cell(x,z);
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push(p);
        }
    }
  }
  if(!panes.length)return;
  const mat=finish||new T.MeshStandardMaterial({color:0x45616b,roughness:.24,metalness:.44,envMapIntensity:.74});
  const geo=new T.PlaneGeometry();
  geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12).fill(1),3));
  const mesh=instances(root,geo,mat,panes,'quarter-window-panes');
  const tint=new T.Color();
  for(const p of panes)mesh.setColorAt(p.i,tint.setScalar(p.tint=.74+.29*Math.abs(Math.sin(p.center.x+p.center.z))));
  return {panes,find(pos,n){
    const near=grid.get(cell(pos.x,pos.z));if(!near)return;
    for(const p of near){
      if(p.broken||Math.abs(pos.y-p.center.y)>p.h*.5-.022||p.s*n.x+p.c*n.z<.97)continue;
      const x=pos.x-p.center.x,z=pos.z-p.center.z;
      if(Math.abs(x*p.s+z*p.c+.036)<.04&&Math.abs(x*p.c-z*p.s)<p.w*.5-.019)return p;
    }
  }};
}

export function cloisterProps(root,obstacles,materials,bars){
  const wood=new T.MeshStandardMaterial({map:materials.wood.map,color:0xe6d5be,roughness:.86});
  const clay=new T.MeshStandardMaterial({map:materials.stone.map,color:0x97b3a8,roughness:.31,metalness:.11});
  const pots=[-11.62,-11.14,-9.04].map((z,i)=>{
    const size=[1.22,.87,1.08][i];
    return {center:new V(17.1,.788,z),w:size,h:size,d:size,kind:'pottery'};
  });
  const pot=new T.LatheGeometry([[0,0],[.104,0],[.108,.017],[.101,.03],[.15,.102],[.169,.21],
    [.164,.273],[.138,.312],[.086,.342],[.075,.353],[.076,.377],[.094,.38],[.094,.396],
    [.062,.396],[.062,.35],[.119,.306],[.148,.249],[.102,.064],[0,.04]].map(q=>new T.Vector2(...q)),24);
  const upright=new T.BoxGeometry();
  const uv=upright.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setXY(j,.44+uv.getX(j)*.065,uv.getY(j)*.84);
  for(const [items,geo,mat,id] of [[bars,upright,wood,'lattice'],[pots,pot,clay,'vessels']]){
    const mesh=instances(root,geo,mat,items,'cloister-'+id);
    mesh.userData.impactSurface=id==='lattice'?'wood':'stone';
    if(id==='lattice')for(let i=0;i<items.length;i++)mesh.setColorAt(i,new T.Color(0xffffff));
    mesh.breakables=items;
    obstacles.push(mesh);
  }
  return [...bars,...pots];
}

// One bounded draw for angular splinters, flakes of stone and ceramic shards.
// World-space brush contacts include the floors below the palace.
export class Breakage {
  constructor(scene,camera,audio){
    this.camera=camera;this.audio=audio;
    this.pool=Array.from({length:CAP},()=>({p:new V(),v:new V(),size:new V(),q:new T.Quaternion(),axis:new V(),t:0}));
    this.cells=Array.from({length:CELLS},()=>({p:new V(),n:new V(),count:0}));
    const geo=new T.OctahedronGeometry(1),pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      pos.setXYZ(i,x+.28*y,y-.16*z,z-.19*x+.26*y);
    }
    geo.computeVertexNormals();
    this.batch=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.64,metalness:.12}),CAP);
    this.batch.name='fracture-chips';this.batch.visible=false;this.batch.frustumCulled=false;
    this.batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.color=new T.Color();this.spin=new T.Quaternion();this.old=new V();
    scene.add(this.batch);
    this.reset();
  }
  bind(map){
    this.reset();
    if(this.jars)this.jars.onBreak=null;
    this.map=map;
    this.jars=map.obstacles?.find(o=>o.name==='canal-jars');
    if(this.jars)this.jars.onBreak=p=>{this.broken++;this.spray(this.old.copy(p).addScaledVector(UP,.22),UP,null,'pottery',15)};
    this.items=map.fragile||map.glazing?.panes||[];
    this.reset();
  }
  reset(){
    for(const p of this.items||[])if(p.broken||p.hp){
      p.broken=false;p.hp=0;p.mesh.setMatrixAt(p.i,p.matrix);p.mesh.instanceMatrix.needsUpdate=true;
      if(p.mesh.instanceColor){p.mesh.setColorAt(p.i,this.color.setScalar(p.tint??1));p.mesh.instanceColor.needsUpdate=true}
    }
    for(const p of this.pool)p.t=0;
    for(const c of this.cells){c.count=0;c.mesh=null}
    this.batch.visible=false;this.batch.count=0;
    this.cursor=this.cell=this.broken=this.stage=this.live=0;
  }
  shatter(p,point,n,dir){
    if(p.broken)return;
    p.broken=true;this.broken++;
    if(p.kind==='glass'){
      // Preserve small teeth of glass under the real mullions.
      p.mesh.setColorAt(p.i,this.color.setScalar(0));p.mesh.instanceColor.needsUpdate=true;
    }else{
      p.mesh.setMatrixAt(p.i,removed);p.mesh.instanceMatrix.needsUpdate=true;
    }
    this.spray(point,n,dir,p.kind,p.kind==='wood'?12:19,p);
    this.audio?.propContact(p.kind==='wood'?'cabinet':'pottery',point.x,point.y,point.z,p.kind==='glass'?.55:.79);
  }
  blast(pos,visible){
    let count=0;
    for(const p of this.items){
      if(p.broken||p.center.distanceToSquared(pos)>9)continue;
      const d=p.center.clone().sub(pos).normalize(),to=p.center.clone().addScaledVector(d,-.23);
      if(!visible(pos,to))continue;
      this.shatter(p,p.center,d,d);
      if(++count===16)break;
    }
  }
  hit(hit,n,dir,surface,energy){
    const mesh=hit.object,point=hit.point;
    const part=mesh.breakables?.[hit.instanceId]||this.map?.glazing?.find(point,n);
    if(part){
      if(part.broken)return -1;
      part.hp=(part.hp||0)+energy;
      if(part.kind!=='wood'||part.hp>=2)this.shatter(part,point,n,dir);
      else{
        mesh.setColorAt(part.i,this.color.setScalar(.55));mesh.instanceColor.needsUpdate=true;
        this.spray(point,n,dir,'wood',5);
      }
      return -1;
    }
    if(mesh===this.jars)return -1;
    if(!dir||!this.map||(surface!=='wood'&&surface!=='stone')||mesh.isSkinnedMesh||
      this.camera&&point.distanceToSquared(this.camera.position)>36*36)return 0;
    // Cluster on one face only. Opposite sides of a thin board must
    // never share a crater, nor should two instances of the same mesh.
    let cell=null;
    for(const c of this.cells){
      if(c.mesh!==mesh||c.id!==hit.instanceId||c.n.dot(n)<.94||c.p.distanceToSquared(point)>.036)continue;
      if(Math.abs((c.p.x-point.x)*n.x+(c.p.y-point.y)*n.y+(c.p.z-point.z)*n.z)>.026)continue;
      cell=c;break;
    }
    if(!cell){
      cell=this.cells[this.cell++%CELLS];cell.mesh=mesh;cell.id=hit.instanceId;
      cell.n.copy(n);cell.p.copy(point);cell.count=0;
    }
    const old=cell.count;
    cell.count=Math.min(6,old+energy);
    this.stage=Math.max(this.stage,cell.count);
    if(cell.count>=2&&old<6)this.spray(point,n,dir,surface,2+cell.count);
    return cell.count;
  }
  spray(point,n,dir,kind,amount,part=null){
    if(this.camera&&point.distanceToSquared(this.camera.position)>30*30)return;
    const wood=kind==='wood',glass=kind==='glass',pot=kind==='pottery';
    const random=Math.random;
    for(let k=0;k<amount;k++){
      const b=this.pool[this.cursor++%CAP];
      const r=.024+.045*random(),speed=.74+random()*1.72;
      b.p.copy(point).addScaledVector(n,.047);
      // A few high-speed flecks at the contact, larger fragments peeling
      // away from the whole panel. Detached splinters follow the grain.
      if(part&&k>=5){
        if(glass){
          const u=(random()-.5)*part.w*.86;
          b.p.copy(part.center);
          b.p.x+=part.c*u+part.s*.023;b.p.z+=-part.s*u+part.c*.023;
          b.p.y+=(random()-.5)*part.h*.84;
        }else if(wood)b.p.y=part.center.y+(random()-.5)*part.h*.89;
        else if(pot){
          const angle=k*2.4;
          b.p.copy(part.center);
          b.p.x+=.115*Math.cos(angle);b.p.z+=.115*Math.sin(angle);b.p.y+=part.h*(.06+.25*random());
        }
      }
      b.v.set(random()-.5,random()*.83,random()-.5).multiplyScalar(2.75);
      b.v.addScaledVector(n,speed);
      if(dir)b.v.addScaledVector(dir,wood||pot ? .83 : .25);
      if(glass&&k>=5){b.v.multiplyScalar(.58);b.v.y-=.75}
      if(pot){b.v.addScaledVector(n,-speed*.65);b.v.y+=.36}
      b.size.set(r*(wood?.31:1),r*(wood?1.94:.68),r*(glass?.086:pot?.18:.34));
      b.axis.set(random()-.5,random()-.5,random()-.5).normalize();
      b.q.setFromAxisAngle(b.axis,random()*(wood?.36:3));b.rate=8+random()*17;
      b.color=wood?(k%2?0x795032:0xb58a57):glass?(k%2?0x789da7:0xd6e6e8):pot?(k%2?0x96aa98:0xbb9372):0x897d69;
      b.bounces=0;b.sleep=false;b.t=1.8+random()*1.3;
    }
    this.live=Math.min(CAP,this.live+amount);
  }
  update(dt){
    if(!this.live||!dt)return;
    const mesh=this.batch,solids=this.map?.physical||this.map?.colliders;
    let i=0;
    for(const b of this.pool){
      if(b.t<=0||(b.t-=dt)<=0)continue;
      const p=b.p,v=b.v;
      if(!b.sleep){
        const old=this.old.copy(p);
        const d=Math.min(dt,.05);
        v.y-=9.81*d;p.addScaledVector(v,d);
        let top=-Infinity;
        if(solids)for(const box of brushCandidates(solids,p.x,p.z,.02)){
          const h=brushTop(box,p.x,p.z);
          if(h<=old.y+.018){top=Math.max(top,h);continue}
          if(brushContainsPoint(box,p.x,p.y,p.z)&&!brushContainsPoint(box,old.x,old.y,old.z)){
            p.x=old.x;p.z=old.z;v.x*=-.27;v.z*=-.27;
          }
        }
        b.q.multiply(this.spin.setFromAxisAngle(b.axis,b.rate*d));
        if(p.y<=top+.012&&v.y<0){
          p.y=top+.012;v.y*=-.27;v.x*=.48;v.z*=.48;b.rate*=.42;
          if(++b.bounces>=3||v.y<.32){
            b.sleep=true;b.q.setFromUnitVectors(Z,UP);
            b.q.premultiply(this.spin.setFromAxisAngle(UP,b.rate));
          }
        }
      }
      pose.position.copy(p);pose.quaternion.copy(b.q);pose.scale.copy(b.size).multiplyScalar(Math.min(1,b.t*5));
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i++,this.color.setHex(b.color));
    }
    mesh.count=this.live=i;mesh.visible=i>0;
    if(i){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  }
}
