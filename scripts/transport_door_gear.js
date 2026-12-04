import * as THREE from 'three';
import { camAndKeeper, hingeStrap, leverAndLatch } from './transport_lock_hardware.js';

// The import batches many doors into one mesh, often clipped at occluders.
// Fit hardware to each UV tile, using the actual visible triangles as a mask.
export function createTransportDoorGear(source) {
  const faces=new Map(), geometry=source.geometry;
  const xyz=geometry.attributes.position, uv=geometry.attributes.uv;
  const normal=new THREE.Vector3(), ab=new THREE.Vector3(), ac=new THREE.Vector3();
  for(let i=0;i<xyz.count;i+=3) {
    const p=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(xyz,i+j));
    for(const point of p) point.x=-point.x;
    const tri=[0,1,2].map(j=>new THREE.Vector2().fromBufferAttribute(uv,i+j));
    ab.subVectors(p[1],p[0]);ac.subVectors(p[2],p[0]);
    normal.crossVectors(ab,ac).normalize(); // outward after mirroring the inward-wound BSP faces
    if(Math.abs(normal.y)>.02)continue;
    const d1=tri[1].clone().sub(tri[0]),d2=tri[2].clone().sub(tri[0]);
    const det=d1.cross(d2);
    if(Math.abs(det)<1e-6)continue;
    const u=ab.clone().multiplyScalar(d2.y/det).addScaledVector(ac,-d1.y/det);
    const v=ac.clone().multiplyScalar(d1.x/det).addScaledVector(ab,-d2.x/det);
    if(Math.abs(v.y)<2 || Math.abs(v.y)>4 || u.length()<2.1 || u.length()>4.2)continue;
    const U=Math.floor((tri[0].x+tri[1].x+tri[2].x)/3);
    const V=Math.floor((tri[0].y+tri[1].y+tri[2].y)/3);
    const origin=p[0].clone().addScaledVector(u,U-tri[0].x).addScaledVector(v,V-tri[0].y);
    const key=[origin.x,origin.y,origin.z,normal.x,normal.z].map(a=>Math.round(a*100)).join('/');
    if(!faces.has(key))faces.set(key,{origin,u,v,n:normal.clone(),tris:[]});
    for(const t of tri){t.x-=U;t.y-=V;}
    faces.get(key).tris.push(tri);
  }

  const boxes=[],round=[],cams=[],levers=[],hinges=[];
  const metal=new THREE.MeshStandardMaterial({roughness:.56,metalness:.39,envMapIntensity:.82});
  const workedSteel=new THREE.MeshStandardMaterial({roughness:.48,metalness:.47,envMapIntensity:.85,vertexColors:true});
  const upright=new THREE.Vector3(0,1,0),forward=new THREE.Vector3(0,0,1);
  for(const {origin,u,v,n,tris} of faces.values()) {
    const rotation=new THREE.Quaternion().setFromAxisAngle(upright,Math.atan2(n.x,n.z));
    const reversed=rotation.clone().multiply(new THREE.Quaternion().setFromAxisAngle(forward,Math.PI));
    const axisSign=Math.sign(new THREE.Vector3(1,0,0).applyQuaternion(rotation).dot(u));
    function contains(x,y) {
      return tris.some(([a,b,c])=>{
        const edge=(p,q)=>(q.x-p.x)*(y-p.y)-(q.y-p.y)*(x-p.x);
        const s=edge(a,b),t=edge(b,c),r=edge(c,a);
        return (s>=-.0001&&t>=-.0001&&r>=-.0001)||(s<=.0001&&t<=.0001&&r<=.0001);
      });
    }
    function add(batch,x,y,lift,w,h,d,color,flip=false) {
      const pos=origin.clone().addScaledVector(u,x).addScaledVector(v,y).addScaledVector(n,lift);
      batch.push([new THREE.Matrix4().compose(pos,flip?reversed:rotation,new THREE.Vector3(w,h,d)),color]);
    }
    for(const x of [.14,.425,.575,.86]) {
      // Trim the rod at map cut-outs instead of projecting past an open door.
      let start=-1;
      for(let slice=0;slice<=32;slice++) {
        const visible=slice<32&&contains(x,.04+.92*(slice+.5)/32);
        if(visible&&start<0)start=slice;
        if(!visible&&start>=0) {
          add(round,x,.04+.92*(slice+start)/64,.034,.045,v.length()*.92*(slice-start)/32,.045,0xaeb1a2);
          start=-1;
        }
      }
      for(const y of [.11,.43,.89])if(contains(x,y)) {
        add(boxes,x,y,.012,.124,.13,.024,0x66706a);
        add(round,x,y,.034,.068,.082,.068,0x9ea495);
      }
      for(const y of [.038,.962]) {
        if(contains(x-.033,y)&&contains(x+.033,y)&&contains(x,y+(y<.5?-.020:.020)))
          add(cams,x,y,0,1,1,1,0xffffff,y>.5);
      }
      // Each pair closes onto its own leaf. Innermost handles used to
      // overlap the opposite door across the centre seal.
      const direction=x%0.5<.25?1:-1;
      if(contains(x,.386)&&contains(x+.09*direction,.386)){
        add(levers,x,.386,0,1,1,1,0xffffff,direction*axisSign<0);
      }
    }
    for(const x of [.047,.953])for(const y of [.18,.5,.81]){
      const direction=x<.5?1:-1;
      if(contains(x,y)&&contains(x+direction*.065,y))
        add(hinges,x,y,0,1,1,1,0xffffff,direction*axisSign<0);
    }
  }
  const root=new THREE.Group();root.name='transport-door-gear';
  const ranges=[];
  for(const [shape,parts,name,material] of [[new THREE.BoxGeometry(),boxes,'door-hinges-and-keepers',metal],
     [new THREE.CylinderGeometry(.5,.5,1,10),round,'door-locking-bars',metal],
     [camAndKeeper(),cams,'door-cam-gear',workedSteel],[leverAndLatch(),levers,'door-latching-levers',workedSteel],
     [hingeStrap(),hinges,'door-hinge-straps',workedSteel]]) {
    const mesh=new THREE.InstancedMesh(shape,material,parts.length);
    mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=true;
    parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new THREE.Color(color));});
    mesh.computeBoundingSphere();root.add(mesh);
    if(material===workedSteel){
      // One coarse box for each assembly preserves the sightline silhouette at
      // distance. Near instances keep the engaged cam, pin and lever geometry.
      const [x,y,z,w,h,d]=parts===cams?[0,0,.038,.17,.075,.05]:
        parts===levers?[.118,-.014,.046,.31,.042,.04]:[.083,0,.026,.22,.073,.04];
      const box=new THREE.Matrix4().makeScale(w,h,d).setPosition(x,y,z);
      const placements=parts.map(([matrix])=>({matrix,box:matrix.clone().multiply(box),
        centre:new THREE.Vector3().setFromMatrixPosition(matrix),near:false}));
      mesh.userData.total=placements.length;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      ranges.push({mesh,placements});
    }
  }
  const coarse=new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({color:0x929886,roughness:.59,metalness:.35}),cams.length+levers.length+hinges.length);
  coarse.name='door-distant-fittings';coarse.castShadow=true;coarse.receiveShadow=true;
  coarse.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let index=0;
  for(const {placements} of ranges)for(const item of placements)coarse.setMatrixAt(index++,item.box);
  coarse.computeBoundingSphere();root.add(coarse);
  root.userData.updateLod=eye=>{
    let distant=0;
    for(const {mesh,placements} of ranges){
      let nearby=0;
      for(const item of placements){
        item.near=eye.distanceToSquared(item.centre)<(item.near?16*16:13*13);
        if(item.near)mesh.setMatrixAt(nearby++,item.matrix);
        else coarse.setMatrixAt(distant++,item.box);
      }
      mesh.count=nearby;mesh.visible=nearby>0;mesh.instanceMatrix.needsUpdate=true;
    }
    coarse.count=distant;coarse.visible=distant>0;coarse.instanceMatrix.needsUpdate=true;
  };
  root.userData.updateLod(new THREE.Vector3(0,1.7,0));
  return root;
}
