// Shared Source-brush collision. Coordinates and planes use metres, Y up.
// Only opt in maps whose original brushes stay fixed. Skills append/remove
// covers after the static prefix. Keep those live, even on same-size swaps.
const brushGrids = new WeakMap();
const CELL = 2, PAD = .5;
export function indexStaticBrushes(colliders, {hw,hl}) {
  const width = Math.ceil(2*hw/CELL), depth = Math.ceil(2*hl/CELL);
  const cells = Array.from({length:width*depth}, () => []);
  for (const c of colliders) {
    const x0 = Math.max(0, Math.floor((c.x-c.hx-PAD+hw)/CELL));
    const x1 = Math.min(width-1, Math.floor((c.x+c.hx+PAD+hw)/CELL));
    const z0 = Math.max(0, Math.floor((c.z-c.hz-PAD+hl)/CELL));
    const z1 = Math.min(depth-1, Math.floor((c.z+c.hz+PAD+hl)/CELL));
    for (let z=z0; z<=z1; z++) for (let x=x0; x<=x1; x++) cells[z*width+x].push(c);
  }
  brushGrids.set(colliders, {hw,hl,width,depth,cells,length:colliders.length});
}

export function brushCandidates(colliders,x,z,radius) {
  const grid = brushGrids.get(colliders);
  if (!grid || radius>PAD || colliders.length<grid.length) return colliders;
  const ix = Math.floor((x+grid.hw)/CELL), iz = Math.floor((z+grid.hl)/CELL);
  if (!(ix>=0 && ix<grid.width && iz>=0 && iz<grid.depth)) return colliders;
  const local = grid.cells[iz*grid.width+ix];
  let result = local;
  for (let i=grid.length; i<colliders.length; i++) {
    const c = colliders[i];
    if (Math.abs(x-c.x)>c.hx+PAD || Math.abs(z-c.z)>c.hz+PAD) continue;
    if (result===local) result=local.slice();
    result.push(c);
  }
  return result;
}

export function brushContainsPoint(c, x, y, z, epsilon = 1e-5) {
  if (Math.abs(x-c.x) > c.hx+epsilon || Math.abs(z-c.z) > c.hz+epsilon ||
      y < (c.y0 ?? 0)-epsilon || y > c.h+epsilon) return false;
  if (!c.planes) return true;
  return c.planes.every(([nx,ny,nz,d]) => nx*x+ny*y+nz*z <= d+epsilon);
}

// GoldSrc BSP collision is emitted as adjacent convex solid leaves. A face
// between two solid leaves is an implementation detail, not a floor: accepting
// it as support creates an invisible ledge inside the solid union and leaves an
// actor floating above the rendered ground. Probe just above the candidate face
// and reject it whenever that point is still inside another solid leaf.
export function brushSupportIsExposed(colliders, source, x, z, surface,
    epsilon = 2e-4) {
  if (!colliders || !Number.isFinite(surface)) return true;
  const y = surface + epsilon;
  for (const c of brushCandidates(colliders,x,z,epsilon*.25)) {
    if (c === source) continue;
    if (brushContainsPoint(c, x, y, z, epsilon * .25)) return false;
  }
  return true;
}

// A circle swept around an axis-aligned box has rounded quarter-circle
// corners. Expanding every BSP half-space by the actor radius instead produces
// a larger, square/mitered corner: an invisible wedge that catches players and
// makes bots alternate between forward and sideways movement. Maps opt in to
// the exact footprint after this structural check; other authored convex BSP
// leaves keep their existing conservative collision.
export function hasCardinalBoxFootprint(c, epsilon = 1e-6) {
  if (!c?.planes?.length) return false;
  let posX = 0, negX = 0, posZ = 0, negZ = 0;
  for (const [nx, ny, nz] of c.planes) {
    if (Math.abs(ny) > epsilon) {
      if (Math.abs(nx) > epsilon || Math.abs(nz) > epsilon) return false;
      continue;
    }
    if (Math.abs(nx) > epsilon && Math.abs(nz) > epsilon) return false;
    if (nx > epsilon) posX++;
    else if (nx < -epsilon) negX++;
    else if (nz > epsilon) posZ++;
    else if (nz < -epsilon) negZ++;
    else return false;
  }
  return posX === 1 && negX === 1 && posZ === 1 && negZ === 1;
}

