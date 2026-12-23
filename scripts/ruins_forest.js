// An old ginkgo, three maples and weather-pruned pines in the ruined precinct.
// Keep the same leaning trunks and leaf drifts every time the map is opened.
import * as T from 'three';
import { indexTransportMesh } from './transport_geometry_index.js';

const TAU=Math.PI*2;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=V(0,1,0);
const polar=(a,d,y=0)=>V(Math.cos(a)*d,y,Math.sin(a)*d);
const C=hex=>new T.Color(hex);
function stream(seed){
  return (a=0,b=1)=>{
    seed=Math.imul(seed,1664525)+1013904223>>>0;
    return a+(b-a)*seed/4294967296;
  };
}
export const trees=[ // x, z, trunk radius, height, crown reach, species
  [-8.3,7.8,.79,15.4,6.4,'ginkgo'],[9.3,-.4,.57,10.5,4.6,'maple'],
  [16.5,29,.55,12.3,4.8,'pine'],[-19,-25,.69,13.7,5.4,'pine'],
  [17,-22,.53,10.7,4.5,'maple'],[-22.7,17,.44,10.1,3.7,'pine'],[10.5,-30.36,.56,11.7,4.7,'maple']
];

// Stems, single leaves, compound sprays, grass and contacts all sample the
// same 4x4 atlas. Saplings and ferns reuse the local photographed foliage.
async function sprays(){
  const photo=await new T.ImageLoader().loadAsync(new URL('../assets/lingyin/runtime-textures/forest-atlas.webp',import.meta.url).href);
  const atlas=document.createElement('canvas');
  atlas.width=atlas.height=2048;
  const g=atlas.getContext('2d'),r=stream(35916);
  function box(id,fn){
    g.save();g.translate(id%4*512,Math.floor(id/4)*512);
    g.beginPath();g.rect(7,7,498,498);g.clip();
    fn();g.restore();
  }
  function line(x,y,a,b,w,c){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();
  }
  function leaflet(x,y,angle,size,maple,detail=false){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(size,size);
    line(0,0,0,-.52,.027,'#ae7337');
    g.beginPath();g.moveTo(0,-.28);
    if(!maple){
      for(let i=-12;i<=12;i++){
        const a=i*.079,d=i===0?.49:.72+r(-.04,.02);
        g.lineTo(Math.sin(a)*d,-.28-Math.cos(a)*d);
      }
    }else{
      for(let i=-3;i<=3;i++){
        const a=i*.565,d=.73-Math.abs(i)*.091;
        const pt=(x,y)=>g.lineTo(Math.sin(x)*y,-.32-Math.cos(x)*y);
        pt(a-.3,d*.4);pt(a-.13,d*.75);pt(a,d);pt(a+.13,d*.75);pt(a+.3,d*.4);
      }
    }
    g.closePath();
    const colors=maple?['#99201e','#cb3020','#d63114','#ec5022','#ed792b','#a91c13']:
      ['#b87418','#deb029','#f9cc38','#dfa526','#f3bf26','#f5dc5e','#e49b25'];
    g.fillStyle=colors[Math.floor(r()*colors.length)];g.fill();
    if(detail){
      g.clip();
      for(let i=-12;i<=12;i++){
        const a=i*(maple?.14:.078);
        line(0,-.26,Math.sin(a),-.28-Math.cos(a),.006,'#f5e49199');
      }
      for(let i=0;i<500;i++){
        g.fillStyle=i%3?'#52401228':'#ffec991d';
        g.fillRect(r(-.68,.68),r(-1,-.22),r(.008,.065),r(.009,.041));
      }
    }
    g.restore();
  }
  for(let id=0;id<5;id++)box(id,()=>{
    const maple=id>2;
    for(let j=0;j<21;j++){
      const a=r(-1.38,1.38),d=r(245,412)/(1+.56*Math.abs(a));
      const px=256+r(-8,8),py=486;
      const x=px+Math.sin(a)*d,y=py-Math.cos(a)*d;
      line(px,py,x,y,2.4,'#5b3923');
      for(let i=0;i<8;i++){
        const t=.18+i*.112;
        const bx=px+(x-px)*t,by=py+(y-py)*t,ba=a+(i%2?1:-1)*r(.37,1.23);
        const len=r(34,98),u=Math.sin(ba)*len,v=-Math.cos(ba)*len;
        line(bx,by,bx+u,by+v,1.5,'#735127');
        for(let m=1;m<=4;m++)
          leaflet(bx+u*.24*m,by+v*.24*m,ba+r(-1.37,1.37),r(18,43),maple);
      }
    }
  });
  const sprig=(n,x,y,w,h,t)=>{
    g.save();g.translate(x,y);g.rotate(t);
    g.drawImage(photo,n%4*256,Math.floor(n/4)*256,256,256,-w*.5,-h,w,h);g.restore();
  };
  for(let id=5;id<=6;id++)box(id,()=>{
    for(let i=0;i<52;i++){
      const a=r(-1.42,1.42),d=r(55,310)/(1+.48*Math.abs(a));
      const x=256+Math.sin(a)*d,y=468-Math.cos(a)*d;
      line(256,479,x,y,r(2,4),'#413b31');
      sprig(0,x,y,r(74,153),r(85,173),a+r(-.46,.46));
    }
  });
  for(let j=0;j<3;j++)box(j+8,()=>sprig([4,5,3][j],256,501,490,488,0));
  box(11,()=>sprig(1,256,501,487,490,0));
  for(let j=0;j<3;j++)box(j+12,()=>leaflet(256,497,0,408,j===2,true));
  box(15,()=>{
    const c=g.createRadialGradient(256,256,10,256,256,242);
    c.addColorStop(0,'#292617e4');c.addColorStop(.56,'#38341f88');c.addColorStop(1,'#34302000');
    g.fillStyle=c;g.fillRect(0,0,512,512);
  });
  // Late-season silver grass. Its dry blades curl out from a darker,
  // green heart. The seed heads lean over the top of the finer blades.
  box(7,()=>{
    for(let i=0;i<67;i++){
      const reach=r(-239,221),root=254+r(-52,52),height=r(184,428)-Math.abs(reach)*.43;
      const xt=256+reach,yt=493-height+r(.04,.74)*Math.abs(reach);
      const xk=root+(xt-root)*.411,yk=yt-r(.13,.72)*Math.abs(reach);
      g.beginPath();g.moveTo(root,505);g.quadraticCurveTo(xk,yk,xt,yt);
      g.quadraticCurveTo(xk+r(6,14),yk+5,root+r(3,9),505);
      const wash=g.createLinearGradient(0,489,0,yt);
      wash.addColorStop(0,i%3?'#595632':'#544328');
      wash.addColorStop(.67,['#afb059','#ceb56a','#9d833f','#827d3d','#b3934b'][i%5]);
      wash.addColorStop(1,i%2?'#cabd75':'#a39455');
      g.fillStyle=wash;g.fill();
    }
    for(let i=0;i<7;i++){
      const x=218+r(-139,169),y=r(75,167),tilt=r(-.56,.86)+(x-246)*.001;
      g.beginPath();g.moveTo(260,492);g.quadraticCurveTo(x-88*Math.sin(tilt),y+115,x,y);
      g.strokeStyle='#c4aa60';g.lineWidth=3.4;g.stroke();
      g.save();g.translate(x,y);g.rotate(tilt);
      line(0,21,0,-58,2,'#f1d69d');
      for(let j=0;j<64;j++){
        const u=r(),py=19-u*68,delta=(j%2?1:-1)*r(3,14)*(1-u*.77);
        line(0,py,delta,py-r(8,24),r(1,3),j%3?'#ecdbafc2':'#c69b5bdb');
      }
      g.restore();
    }
  });
  const t=new T.CanvasTexture(atlas);t.name='ruins-fall-foliage';t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return t;
}

