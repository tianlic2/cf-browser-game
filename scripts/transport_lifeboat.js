import * as THREE from 'three';

// Port rail at x=0. Davits are bolted to the walk, the tackle turns about the
// line through the two upper suspension pins. All coordinates are in metres.
const keelX = -1.65, trunnionY = 4.18;
const up = new THREE.Vector3(0, 1, 0);
const orange = 0xe2571e, enamel = 0xe5dbbc, redLead = 0x963a1c;
const gasket = 0x282b2b, steel = 0x64676a, pin = 0xb6b3a2, rust = 0x765038;
const V = (x,y,z) => new THREE.Vector3(x,y,z);

// Bake the fittings down to one indexed buffer per finish and rigid body.
// Oblique projection keeps paint streaks continuous over rivets and fillets.
function batch() {
  const positions=[], normals=[], colors=[], uv=[], indices=[];
  function add(g, tint) {
    const index=positions.length/3, c=new THREE.Color(tint);
    const p=g.attributes.position, n=g.attributes.normal;
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      positions.push(x,y,z);
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      colors.push(c.r,c.g,c.b);
      uv.push(.61*x+.77*z,.73*y+.13*x-.037*z);
    }
    if(g.index) for (const j of g.index.array)indices.push(index+j);
    else for(let i=0;i<p.count;i++)indices.push(index+i);
  }
  function box(x,y,z,w,h,d,tint) {
    add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),tint);
  }
  function rod(a,b,r,tint,sides=10) {
    const direction=b.clone().sub(a), centre=a.clone().lerp(b,.5);
    const g=new THREE.CylinderGeometry(r,r,direction.length(),sides,1,false);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,direction.normalize()));
    add(g.translate(centre.x,centre.y,centre.z),tint);
  }
  function hose(points,r,tint,steps=12,closed=false) {
    const curve=new THREE.CatmullRomCurve3(points,closed);
    add(new THREE.TubeGeometry(curve,steps,r,6,closed),tint);
  }
  function plate(coords,z,d,tint,bevel=.012) {
    const profile=new THREE.Shape(coords.map(([x,y])=>new THREE.Vector2(x,y)));
    const geo=new THREE.ExtrudeGeometry(profile,{depth:d,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
    add(geo.translate(0,0,z-d*.5),tint);
  }
  function finish(parent,name,finish,grain) {
    const g=new THREE.BufferGeometry();
    for(const [key,values,dim] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uv,2]])
      g.setAttribute(key,new THREE.Float32BufferAttribute(values,dim));
    g.setIndex(indices);
    g.computeBoundingSphere();
    const material=new THREE.MeshStandardMaterial({vertexColors:true,map:grain,...finish});
    material.name=name;
    const mesh=new THREE.Mesh(g,material);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
  }
  return {add,box,rod,hose,plate,finish};
}

// One small shared, mipmapped paint grain. Scattered oxidised pinholes have
// short rain runs, so they read as wear on the paint even at arm's length.
function saltFilm() {
  let seed=417;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const n=256,data=new Uint8Array(n*n*4);
  for(let i=0;i<data.length;i+=4) {
    const v=232+rand()*23;
    data[i]=data[i+1]=data[i+2]=v;
    data[i+3]=255;
  }
  for(let i=0;i<205;i++) {
    const x=Math.floor(rand()*n),y=Math.floor(rand()*n),run=1+Math.floor(22*rand()**4);
    for(let j=0;j<run;j++){
      const p=((y-j+n)%n*n+x)*4;
      const k=j===0?.46:.22*(1-j/run);
      data[p]*=1-k;data[p+1]*=1-1.36*k;data[p+2]*=1-1.58*k;
    }
  }
  const tex=new THREE.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.LinearFilter;
  tex.name='lifeboat-salt-film';
  tex.needsUpdate=true;
  return tex;
}