function outsideBoxDistance(c, x, z) {
  const yaw = c.yaw || 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
  const worldX = x - c.x, worldZ = z - c.z;
  const localX = worldX * cos - worldZ * sin;
  const localZ = worldX * sin + worldZ * cos;
  const dx = Math.max(0, Math.abs(localX) - (c.localHx ?? c.hx));
  const dz = Math.max(0, Math.abs(localZ) - (c.localHz ?? c.hz));
  return { dx, dz, distance: Math.hypot(dx, dz), localX, localZ, cos, sin };
}

export function intersectsBrush(c, x, z, feet = 0, radius = .45, step = .5,
    height = 1.78, solidSet = null, surfaceAt = null, blockerAt = null) {
  if (c.active === false) return false;
  if ((c.y0 ?? 0) >= feet + height) return false;
  if (Math.abs(x-c.x) >= c.hx+radius || Math.abs(z-c.z) >= c.hz+radius) return false;
  // Expanding a tilted plane by the torso radius also raises its top.
  // Once the feet clear the actual adjacent lip it is no longer a wall.
  if(c.inclinedTop){
    const lip=c.inclinedTop(x,z,radius,step>0?feet+step:Infinity);
    if(Number.isFinite(lip)){
      if(lip<=feet+step+.001)return false;
      // A horizontal move can meet the rising top itself before a
      // vertical wall triangle. Stop there so the old foot can land.
      if(brushContainsPoint(c,x,feet+step,z,.002))return true;
    }
  }
  // Rectangular/programmatic brushes keep the classic global-top shortcut.
  // Imported BSP leaves may overlap vertically, so their top is a legal step
  // only when that face is exposed on the outside of the complete solid union.
  if (c.h <= feet + step) {
    const visible = surfaceAt ? surfaceAt(x,z,feet+step+.02) : c.h;
    if (!c.localStep || (brushSupportIsExposed(solidSet, c, x, z, c.h) &&
        Number.isFinite(visible) && Math.abs(visible-c.h)<.08)) return false;
  }
  if (!c.planes) {
    if (c.roundedFootprint) {
      const outside = outsideBoxDistance(c, x, z);
      if (outside.dx > 0 && outside.dz > 0 && outside.distance >= radius - 1e-5)
        return false;
    }
    return !c.localStep||!blockerAt||blockerAt(x,z,feet,radius,step,height);
  }
  // A BSP solid leaf below a ramp can span from the ramp's lowest point all
  // the way to its highest point.  Its global AABB top (`c.h`) therefore says
  // “wall” even when the authored surface directly under the actor is within
  // the legal step height.  Treat that local top as ground and let supportAt()
  // raise the feet onto it.  We deliberately require the actor centre to be
  // inside the convex footprint: near a true wall edge brushTop() is -Infinity,
  // so the radius-expanded plane test below still blocks the capsule.
  const localTop = c.localStep ? brushTop(c, x, z) : -Infinity;
  const visibleTop = surfaceAt ? surfaceAt(x,z,feet+step+.02) : localTop;
  if (Number.isFinite(localTop) && localTop <= feet + step + 1e-5 &&
      brushSupportIsExposed(solidSet, c, x, z, localTop) &&
      Number.isFinite(visibleTop) && Math.abs(visibleTop-localTop)<.08) return false;
  // Transport Ship explicitly admits cardinal box brushes to the exact
  // circle-vs-box footprint. On a diagonal outside the visible corner, only
  // the radial distance matters; the old per-plane expansion filled the whole
  // radius-by-radius square and felt like a tiny air wall.
  if (c.roundedFootprint) {
    const outside = outsideBoxDistance(c, x, z);
    if (outside.dx > 0 && outside.dz > 0 && outside.distance >= radius - 1e-5)
      return false;
  }
  const cy=feet+(step+height)*.5, hy=(height-step)*.5;
  const hit=c.planes.every(([nx,ny,nz,d]) => nx*x+ny*cy+nz*z < d+radius*Math.hypot(nx,nz)+Math.abs(ny)*hy-1e-5);
  return hit&&(!c.localStep||!blockerAt||blockerAt(x,z,feet,radius,step,height));
}

