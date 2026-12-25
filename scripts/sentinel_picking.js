import * as T from '../vendor/three/build/three.module.js';

// The full-resolution patrol uniform has tens of thousands of skinned
// triangles. A miss next to a sleeve used to skin every vertex, often six
// times. Partition consecutive triangles once, without reordering faces.
const blocks=new WeakMap();
function build(g){
  const {position,skinIndex,skinWeight}=g.attributes,ids=g.index.array;
  const ranges=[],bones=new Set(),point=new T.Vector3();
  for(let start=0;start<ids.length;start+=3*48){
    const end=Math.min(start+3*48,ids.length),bounds=new T.Box3();
    bones.clear();
    for(let k=start;k<end;k++){
      const i=ids[k];
      bounds.expandByPoint(point.fromBufferAttribute(position,i));
      for(let slot=0;slot<4;slot++){
        if(skinWeight.getComponent(i,slot)>0)bones.add(skinIndex.getComponent(i,slot));
      }
    }
    ranges.push({start,end,bounds,bones:Array.from(bones)});
  }
  blocks.set(g,ranges);
  return ranges;
}

export function indexPatrol(mesh){
  const g=mesh.geometry,base=mesh.raycast,ranges=blocks.get(g)??build(g);
  const view=Object.create(mesh),geometry=Object.create(g);
  view.geometry=geometry;
  const range=geometry.drawRange={start:0,count:0};
  const sphere=new T.Sphere(),inverse=new T.Matrix4(),ray=new T.Ray();
  const combined=new T.Box3(),box=new T.Box3();
  const transforms=mesh.skeleton.bones.map(()=>new T.Matrix4());
  const attributes=[g.index,g.attributes.position,g.attributes.skinIndex,g.attributes.skinWeight];
  const versions=attributes.map(a=>a.version);

  mesh.raycast=function(caster,hits){
    // Cosmetic shells never replace this original skinned picking surface.
    if(this!==mesh||!mesh.boundingSphere||Array.isArray(mesh.material)||
       g.drawRange.start!==0||g.drawRange.count!==Infinity||
       attributes[0]!==g.index||attributes[1]!==g.attributes.position||
       attributes[2]!==g.attributes.skinIndex||attributes[3]!==g.attributes.skinWeight||
       attributes.some((a,i)=>a.version!==versions[i]))return base.call(this,caster,hits);
    if(!caster.ray.intersectsSphere(sphere.copy(mesh.boundingSphere).applyMatrix4(mesh.matrixWorld)))return;
    ray.copy(caster.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
    const {bones,boneInverses}=mesh.skeleton;
    for(let i=0;i<bones.length;i++){
      transforms[i].multiplyMatrices(bones[i].matrixWorld,boneInverses[i])
        .multiply(mesh.bindMatrix).premultiply(mesh.bindMatrixInverse);
    }
    // The uniform uses normalized nonnegative weights. Every blend lies
    // within the union box of all its transformed bind-pose bounds.
    const first=hits.length;
    range.count=0;
    for(const part of ranges){
      combined.makeEmpty();
      for(const bone of part.bones)combined.union(box.copy(part.bounds).applyMatrix4(transforms[bone]));
      if(!ray.intersectsBox(combined.expandByScalar(.0001)))continue;
      if(range.count&&range.start+range.count!==part.start){
        base.call(view,caster,hits);
        range.count=0;
      }
      if(!range.count)range.start=part.start;
      range.count=part.end-range.start;
    }
    if(range.count)base.call(view,caster,hits);
    for(let i=first;i<hits.length;i++)hits[i].object=mesh;
  };
}