function batch(){
  const xyz=[],normals=[],uv=[],color=[],index=[];
  function vertex(p,n,c,u,v){
    xyz.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
    color.push(c.r,c.g,c.b);uv.push(u,v);
  }
  function card(p,width,height,id,n,tint,shade=.52){
    const j=xyz.length/3,u=(id%4+.01)*.25,v=1-(Math.floor(id/4)+.99)*.25;
    const a=p.clone().addScaledVector(width,-.5),b=a.clone().add(width);
    const low=tint.clone().multiplyScalar(shade);
    vertex(a,n,low,u,v);vertex(b,n,low,u+.245,v);
    vertex(b.add(height),n,tint,u+.245,v+.245);vertex(a.add(height),n,tint,u,v+.245);
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  function blade(p,q,tip,width,c){
    const start=xyz.length/3;
    const side=tip.clone().sub(p).cross(up).normalize().multiplyScalar(width);
    const base=c.clone().multiplyScalar(.24),mid=c.clone().multiplyScalar(.75);
    for(const s of [-1,1])vertex(p.clone().addScaledVector(side,s),up,base,0,0);
    for(const s of [-1,1])vertex(q.clone().addScaledVector(side,.66*s),up,mid,0,0);
    vertex(tip,up,c,0,0);
    index.push(start,start+1,start+2,start+1,start+3,start+2,start+2,start+3,start+4);
  }
  // Parallel-transport the section on the bent branch; texture distance is
  // measured along the centre line. Widen and darken the buttress at grade.
  function bough(points,widths,sides,tint){
    let radial=V(.61,.2,-.76),travel=0;
    const repeat=Math.max(1,Math.round(widths[0]*TAU/.94));
    for(let i=0;i<points.length;i++){
      const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const axis=b.clone().sub(a).normalize();
      if(Math.abs(axis.dot(radial))>.97)radial=V(1,0,0);
      const binormal=axis.clone().cross(radial).normalize();
      radial=binormal.clone().cross(axis).normalize();
      travel+=p.distanceTo(a);
      const start=xyz.length/3;
      for(let k=0;k<=sides;k++){
        const t=TAU*k/sides,normal=radial.clone().multiplyScalar(Math.cos(t)).addScaledVector(binormal,Math.sin(t));
        const ridge=.065*Math.sin(t*5+travel*.32)+.046*Math.sin(9*t+travel*.71);
        const surface=p.clone().addScaledVector(normal,widths[i]*(1+ridge));
        const c=tint.clone().multiplyScalar((.57+Math.min(.45,Math.max(0,p.y)*.55))*(1+ridge*2));
        if(p.y<1.5)c.lerp(C(0x646238),.21*(1.5-p.y));
        vertex(surface,normal,c,k/sides*repeat,travel/1.81);
        if(i&&k){
          const next=start+k,prev=next-sides-1;
          index.push(prev-1,prev,next,prev-1,next,next-1);
        }
      }
    }
  }
  function attach(root,mat,name,cast=false,receive=true){
    const g=new T.BufferGeometry();
    for(const [id,values,stride] of [['position',xyz,3],['normal',normals,3],['uv',uv,2],['color',color,3]])
      g.setAttribute(id,new T.Float32BufferAttribute(values,stride));
    g.setIndex(index);g.computeBoundingSphere();
    const obj=new T.Mesh(g,mat);obj.name='ruins-'+name;obj.castShadow=cast;obj.receiveShadow=receive;
    root.add(obj);return obj;
  }
  return {card,blade,bough,attach};
}

// A tree is built from the root out. Clusters grow from bent secondary shoots;
// some old branches break off before reaching the canopy. Outside the garden
// only the main trunks, branches and the canopy silhouettes are necessary.
function grove(forest,wood,crown,distant,contact){
  const r=stream(620822),bark=C(0x998977),light=C(0xffffff);
  function tree(x,z,rad,h,spread,kind,outer=false,baseY=0){
    const pine=kind==='pine',gold=kind==='ginkgo',origin=V(x,0,z);
    const sticks=outer?forest:wood,leaves=outer?distant:crown;
    const angle=gold?Math.PI+.15:r(0,TAU);
    const sway=polar(angle,gold?2.94:h*r(.035,.142));
    const curve=polar(angle+1.52,h*r(.027,.059));
    const spine=t=>{
      const flex=Math.max(0,t-.12);
      return V(x,baseY+h*t,z).addScaledVector(sway,flex*1.27).addScaledVector(curve,Math.sin(flex*8)*Math.min(1,flex*6));
    };
    const trunk=outer?[-.03,.26,.54,.8,1]:[-.05,.017,.05,.122,.19,.255,.35,.47,.61,.75,.91,1];
    const widths=trunk.map(t=>rad*(t<.02?1.38:t<.06?1.12:1.02-.96*t));
    sticks.bough(trunk.map(spine),widths,outer?6:gold?26:18,bark);
    if(!outer){
      const d=rad*5.6;
      contact.card(V(x,.004,z+d*.5),V(d,0,0),V(0,0,-d),15,up,light,1);
      for(let i=0;i<11;i++){
        const a=i*TAU/11+r(-.21,.21),reach=rad*r(1.77,3.53),lift=rad*r(.47,1.26);
        const foot=(t,v,d=0)=>origin.clone().add(polar(a+d,reach*t,lift*v));
        const elbow=foot(.59,.087,.087);
        sticks.bough([foot(.14,.98),foot(.39,.23),elbow,foot(.83,.019,-.079),foot(1,-.084)],
          [rad*.37,rad*.29,rad*.159,.062,.023],8,bark);
        if(i%2)sticks.bough([elbow,foot(.73,.051,.246),foot(1.13,-.16,.31)],[.084,.047,.013],5,bark);
      }
    }
    const count=outer?12:gold?21:pine?16:15;
    for(let i=0;i<count;i++){
      const t=i/count;
      const turn=angle+i*2.4+r(-.43,.43);
      const archive=!outer&&kind==='maple'&&z===-22;
      const height=archive?.56+.35*t:(pine?.285:.252)+(pine?.685:.646)*t;
      const a=spine(height);
      // The trees have grown away from the nearby tiled eaves. Shorten the
      // entire branch on those bearings, including all its secondary shoots.
      const west=Math.cos(turn),north=Math.sin(turn);
      const gap=gold&&west<-.15&&north<-.09?.54:
        archive?(west<-.27?.62:north>.42?.71:.86):
        !outer&&kind==='maple'&&z===-.4&&north<-.24?.69:
        !outer&&kind==='pine'&&z===-25&&west>.15?.84:1;
      const reach=spread*(1-(pine?.76:.53)*t)*r(.72,1.18)*gap;
      const lift=h*(pine?r(.014,.13):r(.17,.39))*(1-.55*t);
      const b=a.clone().add(polar(turn,reach*.33,lift*(pine?.09:.55)));
      const c=b.clone().add(polar(turn+r(-.37,.37),reach*.37,lift*(pine?.09:.13)));
      const tip=c.clone().add(polar(turn+r(-.31,.31),reach*.28,lift*(pine?.82:.32)));
      const radius=rad*r(.24,.41)*(1-t*.68);
      if(outer)sticks.bough([a,c,tip],[radius,.052,.01],4,bark);
      else sticks.bough([a,b,c,tip],[radius,radius*.68,radius*.41,.021],8,bark);
      if(!outer&&i===1&&!gold)continue;
      const n=outer?4:pine?5:6;
      for(let j=0;j<n;j++){
        const q=(j+.2)/n;
        const base=(outer?a:b).clone().lerp(c,Math.min(1,q*1.75));
        if(q>.57)base.lerp(tip,(q-.57)*2.28);
        const bearing=turn+(j%2?1:-1)*r(.58,1.29);
        const len=spread*r(.19,.42)*(1-.54*t)*gap;
        const rise=len*(pine?r(.08,.32):r(.46,.92));
        const knee=base.clone().add(polar(bearing,len*.61,rise*.27));
        const end=knee.clone().add(polar(bearing+r(-.49,.49),len*.39,rise*.73));
        if(!outer)sticks.bough([base,knee,end],[radius*.46,radius*.24,.011],5,bark);
        const patches=outer?2:pine?4:5;
        const shade=(.64+.5*t)*r(.85,1.2);
        const color=pine?new T.Color(1.23,1.49,1.27):new T.Color(1.14,r(.81,1.19),r(.76,1.29));
        color.multiplyScalar(shade);
        for(let k=0;k<patches;k++){
          const theta=bearing+(k-1.5)*1.34+r(-.49,.49);
          const start=base.clone().lerp(end,.27+.65*k/patches);
          const size=spread*r(.3,.5)*(outer?1.54:1)*(1-t*.29)*Math.sqrt(gap);
          const normal=polar(theta,.47,.76).normalize();
          const width=polar(theta+1.57,size*r(1.04,1.45),r(-.28,.29));
          const tall=pine?r(.17,.76):r(.33,1.06);
          const growth=polar(theta,size*(1.13-.6*tall),size*tall);
          const id=gold?Math.floor(r(0,3)):pine?r()<.5?5:6:r()<.5?3:4;
          leaves.card(start.addScaledVector(growth,-.14),width,growth,id,normal,color,pine?.47:.56);
        }
      }
    }
  }
  for(const t of trees)tree(...t);
  // Low, wind-bent bough over the western edge of the processional walk.
  // Grow the shoots from one continuous limb, above head and weapon height.
  const pick=stream(731);
  const branch=[V(-8.55,3.09,7.8),V(-7.88,4.25,6.19),V(-7.94,4.56,4.89),
    V(-6.3,5.28,3.51),V(-5.72,5.4,1.77),V(-4.64,5.8,.2),V(-4.28,5.88,-1.25)];
  wood.bough(branch,[.33,.278,.208,.157,.098,.058,.012],11,bark);
  for(let i=0;i<(branch.length-2)*4;i++){
    const j=1+Math.floor(i/4);
    const a=branch[j].clone().lerp(branch[j+1],(i%4)*.25);
    const reach=pick(1.23,2.8)*(i%2?1:-1);
    const b=a.clone().add(V(reach*.53,pick(.02,.84),pick(-.82,.26)));
    const c=b.clone().add(V(reach*.47,pick(-.68,.7),pick(-1.22,-.25)));
    wood.bough([a,b,c],[.065,.041,.005],5,bark);
    for(let k=0;k<12;k++){
      const angle=pick(0,TAU),size=pick(.59,1.42),t=pick(.06,1.03);
      const p=b.clone().lerp(c,t).add(polar(angle,pick(.05,.66),pick(-.2,.23)));
      crown.card(p,polar(angle+1.57,size),polar(angle,size*.68,pick(-1.2,.88)),
        k%3,polar(angle,.39,.83).normalize(),new T.Color(1.18,.814,.52),.69);
    }
  }
  for(const s of [-1,1])for(const east of [false,true]){
    const edge=east?39:28;
    for(let u=-edge;u<edge;u+=r(4.1,8.5)){
      const setback=r(3.4,11),x=east?s*(28+setback):u,z=east?u:s*(39+setback);
      const h=r(7.9,17.9);
      if(east&&s>0)continue;
      tree(x,z,h*.023,h,h*r(.21,.36),r()<.875?'pine':'maple',true);
    }
  }
  // The pines on this side have taken root on shelves in the cliff face.
  tree(34.4,4.6,.24,8.7,4.8,'pine',true,-6.4);
  tree(33.2,-8,.16,6.2,3.2,'pine',true,-5.9);
  tree(31.1,-20,.23,10,4.7,'pine',true,-2.6);
  tree(31.9,22,.27,12,5.1,'pine',true,-2.3);
}

// Beyond the individually modelled outer pines, canopy is continuous. A
// tiled multiscale field supplies both small breaks in the silhouette and
// dense, uneven masses of foliage on the slopes. Only one draw for 3 ridges.
function woodedSlope(){
  const w=1024,h=256,rgba=new Uint8Array(w*h*4),r=stream(4373);
  const noise=new Float32Array(w*h);
  for(let i=0;i<noise.length;i++)noise[i]=r();
  function sample(x,y,n){
    const a=Math.floor(x/n),b=Math.floor(y/n);
    const u=x/n-a,v=y/n-b;
    const i=a%(w/n),j=(a+1)%(w/n),top=b*w,bot=((b+1)%(h/n))*w;
    return (noise[top+i]*(1-u)+noise[top+j]*u)*(1-v)+(noise[bot+i]*(1-u)+noise[bot+j]*u)*v;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const large=sample(x,y,64),medium=sample(x,y,16),small=sample(x,y,4);
    const grain=sample(x,y,2)*.44+noise[y*w+x]*.56;
    const n=large*.23+medium*.31+small*.21+grain*.25;
    const silhouette=203+medium*18+small*20+grain*13;
    const c=85+n*161,ochre=Math.max(0,(medium*.55+large*.45)-.585)*210;
    const k=(y*w+x)*4;
    rgba[k]=Math.min(255,c*.82+ochre);rgba[k+1]=c;
    rgba[k+2]=c*.88-ochre*.41;rgba[k+3]=y<silhouette?255:0;
  }
  const tex=new T.DataTexture(rgba,w,h);
  tex.wrapS=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
  tex.name='ruins-wooded-slope';tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  return tex;
}

function mountains(root){
  const mesh=new T.BufferGeometry();
  const points=[],rgb=[],uv=[],indices=[],rings=360;
  for(let layer=0;layer<3;layer++){
    const start=points.length/3;
    const color=C([0x314458,0x43596a,0x526577][layer]);
    const mist=C([0xb9cedf,0xb7c7da,0xd5daed][layer]);
    const distance=[70,92,119][layer],p=layer*2.58;
    for(let i=0;i<=rings;i++){
      const a=TAU*i/rings;
      const slope=.084*Math.sin(3*a+p)+.057*Math.cos(7*a-p)+.027*Math.sin(14*a-p)
        +.015*Math.cos(29*a+p)+.008*Math.sin(57*a+p)+.004*Math.cos(89*a);
      const h=distance*(.293+.147*layer+.053*Math.sin(a)+slope);
      const d=distance*(1+.058*Math.cos(6*a+p)+.021*Math.cos(16*a+p));
      for(let j=0;j<=4;j++){
        const t=j/4;
        const v=polar(a,d*(.885+.12*t+.032*Math.sin(11*a+t*7)),h*t-4*(1-t));
        const mistDepth=(1-t)**1.48*(.63+.24*Math.sin(5*a+p))
          +.21*Math.exp(-36*(t-.54+.136*Math.sin(11*a+p))**2);
        const modulation=.85+.14*Math.sin(8*a+p)+.073*Math.cos(25*a-t*3);
        const tint=color.clone().multiplyScalar(modulation).lerp(mist,mistDepth);
        points.push(v.x,v.y,v.z);rgb.push(tint.r,tint.g,tint.b);
        uv.push(i/rings*(6+layer)+layer*.301,t);
        if(j&&i){
          const k=start+i*5+j;
          indices.push(k-1,k,k-5,k-5,k-6,k-1);
        }
      }
    }
  }
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3));
  mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));mesh.setIndex(indices);
  mesh.computeBoundingSphere();
  const mass=new T.Mesh(mesh,new T.MeshBasicMaterial({side:T.DoubleSide,map:woodedSlope(),alphaTest:.34,vertexColors:true}));
  // Keep the far ridge distinguishable from the sky even at the far gate.
  mass.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 ridgePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n ridgePos=position;');
    shader.fragmentShader='varying vec3 ridgePos;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
      #if defined( USE_FOG ) && defined( FOG_EXP2 )
      float hillAir=1.-exp(-fogDensity*fogDensity*.205*vFogDepth*vFogDepth);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.744,.807,.898),hillAir*.92);
      vec3 ray=normalize(ridgePos-cameraPosition);
      float band=ray.y+.033*sin(15.*ray.x)+.017*sin(27.*ray.z+9.*ray.x);
      float mist=exp(-110.*(band-.259)*(band-.259))*(.34+.13*sin(38.*ray.x+ray.y*11.));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.755,.821,.908),mist);
      float sun=pow(max(.0,dot(ray,normalize(vec3(-53.,32.,-58.)))),52.);
      gl_FragColor.rgb+=sun*vec3(.238,.177,.122);
      #endif`);
  };
  mass.name='ruins-mountain-ridges';root.add(mass);
}

