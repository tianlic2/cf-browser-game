import { compartments, luminaires } from './transport_compartment_layout.js';

// A cosine gather estimates diffuse incident radiance on the actual floor.
// Importance-sampling the nearest opening resolves a moving body seen through
// it, even for receivers several metres into the room. Both sets of rays use
// the same mixture PDF, so the opening never counts as an extra light source.
const COSINE_RAYS = 28, PORTAL_RAYS = 12, RAYS = COSINE_RAYS + PORTAL_RAYS;
const GOLDEN = 2.399963229728653, REACH = 60;
const SUN = [1, .823, .651], SKY = [.83, .94, 1.08], LAMP = [1, .82, .56];
const EMITTER_TINTS = [SUN, SKY, LAMP, SKY];
const BODY_SEGMENTS = [
  ['Pelvis','Neck',.202], ['Head','Head_end',.122],
  ['L_Thigh','L_Calf',.10], ['R_Thigh','R_Calf',.10],
  ['L_Calf','L_Foot',.074], ['R_Calf','R_Foot',.074],
  ['L_Foot','L_Toe0',.074], ['R_Foot','R_Toe0',.074],
  ['L_UpperArm','L_Forearm',.075], ['R_UpperArm','R_Forearm',.075],
  ['L_Forearm','L_Hand',.061], ['R_Forearm','R_Hand',.061],
];
const C = 3; // XZ cell size in metres, in a grid covering the entire ship.
const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
const fract = a => a - Math.floor(a);
const rgbLinear = Array.from({length:256}, (_,i) =>
  i <= 10 ? i/3294.6 : ((i/255+.055)/1.055)**2.4);
const fallbackCloth = [.055,.079,.086], fallbackSkin = [.39,.226,.157];

function sampleMap(texture) {
  if (!texture?.image || typeof document === 'undefined') return null;
  // Diffuse radiance contains very little texture detail. Keep a small colour
  // mip for the actual UV hit and alpha coverage for the original ship fence.
  const side=32, canvas=document.createElement('canvas');
  canvas.width=canvas.height=side;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if (texture.flipY) { ctx.translate(0,side);ctx.scale(1,-1); }
  ctx.drawImage(texture.image,0,0,side,side);
  const rgba=ctx.getImageData(0,0,side,side).data, mean=[0,0,0];
  let weight=0;
  for(let i=0;i<rgba.length;i+=4){
    const a=rgba[i+3]/255;
    for(let c=0;c<3;c++)mean[c]+=a*rgbLinear[rgba[i+c]];
    weight+=a;
  }
  for(let c=0;c<3;c++)mean[c]/=Math.max(weight,1);
  if(texture.matrixAutoUpdate)texture.updateMatrix();
  return {side,rgba,mean,matrix:texture.matrix?.elements};
}

function pixelAt(tri,u,v) {
  const map=tri.map;
  const s=tri.uv[0]+u*tri.uv[2]+v*tri.uv[4], t=tri.uv[1]+u*tri.uv[3]+v*tri.uv[5];
  const m=map.matrix;
  const x=m?s*m[0]+t*m[3]+m[6]:s, y=m?s*m[1]+t*m[4]+m[7]:t;
  return 4*(Math.floor(fract(x)*map.side)+Math.floor(fract(y)*map.side)*map.side);
}