// Conservative horizontal depth inside the brush's radius-expanded AABB.
// This is used only for recovery after a vertical move has left a player
// overlapping a wall; the exact convex-plane test remains authoritative.
function horizontalDepth(c, x, z, radius, feet, step, height) {
  if(c.preciseEscape&&c.planes){
    const push=brushHorizontalEscape(c,x,z,radius,feet,step,height);
    return Math.hypot(push.x,push.z);
  }
  if (c.roundedFootprint) {
    const outside = outsideBoxDistance(c, x, z);
    if (outside.dx > 0 || outside.dz > 0)
      return Math.max(0, radius - outside.distance);
  }
  return Math.max(0, Math.min(
    c.hx + radius - Math.abs(x - c.x),
    c.hz + radius - Math.abs(z - c.z),
  ));
}

// Normal movement may enter no new brush. If the starting point is already
// overlapping (for example after falling against a crate side), allow only a
// move that exits a blocker or makes every remaining overlap strictly shallower.
// The old unconditional "stuck means move anywhere" rule let repeated jump
// contacts walk the capsule all the way into a box.
export function canMoveThroughBrushes(colliders, fromX, fromZ, toX, toZ,
  feet = 0, radius = .45, step = .5, height = 1.78, surfaceAt = null,
  blockerAt = null) {
  let next = null;
  for (const c of brushCandidates(colliders,toX,toZ,radius)) {
    if (intersectsBrush(c, toX, toZ, feet, radius, step, height, colliders,
      surfaceAt,blockerAt)) (next ||= []).push(c);
  }
  if (!next?.length) return true;
  let current = null;
  for (const c of brushCandidates(colliders,fromX,fromZ,radius)) {
    if (intersectsBrush(c, fromX, fromZ, feet, radius, step, height, colliders,
      surfaceAt,blockerAt)) (current ||= []).push(c);
  }
  if (!current?.length) return false;
  const before = new Map(current.map(c => [c, horizontalDepth(c, fromX, fromZ, radius,feet,step,height)]));
  let improved = next.length < current.length;
  for (const c of next) {
    const oldDepth = before.get(c);
    if (oldDepth === undefined) return false;
    const newDepth = horizontalDepth(c, toX, toZ, radius,feet,step,height);
    if (newDepth > oldDepth + 1e-5) return false;
    if (newDepth < oldDepth - 1e-5) improved = true;
  }
  return improved;
}