// The fallen leaves occupy windrows rather than an evenly noisy ground plane.
// Reject stair treads, enclosed spaces and the bases of existing obstructions.
function garden(colliders,shrubs,litter,contact,fall,blades){
  const r=stream(73639),white=C(0xffffff);
  const rocks=colliders.filter(c=>c.h>.04&&c.y0<1);
  const free=(x,z,d)=>Math.abs(x)<27.68-d&&Math.abs(z)<38.7-d&&
    !(Math.abs(x+18)<4.5+d&&Math.abs(z+11.5)<8+d)&&
    !(x>26-d&&Math.abs(Math.abs(z)-13.765)<1.84+d)&&
    !(Math.abs(x)<11.7+d&&Math.abs(z+14)<7.2+d)&&
    !(Math.abs(x)<8.1+d&&Math.abs(z-24)<3.1+d)&&
    !(x>15.9-d&&x<23.1+d&&Math.abs(z-.5)<13.65+d)&&
    !(Math.abs(x+18)<4.2+d&&Math.abs(z-1)<4.2+d)&&
    !rocks.some(c=>Math.abs(x-c.x)<c.hx+d&&Math.abs(z-c.z)<c.hz+d);
  const clumps=new Set();
  function sprout(x,z,h,woody=false){
    const key=Math.floor(x*4)*1000+Math.floor(z*4);
    if(clumps.size>=2190||clumps.has(key)||!free(x,z,h*.48))return;
    clumps.add(key);
    const p=V(x,-.016,z),heading=r(0,TAU),id=r()<.68?8:9;
    const tint=new T.Color(r(1.26,2.13),r(.94,1.18),r(.59,.86));
    const n=woody?11:4;
    for(let i=0;i<n;i++){
      const a=heading+i*2.399,t=h*r(.54,1.18);
      const w=t*r(.79,1.27);
      const rise=polar(a,t*r(.16,.54),t);
      const type=woody?(r()<.4?10:11):id;
      shrubs.card(p,polar(a+1.57,w),rise,type,polar(a,.42,.88).normalize(),tint,.37);
    }
    contact.card(V(x,.004,z+h*.71),V(h*1.57,0,0),V(0,0,-h*1.42),15,up,white,1);
  }
  function leaf(x,z,id,age){
    if(!free(x,z,.102))return;
    const a=r(0,TAU),size=r(.099,.178);
    const y=r(.006,.016);
    const c=new T.Color(1,r(.75,1.12),r(.74,1.12)).multiplyScalar(age);
    litter.card(V(x,y,z),polar(a,size*r(.83,1.02)),polar(a+1.57,size,r(0,.016)),id,up,c,.72);
  }
  for(const [x,z,rad,h,spread,kind] of trees){
    const gold=kind==='ginkgo',pine=kind==='pine';
    for(let j=0;j<(gold?104:43);j++){
      const a=r(0,TAU),d=rad+r(.1,1.43);
      sprout(x+Math.cos(a)*d,z+Math.sin(a)*d,r(.19,.57),j%8===0);
    }
    for(let j=0;j<(gold?184:pine?29:96);j++){
      const a=r(0,TAU),d=rad+spread*r(.04,1.48);
      const xx=x+Math.cos(a)*d+(gold?-.72:0),zz=z+Math.sin(a)*d;
      const n=r(4,22);
      for(let i=0;i<n;i++){
        const u=r(0,TAU),f=r(.016,1.23);
        const id=pine||r()<.15?13:gold?12:14;
        leaf(xx+Math.cos(u)*f*1.29,zz+Math.sin(u)*f*.76,id,r(.36,1.14));
      }
    }
    // Clear enough for a tumbling leaf. Its whole footprint fits the check.
    if(!pine)for(let i=0;i<(gold?32:12);i++){
      const a=r(0,TAU),d=spread*r(.29,.93);
      const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
      if(!free(px,pz,.76))continue;
      fall.push({x:px,z:pz,id:gold?12:14,phase:r(),h:h*r(.44,.71),period:r(9.4,16.5),size:r(.084,.151)});
    }
  }
  for(const s of [-1,1])for(const east of [false,true]){
    const n=east?38:27;
    for(let u=-n;u<n;u+=r(.13,.47)){
      const h=.27+.42*(.5+.5*Math.cos(u*.45+s))+r(-.08,.12);
      const d=(east?28:39)-r(.69,1.41),x=east?d*s:u,z=east?u:d*s;
      sprout(x,z,h,r()<.22);
      if(r()<.62)sprout(x+r(-.76,.76),z+r(-.76,.76),h*.56);
      for(let j=0;j<4;j++)leaf(x+r(-.89,.89),z+r(-.89,.89),13,r(.17,.64));
    }
  }
  // Irregular pockets of grass near cracked paving and the foot of the
  // stair plinths. Keep the centre of each through passage legible.
  for(const [x,z,length,h] of [[-7.4,29,2.1,.61],[8.4,30,2.6,.59],
    [-5.3,18.2,1.7,.45],[6.9,19.1,2.05,.57],[-11.5,13,2.48,.71],
    [12.72,10.32,1.94,.47],[-3.64,9.26,1.48,.32],[5.2,3.25,1.36,.42],
    [-6.39,4.77,2.04,.48],[-5.7,-5.44,2.12,.63],[6.13,-5.73,1.72,.69],
    [-12.6,-10,1.33,.46],[13,-17.37,1.6,.58],[-15,-26.5,2.3,.58],
    [6,-24,1.8,.59],[-5.7,-29,1.61,.4],[23,21,2.1,.59],[-22,28,1.6,.7]]){
    const a=r(0,TAU);
    for(let j=0;j<49;j++){
      const t=r(-1,1),d=length*t,w=r(-.75,.75);
      const xx=x+d*Math.cos(a)-w*Math.sin(a),zz=z+d*Math.sin(a)+w*Math.cos(a);
      sprout(xx,zz,h*r(.62,1.23)*(1-.64*Math.abs(t)),j%7===0);
    }
  }
  for(const b of rocks){
    if(b.h<.28||b.y0>.21||b.hx>26||b.hz>37)continue;
    for(const s of [-1,1])for(const side of [false,true]){
      const w=side?b.hz:b.hx;
      for(let t=-w;t<w;t+=r(.33,.7)){
        const h=r(.14,.51);
        const x=b.x+(side?(b.hx+h*.73)*s:t);
        const z=b.z+(side?t:(b.hz+h*.73)*s);
        if(!free(x,z,.09))continue;
        sprout(x,z,h,r()<.13);
        if(r()<.34)sprout(x+r(-.48,.48),z+r(-.47,.47),h*.64);
        for(let i=0;i<3;i++)leaf(x+r(-.35,.35),z+r(-.35,.35),13,r(.25,.82));
      }
    }
  }
  regrowth(free,shrubs,blades,contact,leaf,clumps);
  // Leaves caught against stair nosings and along the edge of the puddles.
  for(let i=0;i<380;i++){
    const x=r(-3.83,3.83),z=(i%5)*2-2.97+.32*x+.59*Math.sin(x*2.3)+r(-.58,.58);
    leaf(x,z,r()<.51-.09*x?12:14,r(.73,1.5));
  }
  for(let i=0;i<196;i++){
    const j=i%8,x=(i%3?1:-1)*r(.38,3.65),a=r(0,TAU),s=r(.109,.205);
    const pos=V(x,.16*(j+1)+r(.007,.013),-4-.4*j+r(-.122,.069));
    litter.card(pos,polar(a,s),polar(a+1.57,s,.005),r()<.48?12:14,up,white,.78);
  }
}