// Ship geometry never moves. Cache its world-space edges, not its lighting.
// A 2D grid covers all 22k BSP faces; a slanted or elevated ray still tests
// the actual 3D triangle and its cutout alpha before accepting the first hit.
function* sceneGrid(proxies, getMap) {
  proxies.updateWorldMatrix(true,true);
  const triangles=[];
  let batched=0;
  let loX=Infinity,loZ=Infinity,hiX=-Infinity,hiZ=-Infinity;
  for(const mesh of proxies.children) {
    if(mesh.name.includes('glass/') || mesh.material.transparent)continue;
    const pos=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv;
    const indices=mesh.geometry.index,coating=mesh.geometry.attributes.shipCoating;
    const m=mesh.matrixWorld.elements,material=mesh.material;
    const map=getMap(material.map), fallback=[material.color.r,material.color.g,material.color.b];
    // Untextured inputs (including procedural surfaces) use their linear base colour.
    const count=indices?indices.count:pos.count;
    const wall=/texture_(93|94)$/.test(mesh.name);
    const v=new Float64Array(15);
    for(let i=0;i<count;i+=3) {
      if(++batched===192){batched=0;yield;}
      for(let j=0;j<3;j++){
        const n=indices?indices.getX(i+j):i+j, a=pos.getX(n),b=pos.getY(n),c=pos.getZ(n);
        v[j*5]=m[0]*a+m[4]*b+m[8]*c+m[12];
        v[j*5+1]=m[1]*a+m[5]*b+m[9]*c+m[13];
        v[j*5+2]=m[2]*a+m[6]*b+m[10]*c+m[14];
        v[j*5+3]=uv?uv.getX(n):0;v[j*5+4]=uv?uv.getY(n):0;
      }
      const ax=v[0],ay=v[1],az=v[2],bx=v[5]-ax,by=v[6]-ay,bz=v[7]-az;
      const cx=v[10]-ax,cy=v[11]-ay,cz=v[12]-az;
      const nx=by*cz-bz*cy,ny=bz*cx-bx*cz,nz=bx*cy-by*cx,len=Math.hypot(nx,ny,nz);
      if(len<1e-8)continue;
      const x0=Math.min(ax,v[5],v[10]),x1=Math.max(ax,v[5],v[10]);
      const z0=Math.min(az,v[7],v[12]),z1=Math.max(az,v[7],v[12]);
      loX=Math.min(loX,x0);loZ=Math.min(loZ,z0);hiX=Math.max(hiX,x1);hiZ=Math.max(hiZ,z1);
      const first=indices?indices.getX(i):i;
      const tint=coating?[coating.getX(first)*255/64,coating.getY(first)*255/64,coating.getZ(first)*255/64]:fallback;
      triangles.push({ax,ay,az,bx,by,bz,cx,cy,cz,nx:nx/len,ny:ny/len,nz:nz/len,x0,x1,z0,z1,
        uv:[v[3],v[4],v[8]-v[3],v[9]-v[4],v[13]-v[3],v[14]-v[4]], tint,map,wall,
        alpha:material.alphaTest*255, stamp:0});
    }
  }
  if(!triangles.length)throw new Error('No transport geometry for indirect rays');
  loX=Math.floor(loX/C)*C-.01;loZ=Math.floor(loZ/C)*C-.01;
  const cols=Math.ceil((hiX-loX+.01)/C), rows=Math.ceil((hiZ-loZ+.01)/C);
  const cells=Array.from({length:rows*cols},()=>[]);
  for(const tri of triangles){
    if(++batched===384){batched=0;yield;}
    for(let z=Math.floor((tri.z0-loZ)/C);z<=Math.floor((tri.z1-loZ)/C);z++){
      for(let x=Math.floor((tri.x0-loX)/C);x<=Math.floor((tri.x1-loX)/C);x++)cells[z*cols+x].push(tri);
    }
  }
  let serial=0;
  const result={tri:null,t:0,u:0,v:0};
  function trace(ox,oy,oz,dx,dy,dz,limit) {
    result.tri=null;result.t=limit;
    const ix=1/(Math.abs(dx)>1e-12?dx:1e-12),iz=1/(Math.abs(dz)>1e-12?dz:1e-12);
    const xa=(loX-ox)*ix, xb=(loX+cols*C-ox)*ix,za=(loZ-oz)*iz,zb=(loZ+rows*C-oz)*iz;
    let start=Math.max(0,Math.min(xa,xb),Math.min(za,zb));
    const stop=Math.min(limit,Math.max(xa,xb),Math.max(za,zb));
    if(start>=stop)return result;
    let x=clamp(Math.floor((ox+(start+1e-6)*dx-loX)/C),0,cols-1);
    let z=clamp(Math.floor((oz+(start+1e-6)*dz-loZ)/C),0,rows-1);
    const sx=dx<0?-1:1,sz=dz<0?-1:1;
    let tx=(loX+C*(x+(sx>0?1:0))-ox)*ix, tz=(loZ+C*(z+(sz>0?1:0))-oz)*iz;
    const stepX=C*Math.abs(ix),stepZ=C*Math.abs(iz);
    if(++serial>2e9){for(const t of triangles)t.stamp=0;serial=1;}
    while(start<=stop && start<result.t){
      for(const t of cells[x+cols*z]){
        if(t.stamp===serial)continue;
        t.stamp=serial;
        const px=dy*t.cz-dz*t.cy,py=dz*t.cx-dx*t.cz,pz=dx*t.cy-dy*t.cx;
        const det=t.bx*px+t.by*py+t.bz*pz;
        if(Math.abs(det)<1e-8)continue;
        const ax=ox-t.ax,ay=oy-t.ay,az=oz-t.az;
        const u=(ax*px+ay*py+az*pz)/det;
        if(u<0||u>1)continue;
        const qx=ay*t.bz-az*t.by,qy=az*t.bx-ax*t.bz,qz=ax*t.by-ay*t.bx;
        const v=(dx*qx+dy*qy+dz*qz)/det;
        if(v<0||u+v>1)continue;
        const distance=(t.cx*qx+t.cy*qy+t.cz*qz)/det;
        if(distance<=.012||distance>=result.t)continue;
        if(t.alpha>0 && t.map && t.map.rgba[pixelAt(t,u,v)+3]<t.alpha)continue;
        result.t=distance;result.tri=t;result.u=u;result.v=v;
      }
      if(tx<tz){start=tx;tx+=stepX;x+=sx;if(x<0||x>=cols)break;}
      else{start=tz;tz+=stepZ;z+=sz;if(z<0||z>=rows)break;}
    }
    return result;
  }
  return {trace,triangles:triangles.length};
}

