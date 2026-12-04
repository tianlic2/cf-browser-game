import * as THREE from 'three';

const cachedBlocks=new WeakMap();

// BSP triangles from the same board or panel are consecutive. Both the
// short contact ray and the decal projector use the same local-space bounds.
export function impactGeometryBlocks(geometry) {
  if(cachedBlocks.has(geometry))return cachedBlocks.get(geometry);
  const positions=geometry.attributes.position,index=geometry.index;
  const count=index?.count??positions.count,blocks=[],point=new THREE.Vector3();
  for(let start=0;start<count;start+=192){
    const end=Math.min(count,start+192),bounds=new THREE.Box3();
    for(let j=start;j<end;j++)bounds.expandByPoint(point.fromBufferAttribute(positions,index?index.getX(j):j));
    blocks.push({start,end,bounds});
  }
  cachedBlocks.set(geometry,blocks);
  return blocks;
}

// Only installed on static visual receivers. Query a view of the original
// buffers so face indices, UVs and normals still come from Three's mesh raycast.
export function indexImpactReceiver(mesh) {
  const source=mesh.geometry,blocks=impactGeometryBlocks(source);
  const geometry=Object.create(source);
  geometry.drawRange={start:0,count:0};
  const view=Object.create(mesh);
  view.geometry=geometry;
  const inverse=new THREE.Matrix4(),a=new THREE.Vector3(),b=new THREE.Vector3(),box=new THREE.Box3();
  const fullRaycast=mesh.raycast;
  mesh.raycast=function(raycaster,hits){
    if(!Number.isFinite(raycaster.far) || raycaster.far>2){
      fullRaycast.call(this,raycaster,hits);
      return;
    }
    inverse.copy(this.matrixWorld).invert();
    raycaster.ray.at(raycaster.near,a).applyMatrix4(inverse);
    raycaster.ray.at(raycaster.far,b).applyMatrix4(inverse);
    box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByScalar(.00001);
    const firstHit=hits.length;
    for(const block of blocks){
      if(!box.intersectsBox(block.bounds))continue;
      const start=Math.max(block.start,source.drawRange.start);
      const end=Math.min(block.end,source.drawRange.start+source.drawRange.count);
      if(end<=start)continue;
      geometry.drawRange.start=start;
      geometry.drawRange.count=end-start;
      fullRaycast.call(view,raycaster,hits);
    }
    for(let i=firstHit;i<hits.length;i++)hits[i].object=this;
  };
}