// The outer drifts fill the old beds. At the edges the plants trail off
// in little runs along the broken bond, leaving the worn centre legible.
function regrowth(free,shrubs,blades,contact,leaf,clumps){
  const r=stream(368783),white=C(0xffffff),fresh=C(0x8e9b4c),oat=C(0xd3b16b);
  const silhouettes=new Set();
  // One set of slender three-dimensional blades per local group, with
  // smaller silhouette sprays filling in among them at middle distance.
  function tuft(x,z,h,dry,show=false,crack=false){
    const key=Math.floor(x*4)*1000+Math.floor(z*4);
    if(clumps.has(key)||!free(x,z,h*.84))return;
    clumps.add(key);
    const bearing=r(0,TAU),base=V(x,-.005,z),id=crack?8:r()<dry?7:r()<.55?9:8;
    const warmth=r();
    const tint=id===7?new T.Color(.71+warmth*.45,.86+warmth*.13,.82-warmth*.23):
      new T.Color(r(1.16,2.07),r(.94,1.41),r(.65,1.03));
    const woody=id===9&&h>.54&&dry<.64;
    const n=crack?2:woody?6:h>.55?4:3;
    for(let j=0;j<n;j++){
      const a=bearing+2.40*j+r(-.31,.34),len=h*r(.72,1.084),width=h*r(.92,1.33);
      const kind=woody&&j%2?11:j===1&&id===7?8:id;
      const color=kind===8&&id===7?new T.Color(2.17,1.64,.91):tint;
      const top=polar(a,len*r(.09,.3),len);
      top.x+=.09*h;
      shrubs.card(base,polar(a+1.57,width),top,kind,polar(a,.36,.93).normalize(),color,.39);
    }
    if(!crack&&h>.286){
      const radius=h*.92;
      contact.card(V(x,.003,z+radius*.5),V(radius*1.32,0,0),V(0,0,-radius),15,up,white,.85);
    }
    const slot=Math.floor(x*1.33)*1000+Math.floor(z*1.33);
    if(silhouettes.has(slot)||silhouettes.size>=792||!show)return;
    silhouettes.add(slot);
    for(let j=0;j<6;j++){
      const a=bearing+2.397*j,length=h*r(.52,1.21),spread=h*r(.23,.72);
      const foot=base.clone().add(polar(a,r(.01,.08)*h));
      const knee=foot.clone().add(polar(a+r(-.43,.43),spread*.26,length*r(.59,.84)));
      const tip=foot.clone().add(polar(a,spread,length*(1-.66*spread/h)));
      const c=fresh.clone().lerp(oat,Math.min(1,dry*.81+r(-.27,.44))).multiplyScalar(r(.46,1.19));
      blades.blade(foot,knee,tip,Math.min(.014,.007+h*.01),c);
    }
  }
  function drift(x,z,radius,h,angle,moisture,strands=12){
    const cos=Math.cos(angle),sin=Math.sin(angle);
    for(let j=0;j<strands;j++){
      const a=r(0,TAU),length=radius*Math.sqrt(r()),along=length*Math.cos(a);
      const across=length*Math.sin(a)*.62+.17*Math.sin(along*3.12);
      const px=x+along*cos-across*sin,pz=z+along*sin+across*cos;
      const height=h*r(.62,1.34)*(1-.45*length/radius);
      tuft(px,pz,height,.91-moisture,j%3===0);
      if(r()<.36)leaf(px+r(-.35,.34),pz+r(-.36,.29),r()<.3?14:13,r(.31,.81));
    }
  }

  // Taller ferns at the collapsed structures, brown seed heads in the
  // strips that receive afternoon sun. No growth on the raised plinths.
  for(const [x,z,radius,h,direction,damp] of [
    [-8.6,-5.29,3.6,1.01,-.32,.66],[-5.55,-4.13,2.02,.75,.42,.25],
    [-11.95,-3.71,1.96,.97,-.91,.51],[6.94,-5.12,3.17,.78,.18,.56],
    [14.6,8.83,3.72,.91,1.45,.18],[17.93,14.68,2.81,.83,.04,.4],
    [23.9,10.86,2.25,.98,1.68,.61],[23.97,5.5,2.49,.86,1.5,.43],
    [-15.19,11.23,2.61,.94,.45,.55],[-20.68,12.68,2.12,.87,1.68,.22],
    [-20.94,-12.3,3.41,1.03,1.74,.55],[-15.1,-13.4,3.19,.97,1.15,.44],
    [-6.71,11.5,2.63,.73,-.56,.46],[-8.31,4.89,2.04,.88,.59,.35],
    [-9.87,9.64,2.67,.78,1.94,.66],[10.89,.15,2.91,.74,1.02,.41],
    [6.18,6.94,2.39,.92,1.64,.11],[-5.49,6.59,2.26,.69,1.91,.22],
    [6.12,30.11,2.94,.89,.42,.15],[-7.64,29.28,3.34,.86,-.41,.29],
    [6.89,19.32,2.41,.76,-.37,.45],[-5.61,19.63,2.11,.81,-.22,.16],
    [-8.38,-27.19,3.5,.82,-.32,.57],[5.04,-29.17,2.86,.71,.16,.36]
  ])drift(x,z,radius,h,direction,damp,64);

  // Trail-edge fragments and the unpaved beds spread in contiguous,
  // uneven patches. Concentrate the highest growth away from the aisles.
  for(let j=0;j<508;j++){
    const x=r(-27.32,27.25),z=r(-38.28,38.26),axis=Math.abs(x);
    if(axis<4.53||!free(x,z,.15))continue;
    const edge=Math.min(Math.abs(x+18)-1.94,Math.abs(axis-12.97)-1.11,
      Math.abs(z-16.5)-1.39,Math.abs(z-3.45)-1.42,Math.abs(z+26.02)-1.25,
      Math.abs(z+32)-1.34);
    const density=.5+.25*Math.sin(.67*x+.4*z)+.25*Math.cos(.34*x-.53*z);
    const h=edge<0?r(.16,.43):.34+.47*density;
    const w=r(.92,2.09);
    drift(x,z,w,h,r(-1.64,1.55),density*.54,Math.round(8+10*density));
  }
  // Follow both drip lines around the outer corridors. On the dry side
  // the bed is sparse and low. The shaded edges carry larger fern fans.
  for(const s of [-1,1]){
    for(let t=-23;t<27;t+=r(1.73,4.43)){
      const x=s*(24.76+1.25*Math.sin(.41*t+s));
      drift(x,t,r(1.05,2.46),r(.54,.92),r(.92,2.06),s>0?.57:.28,18);
    }
    for(let t=-4.3;t<20;t+=r(1.43,3.84)){
      const x=s*(4.38+.44*Math.sin(t*.66+s));
      drift(x,t,r(.77,1.73),r(.37,.64),r(1.16,1.83),r(.04,.58),15);
    }
  }
  // Joints in the local courtyard atlas occur at 10 / 355 / 694 pixels.
  // The batching kit uses a 2.34 m repeat, projected on the X / -Z plane.
  for(let j=0;j<118;j++){
    const z=(Math.floor(r(-16,16))+[10,355,694][j%3]/1024)*2.34;
    const x=(j%2?-1:1)*r(1.3,4.19);
    for(let i=0;i<6;i++)tuft(x+r(-.57,.58),z+r(-.012,.012),r(.08,.239),.48,i===1,true);
  }
}