function nearestOpening(x,z) {
  const room=compartments[z>0?0:1];
  const local=x*room.facing;
  const selected=Math.abs(local-room.doors[0][0])<Math.abs(local-room.doors[1][0])?0:1;
  return [room.facing*room.doors[selected][0],room.wall,room.doors[selected][1],room];
}

function segment(ax,ay,az,bx,by,bz,r,albedo) {
  const x=bx-ax,y=by-ay,z=bz-az;
  return {ax,ay,az,x,y,z,length2:x*x+y*y+z*z,r,albedo};
}

function sphereHit(x,y,z,r,dx,dy,dz) {
  const c=x*x+y*y+z*z-r*r;
  if(c<0)return .001;
  const k=x*dx+y*dy+z*dz, disc=k*k-c;
  return k>=0||disc<0?Infinity:-k-Math.sqrt(disc);
}

// Both end caps and the finite cylinder participate. A closest-lines test
// alone gives the wrong ordering when an arm lies just in front of a jamb.
function capsuleHit(s,ox,oy,oz,dx,dy,dz){
  const x=ox-s.ax,y=oy-s.ay,z=oz-s.az;
  const dot=s.x*dx+s.y*dy+s.z*dz, pDot=s.x*x+s.y*y+s.z*z;
  const along=x*dx+y*dy+z*dz, a=s.length2-dot*dot;
  const b=s.length2*along-pDot*dot;
  const c=s.length2*(x*x+y*y+z*z-s.r*s.r)-pDot*pDot;
  if(pDot>=0 && pDot<=s.length2 && c<0 && s.length2>1e-7)return .001;
  const disc=b*b-a*c;
  if(a>1e-8 && disc>=0){
    const t=(-b-Math.sqrt(disc))/a, y=pDot+t*dot;
    if(t>=0 && y>0 && y<s.length2)return t;
  }
  return Math.min(sphereHit(x,y,z,s.r,dx,dy,dz),sphereHit(x-s.x,y-s.y,z-s.z,s.r,dx,dy,dz));
}

