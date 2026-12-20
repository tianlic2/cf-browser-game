import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';


function texture(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  paint(c.getContext('2d'),w,h);
  const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m;
}
function radial(){
  return texture(256,256,g=>{
    const a=g.createRadialGradient(128,128,1,128,128,127);
    for(const [stop,alpha] of [[0,1],[.18,.74],[.54,.22],[1,0]])a.addColorStop(stop,'rgba(255,255,255,'+alpha+')');
    g.fillStyle=a;g.fillRect(0,0,256,256);
  });
}
export function hardCase(){
  const root=new T.Group(),lid=new T.Group(),locks=[],batches=new Map();
  const steel=(color,m=.52,r=.42)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r});
  const armor=steel(0x243036),rubber=steel(0x090e11,.12,.7),trim=steel(0x536169),gold=steel(0xc28226,.34,.34);
  const recess=steel(0x1a242a),lamp=new T.MeshBasicMaterial({color:0xffac45});
  const grain=texture(512,256,(g,w,h)=>{
    g.fillStyle='#e1e3e4';g.fillRect(0,0,w,h);
    for(let i=0;i<34000;i++){
      g.fillStyle=i%3?'#131e2717':'#ffffff54';g.fillRect(Math.random()*w,Math.random()*h,Math.random()*3,.9);
    }
    g.fillStyle='#43454a44';
    for(let i=0;i<220;i++)g.fillRect(Math.random()*w,Math.random()*h,Math.random()*14,.56);
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  for(const m of [armor,trim,gold,recess]){m.map=grain;m.bumpMap=grain;m.bumpScale=.0018}
  function box(parent,m,x,y,z,w,h,d,b=.018,spin=0){
    const a=w/2,c=h/2,r=Math.min(b,a*.46,c*.46,d*.24);
    let geo;
    if(r){
      const s=new T.Shape(),l=a-r,k=c-r,q=r*1.4;
      s.moveTo(-l+q,-k);s.lineTo(l-q,-k);s.lineTo(l,-k+q);s.lineTo(l,k-q);
      s.lineTo(l-q,k);s.lineTo(-l+q,k);s.lineTo(-l,k-q);s.lineTo(-l,-k+q);s.closePath();
      geo=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelSize:r,bevelThickness:r,bevelSegments:1});
      geo.translate(0,0,-d/2+r);
    }else geo=new T.BoxGeometry(w,h,d).toNonIndexed();
    geo.rotateZ(spin);geo.translate(x,y,z);
    if(!batches.has(parent))batches.set(parent,new Map());
    const group=batches.get(parent);if(!group.has(m))group.set(m,[]);
    group.get(m).push(geo);
  }
  root.add(lid);lid.position.set(0,.18,-.74);
  box(root,recess,0,-.2,0,3.84,.69,1.44,.06);
  box(root,rubber,0,-.51,0,3.91,.15,1.52);
  box(root,trim,0,.117,0,3.94,.069,1.52);
  box(root,lamp,0,.168,0,3.87,.033,1.5);
  box(root,recess,0,.194,0,3.63,.038,1.28);
  box(lid,armor,0,.14,.74,3.92,.277,1.53,.048);
  box(lid,rubber,0,.017,.74,3.95,.055,1.55);
  box(lid,recess,0,.28,.74,3.52,.035,1.1);
  box(lid,armor,0,.306,.74,2.03,.045,.87);
  box(lid,rubber,0,.004,.74,3.6,.062,1.27);
  for(const s of [-1,1]){
    box(root,armor,s*1.07,-.19,.723,1.55,.51,.084,.021);
    box(root,recess,s*1.12,-.195,.771,1.07,.345,.04);
    for(let j=0;j<8;j++)box(root,rubber,s*(.82+j*.094),-.20,.796,.034,.224,.024,.005,-.27);
    box(root,rubber,s*1.92,-.195,0,.12,.5,1.21);
    box(root,trim,s*1.986,-.167,0,.07,.12,.68);
    for(const side of [-1,1]){
      const x=s*1.82,z=side*.65;
      box(root,rubber,x,-.19,z,.34,.79,.35,.052);
      box(root,armor,x,-.185,side*.817,.235,.62,.041);
      box(root,gold,x,-.42,side*.845,.198,.078,.022);
      box(lid,rubber,x,.17,z+.74,.34,.35,.35,.045);
      box(lid,trim,x,.324,z+.74,.257,.064,.318);
    }
    for(const a of [.69,1.61]){
      box(root,rubber,s*a,-.18,.79,.212,.72,.16,.025);
      box(lid,rubber,s*a,.19,.74,.226,.358,1.65,.041);
      box(lid,armor,s*a,.36,.74,.143,.049,1.52);
      box(lid,gold,s*a,.198,1.569,.15,.046,.009);
    }
    for(let j=0;j<6;j++)box(lid,trim,s*(.881+j*.112),.309,.74,.05,.057,.89);
    const joint=new T.Group();root.add(joint);locks.push(joint);joint.position.set(s*1.14,.29,.848);
    box(joint,rubber,0,-.13,0,.37,.47,.146);
    box(joint,trim,0,-.132,.083,.31,.43,.066);
    box(joint,recess,0,-.117,.117,.244,.31,.05);
    box(joint,gold,0,-.19,.158,.212,.142,.053);
    box(joint,lamp,0,-.019,.152,.132,.028,.018);
    for(const a of [-1,1])box(joint,rubber,a*.112,.04,.125,.035,.035,.026);
    box(root,trim,s*.43,-.186,.809,.11,.22,.138);
    box(root,rubber,s*.43,-.193,.915,.093,.121,.11);
    for(let j=0;j<8;j++)box(root,j%2?gold:rubber,s*(.893+j*.078),-.45,.796,.067,.083,.015,.002,-.49);
  }
  box(root,rubber,0,-.19,.971,.892,.129,.121,.025);
  box(root,trim,0,-.21,1.032,.683,.061,.009);
  box(root,armor,0,-.17,.73,1.19,.49,.086);
  box(lid,recess,0,.147,1.517,1.05,.176,.05);
  for(const [parent,sets] of batches)for(const [mat,geos] of sets){
    parent.add(new T.Mesh(mergeGeometries(geos),mat));
  }
  // Recessed fasteners and white maintenance markings on the end armour.
  const bolts=new T.InstancedMesh(new T.CylinderGeometry(.022,.022,.014,6).rotateX(Math.PI/2),trim,16);
  let slot=0;
  for(const side of [-1,1])for(const x of [1.77,1.87])for(const y of [-.33,.035]){
    bolts.setMatrixAt(slot++,new T.Matrix4().makeTranslation(side*x,y,.845));
    bolts.setMatrixAt(slot++,new T.Matrix4().makeTranslation(side*(x-.37),y+.006,.798));
  }
  root.add(bolts);
  const label=texture(1024,186,g=>{
    g.fillStyle='#121c21';g.fillRect(0,0,1024,186);
    g.fillStyle='#ffb13e';
    for(let j=0;j<3;j++){g.beginPath();g.moveTo(36+j*55,152);g.lineTo(94+j*55,32);g.lineTo(134+j*55,32);g.lineTo(76+j*55,152);g.fill()}
    g.fillStyle='#d2d9d9';g.font='900 112px Arial';g.fillText('UT–07',279,134);
    for(let j=0;j<38;j++)g.fillRect(721+j*7,35,1+(j*37%6),112);
  });
  for(const top of [true,false]){
    const tag=new T.Mesh(new T.PlaneGeometry(top?1.1:.94,top?.26:.144),new T.MeshBasicMaterial({map:label}));
    tag.position.set(0,top?.331:.15,top?.74:1.546);tag.rotation.x=top?-Math.PI/2:0;lid.add(tag);
  }
  const caution=texture(800,130,g=>{
    g.fillStyle='#182026';g.fillRect(0,0,800,130);
    g.fillStyle='#bec5c7';g.font='700 83px Arial';g.fillText('AIR CARGO   //   04',18,96);
  });
  const tag=new T.Mesh(new T.PlaneGeometry(.54,.085),new T.MeshBasicMaterial({map:caution}));
  tag.position.set(0,-.372,.778);root.add(tag);
  return {root,lid,locks,lamp};
}
const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b);
export function hangar(canvas,environment){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,40);
  scene.environment=environment;scene.environmentIntensity=.35;
  const {root,lid,locks,lamp}=hardCase();scene.add(root,new T.HemisphereLight(0xe6f6ff,0x486079,.59));
  for(const [x,y,z,c,p] of [[2,5,-3,0xcceeff,5],[-4,3,2,0xdcedff,1.52],[4,.6,1,0xff8733,1.64]]){
    const key=new T.DirectionalLight(c,p);key.position.set(x,y,z);scene.add(key);
  }
  const map=radial(),sprite=(color,w,h,shadow=false)=>{
    const o=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,
      blending:shadow?T.NormalBlending:T.AdditiveBlending}));
    o.scale.set(w,h,1);scene.add(o);return o;
  };
  const shadow=sprite(0x000000,6,1.28,true);shadow.position.set(0,-.57,.15);
  const glow=sprite(0xffffff,6,3),seam=sprite(0xffffff,4.7,.22);
  const light=new T.PointLight(0xffffff,0,5);scene.add(light);
  const fog=Array.from({length:18},()=>sprite(0xadcce0,1,1));
  const motes=new T.BufferGeometry(),dots=new Float32Array(360*3);
  for(let i=0;i<dots.length;i++)dots[i]=Math.random()*10-5;
  motes.setAttribute('position',new T.BufferAttribute(dots,3));
  const dust=new T.Points(motes,new T.PointsMaterial({size:.012,transparent:true,opacity:.48,depthWrite:false,color:0xffe6bc}));
  scene.add(dust);
  const spark=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}),128);
  const pivot=new T.Object3D();spark.frustumCulled=false;scene.add(spark);
  // Local particle field in the same camera space as the moving case.
  const corona=new T.Group();
  for(let i=0;i<3;i++){
    const ring=new T.Mesh(new T.TorusGeometry(1,.008+i*.003,5,96,Math.PI*1.67),
      new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    corona.add(ring);
  }
  const forks=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({
    color:0x9ceaff,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  const lines=new T.BufferAttribute(new Float32Array(6*16*6),3);
  forks.geometry.setAttribute('position',lines);forks.frustumCulled=false;
  scene.add(corona,forks);
  let raf=0,previous=0;
  function stop(){cancelAnimationFrame(raf);raf=0;canvas.hidden=true}
  function show({color='#ffaf4e',tier=0,impact=0,onLift,onEnd,fx=2,style}={}){
    stop();canvas.hidden=false;
    for(const m of [lamp,light,glow.material,seam.material,spark.material])m.color.set(color);
    let start=performance.now(),lifted=false;
    function frame(now){
      const t=(now-start)*.001,age=t-impact,live=!!tier;
      const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,1.6,2050/w);
      if(!w||!h){stop();return}
      if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w*ratio,h*ratio,false);
      const zoom=live?smooth(t,0,impact):0,open=live?smooth(age,-.12,.44):0;
      const fade=live?smooth(age,.05,.8):0;
      const flare=live?Math.exp(-Math.abs(age)*4)*fx*.5:0;
      const unlocked=live?smooth(t,.54,.88):0;
      camera.aspect=w/h;camera.fov=32+Math.max(0,1.55-w/h)*20;
      camera.updateProjectionMatrix();
      camera.position.set(0,2.32-.97*zoom,8.6-2.21*zoom+.24*flare);
      camera.lookAt(0,.19-.18*zoom,0);
      root.rotation.y=-.385+.053*Math.sin(now*.00055)+zoom*.43;
      root.position.set(live?0:.18,-.052-4.9*fade+.037*flare*Math.sin(112*t),0);
      lid.rotation.x=-1.88*open;
      locks.forEach((joint,i)=>joint.rotation.x=live?-1.98*smooth(t,.27+.305*i,.443+.305*i):0);
      const strength=unlocked*(1-fade);
      light.position.set(0,.68,1.53);light.intensity=(2*strength+flare*11)*fx*.5;
      glow.position.set(0,.26,1.36);glow.material.opacity=.06*strength+flare;
      seam.position.set(0,.133+open*.42,1.26);seam.material.opacity=(.15+.5*unlocked+.28*Math.sin(now*.002))*(1-fade);
      fog.forEach((o,i)=>{
        const f=(i%9)/9,j=i%2===1?1:-1,p=smooth(t,.63+f*.29,impact+.92);
        o.material.opacity=live?.23*Math.sin(Math.PI*p)*fx*.5:0;
        o.position.set(j*(.4+1.68*p+f),.13+p*p*(i%4)*.47,1.1+f);
        o.scale.set(1.1+2*p,.29+1.12*p,1);
      });
      dust.rotation.z=now*.000014;dust.visible=!!fx;
      spark.visible=live&&age>0&&age<1.68&&fx>0;
      if(spark.visible){
        const ice=style==='aurora',vortex=style==='eclipse';
        spark.material.opacity=(1-smooth(age,.26,1.68))*.94;
        for(let i=0;i<spark.count;i++){
          const a=i*2.4+(vortex?age*3:0),speed=1+(i*73%101)*.043,r=(vortex?Math.sqrt(age):age)*speed;
          pivot.position.set(Math.cos(a)*r,Math.sin(a)*r+age*(2-2.65*age),.7+(i%5)*age*.26);
          pivot.rotation.z=a-Math.PI/2;pivot.scale.set(ice?.038:.01,ice?.109:.057+speed*.017,.01);
          pivot.updateMatrix();spark.setMatrixAt(i,pivot.matrix);
        }
        spark.instanceMatrix.needsUpdate=true;
      }
      const myth=tier===6&&fx>0;
      corona.visible=myth&&age>-.36&&age<1.56;
      if(corona.visible){
        const solar=style==='solar'||style==='imperial',dark=style==='eclipse';
        const p=smooth(age,-.36,1.56);
        corona.position.set(0,.32,1.2);
        for(const [i,ring] of corona.children.entries()){
          ring.material.color.set(dark?0xce7bff:solar?0xffc257:0x74cfff);
          ring.material.opacity=Math.sin(Math.PI*p)*.82;
          ring.rotation.set(solar?.36*i:1.29+i*.18,.39*Math.sin(t+i),age*3+i*2.08);
          ring.scale.setScalar(.34+(dark?1-p:p)*2.36+.11*i);
        }
      }
      forks.visible=myth&&style==='thunder'&&age>-.54&&age<.78;
      if(forks.visible){
        forks.material.opacity=.64+.29*Math.sin(28*t);
        for(let i=0;i<6;i++){
          let x=0,y=.28;
          for(let j=0;j<16;j++){
            const u=(j+1)/16,k=(i*16+j)*2;
            lines.setXYZ(k,x,y,1.22);
            x=(i-2.5)*1.16*u+.14*Math.sin(i*12+j*38+Math.floor(t*17));
            y=.28+3*u+.18*Math.cos(j*17+i*24+t*13);
            lines.setXYZ(k+1,x,y,1.22);
          }
        }
        lines.needsUpdate=true;
      }
      if(live&&age>=0&&!lifted){lifted=true;onLift()}
      if(live&&age>=1.7){stop();onEnd();return}
      if(live||now-previous>32){renderer.render(scene,camera);previous=now}
      raf=requestAnimationFrame(frame);
    }
    frame(start);
  }
  return {show,stop};
}