// Animate only the small number in flight. Fold them flush with the ground
// and retire them there; the static litter occupies the same species zones.
function fallingLeaves(root,fall,material){
  const layer=batch(),white=C(0xffffff);
  for(const f of fall)layer.card(V(f.x,f.h,f.z),V(f.size,0,0),V(0,0,f.size),f.id,up,white);
  const leaves=layer.attach(root,material,'falling-leaves');
  leaves.frustumCulled=false;
  const pos=leaves.geometry.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  return function update(t){
    for(let i=0;i<fall.length;i++){
      const f=fall[i],phase=(f.phase+t/f.period)%1;
      const spin=f.phase*81+t*2.17;
      const x=f.x+Math.sin(spin*.65)*.29+Math.sin(t*.94)*.19;
      const z=f.z+Math.sin(spin*.84)*.38;
      const y=f.h*(1-phase)+.013;
      const tilt=Math.min(1,y*1.1)*Math.sin(spin)*1.48;
      const half=f.size*.5*Math.min(1,phase*14,(1-phase)*23);
      const ca=Math.cos(spin),sa=Math.sin(spin),dx=ca*half,dz=sa*half;
      const ax=-dz*Math.cos(tilt),az=dx*Math.cos(tilt),ay=half*Math.sin(tilt);
      pos.setXYZ(i*4,x-dx-ax,y-ay,z-dz-az);
      pos.setXYZ(i*4+1,x+dx-ax,y-ay,z+dz-az);
      pos.setXYZ(i*4+2,x+dx+ax,y+ay,z+dz+az);
      pos.setXYZ(i*4+3,x-dx+ax,y+ay,z-dz+az);
    }
    pos.needsUpdate=true;
    windShape(leaves.geometry);
  };
}