function finishActor(segments, head, trace, sun, cache, key){
  let lx=Infinity,ly=Infinity,lz=Infinity,hx=-Infinity,hy=-Infinity,hz=-Infinity;
  for(const s of segments){
    lx=Math.min(lx,s.ax-s.r,s.ax+s.x-s.r);hx=Math.max(hx,s.ax+s.r,s.ax+s.x+s.r);
    ly=Math.min(ly,s.ay-s.r,s.ay+s.y-s.r);hy=Math.max(hy,s.ay+s.r,s.ay+s.y+s.r);
    lz=Math.min(lz,s.az-s.r,s.az+s.z-s.r);hz=Math.max(hz,s.az+s.r,s.az+s.z+s.r);
  }
  const x=(lx+hx)*.5,y=(ly+hy)*.5,z=(lz+hz)*.5;
  // Sample the lighting of the moving reflector at torso and head heights.
  // Receiver paths shade each actual capsule hit with its own surface normal.
  const r=.5*Math.hypot(hx-lx,hy-ly,hz-lz);
  // More than one aperture can see an actor. Reuse the light-source rays
  // across apertures and across ticks while its sampled positions are still.
  const old=cache.get(key);
  if(old && Math.abs(old.x-x)<.023 && Math.abs(old.y-y)<.023 &&
      Math.abs(old.z-z)<.023 && Math.abs(old.head-head)<.023)
    return {x,y,z,r,segments,lights:old.lights};
  const lights=[y,head].map(elevation=>{
    const light={sun:trace(x,elevation,z,...sun,100).tri?0:5.05,
      sky:trace(x,elevation,z,0,1,0,REACH).tri ? .08 : .92,lamp:0,door:0};
    const [px,pz,half,room]=nearestOpening(x,z);
    if((z-pz)*room.facing<-.08)return light;
    const localX=room.facing*x,depth=(z-pz)*room.facing;
    let best=Infinity,near;
    for(const l of luminaires){
      const d=(l[0]-localX)**2+(l[1]-depth)**2;
      if(d<best){best=d;near=l;}
    }
    const intensity=(tx,ty,tz,scale)=>{
      const dx=tx-x,dy=ty-elevation,dz=tz-z,d=Math.hypot(dx,dy,dz);
      if(d<.05 || trace(x,elevation,z,dx/d,dy/d,dz/d,d-.035).tri)return 0;
      return scale/(.55+d*d);
    };
    light.lamp=intensity(room.facing*near[0],room.height-.23,pz+room.facing*near[1],5.8);
    light.door=intensity(px,1.44,pz-room.facing*.12,3.0*half);
    return light;
  });
  cache.set(key,{x,y,z,head,lights});
  return {x,y,z,r,segments,lights};
}