// A series of level waterlines, with elliptical fore and aft caps and a
// straight parallel body. Duplicating the perimeter at paint breaks keeps
// the cream boot stripe sharp. A rounded rectangular wheelhouse uses the
// same loft with a shorter corner radius.
function loft(surface, rows, tint, corner=Infinity, steps=12) {
  const vertices=[],indices=[];
  const count=4*(steps+1);
  for(let i=0;i<rows.length;i++){
    const [y,w,z0,z1,rx=w]=rows[i], rz=Math.min(corner,(z1-z0)*.5);
    for(let q=0;q<4;q++){
      const x=(q===0||q===3?1:-1)*(w-rx), z=q<2?z1-rz:z0+rz;
      for(let j=0;j<=steps;j++){
        const a=(q+j/steps)*Math.PI*.5;
        vertices.push(keelX+x+rx*Math.cos(a),y,z+rz*Math.sin(a));
      }
    }
    if(i>0) for(let j=0;j<count;j++){
      const a=(i-1)*count+j, b=(i-1)*count+(j+1)%count;
      indices.push(a,a+count,b,b,a+count,b+count);
    }
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  surface.add(geom,tint);
}

function rescueHull(paint,hardware,glass){
  const C=keelX;
  // Offset between straight tangencies is 5.5 m, so both ends take a
  // rounded profile even below the chine and above the shoulder.
  const lower=[[1.25,.42,2.96],[1.28,.62,3.18],[1.37,.825,3.42],
    [1.54,1.045,3.64],[1.75,1.207,3.84],[1.95,1.286,3.99]];
  const upper=[lower.at(-1),[2.12,1.315,4.07],[2.27,1.325,4.1],[2.46,1.318,4.09],
    [2.64,1.275,4.045],[2.81,1.196,3.97],[2.97,1.074,3.84],
    [3.10,.897,3.66],[3.2,.684,3.431],[3.255,.46,3.21],[3.28,.29,3.04]];
  function shell(rows,color) {
    // Each arc meets the straight shell at z=±2.75. Keep these tangencies
    // fixed as the waterline length changes.
    const positions=[],indices=[],length=42;
    for(let i=0;i<rows.length;i++){
      const [y,w,l]=rows[i];
      for(const end of [1,-1])for(let j=0;j<=20;j++) {
        const a=Math.PI*j/20;
        positions.push(C+end*w*Math.cos(a),y,end*(2.75+(l-2.75)*Math.sin(a)));
      }
      if(i)for(let j=0;j<length;j++){
        const a=(i-1)*length+j,b=(i-1)*length+(j+1)%length;
        indices.push(a,a+length,b,b,a+length,b+length);
      }
    }
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    paint.add(geom,color);
  }
  shell([[1.25,.002,2.752],...lower],0xe5cba2);
  shell([...upper,[3.28,.002,2.752]],orange);
  shell([[2.244,1.321,4.098],[2.255,1.357,4.126],[2.333,1.357,4.126],[2.346,1.324,4.101]],gasket);
  shell([[2.257,1.358,4.128],[2.269,1.372,4.14],[2.31,1.372,4.14],[2.323,1.358,4.128]],0xee6322);
  hardware.box(C,1.243,0,.18,.035,5.79,0x847364);

  function flank(y,z,s){
    const k=upper.findIndex(row=>row[0]>=y);
    const [base,w,l]=upper[Math.max(0,k-1)],top=upper[k];
    const t=k===0?0:(y-base)/(top[0]-base);
    const h=Math.max(0,Math.abs(z)-2.75)/(l+t*(top[2]-l)-2.75);
    return C+s*(w+t*(top[1]-w))*Math.sqrt(Math.max(0,1-h*h));
  }
  for(const s of [-1,1]){
    const side=(y,z,off=.02)=>V(flank(y,z,s)+s*off,y,z);
    // Recesses and toggle handles follow the convex sidewall.
    for(const [z,d] of [[.72,.683],[-2.16,.37]]){
      const line=[[2.35,-d+.05],[2.37,-d],[2.64,-d],[2.88,-d],
        [2.94,-d+.052],[2.94,0],[2.94,d-.052],[2.88,d],[2.64,d],[2.37,d],[2.35,d-.05],[2.35,0]];
      hardware.hose(line.map(([y,t])=>side(y,z+t,.012)),.021,gasket,48,true);
      paint.hose(line.map(([y,t])=>side(y,z+t,.03)),.012,0xf77c32,48,true);
      for(const y of [2.45,2.79]){
        hardware.rod(side(y,z+d-.06,.036),side(y,z+d+.08,.036),.026,steel);
        hardware.rod(side(y,z-d-.06,.04),side(y,z-d+.08,.04),.021,pin);
      }
      hardware.hose([side(2.64,z-d+.12),side(2.64,z-d+.16,.09),
        side(2.64,z-d+.27,.09),side(2.64,z-d+.31)],.013,pin,9);
    }
    for(const z of [-2.84,-1.52,-.29,1.735,2.84])
      hardware.hose(upper.slice(1,10).map(([y])=>side(y,z,.003)),.008,redLead,12);
    // Ropes are tied into the hull below the rubbing strake.
    const eyes=[-3.76,-2.93,-1.88,-.68,.58,1.84,2.95,3.76];
    for(const [i,z] of eyes.entries()){
      const eye=side(2.006,z,.055);
      hardware.rod(side(2.006,z,-.047),eye,.068,rust,12);
      hardware.rod(eye,side(2.006,z,.082),.046,pin);
      if(i===0)continue;
      const prev=eyes[i-1],span=z-prev;
      hardware.hose([side(2.006,prev,.08),side(2.006-span*.147,prev+.205*span,.072),
        side(2.006-span*.201,prev+.5*span,.066),side(2.006-span*.147,prev+.795*span,.072),
        side(2.006,z,.08)],.021,0xdcc38f,12);
    }
    hardware.hose([V(C+s*.54,3.21,-2.72),V(C+s*.54,3.38,-2.63),V(C+s*.54,3.38,-1.81),
      V(C+s*.54,3.38,-1.03),V(C+s*.54,3.19,-.94)],.017,pin,16);
    hardware.rod(V(C+s*.54,3.19,-1.81),V(C+s*.54,3.38,-1.81),.015,pin);
  }

  // Wheelhouse widens toward the sill. Window panels, seals and their
  // aluminium frames share the same inclined mounting plane.
  loft(paint,[[3.08,.80,-.71,2.68,.14],[3.25,.788,-.705,2.67,.148],
    [3.654,.61,-.527,2.492,.148],[3.713,.56,-.477,2.442,.148],
    [3.737,.50,-.417,2.382,.145],[3.737,.01,.89,1.07,.009]],orange,.15,5);
  for(const s of [-1,1]){
    for(const [scale,offset,height,color] of [[1.0,.004,.3,pin],[.951,.01,.272,gasket],[.924,.019,.239,0x1a323b]]){
      const target=scale===.924?glass:hardware;
      for(const z of [-.018,.975,1.97]) {
        const g=new THREE.BoxGeometry(.016,height,.858*scale);
        g.rotateZ(s*.415);
        target.add(g.translate(C+s*(.697+offset),3.454,z),color);
      }
      for(const x of [-.264,.264]){
        const g=new THREE.BoxGeometry(.486*scale,height,.016);
        g.rotateX(-s*.415);
        target.add(g.translate(C+x,3.454,.9825+s*(1.597+offset)),color);
      }
    }
    hardware.hose([V(C+s*.42,3.72,.01),V(C+s*.42,3.835,.074),V(C+s*.42,3.835,.931),
      V(C+s*.42,3.835,1.885),V(C+s*.42,3.72,1.949)],.016,pin,16);
  }
}

function davit(stand,rig,z) {
  const p=(x,y,d=0)=>V(x,y,z+d);
  const axis=(x,y,d,w,r,color,n=12)=>stand.rod(p(x,y,d-w*.5),p(x,y,d+w*.5),r,color,n);
  // Deep flanged foot and tapered web, welded into a box girder with
  // reinforced cheek plates either side of each pin.
  stand.box(.45,.047,z,.65,.094,.65,steel);
  stand.box(.45,.096,z,.614,.056,.622,enamel);
  stand.plate([[.177,.12],[.718,.12],[.684,.91],[.244,.91]],z,.468,enamel);
  stand.box(.46,.909,z,.522,.06,.519,0xc7c0aa);
  stand.plate([[.263,.92],[.68,.92],[.501,3.06],[.29,3.91],
    [-.216,4.524],[-1.562,4.81],[-1.742,4.73],[-1.742,4.517],
    [-.43,4.14],[-.112,3.708],[.078,3.014]],z,.314,enamel,.022);
  stand.plate([[.351,.98],[.521,.98],[.411,2.614],[.235,2.903]],z,.36,0xd5c8aa);
  stand.plate([[-.538,4.164],[-.18,4.052],[.063,4.359],[-.204,4.524]],z,.38,enamel);
  for(const side of [-1,1]){
    for(const x of [.19,.71])
      stand.rod(p(x,.108,side*.257),p(x,.166,side*.257),.033,rust,6);
    stand.plate([[.21,.142],[.386,.142],[.386,.646]],z+side*.239,.031,0xd2c8ae,.004);
    stand.plate([[.73,.142],[.569,.142],[.57,.591]],z+side*.239,.032,0xd2c8ae,.004);
    for(const [x,y,r] of [[.50,1.21,.068],[.32,2.884,.093],[-.216,4.298,.099],[-1.595,4.659,.112]]){
      axis(x,y,.195*side,.094,r,0xb6a88d);
      axis(x,y,.245*side,.014,r*.765,rust);
      axis(x,y,.264*side,.029,r*.524,steel,6);
    }
    for(const [x,y] of [[.343,1.02],[.563,1.023],[.281,2.628],[.146,3.643],[-.221,4.434],[-1.43,4.663]])
      axis(x,y,.186*side,.022,.023,rust,6);
  }
  // Cylinder outboard clevises point into the davit. A nickel piston
  // emerges from the sleeve and engages the underside of the arm.
  const a=p(.789,1.08), b=p(.085,3.90);
  const along=t=>a.clone().lerp(b,t);
  stand.rod(a,b,.058,0xbec9cb,16);
  stand.rod(along(.09),along(.53),.099,0xc5bea9,16);
  for(const t of [.099,.52])stand.rod(along(t-.021),along(t+.021),.116,enamel,16);
  stand.rod(along(.546),along(.56),.084,gasket);
  for(const v of [a,b]){
    axis(v.x,v.y,0,.35,.128,0xb8ad95);
    axis(v.x,v.y,0,.404,.069,rust);
    axis(v.x,v.y,0,.438,.043,pin,6);
  }
  stand.box(.799,.784,z,.244,.443,.426,0xaaa692);
  stand.box(.926,.784,z,.052,.414,.395,enamel);
  stand.box(.963,.819,z+.104,.037,.14,.044,steel);
  for(const d of [-.096,.024])
    stand.hose([p(.841,.559,d),p(.849,.41,d),p(.791,.28,d),p(.804,.012,d)],.018,gasket,8);
  // Paired sheaves, lifting block and shackle above each suspension pivot.
  const X=keelX;
  axis(X,4.644,0,.313,.164,steel,16);
  for(const s of [-1,1]){
    stand.rod(p(X+.087*s,4.593),p(X+.087*s,4.234),.016,gasket);
    stand.plate([[X-.083,4.108],[X+.083,4.108],[X+.104,4.307],
      [X+.064,4.36],[X-.064,4.36],[X-.105,4.307]],z+s*.081,.021,steel,.007);
    stand.hose([p(X-.052,4.592,s*.211),p(-.896,4.831,s*.211),
      p(-.163,4.69,s*.211),p(.218,4.257,s*.211),p(.34,3.771,s*.211)],.014,0x9b937e,14);
  }
  axis(X,trunnionY,0,.251,.048,pin,8);
  // The moving portion starts at the pins. Both short slings straddle the
  // crown, landing on matching deep-orange reinforcing plates.
  for(const s of [-1,1]){
    rig.rod(p(X,trunnionY),p(X+s*.38,3.055),.018,gasket);
    rig.box(X+s*.38,3.138,z,.121,.092,.234,redLead);
    rig.rod(p(X+s*.38,3.147,-.11),p(X+s*.38,3.147,.11),.048,steel);
    rig.rod(p(X+s*.38,3.147,-.129),p(X+s*.38,3.147,.129),.031,pin);
  }
}

export function createLifeboat() {
  const group=new THREE.Group(), sling=new THREE.Group();
  group.name='transport-lifeboat';
  sling.name='transport-lifeboat-suspension';
  group.add(sling);
  const davits=batch(),paint=batch(),rig=batch(),glass=batch(),grain=saltFilm();
  rescueHull(paint,rig,glass);
  for (const z of [-3.25,3.25])davit(davits,rig,z);
  davits.finish(group,'transport-davits',{roughness:.51,metalness:.29,envMapIntensity:.58},grain);
  paint.finish(sling,'transport-lifeboat-gelcoat',{roughness:.31,metalness:.065,envMapIntensity:.65},grain);
  rig.finish(sling,'transport-lifeboat-trim',{roughness:.48,metalness:.34,envMapIntensity:.6},grain);
  glass.finish(sling,'transport-lifeboat-glazing',{roughness:.13,metalness:.41,envMapIntensity:.93},null);
  sling.position.set(keelX,trunnionY,0);
  for(const mesh of sling.children)mesh.position.set(-keelX,-trunnionY,0);
  function update(t) {
    sling.rotation.z=.011*Math.sin(1.34*t+.3)+.004*Math.sin(.72*t+1.94);
  }
  return {group,update};
}