// Tiling bark. Channels carry the same broken grooves to the pigment and
// the bump map. A separate, larger field gives the lichen its patchy edges.
function barkTexture(){
  const size=512,pixels=new Uint8Array(size*size*4),r=stream(918232),field=new Float32Array(256*256);
  for(let i=0;i<field.length;i++)field[i]=r();
  const ease=t=>t*t*(3-2*t);
  function noise(u,v,w,h){
    const x=u*w,y=v*h,a=Math.floor(x),b=Math.floor(y),fx=ease(x-a),fy=ease(y-b);
    const i=a&(w-1),j=(a+1)&(w-1),top=(b&(h-1))*256,bot=((b+1)&(h-1))*256;
    return (field[i+top]*(1-fx)+field[j+top]*fx)*(1-fy)+(field[i+bot]*(1-fx)+field[j+bot]*fx)*fy;
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size,fine=noise(u,v,128,64);
    const x=u+noise(u,v,8,8)*.065+noise(u,v,32,16)*.017+fine*.005;
    const shade=noise(x,v,16,4)*.44+noise(x,v,32,8)*.33+noise(x,v,64,32)*.23;
    const cleft=Math.min(1,Math.abs(shade-.43)*13);
    const mix=Math.min(1,Math.max(0,(noise(x,v,8,16)*.7+noise(x,v,64,64)*.22+fine*.08-.684)*9));
    const base=26+cleft*(37+shade*47)+noise(x,v,128,32)*17+fine*17+r(-16,16);
    const n=(j*size+i)*4;
    pixels[n]=base+mix*19;pixels[n+1]=base*.868+mix*43;pixels[n+2]=base*.71+mix*32;pixels[n+3]=255;
  }
  const tex=new T.DataTexture(pixels,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
  tex.name='ruins-fissured-bark';tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
  return tex;
}

// The missing hip and threshold admit dry leaves. In the lee of the
// columns and the stone seat they settle in narrow, discontinuous banks.
function hallLitter(litter,colliders){
  const r=stream(84692),solid=colliders.filter(c=>c.y0<1.37&&c.h>1.31);
  for(const [cx,cz,rx,rz,n] of [[-6,-9,3,1.85,174],[-4.28,-11.13,.88,1.21,52],
    [-2.47,-14.99,1.16,1.02,62],[.03,-15.04,2.03,.28,42],[2.31,-15.08,.95,.48,27],
    [3.38,-8.63,.45,1.2,35],[-1.91,-8.3,2.01,1.16,54],[-6.47,-14.48,2.28,2,41]]){
    for(let i=0;i<n;i++){
      const t=r(0,TAU),u=r(.03,1),x=cx+rx*u*Math.cos(t),z=cz+rz*u*Math.sin(t);
      if(z> -7.095||solid.some(q=>Math.abs(x-q.x)<q.hx+.05&&Math.abs(z-q.z)<q.hz+.05))continue;
      const a=r(0,TAU),size=r(.074,.152);
      const tint=new T.Color(1,.83,.66).multiplyScalar(r(.19,.83));
      litter.card(V(x,1.28+r(.004,.009),z),polar(a,size),polar(a+1.57,size,r(.003,.022)),
        r()<.53?12:r()<.73?13:14,up,tint,.69);
    }
  }
}

// Separate the time-dependent terms in sin(time + phase) from the
// fixed canopy shape. Signed 16-bit coefficients preserve sub-mm motion.
// Only drifting leaves change their rest positions during the match.
function windShape(geometry){
  const p=geometry.attributes.position;
  let shape=geometry.attributes.windShape;
  if(!shape){
    shape=new T.BufferAttribute(new Int16Array(p.count*4),4,true);
    if(p.usage===T.DynamicDrawUsage)shape.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('windShape',shape);
  }
  const out=shape.array,smooth=T.MathUtils.smoothstep;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),phase=p.getX(i)*.58+p.getZ(i)*.51;
    const size=32767*smooth(y,.065,.85)*(.025+.066*smooth(y,1.5,8))/.091;
    out[4*i]=Math.round(size*Math.sin(phase));
    out[4*i+1]=Math.round(size*Math.cos(phase));
    out[4*i+2]=Math.round(size*Math.sin(phase*1.67));
    out[4*i+3]=Math.round(size*Math.cos(phase*1.67));
  }
  shape.needsUpdate=true;
}