// Push an overlapping capsule to the nearest side of the brush's expanded
// AABB. Since the AABB contains the convex brush, the returned point is always
// outside the exact brush too. This is a last-resort correction for vertical
// descent beside a crate, not the normal movement path.
export function brushHorizontalEscape(c, x, z, radius = .45, feet = 0,
    step = 0, height = 1.78) {
  const eps = 2e-5;
  if (c.roundedFootprint) {
    const outside = outsideBoxDistance(c, x, z);
    const ox = Math.abs(outside.localX) - (c.localHx ?? c.hx);
    const oz = Math.abs(outside.localZ) - (c.localHz ?? c.hz);
    if (ox > 0 && oz > 0) {
      const distance = Math.hypot(ox,oz);
      if (distance > 1e-8 && distance < radius) {
        const move = radius + eps - distance;
        const localPushX = Math.sign(outside.localX) * ox / distance * move;
        const localPushZ = Math.sign(outside.localZ) * oz / distance * move;
        return {
          x: localPushX * outside.cos + localPushZ * outside.sin,
          z: -localPushX * outside.sin + localPushZ * outside.cos,
        };
      }
    }
  }
  // Long diagonal boardwalk solids have enormous empty AABB corners. Recover
  // against their actual radius-expanded convex planes, not that whole box.
  // Keep the legacy crate/BSP recovery unchanged unless explicitly admitted.
  if(c.preciseEscape&&c.planes){
    const cy=feet+(step+height)*.5,hy=(height-step)*.5;
    let best=null,distance=Infinity;
    for(const [nx,ny,nz,d] of c.planes){
      const length=Math.hypot(nx,nz);if(length<1e-8)continue;
      const depth=d+radius*length+Math.abs(ny)*hy-nx*x-ny*cy-nz*z;
      if(depth<0)return {x:0,z:0};
      const move=depth/length+eps;
      if(move<distance){distance=move;best={x:nx/length*move,z:nz/length*move};}
    }
    if(best)return best;
  }
  const candidates = [
    { x: c.x - c.hx - radius - eps - x, z: 0 },
    { x: c.x + c.hx + radius + eps - x, z: 0 },
    { x: 0, z: c.z - c.hz - radius - eps - z },
    { x: 0, z: c.z + c.hz + radius + eps - z },
  ];
  candidates.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  return candidates[0];
}

// Resolve a capsule overlapping several adjacent brushes as one cluster.
// Escaping one brush at a time can push the actor into its neighbour and then
// back again. Test the cluster's outer boundaries and choose the shortest
// point that clears every brush.
export function brushClusterEscape(colliders, x, z, feet = 0, radius = .45,
    step = 0, height = 1.78, surfaceAt = null, blockerAt = null) {
  const overlaps = colliders.filter(c => intersectsBrush(c, x, z, feet, radius,
    step, height, colliders, surfaceAt, blockerAt));
  if (!overlaps.length) return null;
  const eps = 3e-5;
  const xs = [], zs = [], candidates = [];
  for (const c of overlaps) {
    if ((c.preciseEscape && c.planes) || c.roundedFootprint) {
      const push = brushHorizontalEscape(c, x, z, radius, feet, step, height);
      if (push?.x || push?.z) candidates.push({ x: x + push.x, z: z + push.z });
    }
    xs.push(c.x - c.hx - radius - eps, c.x + c.hx + radius + eps);
    zs.push(c.z - c.hz - radius - eps, c.z + c.hz + radius + eps);
  }
  for (const px of xs) candidates.push({ x: px, z });
  for (const pz of zs) candidates.push({ x, z: pz });
  for (const px of xs) for (const pz of zs) candidates.push({ x: px, z: pz });
  candidates.sort((a, b) => Math.hypot(a.x - x, a.z - z) -
    Math.hypot(b.x - x, b.z - z));
  return candidates.find(candidate => !colliders.some(c => intersectsBrush(c,
    candidate.x, candidate.z, feet, radius, step, height, colliders,
    surfaceAt, blockerAt))) || null;
}

export function brushTop(c, x, z) {
  if (Math.abs(x-c.x)>c.hx || Math.abs(z-c.z)>c.hz) return -Infinity;
  if (!c.planes) return c.h;
  let top=Infinity, bottom=-Infinity;
  for (const [nx,ny,nz,d] of c.planes) {
    const rem=d-nx*x-nz*z;
    if (Math.abs(ny)<1e-6) { if (rem < -1e-5) return -Infinity; }
    else if (ny>0) top=Math.min(top,rem/ny);
    else bottom=Math.max(bottom,rem/ny);
  }
  return top>=bottom-1e-5 ? top : -Infinity;
}

