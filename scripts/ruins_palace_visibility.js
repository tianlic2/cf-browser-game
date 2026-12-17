import * as T from 'three';

// The structural masonry and the stair stay in the scene. Each opening is
// slightly larger than its clear span to include the reveals at grazing angles.
function opening(axis,plane,lo,hi,base,top){
  const u=axis==='x'?'z':'x';
  const box=new T.Box3();
  box.min[axis]=plane-.32;box.max[axis]=plane+.32;
  box.min[u]=lo;box.max[u]=hi;box.min.y=base;box.max.y=top;
  return {axis,plane,u,box};
}
const west=opening('x',-16.17,7.68,12.32,-16.58,-11.51);
const stair=opening('z',3.83,-27.32,-23.48,-16.58,-12.16);
const north=opening('z',-9.17,.08,3.92,-11.97,-6.57);
const turn=opening('z',-19.45,.04,3.96,-11.98,-5.03);
const rear=opening('z',33.17,-.32,4.32,-16.58,-11.51);

// At the near and far ends of a batch, project the sides of the doorway
// out from the eye. Reject only boxes wholly outside a single side plane.
function overlaps(box,eye,bounds,near,far,k){
  const l=box.min[k]-eye[k],r=box.max[k]-eye[k];
  return bounds.max[k]>=eye[k]+l*(l<0?far:near)&&bounds.min[k]<=eye[k]+r*(r>0?far:near);
}
function through(gate,eye,bounds){
  const {axis,plane,u,box}=gate;
  const a=(bounds.min[axis]-eye[axis])/(plane-eye[axis]);
  const b=(bounds.max[axis]-eye[axis])/(plane-eye[axis]);
  const near=Math.max(1,Math.min(a,b)),far=Math.max(a,b);
  if(far<1)return true; // trim on the viewer's side
  return overlaps(box,eye,bounds,near,far,u)&&overlaps(box,eye,bounds,near,far,'y');
}

export function palaceVisibility(group){
  const frustum=new T.Frustum(),clip=new T.Matrix4(),items=[];
  const icon=group.getObjectByName('ruins-palace-gilt-image');
  for(const part of group.children){
    const chapel=part.name==='ruins-reliquary';
    const vault=part.name==='ruins-lamps'||part.name==='ruins-sutra-wheel';
    if(!chapel&&!vault&&part!==icon&&!['ruins-processional-hall','ruins-votive-walls',
      'ruins-lotus-ceiling','ruins-great-lotus'].includes(part.name))continue;
    for(const mesh of part===icon?[icon]:part.children){
      // The wheel rotates around its local Y axis. Use its swept extent.
      const bounds=part.name==='ruins-sutra-wheel'?
        new T.Box3(new T.Vector3(1,-16,36.36),new T.Vector3(3,-12.45,38.36)):
        new T.Box3().setFromObject(mesh).expandByScalar(mesh===icon?.35:.03);
      items.push({mesh,bounds,chapel,vault});
    }
  }
  // Only the visual pass is culled. The ray index, layers, collision blocks,
  // transforms (including the rotating wheel) and navigation stay intact.
  return (camera,proxies)=>{
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // A reflected eye is below the stone floor. Its ray can cross the door
    // plane below the sill before coming up through the floor on the far side.
    // Only the oblique frustum is a valid clipping volume for this pass.
    if(proxies){
      for(const {mesh,bounds} of items){
        const proxy=proxies.get(mesh);
        if(proxy)proxy.visible=frustum.intersectsBox(bounds);
      }
      return;
    }
    const eye=camera.position,{x,z}=eye;
    const fromWest=x< -16.61,fromEast=x> -15.73,fromRear=z>33.61;
    const fromNorth=z< -9.61&&!fromWest,fromStair=fromWest&&z<3.39;
    const hallGate=fromWest?west:fromNorth?north:fromRear?rear:null;
    const roomGate=fromStair?stair:fromEast?west:null;
    // A view down the west stair must pass through two perpendicular
    // openings to reach the nave. Looking at both doors is not sufficient.
    const bend=!fromStair||(frustum.intersectsBox(stair.box)&&through(stair,eye,west.box));
    const entry=!fromNorth||(x> -9.5||z< -19.85)&&
      (z>= -19.85||through(turn,eye,north.box));
    const hall=entry&&bend&&(!hallGate||frustum.intersectsBox(hallGate.box));
    const room=(!roomGate||frustum.intersectsBox(roomGate.box))&&
      (!fromNorth||hall&&through(north,eye,west.box));
    const back=z>=32.73||frustum.intersectsBox(rear.box);
    for(const item of items){
      const {mesh}=item;
      const gate=item.chapel?roomGate:hallGate;
      const visible=item.vault?back:item.chapel?room:hall;
      mesh.visible=visible&&frustum.intersectsBox(item.bounds)&&
        (item.vault||!gate||through(gate,eye,item.bounds));
    }
  };
}