export async function plantForest(root,colliders){
  const map=await sprays();
  const woodland=new T.Group();woodland.name='ruins-forest';root.add(woodland);
  const wood=batch(),forest=batch(),crown=batch(),distant=batch(),shrubs=batch(),litter=batch(),contact=batch(),fall=[];
  grove(forest,wood,crown,distant,contact);
  mountains(woodland);
  const blades=batch();
  garden(colliders,shrubs,litter,contact,fall,blades);
  hallLitter(litter,colliders);

  const options={side:T.DoubleSide,vertexColors:true};
  const bark=barkTexture();
  const trunks=wood.attach(woodland,new T.MeshStandardMaterial({...options,map:bark,bumpMap:bark,bumpScale:.017,roughness:.97}),'venerable-trees',true);
  trunks.userData.impactSurface='wood';indexTransportMesh(trunks);
  forest.attach(woodland,new T.MeshLambertMaterial({...options,color:0x695749}),'distant-trunks',false,false);
  const leaf=new T.MeshLambertMaterial({...options,map,alphaTest:.31});
  // Light a cluster using its crown normal regardless of which side of the
  // card is visible. Preserve a little transmitted light under the canopy.
  // The breeze peaks with the falling leaves and the archive banners.
  // No drift at ground contact, and only the leaf tips flex at the eaves.
  const sway={value:new T.Vector4()},drift={value:new T.Vector2()};
  leaf.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{groveSway:sway,groveDrift:drift});
    shader.vertexShader=`
      varying vec3 autumnPos;
      attribute vec4 windShape;
      uniform vec4 groveSway;
      uniform vec2 groveDrift;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      autumnPos=(modelMatrix*vec4(position,1.)).xyz;
      transformed.x+=dot(windShape,groveSway);
      transformed.z+=dot(windShape.xy,groveDrift);
    `);
    shader.fragmentShader='varying vec3 autumnPos;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
      .replace('#include <opaque_fragment>', `
        vec3 sunward=normalize(vec3(-53.,32.,-58.));
        vec3 ray=normalize(autumnPos-cameraPosition);
        float aureole=pow(max(0.,dot(ray,sunward)),9.);
        float thin=smoothstep(.27,3.4,autumnPos.y)*(.21+.77*aureole);
        float leafShade=clamp(dot(reflectedLight.directDiffuse,vec3(.6,1.8,.6)),0.,1.);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.63,.22)*(.134+thin*(.37+.7*leafShade));
        outgoingLight+=vec3(.038,.023,.008)*thin;
        #include <opaque_fragment>`);
  };
  leaf.customProgramCacheKey=()=> 'ruins-foliage';
  // Cutouts use depth writes. Let opaque walls and the nearer canopy
  // establish depth before the overlapping silhouettes on the far slopes.
  crown.attach(woodland,leaf,'canopy',true).renderOrder=2;
  distant.attach(woodland,leaf,'distant-forest',false,false).renderOrder=3;
  shrubs.attach(woodland,leaf,'understorey',true).renderOrder=1;
  const straw=new T.MeshLambertMaterial({...options});
  straw.onBeforeCompile=leaf.onBeforeCompile;
  straw.customProgramCacheKey=()=> 'ruins-grass-blades';
  blades.attach(woodland,straw,'meadow');
  litter.attach(woodland,leaf,'leaf-drifts').renderOrder=1;
  // Flat horizontal contact cards have one visible side at any fragment.
  // Preserve visibility from below, without submitting the entire patch twice.
  const shadow=new T.MeshBasicMaterial({...options,map,transparent:true,depthWrite:false,opacity:.57});
  shadow.forceSinglePass=true;
  contact.attach(woodland,shadow,'root-contact',false,false);
  for(const mesh of woodland.children){
    if(mesh.material===leaf||mesh.material===straw)windShape(mesh.geometry);
  }
  const fallUpdate=fallingLeaves(woodland,fall,leaf);
  function update(t){
    const a=.091*(.64+.36*Math.sin(t*.94));
    sway.value.set(Math.cos(t*2.17),Math.sin(t*2.17),.33*Math.cos(t*4.17),.33*Math.sin(t*4.17)).multiplyScalar(a);
    drift.value.set(-Math.sin(t*1.6),Math.cos(t*1.6)).multiplyScalar(a*.57);
    fallUpdate(t);
  }
  update(0);
  return {trunks,update};
}