// Secondary-light slots: directional sun, hemispherical sky, nearest tube,
// nearest opening. Each stores its ray to the source, distance and irradiance.
const SOURCE = 14, STRIDE = SOURCE+4*5;
export function createDoorRaySolver(proxies,sunPosition) {
  const maps=new WeakMap(),bones=new WeakMap(),bodyLights=new WeakMap(),playerKey={};
  const sun=sunPosition.map(v=>v/Math.hypot(...sunPosition));
  const stats={triangles:0,probes:0,staticRays:0,dynamicRays:0,actorHits:0,blockedBounceRays:0,posedActors:0,posedActorSamples:0};
  let grid, archive;
  function getMap(map){
    if(!map)return null;
    if(!maps.has(map))maps.set(map,sampleMap(map));
    return maps.get(map);
  }
  function warmScene(endTime=Infinity){
    if(grid)return true;
    archive??=sceneGrid(proxies,getMap);
    do {
      const step=archive.next();
      if(step.done){grid=step.value;stats.triangles=grid.triangles;archive=null;return true;}
    } while(performance.now()<endTime);
    return false;
  }
  function trace(x,y,z,dx,dy,dz,end){
    if(!grid)warmScene();
    stats.staticRays++;
    return grid.trace(x,y,z,dx,dy,dz,end);
  }

  function createProbe(x,y,z,seed=0) {
    const p={x,y,z,data:new Float32Array(RAYS*STRIDE),base:new Float32Array(3),
      daylightPaths:new Uint8Array(RAYS),daylightWeight:0};
    const [px,pz,half,room]=nearestOpening(x,z);
    const distanceZ=pz-z, portal= Math.abs(distanceZ)>.28 && Math.abs(distanceZ)<8 && Math.abs(px-x)<7;
    const nc=portal?COSINE_RAYS:RAYS;
    // Neighbouring cells share a low-discrepancy pattern; a small deterministic
    // rotation breaks up sampling seams without shimmering on a still frame.
    const phase=fract(seed*.618033989)*.45, data=p.data;
    for(let i=0;i<RAYS;i++){
      let dx,dy,dz;
      if(i<nc){
        const r=Math.sqrt((i+.5)/nc),a=GOLDEN*i+phase;
        dx=r*Math.cos(a);dy=Math.sqrt(1-r*r);dz=r*Math.sin(a);
      }else{
        const k=i-nc;
        dx=px+((k%4+.5)/4*2-1)*half-x;dy=.12+(Math.floor(k/4)+.5)/3*2.67-y;dz=distanceZ;
        const inv=1/Math.hypot(dx,dy,dz);dx*=inv;dy*=inv;dz*=inv;
      }
      const j=i*STRIDE;
      let weight=1/nc;
      if(portal){
        const d=distanceZ/dz, xx=x+d*dx, yy=y+d*dy;
        if(d>0 && Math.abs(xx-px)<=half && yy>=.12 && yy<=2.79){
          const areaPdf=(d*d)/(2*half*2.67*Math.abs(dz));
          weight=dy/(nc*dy+PORTAL_RAYS*Math.PI*areaPdf);
        }
      }
      const hit=trace(x,y,z,dx,dy,dz,REACH), tri=hit.tri,t=hit.t;
      data[j]=dx;data[j+1]=dy;data[j+2]=dz;data[j+3]=t;data[j+4]=weight;
      // The two authored fills represent different incident light fields.
      // Inside, select paths that actually cross the empty aperture before
      // their first surface (possibly exterior cargo). Outside, only sky
      // misses contribute. Mark the path once, before any actors arrive.
      let admitted=!tri;
      if((z-pz)*room.facing>=-.0001){
        // The central row lies on the sill itself. Outward rays start in
        // the opening even when the lintel blocks their view of the sky.
        const toDoor=dz*room.facing<-.00001 ? Math.max(0,distanceZ/dz) : Infinity;
        const doorwayY=y+dy*toDoor;
        admitted=toDoor<t && Math.abs(x+dx*toDoor-px)<=half &&
          doorwayY>=.025 && doorwayY<=2.845;
      }
      if(admitted){p.daylightPaths[i]=tri?1:2;p.daylightWeight+=weight;}
      if(!tri){
        // The original environment already contains this direct sky. Keep
        // it out of static bounce but allow a closer body to replace it.
        const level=1.8+.85*dy;
        for(let c=0;c<3;c++)data[j+5+c]=SKY[c]*level;
        continue;
      }
      const orient=dx*tri.nx+dy*tri.ny+dz*tri.nz>0?-1:1;
      const nx=tri.nx*orient,ny=tri.ny*orient,nz=tri.nz*orient;
      const hx=x+t*dx+.028*nx,hy=y+t*dy+.028*ny,hz=z+t*dz+.028*nz;
      // Actual UV/material colour with a broad mip to avoid checkerboard
      // transfer from rivets and lettering onto a matte receiver.
      data[j+11]=nx*.028;data[j+12]=ny*.028;data[j+13]=nz*.028;
      const pix=tri.map?pixelAt(tri,hit.u,hit.v):0;
      const roomBand=tri.wall && Math.abs(ny)<.4 && hy<room.height && (hz-room.wall)*room.facing>-.055;
      for(let c=0;c<3;c++){
        const rgb=tri.map ? .55*rgbLinear[tri.map.rgba[pix+c]]+.45*tri.map.mean[c] : 1;
        const coat=roomBand?(hy<1.1?[.4,.75,.66]:[1.29,1.24,1.03])[c]:1;
        data[j+8+c]=clamp(rgb*tri.tint[c]*coat,.004,.94);
      }
      function source(id,sx,sy,sz,dist,power) {
        if(power<.001 || trace(hx,hy,hz,sx,sy,sz,dist).tri)return;
        const n=j+SOURCE+5*id;
        data[n]=sx;data[n+1]=sy;data[n+2]=sz;data[n+3]=dist;data[n+4]=power;
        for(let c=0;c<3;c++)data[j+5+c]+=data[j+8+c]*power*EMITTER_TINTS[id][c];
      }
      const facing=Math.max(0,nx*sun[0]+ny*sun[1]+nz*sun[2]);
      source(0,...sun,100,5.05*facing);
      const skyY=.94+.4*ny, skyMag=Math.hypot(.4*nx,skyY,.4*nz);
      source(1,.4*nx/skyMag,skyY/skyMag,.4*nz/skyMag,REACH,.92*(.55+.45*ny));
      if((hz-room.wall)*room.facing>-.75 && Math.abs(hz-room.wall)<9){
        const target=(id,tx,ty,tz,scale,portalLight)=>{
          const xx=tx-hx,yy=ty-hy,zz=tz-hz,d=Math.hypot(xx,yy,zz);
          if(d<.06)return;
          const sx=xx/d,sy=yy/d,sz=zz/d;
          const nl=Math.max(0,nx*sx+ny*sy+nz*sz);
          const emitterFacing=portalLight?Math.max(0,-sz*room.facing):Math.max(0,sy);
          source(id,sx,sy,sz,d-.04,scale*emitterFacing*nl/(.55+d*d));
        };
        let nearest=null,best=Infinity;
        for(const light of luminaires){
          const d2=(light[0]-hx*room.facing)**2+(light[1]-(hz-room.wall)*room.facing)**2;
          if(d2<best){best=d2;nearest=light;}
        }
        target(2,nearest[0]*room.facing,room.height-.23,room.wall+nearest[1]*room.facing,17,false);
        const [doorX,,doorW]=nearestOpening(hx,hz);
        target(3,doorX,1.44,room.wall-room.facing*.12,7*doorW,true);
      }
      for(let c=0;c<3;c++)p.base[c]+=weight*data[j+5+c];
    }
    stats.probes++;
    return p;
  }

  function prepareActors(enemies,player,doorX,doorZ) {
    const result=[];
    let hash=0x811c9dc5,posed=0;
    function add(x,y,z,h,rig,key,yaw=0){
      if(Math.abs(x-doorX)>7.5 || Math.abs(z-doorZ)>8.4 || y>3.8 || y+h<.04)return;
      const model=rig?.fox,segments=[];
      let highest=y+h*.88,cloth=fallbackCloth,skin=fallbackSkin;
      if(model){
        if(!bones.has(model)){
          const joints=BODY_SEGMENTS.map(([a,b])=>[model.getObjectByName('Bip01_'+a),model.getObjectByName('Bip01_'+b)]);
          bones.set(model,joints.every(pair=>pair.every(Boolean))?joints:null);
        }
        const joints=bones.get(model);
        if(joints){
          for(const mesh of rig.meshes||[]){
            const mat=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
            const mean=getMap(mat?.map)?.mean;
            if(mean && mesh.userData.part==='body')cloth=mean;
            if(mean && mesh.userData.part==='head')skin=mean;
          }
          model.updateWorldMatrix(true,true);posed++;
          for(let i=0;i<joints.length;i++){
            const a=joints[i][0].matrixWorld.elements,b=joints[i][1].matrixWorld.elements;
            segments.push(segment(a[12],a[13],a[14],b[12],b[13],b[14],BODY_SEGMENTS[i][2],i===1?skin:cloth));
            if(i===1)highest=a[13];
          }
        }
      }
      // The first-person camera has no world skin. A stance-height body and
      // two legs represent the local player without moving the actual camera.
      if(!segments.length){
        const sideX=Math.cos(yaw)*.111,sideZ=-Math.sin(yaw)*.111;
        segments.push(segment(x,y+.48*h,z,x,y+.78*h,z,.205,cloth));
        segments.push(segment(x,y+.84*h,z,x,y+.91*h,z,.122,skin));
        for(const s of [-1,1])segments.push(segment(x+s*sideX,y+.07*h,z+s*sideZ,
          x+s*sideX*.7,y+.50*h,z+s*sideZ*.7,.101,cloth));
      }
      const body=finishActor(segments,highest,trace,sun,bodyLights,key);
      for(const s of segments){
        for(const v of [s.ax,s.ay,s.az,s.x,s.y,s.z]){
          hash=Math.imul(hash^Math.round(v*52),16777619);
        }
      }
      result.push(body);
    }
    for(const e of enemies||[]){
      if(e.dead || !e.group?.parent || !e.group.visible)continue;
      const p=e.group.position;add(p.x,p.y,p.z,e.crouching?1.30:1.78,e.rig,e.group,e.group.rotation.y);
    }
    if(player && Number.isFinite(player.x+player.y+player.z+player.height))
      add(player.x,player.y,player.z,player.height,null,playerKey,player.yaw);
    result.signature=result.length?hash>>>0:0;
    stats.posedActors=posed;stats.posedActorSamples+=posed;
    return result;
  }

  let hitSegment,hitBody,nearest;
  function actorRay(actors,x,y,z,dx,dy,dz,limit,first){
    stats.dynamicRays++;
    hitSegment=null;nearest=limit;
    for(const body of actors){
      if(sphereHit(x-body.x,y-body.y,z-body.z,body.r,dx,dy,dz)>=nearest)continue;
      for(const s of body.segments){
        const t=capsuleHit(s,x,y,z,dx,dy,dz);
        if(t<nearest){
          if(first)return true;
          nearest=t;hitSegment=s;hitBody=body;
        }
      }
    }
    return !!hitSegment;
  }

  function evaluate(probe, actors, out, separateDaylight=false) {
    out[0]=out[1]=out[2]=0;
    if(out.length>3)out[3]=0;
    if(!actors.length)return out;
    let blockedWeight=0;
    const x=probe.x,y=probe.y,z=probe.z,data=probe.data;
    for(let i=0,j=0;j<data.length;i++,j+=STRIDE){
      const dx=data[j],dy=data[j+1],dz=data[j+2],t=data[j+3],w=data[j+4];
      if(actorRay(actors,x,y,z,dx,dy,dz,t,false)){
        stats.actorHits++;
        if(probe.daylightPaths[i])blockedWeight+=w;
        const s=hitSegment, hx=x+dx*nearest-s.ax,hy=y+dy*nearest-s.ay,hz=z+dz*nearest-s.az;
        const along=clamp((s.x*hx+s.y*hy+s.z*hz)/Math.max(1e-8,s.length2),0,1);
        const nx=hx-s.x*along,ny=hy-s.y*along,nz=hz-s.z*along;
        const inv=1/Math.max(.001,Math.hypot(nx,ny,nz));
        const light=hitBody.lights[hitBody.segments[1]===s?1:0];
        const sunlight=light.sun*Math.max(0,(nx*sun[0]+ny*sun[1]+nz*sun[2])*inv);
        const sky=light.sky*(.55+.45*ny*inv)+light.door;
        // The receiver can attenuate its authored sky/door fill by the
        // measured coverage. In that mode subtract a sky miss only once.
        // A nearer body still replaces any actual reflected surface and
        // sends its own coloured diffuse radiance back down the path.
        const separateSky=separateDaylight && probe.daylightPaths[i]===2;
        for(let c=0;c<3;c++){
          const reflected=s.albedo[c]*(sunlight*SUN[c]+sky*SKY[c]+light.lamp*LAMP[c]);
          out[c]+=w*(reflected-(separateSky?0:data[j+5+c]));
        }
      }else if(t<REACH){
        // The original gather hit is still first. Test its path to each
        // previously visible emitter, including an actor behind the camera.
        const hx=x+t*dx+data[j+11],hy=y+t*dy+data[j+12],hz=z+t*dz+data[j+13];
        for(let id=0;id<4;id++){
          const a=j+SOURCE+5*id,power=data[a+4];
          if(power===0 || !actorRay(actors,hx,hy,hz,data[a],data[a+1],data[a+2],data[a+3],true))continue;
          stats.blockedBounceRays++;
          for(let c=0;c<3;c++)out[c]-=w*data[j+8+c]*power*EMITTER_TINTS[id][c];
        }
      }
    }
    if(out.length>3 && probe.daylightWeight>1e-8)
      out[3]=Math.min(1,blockedWeight/probe.daylightWeight);
    return out;
  }
  return {warmScene,createProbe,prepareActors,evaluate,stats,
    staticIrradiance(probe,out){
      out[0]=probe.base[0];out[1]=probe.base[1];out[2]=probe.base[2];
      if(out.length>3)out[3]=0;
      return out;
    }};
}
