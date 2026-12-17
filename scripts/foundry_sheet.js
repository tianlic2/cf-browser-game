// Original geometry for NEW rectangular skins. Local XY, front +Z, centred
// on the nominal face. Recesses go inward. No material or collider. Optional thickness closes the sheet.
function requirePositive(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(name);
}

// Normalised horizontal positions, metric inset. Equal end margins allow
// successive sheets to meet on an unbroken fastening strip.
export function ribProfile(count, depth, margin = 0.04) {
  if (!Number.isInteger(count) || count < 1 || count > 256) throw new RangeError('count');
  requirePositive(depth, 'depth');
  if (!Number.isFinite(margin) || margin < 0 || margin >= 0.5) throw new RangeError('margin');
  const path = [[0, 0]];
  for (let i = 0; i < count; i++) {
    const x = f => margin + (i + f) * (1 - 2 * margin) / count;
    path.push([x(.12), 0], [x(.28), depth], [x(.72), depth], [x(.88), 0]);
  }
  path.push([1, 0]);
  return path;
}

export function formedSheet(THREE, {width, height, profile, rail, ramp,
                                     uvRect = [0,0,1,1], lightRect = null, thickness = null}) {
  for (const [k,v] of Object.entries({width,height,rail,ramp})) requirePositive(v,k);
  if (2 * (rail + ramp) >= height) throw new RangeError('rails overlap');
  if (!Array.isArray(profile) || profile.length < 2) throw new TypeError('profile');
  let last = -1;
  for (const pair of profile) {
    if (!Array.isArray(pair) || pair.length !== 2) throw new TypeError('profile point');
    const [u,d] = pair;
    if (!Number.isFinite(u) || u <= last || u < 0 || u > 1 ||
        !Number.isFinite(d) || d < 0) throw new RangeError('profile order or inset');
    last = u;
  }
  const end = profile[profile.length-1];
  if (profile[0][0] !== 0 || profile[0][1] !== 0 || end[0] !== 1 || end[1] !== 0)
    throw new RangeError('profile must start at [0,0] and end at [1,0]');
  const validateRect = rect => Array.isArray(rect) && rect.length === 4 &&
      rect.every(Number.isFinite) && rect[0] !== rect[2] && rect[1] !== rect[3];
  if (!validateRect(uvRect)) throw new RangeError('uvRect');
  if (lightRect !== null && (!validateRect(lightRect) || lightRect.some(v => v < 0 || v > 1)))
    throw new RangeError('lightRect');
  // Each column reaches full depth at a height proportional to its inset.
  // The lower and upper ramps stay planar even with unequal groove widths.
  const depth = profile.reduce((m,p)=>Math.max(m,p[1]),0);
  if (thickness !== null) {
    if (!Number.isFinite(thickness) || Math.fround(thickness) <= Math.fround(depth))
      throw new RangeError('thickness must exceed maximum recess');
    if (lightRect !== null)
      throw new RangeError('unwrap closed sheets before assigning a lightmap');
  }
  const pos=[], uv=[], uv1=[];
  function project(buf, rect, u, v) {
    buf.push(rect[0]+u*(rect[2]-rect[0]), rect[1]+v*(rect[3]-rect[1]));
  }
  function write([u, y, d]) {
    pos.push((u-.5)*width, y-height*.5, -d);
    project(uv, uvRect, u, y/height);
    if (lightRect) project(uv1,lightRect,u,y/height);
  }
  const col = ([u,d]) => {
    const inset = depth > 0 ? ramp * d/depth : 0;
    return [[u,0,0],[u,rail,0],[u,rail+inset,d],
            [u,height-rail-inset,d],[u,height-rail,0],[u,height,0]];
  };
  let a=col(profile[0]);
  for (let i=1;i<profile.length;i++) {
    const b=col(profile[i]);
    for (let j=0;j<5;j++) {
      // A triangular end replaces a quad where one side closes to a point.
      if (b[j+1][1] > b[j][1]) {write(a[j]);write(b[j]);write(b[j+1]);}
      if (a[j+1][1] > a[j][1]) {write(a[j]);write(b[j+1]);write(a[j+1]);}
    }
    a=b;
  }
  if (thickness !== null) {
    // Preserve every break in the CCW front boundary. The reverse fan on
    // the back consequently shares all geometric edges with the side walls.
    const loop = [
      ...profile.map(([u])=>[u,0]),
      [1,rail], [1,height-rail],
      ...profile.slice().reverse().map(([u])=>[u,height]),
      [0,height-rail], [0,rail]
    ];
    const point = ([u,y],z)=>[(u-.5)*width,y-height*.5,z];
    const sx=(uvRect[2]-uvRect[0])/width, sy=(uvRect[3]-uvRect[1])/height;
    let run=0;
    for (let i=0;i<loop.length;i++) {
      const start=loop[i], stop=loop[(i+1)%loop.length];
      const a=point(start,0), b=point(stop,0);
      const c=point(start,-thickness), d=point(stop,-thickness);
      pos.push(...b,...a,...c, ...b,...c,...d);
      const next=run+Math.hypot(b[0]-a[0],b[1]-a[1]);
      const u0=uvRect[0]+run*sx, u1=uvRect[0]+next*sx;
      const v0=uvRect[1], v1=v0+thickness*sy;
      uv.push(u1,v0,u0,v0,u0,v1, u1,v0,u0,v1,u1,v1);
      run=next;
      pos.push(...d,...c,0,0,-thickness);
      for (const [u,y] of [stop,start,[.5,height*.5]]) project(uv,uvRect,1-u,y/height);
    }
  }
  const g = new THREE.BufferGeometry();
  const attribute = (array, n) => new THREE.Float32BufferAttribute(array, n);
  g.setAttribute('position', attribute(pos,3));
  g.setAttribute('uv', attribute(uv,2));
  if (lightRect) g.setAttribute('uv1', attribute(uv1,2));
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
