import * as THREE from 'three';

// Ship batches keep the triangles of each fitting together. Split contiguous
// ranges so the traversal preserves Three's original face order even at seams.
// Only bounds and ranges are stored. Never reorder or duplicate GPU buffers.
const LEAF = 8 * 3;
const trees = new WeakMap();
const blockers = new WeakMap();
const identity = new THREE.Matrix4();

// Same flat list and layer rules as intersectObjects(list, false). Visibility
// only needs one occluder. Never use this path for penetration or damage.
const lastBlocker = new WeakMap();

// One world-space slab test per sight line, shared by all its untransformed
// batches. Exactly axial rays take the parallel branch (including on a face).
// The padded bounds only reject candidates. Mesh.raycast still decides hits.
class SightLine {
  set(caster) {
    const {origin:o,direction:d}=caster.ray;
    this.x=o.x;this.y=o.y;this.z=o.z;
    this.dx=d.x===0?0:1/d.x;
    this.dy=d.y===0?0:1/d.y;
    this.dz=d.z===0?0:1/d.z;
    this.limit=caster.far/(d.length()||1);
    return this;
  }
  crosses({min,max}) {
    let lo=0,hi=this.limit;
    if(this.dx){
      const a=(min.x-this.x)*this.dx,b=(max.x-this.x)*this.dx;
      lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
      if(lo>hi)return false;
    }else if(this.x<min.x||this.x>max.x)return false;
    if(this.dy){
      const a=(min.y-this.y)*this.dy,b=(max.y-this.y)*this.dy;
      lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
      if(lo>hi)return false;
    }else if(this.y<min.y||this.y>max.y)return false;
    if(this.dz){
      const a=(min.z-this.z)*this.dz,b=(max.z-this.z)*this.dz;
      lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
      if(lo>hi)return false;
    }else if(this.z<min.z||this.z>max.z)return false;
    return true;
  }
}
const lines=new WeakMap();
export function occludedByMeshes(caster, meshes, observer) {
  const hits = [];
  let line=lines.get(caster);
  if(!line){line=new SightLine();lines.set(caster,line);}
  line.set(caster);
  const hint = observer && lastBlocker.get(observer);
  // Re-test the previous triangle with this frame's actual ray. A moving
  // object, changed cover or missing hint always falls back to a full search.
  const first = hint && hint.index < meshes.length ? hint.index : -1;
  for (let i = first < 0 ? 0 : -1; i < meshes.length; i++) {
    if (i === first) continue;
    const index = i < 0 ? first : i;
    const mesh = meshes[index];
    if (!mesh.layers.test(caster.layers)) continue;
    const test = blockers.get(mesh);
    if (test && test.raycast === mesh.raycast) {
      test.cast(caster, hits, i < 0 ? hint.face : -1, line);
    } else {
      mesh.raycast(caster, hits);
    }
    if (hits.length) {
      if (observer) {
        const next = hint || {};
        next.index = index;
        next.face = hits[0].faceIndex ?? -1;
        if (!hint) lastBlocker.set(observer, next);
      }
      return true;
    }
  }
  return false;
}

function buildTree(geometry, count) {
  const position = geometry.attributes.position, index = geometry.index;
  const point = new THREE.Vector3();
  function build(start, end) {
    const bounds = new THREE.Box3();
    if (end - start <= LEAF) {
      for (let i = start; i < end; i++) {
        bounds.expandByPoint(point.fromBufferAttribute(position, index ? index.getX(i) : i));
      }
      // Pad planar faces for rays exactly on an edge.
      bounds.expandByScalar(1e-5);
      return { start, end, bounds, left: null, right: null };
    }
    const mid = start + Math.floor((end - start) / 6) * 3;
    const left = build(start, mid), right = build(mid, end);
    bounds.copy(left.bounds).union(right.bounds);
    return { start, end, bounds, left, right };
  }
  return build(0, count);
}

