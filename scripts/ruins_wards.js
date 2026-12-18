// The same metre-space ellipsoids drive the gold leaf and combat queries.
// No navigation brushes, destructible HP or camera-dependent LOD decisions.
import * as T from 'three';
import { RUINS_WARDS } from './ruins_ward_layout.js';
import { wardLight } from './ruins_ward_light.js';

export function createWardBarrier(layout) {
  const obstacle = new T.Mesh();
  obstacle.name = 'ruins-ward-barrier';
  // This is a ray target only. Keep it out of the render and movement trees.
  const delta = new T.Vector3();
  function trace(from, direction, near, far, pad = 0) {
    let best = far, index = -1, back = false;
    const ox = from.x, oy = from.y, oz = from.z;
    const dx = direction.x, dy = direction.y, dz = direction.z;
    for (let i = 0; i < layout.length; ++i) {
      const {center:c, radii:r} = layout[i];
      const rx = r[0]+pad, ry = r[1]+pad, rz = r[2]+pad;
      const x = ox-c[0], y = oy-c[1], z = oz-c[2];
      // Cheap reject for parallel fire over the court and short grenade steps.
      if ((y > ry && (dy >= 0 || y+dy*best > ry)) || (y < -ry && (dy <= 0 || y+dy*best < -ry)) ||
          (x > rx && (dx >= 0 || x+dx*best > rx)) || (x < -rx && (dx <= 0 || x+dx*best < -rx)) ||
          (z > rz && (dz >= 0 || z+dz*best > rz)) || (z < -rz && (dz <= 0 || z+dz*best < -rz))) continue;
      const u=x/rx, v=y/ry, w=z/rz, a=dx/rx, b=dy/ry, d=dz/rz;
      const A=a*a+b*b+d*d, B=u*a+v*b+w*d, C=u*u+v*v+w*w-1;
      const disc=B*B-A*C;
      if (disc < 0 || !A) continue;
      // Starting inside must never allow a point-blank hit on the carving,
      // or fire out through the shield. A thrown grenade bounces on exit.
      const inside = C <= 0, root=Math.sqrt(disc);
      if (-B+root < A*near) continue;
      let t=Math.max(near,(-B-root)/A);
      if (pad && inside) {
        // If only the grenade's edge overlaps, allow it to move away.
        if (x*x/(r[0]*r[0])+y*y/(r[1]*r[1])+z*z/(r[2]*r[2])>1) {
          if (B>=0) continue;
        } else t=(-B+root)/A;
      }
      if (t > best) continue;
      best=t; index=i; back=inside && t>0;
    }
    if (index < 0) return null;
    const {id,center:c,radii:r}=layout[index];
    const point=from.clone().addScaledVector(direction,best);
    const normal=new T.Vector3((point.x-c[0])/(r[0]+pad)**2,
      (point.y-c[1])/(r[1]+pad)**2,(point.z-c[2])/(r[2]+pad)**2).normalize();
    if (pad && back) normal.negate();
    return {object:obstacle, wardId:id, wardIndex:index, point, normal, distance:best};
  }
  obstacle.raycast = ({ray,near,far},hits) => {
    const hit=trace(ray.origin,ray.direction,near,far);
    if (hit) hits.push(hit);
  };
  return {
    obstacle,
    blocks(from,to) {
      delta.subVectors(to,from);
      if (!delta.lengthSq()) delta.set(0,1e-8,0);
      return !!trace(from,delta,0,1);
    },
    sweep(from,to,radius) {
      const hit=trace(from,delta.subVectors(to,from),0,1,radius);
      if (!hit) return null;
      // The collision time is a fraction of this step. The ripple is on
      // the shield itself, not on the moving grenade's centre.
      hit.t=hit.distance;
      hit.point.addScaledVector(hit.normal,-radius);
      return hit;
    }
  };
}

export function templeWards(grounds,palace,ring) {
  const barrier=createWardBarrier(RUINS_WARDS);
  const light=wardLight(grounds,palace,RUINS_WARDS);
  let hits=0, last=null;
  function impact(hit,kind) {
    if (hit.object!==barrier.obstacle) return;
    hits++;
    last={id:hit.wardId,point:hit.point.toArray(),kind,time:light.time};
    light.pulse(hit.wardIndex,hit.point,kind==='blast'?1.55:1);
    ring(hit.point);
  }
  const ray=new T.Raycaster(), direction=new T.Vector3();
  function blast(p,radius,solids) {
    // Sound and light on the nearest exposed shield only. Actual damage
    // checks are independent for every target, including point-blank blasts.
    let best=null;
    for (const {center,radii} of RUINS_WARDS) {
      direction.fromArray(center).sub(p);
      const d=direction.length();
      if (d>radius+Math.max(...radii)) continue;
      const reach=d/Math.hypot(direction.x/radii[0],direction.y/radii[1],direction.z/radii[2]);
      const distance=Math.max(0,d-(reach||0));
      if (distance>radius || (best && best.distance<=distance)) continue;
      ray.set(p,d?direction.divideScalar(d):direction.set(0,1,0));
      ray.far=distance+.001;
      const hit=ray.intersectObject(barrier.obstacle,false)[0];
      if (!hit) continue;
      ray.far=Math.max(0,hit.distance-.002);
      if (!ray.intersectObjects(solids,false).length) best=hit;
    }
    if(best)impact(best,'blast');
  }
  return {...barrier,impact,blast,update:light.update,
    reset(){hits=0;last=null;light.reset();},
    stats:()=>({count:RUINS_WARDS.length,hits,last,active:light.active})
  };
}
