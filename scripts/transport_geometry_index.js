import * as THREE from 'three';

// Ship batches keep the triangles of each fitting together. Split contiguous
// ranges so the traversal preserves Three's original face order even at seams.
// Only bounds and ranges are stored. Never reorder or duplicate GPU buffers.
const LEAF = 8 * 3;
const trees = new WeakMap();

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
  const geometry = Object.create(source);
  const range = geometry.drawRange = { start: 0, count: 0 };
  const view = Object.create(mesh);
  view.geometry = geometry;
  const original = mesh.raycast;

  function visit(node, caster, hits, start, end, finite) {
    if (node.end <= start || node.start >= end ||
        (finite && !segment.intersectsBox(node.bounds)) || !ray.intersectsBox(node.bounds)) return;
    if (node.left) {
      visit(node.left, caster, hits, start, end, finite);
      visit(node.right, caster, hits, start, end, finite);
      return;
    }
    const lo = Math.max(node.start, start), hi = Math.min(node.end, end);
    if (range.count && range.start + range.count !== lo) {
      original.call(view, caster, hits);
      range.count = 0;
    }
    if (!range.count) range.start = lo;
    range.count = hi - range.start;
  }

  mesh.raycast = function(caster, hits) {
    const {start, count} = source.drawRange;
    if (this !== mesh || this.geometry !== source || source.attributes.position !== pos ||
        source.index !== index || pos.version !== positionVersion || index?.version !== indexVersion ||
        Array.isArray(this.material) || start % 3 !== 0 || (count !== Infinity && count % 3 !== 0)) {
      return original.call(this, caster, hits);
    }
    inverse.copy(this.matrixWorld).invert();
    ray.copy(caster.ray).applyMatrix4(inverse);
    const finite = Number.isFinite(caster.far);
    if (finite) {
      caster.ray.at(caster.far, endPoint).applyMatrix4(inverse);
      segment.makeEmpty().expandByPoint(ray.origin).expandByPoint(endPoint);
    }
    const first = hits.length;
    range.count = 0;
    visit(root, caster, hits, start, start + count, finite);
    if (range.count) original.call(view, caster, hits);
    for (let i = first; i < hits.length; i++) hits[i].object = this;
  };
}