// Stair flights keep their authored heel/toe samples. Transport can opt into
// a small circular foot patch on real cardinal top faces, narrower than the
// torso collision radius. Never expand the side collider or invent a surface.
export function brushSupport(c,x,z,footRadius=0,colliders=null) {
  if (c.active === false) return -Infinity;
  const center=brushTop(c,x,z);
  if(c.stair)return Math.max(center,brushTop(c,x,z-.12),brushTop(c,x,z+.12));
  if(Number.isFinite(center)||footRadius<=0||!c.roundedFootprint)return center;
  // Inset one micron: subtracting a BSP bound can round just outside its
  // own AABB, which otherwise makes the exact top test return -Infinity.
  const inset=1e-6;
  const px=Math.max(c.x-c.hx+inset,Math.min(c.x+c.hx-inset,x));
  const pz=Math.max(c.z-c.hz+inset,Math.min(c.z+c.hz-inset,z));
  if(Math.hypot(px-x,pz-z)>footRadius)return -Infinity;
  const top=brushTop(c,px,pz);
  return brushSupportIsExposed(colliders,c,px,pz,top)?top:-Infinity;
}

// A descending cylinder can touch a real narrow tread with its toe/heel before
// the centre crosses that tread. Without this support it repeatedly collides
// sideways with the riser and gets pushed downhill without ever landing.
// Opt in ONLY authored stair treads, never crates, walls or floating guards.
export function stairLandingSupport(treads,x,z,maxFeet,radius=.45) {
  let highest=null;
  for(const c of treads){
    if(!c.stepSurface||c.h>maxFeet+.001||
      Math.abs(x-c.x)>c.hx+radius||Math.abs(z-c.z)>c.hz+radius)continue;
    if(c.planes?.some(([nx,ny,nz,d])=>Math.abs(ny)<1e-8&&
      nx*x+nz*z>d+radius*Math.hypot(nx,nz)-1e-5))continue;
    highest=Math.max(highest??-Infinity,c.h);
  }
  return highest;
}

// A uniformly enlarged map needs the same authored jump *height*, not the same
// launch speed.  With unchanged gravity, height is proportional to v^2.
export function jumpVelocityForHeightScale(baseVelocity, heightScale = 1) {
  const scale = Number.isFinite(heightScale) && heightScale > 0 ? heightScale : 1;
  return baseVelocity * Math.sqrt(scale);
}

// Classic step movement traces a short distance down after horizontal motion.
// Without this, every descending stair tread briefly turns into a fall: the
// player alternates between ground/air and the camera visibly judders.
export function shouldSnapDownToSupport(wasGrounded, verticalVelocity,
    previousFeetY, supportY, maxDrop) {
  if (!wasGrounded || verticalVelocity > 0 || !Number.isFinite(supportY)) return false;
  const drop = previousFeetY - supportY;
  return drop >= -1e-5 && drop <= Math.max(0, maxDrop || 0) + 1e-5;
}

export function preserveCameraAcrossGroundStep(offset, deltaY, limit = .5) {
  const next = offset - deltaY;
  return Math.max(-limit, Math.min(limit, next));
}

export function decayGroundViewOffset(offset, amount) {
  const step = Math.max(0, amount);
  if (offset > 0) return Math.max(0, offset - step);
  if (offset < 0) return Math.min(0, offset + step);
  return 0;
}

// Lowest point of a brush above a vertical cylinder, including its radius.
// Used only for upward motion: the tunnel roof must stop a jump from below.
export function brushBottom(c,x,z,radius=0) {
  if(Math.abs(x-c.x)>c.hx+radius||Math.abs(z-c.z)>c.hz+radius)return Infinity;
  if(!c.planes)return c.y0??0;
  let top=Infinity,bottom=-Infinity;
  for(const [nx,ny,nz,d] of c.planes) {
    const rem=d-nx*x-nz*z+radius*Math.hypot(nx,nz);
    if(Math.abs(ny)<1e-6){if(rem< -1e-5)return Infinity;}
    else if(ny>0)top=Math.min(top,rem/ny);
    else bottom=Math.max(bottom,rem/ny);
  }
  return top>=bottom-1e-5?bottom:Infinity;
}
