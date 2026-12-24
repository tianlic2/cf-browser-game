import * as T from 'three';
import {ivyAtlas} from './ruins_ivy.js?v=palace-3';
import {banks} from './canal_plan.js';

// Small clumps hanging from stone joints, following the curve down to the water.
export function riverIvy(root,materials,rand){
  const vertices=[],uv=[],colors=[],indices=[];
  const green=[0x647f38,0x537b37,0x848b36,0x779958,0x57772a].map(c=>new T.Color(c));
  function trail(x,y,z,side,len,turn=false){
    let drift=0;
    for(let j=0;j<len;j++){
      drift+=(rand()-.5)*.114;
      const r=(.21+rand()*.26)*(1-.59*j/len),a=(rand()-.5)*1.46;
      const cx=Math.sin(a)*r,cy=Math.cos(a)*r,n=vertices.length/3;
      const id=8+Math.floor(rand()*8),tint=green[Math.floor(rand()*green.length)];
      const depth=.038+rand()*.08;
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        const along=drift+cx*(v-.5)+cy*(u-.5);
        const h=y+cy*(v-.5)-cx*(u-.5);
        const gap=side*(depth+(1-v)*.08);
        vertices.push(x+(turn?gap:along),h,z+(turn?along:gap));
        uv.push(id%4*.25+.005+u*.24,.755-Math.floor(id/4)*.25+v*.24);
        colors.push(tint.r,tint.g,tint.b);
      }
      indices.push(n,n+1,n+2,n,n+2,n+3);y-=.09;
    }
  }
  for(const s of [-1,1]){
    for(const x of [-5.12,-3.97,-1.38,2.85,4.86,5.68]){
      const h=Math.min(1.8,(9-Math.abs(x))*.31);
      for(let j=0;j<4;j++)trail(x+rand()*.45,h+.33,s*3.21,s,Math.floor(5+rand()*9));
    }
    for(const z of [-25,-14,-6,6,16,25])for(let j=0;j<5;j++)trail(5.91*s,.04,z+rand()*.96,-s,7,true);
    for(const z of [-15.74,-5.24,5.24,15.74])for(let j=0;j<7;j++)trail(10*s,6.82,z+rand()-.5,-s,Math.floor(13+rand()*21),true);
  }
  const geo=new T.BufferGeometry();
  for(const [key,data,n] of [['position',vertices,3],['uv',uv,2],['color',colors,3]])geo.setAttribute(key,new T.Float32BufferAttribute(data,n));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map:ivyAtlas((a=0,b=1)=>a+(b-a)*rand()),alphaTest:.4,
    vertexColors:true,side:T.DoubleSide,normalMap:materials.plaster.normalMap,roughnessMap:materials.wood.roughnessMap,
    normalScale:new T.Vector2(.22,.22),roughness:.9});
  const leaves=new T.Mesh(geo,mat);leaves.name='canal-ivy';leaves.receiveShadow=true;root.add(leaves);
}

// Breakable accents never change walkable cover or navigation.
export function marketJars(root,obstacles,materials,audio){
  const spots=[];
  banks((kind,x,z,w,d,i)=>{
    if(kind==='cargo'&&[3,4,6,10,14,17].includes(i))spots.push(new T.Vector3(x+.12,crateHeight(i),z));
  });
  const profile=[[0,0],[.117,0],[.123,.02],[.166,.123],[.171,.237],[.145,.295],[.085,.34],[.085,.363],
    [.104,.37],[.104,.386],[.078,.386],[.066,.356],[.066,.31],[0,.31]];
  const clay=new T.MeshStandardMaterial({color:0x98bbae,map:materials.plaster.map,roughness:.37,
    roughnessMap:materials.stone.roughnessMap,normalMap:materials.stone.normalMap,normalScale:new T.Vector2(.072,.072)});
  const jars=new T.InstancedMesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),20),clay,spots.length);
  jars.name='canal-jars';jars.receiveShadow=true;jars.userData.impactSurface='stone';
  const bits=new T.InstancedMesh(new T.TetrahedronGeometry(1),clay,48);
  bits.frustumCulled=false;root.add(jars,bits);obstacles.push(jars);
  const m=new T.Matrix4(),scale=new T.Vector3(),broken=new Set(),starts=[];
  function reset(){
    starts.length=0;bits.visible=false;broken.clear();
    spots.forEach((p,i)=>jars.setMatrixAt(i,m.makeTranslation(p.x,p.y,p.z)));
    jars.instanceMatrix.needsUpdate=true;
  }
  function shatter(i,t){
    if(broken.has(i)||!spots[i])return;
    const p=spots[i];
    audio?.propContact('pottery',p.x,p.y+.17,p.z,.76);
    broken.add(i);jars.setMatrixAt(i,m.makeTranslation(0,-250,0));jars.instanceMatrix.needsUpdate=true;
    starts.push({p:spots[i],t});if(starts.length>4)starts.shift();
  }
  reset();
  return {reset,shot(){},
    hit(h,t){if(h.object===jars)shatter(h.instanceId,t)},
    blast(p,t){spots.forEach((q,i)=>{if(p.distanceToSquared(q)<8)shatter(i,t)})},
    update(t){
      if(!starts.length)return;
      while(starts.length&&t-starts[0].t>.81)starts.shift();
      let n=0;
      for(const {p,t:start} of starts){
        const age=t-start;
        for(let j=0;j<12;j++){
          const a=j*2.4,d=.11+age*(.51+j*.11),size=.037*Math.min(1,(.81-age)*6);
          m.makeRotationX(a+9*age).scale(scale.set(size,size*.38,size*1.3));
          const floor=d<.62?p.y+.014:.014;
          m.setPosition(p.x+Math.cos(a)*d,Math.max(floor,p.y+.14+(1.72-j*.11)*age-4.9*age*age),p.z+Math.sin(a)*d);
          bits.setMatrixAt(n++,m);
        }
      }
      bits.visible=!!n;bits.count=n;bits.instanceMatrix.needsUpdate=true;
    }};
}
export const crateHeight=i=>[1.13,1.43,1.7,1.03,1.21,1.89,1.27][i%7];
