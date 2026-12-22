import * as T from 'three';
import { formedSheet,ribProfile } from './foundry_sheet.js';
import { indexTransportMesh } from './transport_geometry_index.js';

// Metres per tile. Project in world space across the joint between adjacent bays.
const metres = {brick:3.25,slab:4.5,asphalt:5.6,concrete:3.3,lime:3.7,wood:1.9,
  glass:2.63,grate:.72,roof:3,leaf:1.2,soil:4};
const unit=new T.BoxGeometry(), axisY=new T.Vector3(0,1,0);
const v=new T.Vector3(),n=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
const scale=new T.Vector3(),p=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4(),nm=new T.Matrix3();
const blackWhite=new T.Color();
const identity=new T.Matrix4();
const metal=new Set(['steel','rust','teal','red','cream','ochre','roof','grate','glass']);
function bucket(){return {pos:[],uv:[],normal:[],color:[]};}

export function makeKit(root,materials,colliders,obstacles,topdown) {
  let batches=new Map(), signs=[], shapes=new Map();
  function shape(key,build){
    if(!shapes.has(key))shapes.set(key,build());
    return shapes.get(key);
  }
  function add(g,mat,transform=identity) {
    const [id,tint]=Array.isArray(mat)?mat:[mat,0xffffff];
    if(!materials[id])throw Error('Unknown mill surface '+id);
    if(!batches.has(id))batches.set(id,bucket());
    const dest=batches.get(id), factor=1/(metres[id]||2.34);
    const initial=dest.pos.length;
    const src=g.attributes.position, normals=g.attributes.normal,idx=g.index;
    const occlusion=g.attributes.joineryAO;
    const count=idx?idx.count:src.count;
    blackWhite.set(tint);nm.getNormalMatrix(transform);
    function emit(point,index,face){
      dest.pos.push(point.x,point.y,point.z);
      if(normals)n.fromBufferAttribute(normals,index).applyNormalMatrix(nm);
      dest.normal.push(n.x,n.y,n.z);
      const ao=occlusion?occlusion.getX(index):1;
      dest.color.push(blackWhite.r*ao,blackWhite.g*ao,blackWhite.b*ao);
      if(g.userData.localUV)dest.uv.push(g.attributes.uv.getX(index),g.attributes.uv.getY(index));
      else if(face===1)dest.uv.push(point.x*factor,-point.z*factor);
      else dest.uv.push((face===2?point.x:-point.z)*factor,point.y*factor);
    }
    for(let i=0;i<count;i+=3){
      const x=idx?idx.getX(i):i,y=idx?idx.getX(i+1):i+1,z=idx?idx.getX(i+2):i+2;
      a.fromBufferAttribute(src,x).applyMatrix4(transform);
      b.fromBufferAttribute(src,y).applyMatrix4(transform);
      c.fromBufferAttribute(src,z).applyMatrix4(transform);
      n.subVectors(b,a).cross(v.subVectors(c,a));
      if(n.lengthSq()<1e-18)continue;
      n.normalize();
      const face=Math.abs(n.y)>.68?1:Math.abs(n.z)>Math.abs(n.x)?2:0;
      emit(a,x,face);emit(b,y,face);emit(c,z,face);
    }
    return dest.pos.length-initial;
  }
  function box(x,y,z,w,h,d,mat,yaw=0) {
    q.setFromAxisAngle(axisY,yaw);
    add(unit,mat,m.compose(p.set(x,y,z),q,scale.set(w,h,d)));
  }
  function hit(x,y,z,w,h,d) {
    if(![x,y,z,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)throw Error('Invalid foundry bounds '+[x,y,z,w,h,d]);
    const b={x,z,hx:w*.5,hz:d*.5,y0:y-h*.5,h:y+h*.5,roundedFootprint:true};
    colliders.push(b);
    if(b.y0<1.76&&b.h>.42)topdown.push({x,z,hx:b.hx,hz:b.hz,kind:b.h>2?'wall':'crate',y0:b.y0});
    return b;
  }
  function solid(x,y,z,w,h,d,mat){box(x,y,z,w,h,d,mat);return hit(x,y,z,w,h,d);}
  const ax=new T.Vector3(),ay=new T.Vector3(),az=new T.Vector3();
  function orient(start,end) {
    ay.fromArray(end);p.fromArray(start);
    const len=ay.distanceTo(p);p.lerp(ay,.5);ay.fromArray(end).sub(p).normalize();
    ax.set(-ay.z,0,ay.x);
    if(ax.lengthSq()<1e-9)ax.set(1,0,0);
    ax.normalize();az.crossVectors(ax,ay);
    q.setFromRotationMatrix(m.makeBasis(ax,ay,az));
    return len;
  }
  function beam(start,end,width,depth,mat) {
    const h=orient(start,end);
    if(h>1e-6)add(unit,mat,m.compose(p,q,scale.set(width,h,depth)));
  }
  function pipe(start,end,r,mat,sides=8,top=r) {
    const h=orient(start,end);
    if(h<1e-6||r<=0)return;
    const g=shape('pipe'+sides+'/'+top/r,()=>new T.CylinderGeometry(top/r,1,1,sides));
    add(g,mat,m.compose(p,q,scale.set(r,h,r)));
  }
  function ring(x,y,z,r,t,mat,axis='y',segments=24) {
    const g=shape('ring'+segments+'/'+t/r,()=>new T.TorusGeometry(1,t/r,5,segments));
    q.setFromEuler(new T.Euler(axis==='y'?Math.PI/2:0,axis==='x'?Math.PI/2:0,0));
    add(g,mat,m.compose(p.set(x,y,z),q,scale.setScalar(r)));
  }
  function sheet(x,y,z,w,h,mat,yaw=0,ribs=8,depth=.025){
    const g=shape('sheet'+[w,h,ribs,depth],()=>formedSheet(T,{width:w,height:h,
      rail:Math.min(.04,h*.08),ramp:Math.min(.05,h*.08),profile:ribProfile(ribs,depth,.025)}));
    q.setFromAxisAngle(axisY,yaw);
    add(g,mat,m.compose(p.set(x,y,z),q,scale.setScalar(1)));
  }
  const tri=new T.BufferGeometry(),coord=new T.BufferAttribute(new Float32Array(9),3);
  tri.setAttribute('position',coord);
  function face(points,mat){
    let written=0;
    for(let i=1;i<points.length-1;i++){
      coord.setXYZ(0,...points[0]);coord.setXYZ(1,...points[i]);coord.setXYZ(2,...points[i+1]);written+=add(tri,mat);
    }
    return written;
  }
  function sign(x,y,z,w,h,text,yaw=0,fg='#e3d5b6',bg=null){signs.push({x,y,z,w,h,text,yaw,fg,bg});}
  function flush(zone,physical=true,prepareGeometry){
    const group=new T.Group();group.name='foundry-'+zone;root.add(group);
    for(const [key,data] of batches){
      const geo=new T.BufferGeometry();
      for(const [k,arr,size] of [['position',data.pos,3],['normal',data.normal,3],['uv',data.uv,2],['color',data.color,3]]){
        const attr=new T.Float32BufferAttribute(arr,size);
        if(!attr.array.every(Number.isFinite))throw Error(zone+'/'+key+' non-finite '+k);
        geo.setAttribute(k,attr);
      }
      prepareGeometry?.(geo,key);
      geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,materials[key]);
      mesh.name=zone+'-'+key;
      mesh.receiveShadow=true; mesh.castShadow=physical&&key!=='lamp'&&key!=='asphalt'&&key!=='slab';
      group.add(mesh);
      if(physical&&key!=='leaf'&&key!=='soil'){
        mesh.userData.impactSurface=metal.has(key)?'metal':key==='wood'?'wood':'stone';
        indexTransportMesh(mesh);obstacles.push(mesh);
      }
    }
    batches.clear();
    return group;
  }
  function finish(){
    if(!signs.length)return;
    const atlas=document.createElement('canvas'),rows=Math.ceil(signs.length/4);
    atlas.width=2048;atlas.height=rows*160;
    const ctx=atlas.getContext('2d'),positions=[],uv=[];
    signs.forEach(({x,y,z,w,h,text,yaw,fg,bg},i)=>{
      const l=(i%4)*512,t=Math.floor(i/4)*160;
      ctx.save();ctx.translate(l+256,t+80);
      if(bg){ctx.fillStyle=bg;ctx.fillRect(-251,-76,502,152);}
      ctx.fillStyle=fg;ctx.font='900 135px Helvetica Neue, Arial, sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.scale(Math.min(480/Math.max(1,ctx.measureText(text).width),1.06*3.2*h/w),1);
      ctx.fillText(text,0,4);ctx.restore();
      for(const [u,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        positions.push(x+(u-.5)*w*Math.cos(yaw),y+(j-.5)*h,z-(u-.5)*w*Math.sin(yaw));
        uv.push((l+1+510*u)/atlas.width,1-(t+1+158*(1-j))/atlas.height);
      }
    });
    const pixels=ctx.getImageData(0,0,atlas.width,atlas.height);
    for(let i=3;i<pixels.data.length;i+=4)if(pixels.data[i])pixels.data[i]*=.38+.62*((Math.imul(i,2654435761)>>>8)%251/250);
    ctx.putImageData(pixels,0,0);
    const tex=new T.CanvasTexture(atlas);tex.colorSpace=T.SRGBColorSpace;
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({map:tex,transparent:true,opacity:.88,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,roughness:.86}));
    mesh.name='mill-stencils';mesh.receiveShadow=true;root.add(mesh);
  }
  return {box,beam,solid,hit,pipe,ring,sheet,add,face,sign,flush,finish};
}
