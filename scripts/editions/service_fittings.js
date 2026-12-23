// Small machined parts, fitted to the original profiles. Only two merged
// draws, one on the frame and one on the shoe of the moving magazine.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rolled} from './relief.js';

const steel=0x96a2aa,oxide=0x353b41,recess=0x12191e,bronze=0xbb8a56;
const cache=new Map();
function tool(id,lv){
  const body=[],shoe=[];
  function add(geo,color,dst=body){
    const g=geo.index?geo.toNonIndexed():geo;
    const n=g.attributes.position.count,c=new T.Color(color),rgb=new Float32Array(n*3);
    for(let i=0;i<n;i++)c.toArray(rgb,3*i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    dst.push(g);
  }
  function inset(x,points,depth,color,dst=body){
    const blank=rolled(points,depth,Math.min(depth*.42,.38),1.4);
    for(const s of [-1,1])add(blank.clone().translate(s*x-depth*.5,0,0),color,dst);
  }
  function studs(x,a,h,r,color,dst=body,n=16){
    for(const s of [-1,1]){
      add(new T.CylinderGeometry(r,r,.85,n).rotateZ(Math.PI/2).translate(s*x,h,-a),color,dst);
    }
  }
  function rim(x,a,h,r,d,color){
    for(const s of [-1,1])add(new T.TorusGeometry(r,d,6,28).rotateY(Math.PI/2).translate(s*x,h,-a),color);
  }
  function band(a,b,h,r,color){
    const t=Math.min(1,(b-a)*.2);
    // Hollow inside. In particular the optic never acquires an end cap.
    const section=[[r-1.7,0],[r-.66,0],[r,t],[r,b-a-t],[r-.66,b-a],[r-1.7,b-a]]
      .map(([x,y])=>new T.Vector2(x,y));
    add(new T.LatheGeometry(section,24).rotateX(-Math.PI/2).translate(0,h,-a),color);
  }

  if(id==='ak'){
    const metal=[steel,bronze,0x978cb8][lv-2];
    // Folded sling swivel in the original socket, hinge pin & paired
    // retaining screws. The keeper sits below the cheek surface.
    inset(23.55,[-258,32,-232,33,-232,37,-258,36],1,oxide);
    for(const a of [-255,-235])studs(24.2,a,34.5,1.65,steel);
    for(const s of [-1,1]){
      const p=[[-251,34],[-251,25],[-248,22],[-242,22],[-239,25],[-239,34]]
        .map(([a,h])=>new T.Vector3(s*24.5,h,-a));
      add(new T.TubeGeometry(new T.CatmullRomCurve3(p),16,1.32,7,false),metal);
    }
    if(lv===3){
      // Drawn ferrule around the neck of the lower wooden furniture.
      inset(24.48,[213,86,222,87,227,81,227,61,222,55,213,55],1.4,bronze);
      studs(25.3,217,72,3.8,oxide);studs(25.86,217,72,2.3,steel,body,6);
    }
    if(lv===4){
      rim(21.65,-193,44,29,.88,steel);
      rim(21.68,-193,44,23,.56,metal);
      for(const a of [-40,43,117])band(a+2.3,a+4.1,92,21.95,metal);
    }
    inset(18.73,[181,-125,221,-88,224,-89,184,-128],.72,oxide,shoe);
    studs(19.24,188,-122,1.2,metal,shoe);
  }else if(id==='cfv_m4a1'){
    // The aperture ears are outside the sight tunnel. A short index
    // plate sits on their solid face, leaving the wheel and bore clear.
    const trim=[0xc2a06d,0xd0732e,0x73bdbb][lv-2];
    inset(17.17,[-31,143,-28,153,-23,155,6,152,8,145,3,143],.85,oxide);
    studs(17.77,-24,149,3.1,trim);studs(18.33,-24,149,1.65,recess,body,6);
    if(lv===2){
      for(const a of [-16,-11,-6,-1])inset(17.83,[a,146,a+1,151,a+3,151,a+2,146],.49,trim);
    }else if(lv===3){
      inset(17.81,[-18,145,-12,151,-8,147,-4,150,3,145],.56,steel);
      inset(17.97,[-13,149,-12,151,-10,149],.45,trim);
    }else{
      inset(17.68,[-18,146,-16,151,3,150,4,146],.54,recess);
      for(let i=0;i<4;i++)inset(18,[-15+i*4,146,-15+i*4,147+i,-13+i*4,147+i,-13+i*4,146],.4,trim);
    }
    // Removable rail scales sit on the side ribs, under the real vents.
    const ribs=lv===3?[183,197,323,337]:lv===4?[183,197,211,309,323,337]:[183,337];
    for(const a of ribs){
      inset(31.82,[a-2.8,74,a-2.8,87,a+2.8,88,a+2.8,74],.8,lv===3?oxide:trim);
      studs(32.35,a,81,1.53,lv===3?trim:recess,body,6);
    }
    inset(17.55,[92,-106,153,-94,155,-98,93,-111],.77,oxide,shoe);
    for(const a of [99,148])studs(18.13,a,-106+(a-99)*.2,1.41,trim,shoe);
  }else if(id==='barrett'){
    // A two-piece comb with separate mounting bolts. Different jackets
    // on the focus barrel, clear of both glass elements and both clamps.
    const trim=[0xb1a06d,0xd8ac6d,0xce7847][lv-2];
    inset(35.33,[-267,119,-260,126,-142,126,-139,120,-147,114,-255,114],1.05,lv===3?0x79543c:oxide);
    for(const a of [-249,-161]){
      studs(36,a,119,3.3,trim);studs(36.6,a,119,1.68,recess,body,6);
    }
    if(lv===2){
      band(36,50,175,20.4,oxide);
      band(49,52,175,20.85,trim);
      band(254,260,175,34,trim);
    }else if(lv===3){
      // A woven glare guard wound around the optical tube only.
      for(const [a,b,r] of [[31,73,19],[121,155,19],[253,289,33]]){
        const span=b-a,turns=Math.round(span/9);
        for(let i=0;i<turns;i++){
          const start=a+i*span/turns;
          band(start,start+span/turns,175,r+.91,i%2?0xb08a5f:0x9c744f);
          band(start+.9,start+2.1,175,r+1.38,0xd1af83);
        }
      }
    }else{
      band(31,73,175,19.48,oxide);band(122,154,175,19.48,oxide);
      for(const a of [34,40,46,52,58,64,126,132,138,144])band(a,a+3.7,175,21,trim);
      band(253,260,175,34.45,trim);
      band(288,291,175,34.38,trim);
    }
    inset(28.09,[88,-65,212,-80,214,-84,87,-69],.87,oxide,shoe);
    for(const a of [98,205])studs(28.65,a,-68-(a-98)*.12,1.8,trim,shoe);
  }else{
    // Flush medallions replace the plain grip disc, leaving the grip
    // perimeter and the travel of the slide untouched.
    const metal=[steel,0xd48b50,0xe1b66e][lv-2];
    rim(20.16,-8,-19,7.42,.72,metal);
    studs(20.66,-8,-19,6.42,lv===3?0x562c1e:oxide,body,28);
    if(lv===2){
      studs(21.18,-8,-19,4.69,steel,body,8);
      studs(21.64,-8,-19,2.84,recess,body,6);
    }else if(lv===3){
      rim(21,-8,-19,4.6,.48,metal);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        studs(21.24,-8+3.1*Math.cos(a),-19+3.1*Math.sin(a),1.22,metal);
      }
      studs(21.27,-8,-19,1.66,bronze);
    }else{
      inset(21.16,[-8,-13,-6.8,-17.7,-2,-19,-6.8,-20.3,-8,-25,-9.2,-20.3,-14,-19,-9.2,-17.7],.61,metal);
      studs(21.69,-8,-19,1.5,0x91271d);
    }
    inset(20.13,[-39,-66,-37,-63,-1,-62,0,-66,-35,-69],.53,oxide,shoe);
    for(const a of [-32,-8])studs(20.64,a,-65.4,1.17,metal,shoe,8);
  }
  return [body,shoe].map(parts=>{
    const g=mergeGeometries(parts);
    g.scale(.001,.001,.001);
    return g;
  });
}

export function fittings(id,lv){
  const key=id+'-'+lv;
  if(!cache.has(key))cache.set(key,tool(id,lv));
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.7,roughness:.39,envMapIntensity:1.33});
  const [group,badge]=cache.get(key).map((g,i)=>{
    const root=new T.Group(),mesh=new T.Mesh(g,mat);
    mesh.name=(i?'shoe-':'furniture-')+key;
    root.add(mesh);
    return root;
  });
  return {group,badge};
}