// Install after assembling a static batch. Its world transform may still move.
// Leave custom picking proxies, animated geometry and multi-material ordering alone.
export function indexTransportMesh(mesh) {
  const source = mesh.geometry, pos = source.attributes.position, index = source.index;
  const count = index?.count ?? pos?.count;
  if (mesh.raycast !== THREE.Mesh.prototype.raycast || mesh.isInstancedMesh ||
      mesh.isSkinnedMesh || mesh.isBatchedMesh || Array.isArray(mesh.material) ||
      source.morphAttributes.position || !pos || count < 96 || count % 3) return;
  let root = trees.get(source);
  if (!root) {
    root = buildTree(source, count);
    trees.set(source, root);
  }
  const positionVersion = pos.version, indexVersion = index?.version;
  const inverse = new THREE.Matrix4(), ray = new THREE.Ray(), endPoint = new THREE.Vector3();
  const segment = new THREE.Box3();
  // Most of the palace is batched directly in world coordinates. Skip
  // the inverse and avoid normalizing the same ray for every material.
  const transform = new THREE.Matrix4();
  let worldSpace = true;
  const geometry = Object.create(source);
  const range = geometry.drawRange = { start: 0, count: 0 };
  const view = Object.create(mesh);
  view.geometry = geometry;
  const original = mesh.raycast;

  function visit(node, caster, hits, start, end, finite, any, line) {
    if (node.end <= start || node.start >= end ||
        (line ? !line.crosses(node.bounds) :
          (finite && !segment.intersectsBox(node.bounds)) || !ray.intersectsBox(node.bounds))) return;
    if (node.left) {
      visit(node.left, caster, hits, start, end, finite, any, line);
      if (!any || !hits.length) visit(node.right, caster, hits, start, end, finite, any, line);
      return;
    }
    const lo = Math.max(node.start, start), hi = Math.min(node.end, end);
    if (any) {
      range.start = lo;
      range.count = hi - lo;
      original.call(view, caster, hits);
      return;
    }
    if (range.count && range.start + range.count !== lo) {
      original.call(view, caster, hits);
      range.count = 0;
    }
    if (!range.count) range.start = lo;
    range.count = hi - range.start;
  }

  function prepare(object, caster, sight=false) {
    const {start, count} = source.drawRange;
    if (object !== mesh || object.geometry !== source || source.attributes.position !== pos ||
        source.index !== index || pos.version !== positionVersion || index?.version !== indexVersion ||
        Array.isArray(object.material) || start % 3 !== 0 || (count !== Infinity && count % 3 !== 0)) {
      return false;
    }
    if (!transform.equals(object.matrixWorld)) {
      transform.copy(object.matrixWorld);
      worldSpace = transform.equals(identity);
      if (!worldSpace) inverse.copy(transform).invert();
    }
    if(sight&&worldSpace)return true;
    ray.copy(caster.ray);
    if (!worldSpace) ray.applyMatrix4(inverse);
    else ray.direction.normalize();
    const finite = Number.isFinite(caster.far);
    if (finite) {
      caster.ray.at(caster.far, endPoint);
      if (!worldSpace) endPoint.applyMatrix4(inverse);
      segment.makeEmpty().expandByPoint(ray.origin).expandByPoint(endPoint);
    }
    return true;
  }

  mesh.raycast = function(caster, hits) {
    if (!prepare(this, caster)) return original.call(this, caster, hits);
    const {start, count} = source.drawRange;
    const finite = Number.isFinite(caster.far);
    const first = hits.length;
    range.count = 0;
    visit(root, caster, hits, start, start + count, finite, false);
    if (range.count) original.call(view, caster, hits);
    for (let i = first; i < hits.length; i++) hits[i].object = this;
  };

  blockers.set(mesh, {raycast: mesh.raycast, cast(caster, hits, face, line) {
    if (!prepare(mesh, caster, true)) return original.call(mesh, caster, hits);
    const {start, count} = source.drawRange;
    const offset = face * 3;
    if (offset >= start && offset + 3 <= Math.min(start + count, index?.count ?? pos.count)) {
      range.start = offset;
      range.count = 3;
      original.call(view, caster, hits);
      if (hits.length) return;
    }
    visit(root, caster, hits, start, start + count, Number.isFinite(caster.far), true,
      worldSpace ? line : null);
  }});
}
