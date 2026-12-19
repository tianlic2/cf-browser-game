// A completely procedural strip-light studio independent of the active map.
import * as T from 'three';
import {createOriginalView} from '../scripts/original_armory.js';
import {makeFinish} from '../scripts/editions/atelier.js';
let panorama;
export function studioLight(){
  if(panorama)return panorama;
  const w=512,h=256,data=new Float32Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=(x/w-.5)*Math.PI*2,b=(y/h-.5)*Math.PI,cb=Math.cos(b);
    const u=cb*Math.cos(a),v=Math.sin(b),z=cb*Math.sin(a);
    const ceiling=v>.72&&Math.abs(z)<.21?4.8:0;
    const rear=z<-.5&&Math.abs(u-.16)<.55&&Math.abs(v-.28)<.14?6.6:0;
    const warm= u<-.76&&Math.abs(z)<.26&&v>-.08?6:0;
    const cool=z>.6&&Math.abs(v-.34)<.19&&u<.48?4:0;
    const sky=.08+.16*(1+v)+ceiling;
    data.set([sky+warm+.47*cool+.56*rear,sky+warm*.66+.78*cool+.82*rear,sky+warm*.32+cool+rear,1],4*(y*w+x));
  }
  panorama=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
  panorama.mapping=T.EquirectangularReflectionMapping;panorama.needsUpdate=true;
  return panorama;
}

export function cover(){
  const W=2560,H=1440,r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  r.setSize(W,H,false);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.10;
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(35,W/H,.015,8);
  scene.environment=studioLight();scene.environmentIntensity=.66;
  cam.position.set(.05,-.29,.635);cam.lookAt(0,0,0);
  const brass=new T.MeshStandardMaterial({color:0xc7873b,roughness:.32,metalness:.88});
  const steel=new T.MeshStandardMaterial({color:0x313943,metalness:.81,roughness:.41});
  const etch=new T.MeshStandardMaterial({color:0x5b646a,metalness:.5,roughness:.67});
  const blue=new T.MeshStandardMaterial({color:0x07121b,metalness:.42,roughness:.54});
  function box(parent,material,x,y,z,w,h,d){
    const b=new T.Mesh(new T.BoxGeometry(w,h,d),material);
    b.position.set(x,y,z);parent.add(b);b.castShadow=b.receiveShadow=true;return b;
  }
  function light(pos,color,int){
    const l=new T.DirectionalLight(color,int);l.position.set(...pos);
    l.castShadow=true;l.shadow.mapSize.set(2048,2048);
    Object.assign(l.shadow.camera,{left:-.72,right:.72,bottom:-.62,top:.62,near:.05,far:5});
    l.shadow.normalBias=.00043;l.shadow.bias=-.00019;l.shadow.camera.updateProjectionMatrix();
    scene.add(l);
  }
  light([-.7,.8,.6],0xffd69b,3.7);light([.48,.85,.2],0x88c8ff,3.4);
  scene.add(new T.HemisphereLight(0xadcdec,0x6a4a3a,.25));
  function focus(x,y,z,tint,int){
    const l=new T.PointLight(tint,int,.65,2);l.position.set(x,y,z);scene.add(l);
  }
  focus(-.36,.07,.075,0xff7d26,.24);focus(.28,.21,.095,0x3cb1ff,.25);
  // Ribbed impact liner, panel seams, brass dowels and graduated scale.
  const table=new T.Group();table.rotation.z=-.26;scene.add(table);
  box(table,blue,0,0,-.056,2,1.5,.024);
  for(let k=-72;k<=72;k++){
    const bar=box(table,steel,0,k*.009,-.043,2,.005,.002);
    bar.rotation.x=.2;
  }
  for(const j of [-.24,.195]){
    box(table,steel,0,j,-.037,1.95,.048,.012);
    box(table,brass,0,j+.022,-.031,1.95,.001,.001);
    for(let k=-65;k<=65;k++){
      const l=k%5?.004:.01;
      box(table,etch,k*.01,j+.018-l/2,-.030, .00072,l,.0006);
      if(k%10===0){
        const pin=new T.Mesh(new T.CylinderGeometry(.005,.005,.003,18),brass);
        pin.rotation.x=Math.PI/2;pin.position.set(k*.01,j-.01,-.031);table.add(pin);
        box(table,steel,k*.01,j-.01,-.029,.007,.001,.0005).rotation.z=.52;
      }
    }
  }
  function weapon(id,skin,x,y,z,a){
    const v=createOriginalView(id);const gun=v.body;scene.add(gun);
    gun.position.set(x,y,z);gun.rotation.set(0,Math.PI/2,a,'ZXY');
    for(const part of v.parts){
      if(skin)part.material=makeFinish(id,skin,part.material);
      part.castShadow=part.receiveShadow=true;
    }
  }
  weapon('cfv_m4a1','imperial',.242,.011,.009,-.24);
  weapon('cfv_deagle',null,-.201,-.244,-.009,-.27);
  // A few separate rounds at the edge of the case.
  const shell=[0,-.03,5,-.03,5,-.028,4,-.028,4,-.026,5,-.026,4.7,.006,3.2,.009,3.2,.013,0,.013];
  for(let j=0;j<7;j++){
    const a=new T.Group();table.add(a);a.rotation.z=.64-j*.079;
    a.position.set(.008+j*.022,-.125-.009*Math.cos(j*3),-.035);
    for(const [m,l] of [[brass,shell],[steel,[3,.013,3,.017,2,.024,.9,.029,0,.03]]]){
      const pts=[];for(let k=0;k<l.length;k+=2)pts.push(new T.Vector2(l[k]*.001,l[k+1]));
      const b=new T.Mesh(new T.LatheGeometry(pts,24),m);b.castShadow=true;a.add(b);
    }
  }
  r.render(scene,cam);
  const data=r.domElement.toDataURL('image/webp',.94).split(',')[1];r.dispose();return data;
}
