import {vapour} from './editions/aegis.js';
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
  const armor=steel(0x354856,.68,.45),rubber=steel(0x0d1319,.16,.73),trim=steel(0x82949d,.86,.37),gold=steel(0xde8921,.66,.33);
  const recess=steel(0x17222b,.42,.58),lamp=new T.MeshBasicMaterial({color:0xffac45});
  // Use the same chipped coating on the colour, height and roughness channels.
  let seed=5831;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const grain=texture(768,768,(g,w,h)=>{
    g.fillStyle='#babec1';g.fillRect(0,0,w,h);
    for(let i=0;i<88000;i++){
      g.fillStyle=i%3?'#11182033':'#ffffff88';g.fillRect(rand()*w,rand()*h,rand()*2.5,1.3);
    }
    for(let i=0;i<870;i++){
      const x=rand()*w,y=rand()*h;
      g.strokeStyle=i%2?'#0a111755':'#ffffffc4';
      g.lineWidth=.42+rand();g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()**4*44,y+rand()*6-3);g.stroke();
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  for(const m of [armor,trim,gold,recess,rubber]){
    m.map=grain;m.bumpMap=grain;m.bumpScale=.001;m.roughnessMap=grain;m.roughness*=1.28;m.vertexColors=true;
  }
  // Bolts have no painted vertex colours.
  const fastener=steel(0x9cabb2,.8,.27);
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
    // Keep broad faces dark at the joints. Bare chamfers catch the key light.
    if(m.vertexColors){
      const {position:v,normal:n,uv}=geo.attributes,colors=new Float32Array(v.count*3);
      for(let i=0;i<v.count;i++){
        const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
        const edge=Math.max(nx,ny,nz)<.97;
        const shade=(edge?1.86:.94)*(.75+.25*v.getY(i)/c);
        colors.fill(shade,i*3,i*3+3);
        uv.setXY(i,(nx>ny&&nx>nz?v.getZ(i):v.getX(i))+x,(ny>nz?v.getZ(i):v.getY(i))+y);
      }
      geo.setAttribute('color',new T.BufferAttribute(colors,3));
    }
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
  // Folded sheet-metal panel returns, hinge teeth, latch pins and recessed
  // lid runners. Static hardware shares the existing material batches.
  for(const side of [-1,1]){
    box(lid,recess,side*.424,.337,.74,.035,.014,.69,.003);
    for(let i=0;i<3;i++){
      const x=side*(.52+i*.047);
      box(lid,gold,x,.332,.74,.025,.014,.69,.003);
    }
    for(const z of [.15,1.33]){
      box(lid,rubber,side*.35,.304,z,.96,.023,.058,.004);
      box(lid,trim,side*.35,.318,z,.82,.01,.018,.002);
    }
    for(const x of [.69,1.61]){
      box(root,armor,side*x,-.19,.879,.128,.61,.021);
      box(root,recess,side*x,-.19,.893,.069,.488,.01);
      box(lid,trim,side*x,.377,.74,.029,.018,1.48,.003);
      for(const y of [-.41,.031])box(root,trim,side*x,y,.904,.041,.041,.013,.004);
    }
    for(const z of [-.43,.43]){
      box(root,armor,side*2,-.19,z,.068,.48,.14);
      box(root,rubber,side*2.04,-.19,z,.018,.32,.052);
    }
    const lock=locks[side===1?1:0];
    box(lock,trim,0,.056,.121,.25,.046,.055);
    box(lock,rubber,0,-.183,.187,.146,.033,.007);
    for(let j=-2;j<=2;j++)box(lock,trim,j*.025,-.183,.193,.011,.022,.007,.001);
    for(let j=0;j<7;j++)box(lid,recess,side*(.888+j*.103),.158,1.529,.051,.14,.025,.004,.28);
    box(root,lamp,side*1.82,-.409,.865,.129,.016,.016,.002);
    box(root,recess,side*.43,-.186,.882,.083,.146,.02);
  }
  for(let j=-8;j<=8;j++)box(root,rubber,j*.042,-.205,1.038,.018,.082,.019,.003);
  box(root,rubber,0,-.19,.971,.892,.129,.121,.025);
  box(root,trim,0,-.21,1.032,.683,.061,.009);
  box(root,armor,0,-.17,.73,1.19,.49,.086);
  box(lid,recess,0,.147,1.517,1.05,.176,.05);
  // Fitted graphite foam is visible on both halves during the hinge shot.
  // The low part of the moulding stays behind the raised gasket.
  const foamMap=texture(1024,384,(g,w,h)=>{
    g.fillStyle='#12191e';g.fillRect(0,0,w,h);
    for(let row=0;row<19;row++)for(let col=0;col<50;col++){
      const x=col*21+row%2*10,y=row*21;
      const d=g.createRadialGradient(x-3,y-5,0,x,y,11);
      d.addColorStop(0,'#485359');d.addColorStop(.59,'#222a30');d.addColorStop(1,'#0a1116');
      g.fillStyle=d;g.fillRect(x-10,y-10,21,21);
    }
    for(let i=0;i<32000;i++){g.fillStyle=i%2?'#090d1280':'#c8d4df26';g.fillRect(rand()*w,rand()*h,1.4,1.4)}
  });
  const foam=new T.MeshStandardMaterial({map:foamMap,bumpMap:foamMap,bumpScale:.004,roughness:.96});
  for(const upper of [true,false]){
    const insert=new T.Mesh(new T.PlaneGeometry(3.48,1.2),foam);
    insert.rotation.x=upper?Math.PI/2:-Math.PI/2;
    insert.position.set(0,upper?-.029:.215,upper?.74:0);
    (upper?lid:root).add(insert);
    for(const sign of [-1,1]){
      const parent=upper?lid:root,y=upper?-.047:.225,z=upper?.74:0;
      box(parent,recess,sign*1.76,y,z,.063,.063,1.24);
      box(parent,lamp,sign*1.75,y+(upper?-.035:.035),z,.013,.008,.74,.002);
      box(parent,rubber,0,y,z+sign*.605,3.54,.043,.046);
      box(parent,rubber,sign*1.19,y,z,.16,.042,1.21);
      box(parent,recess,sign*1.19,y,z,.205,.064,.17);
      box(parent,trim,sign*1.19,y,z,.126,.072,.066);
    }
  }
  for(const [parent,sets] of batches)for(const [mat,geos] of sets){
    parent.add(new T.Mesh(mergeGeometries(geos),mat));
  }
  // Recessed fasteners and white maintenance markings on the end armour.
  const bolts=new T.InstancedMesh(new T.CylinderGeometry(.022,.022,.014,6).rotateX(Math.PI/2),fastener,16);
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
    const tag=new T.Mesh(new T.PlaneGeometry(top?.74:.94,top?.26:.144),new T.MeshBasicMaterial({map:label}));
    tag.position.set(0,top?.331:.15,top?.74:1.546);tag.rotation.x=top?-Math.PI/2:0;lid.add(tag);
  }
  const caution=texture(800,130,g=>{
    g.fillStyle='#182026';g.fillRect(0,0,800,130);
    g.fillStyle='#bec5c7';g.font='700 83px Arial';g.fillText('AIR CARGO   //   04',18,96);
  });
  const tag=new T.Mesh(new T.PlaneGeometry(.54,.085),new T.MeshBasicMaterial({map:caution}));
  tag.position.set(0,-.372,.778);root.add(tag);
  // Silkscreen serials and the same enamel finish as the selected pool.
  for(const sign of [-1,1]){
    const badge=texture(512,140,g=>{
      g.fillStyle='#101920';g.fillRect(0,0,512,140);
      g.fillStyle='#c2d0d5';g.font='bold 44px monospace';g.fillText(sign<0?'SEAL   /  07':'MAX   48 KG',17,54);
      g.fillStyle='#819196';
      for(let j=0;j<64;j++)g.fillRect(17+7*j,77,2+j*23%5,48);
    });
    const plate=new T.Mesh(new T.PlaneGeometry(.51,.15),new T.MeshBasicMaterial({map:badge}));
    plate.position.set(sign*1.134,-.313,.819);root.add(plate);
  }
  return {root,lid,locks,lamp,armor,gold};
}
const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b);
export function hangar(canvas,environment){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,40);
  scene.environment=environment;scene.environmentIntensity=.095;
  const {root,lid,locks,lamp,armor,gold}=hardCase();scene.add(root,new T.HemisphereLight(0xe6f6ff,0x486079,.37));
  for(const [x,y,z,c,p] of [[-2,4,-3,0xb7dfff,1.62],[-4,3,2,0xdcedff,1.76],[4,.6,1,0xff8733,2.26]]){
    const key=new T.DirectionalLight(c,p);key.position.set(x,y,z);scene.add(key);
  }
  const map=radial(),sprite=(color,w,h)=>{
    const o=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending}));
    o.scale.set(w,h,1);scene.add(o);return o;
  };
  const footprint=texture(512,256,g=>{
    g.fillStyle='#fff';
    for(const [p,blur] of [[.88,4],[.64,19],[.49,31]]){
      g.filter='blur('+blur+'px)';g.globalAlpha=p;g.fillRect(76,60,360,136);
    }
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(5.86,3.12),new T.MeshBasicMaterial({
    color:0x000000,map:footprint,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-.59;root.add(shadow);
  const rim=new T.SpotLight(0xd0edff,18,9,.58,.85);
  scene.add(rim,rim.target);
  const strips=[-1,1].map(()=>sprite(0xffffff,.52,.14));
  const spill=sprite(0xffffff,4.2,1.24);
  const bloom=sprite(0xffffff,6.4,.056);
  const vent=sprite(0xffffff,3.6,.055);

  const sparksGeo=new T.BufferGeometry(),coords=new Float32Array(540*3);
  sparksGeo.setAttribute('position',new T.BufferAttribute(coords,3));
  const embers=new T.Points(sparksGeo,new T.PointsMaterial({map,size:.037,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  embers.frustumCulled=false;scene.add(embers);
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
  const charge=new T.Group();root.add(charge);
  const arcs=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(2*52*6),3);
  arcs.setAttribute('position',points);
  const current=new T.LineSegments(arcs,new T.LineBasicMaterial({transparent:true,depthWrite:false,
    blending:T.AdditiveBlending}));
  current.frustumCulled=false;charge.add(current);
  const tips=[sprite(0xffffff,.47,.32),sprite(0xffffff,.47,.32)];
  let raf=0,previous=0;
  function stop(){cancelAnimationFrame(raf);raf=0;canvas.hidden=true}
  function show({color='#ffaf4e',tier=0,impact=0,onLift,onEnd,fx=2,style,pool,duration=1.7,follow=false}={}){
    stop();canvas.hidden=false;
    for(const m of [lamp,light,glow.material,seam.material,spark.material,bloom.material,vent.material,spill.material,embers.material,...strips.map(s=>s.material)])m.color.set(color);
    armor.color.set(pool==='myth'?0x411b27:pool==='focus'?0x103954:0x354856);
    gold.color.set(pool==='myth'?0xffad54:pool==='focus'?0x53d8f1:0xde8921);
    for(const m of [current.material,...tips.map(s=>s.material)])m.color.set(color);
    const start=performance.now();let lifted=false;
    function frame(now){
      const t=Math.max(0,now-start)*.001,age=t-impact,live=!!tier;
      const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,1.6,2050/w);
      if(!w||!h){stop();return}
      if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w*ratio,h*ratio,false);
      const zoom=follow?1:live?smooth(t,0,impact):0,open=live?smooth(age,-.12,.32):0;
      const fade=live?smooth(age,.14,.76):0;
      const flare=live?Math.exp(-Math.abs(age)*4)*fx*.5:0;
      const unlocked=live?smooth(t,.54,.88):0;
      camera.aspect=w/h;camera.fov=32+Math.max(0,1.55-w/h)*20;
      camera.updateProjectionMatrix();
      camera.position.set(0,2.32-.97*zoom,8.6-2.21*zoom+.24*flare);
      camera.lookAt(0,.19-.18*zoom,0);
      root.visible=!follow&&fade<1;
      root.rotation.y=-.405+(fx?.05*Math.sin(now*.00055):0)+zoom*.45;
      rim.position.set(live?-3.6+zoom*6:Math.sin(now*.00062)*2,2.1,2.2);
      rim.target.position.x=rim.position.x*.48;rim.intensity=live?9:7;
      root.position.set(.18*(1-zoom),-.052-4.9*fade+.037*flare*Math.sin(112*t),0);
      lid.rotation.x=-1.88*open;
      locks.forEach((joint,i)=>joint.rotation.x=live?-1.98*smooth(t,.27+.305*i,.443+.305*i):0);
      const strength=unlocked*(1-fade);
      const heat=follow?0:(1-fade)*(.32+.68*unlocked);
      root.updateMatrixWorld();
      strips.forEach((o,i)=>{
        o.position.set(0,-.019,.165).applyMatrix4(locks[i].matrixWorld);
        o.material.opacity=heat*1.2;
      });
      charge.visible=live&&!follow&&tier>=5&&fx===2&&age<.035&&t>.75;
      for(const o of tips)o.visible=charge.visible;
      if(charge.visible){
        const f=smooth(t,.75,impact),end=1.74*(1-f);
        current.material.opacity=.36+.48*f;
        for(let i=0;i<2;i++){
          const sign=i?1:-1;
          let y=.16,x=sign*1.74;
          for(let j=0;j<52;j++){
            const k=(52*i+j)*2;
            points.setXYZ(k,x,y,1.045);
            x=sign*(1.74+(end-1.74)*(j+1)/52);
            y=.16+Math.sin((i*48+j)*386.7+Math.floor(t*21))*f*.042;
            points.setXYZ(k+1,x,y,1.045);
          }
          tips[i].position.set(x,y,1.05).applyMatrix4(root.matrixWorld);
          tips[i].material.opacity=.39+.59*f;
        }
        points.needsUpdate=true;
      }
      vent.position.set(0,.17,.824).applyMatrix4(root.matrixWorld);
      vent.material.rotation=-root.rotation.y*.24;vent.material.opacity=.83*heat;
      bloom.position.set(0,.15,1.16);bloom.material.opacity=follow?0:strength*.57+flare;
      spill.position.set(0,.32,.73);spill.material.opacity=follow?0:strength*open*1.6+flare*.43;
      light.position.set(0,.68,1.53);light.intensity=(2*strength+flare*11)*fx*.5;
      glow.position.set(0,.26,1.36);glow.material.opacity=.06*strength+flare;
      seam.position.set(0,.133+open*.42,1.26);seam.material.opacity=heat*(.4+.15*Math.sin(now*.002));
      fog.forEach((o,i)=>{
        const f=(i%9)/9,j=i%2===1?1:-1,p=smooth(t,.63+f*.29,impact+.92);
        o.material.opacity=live&&!follow?.23*Math.sin(Math.PI*p)*fx*.5:0;
        o.position.set(j*(.4+1.68*p+f),.13+p*p*(i%4)*.47,1.1+f);
        o.scale.set(1.1+2*p,.29+1.12*p,1);
      });
      dust.rotation.z=now*.000014;dust.visible=!!fx&&!follow&&fade<1;
      spark.visible=live&&age>0&&age<1.68&&fx>0;
      if(spark.visible){
        const ice=style==='aurora',vortex=style==='eclipse';
        spark.material.opacity=(1-smooth(age,.26,1.68))*.94;
        for(let i=0;i<spark.count;i++){
          const a=i*2.4+Math.sin(i*173)*.38+(vortex?age*3:0);
          const speed=1+(i*73%101)*.043,dt=Math.max(0,age-(i*71%103)*.00165);
          const r=(vortex?Math.sqrt(dt):dt)*speed;
          pivot.position.set(Math.cos(a)*r+.93*Math.sin(106*i),Math.sin(a)*r+dt*(2-2.65*dt),.7+(i%5)*dt*.26);
          pivot.rotation.z=a-Math.PI/2;
          const size=dt>0?.32+.67*((i*43)%61)/61:0;
          pivot.scale.set(ice?.027:.007,ice?.083:.012+speed*.012,.006).multiplyScalar(size);
          pivot.updateMatrix();spark.setMatrixAt(i,pivot.matrix);
        }
        spark.instanceMatrix.needsUpdate=true;
      }
      // Backlit, slow-moving cinders after the high velocity burst, drawn
      // behind the gun. The same clock governs the title, sound and exit.
      embers.visible=live&&age>0&&fx>0;
      if(embers.visible){
        const ice=style==='aurora',storm=style==='thunder';
        embers.material.opacity=smooth(age,0,.19)*.93;
        sparksGeo.setDrawRange(0,fx===1?90:tier>=5?540:230);
        for(let i=0;i<sparksGeo.drawRange.count;i++){
          const v=(i*17%113)/113,j=i*3;
          coords[j]=((i*71%541)/541-.5)*8+.24*Math.sin(age*1.2+i)+age*(storm?.42:.04);
          coords[j+1]=(((i*59%541)/541+age*(.04+.13*v)*(ice||storm?-1:1)+2)%1-.5)*5;
          coords[j+2]=v*4-1.8;
        }
        sparksGeo.attributes.position.needsUpdate=true;
      }
      if(live&&age>=0&&!lifted){lifted=true;onLift()}
      if(live&&age>=duration){stop();onEnd();return}
      if(live||now-previous>32||now===start){renderer.render(scene,camera);previous=now}
      if(live||fx)raf=requestAnimationFrame(frame);
    }
    frame(start);
  }
  let dais,sanctum;
  function throne(fx,dragon=false){
    stop();canvas.hidden=false;
    const renderStage=dragon?(sanctum??=kiln()):(dais??=olympus(environment));
    const start=performance.now();
    let value=0,last=-100;
    function draw(now){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h){stop();return}
      const ratio=Math.min(devicePixelRatio,1,1536/w);
      if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w*ratio,h*ratio,false);
      if(now-last>=48){
        value=T.MathUtils.damp(value,canvas.dataset.eclipse==='true'?1:0,6,(now-last)*.001);
        renderStage(renderer,fx?(now-start)*.001:0,w/h,value);
        last=now;
      }
      if(fx)raf=requestAnimationFrame(draw);
    }
    draw(start);
  }
  return {show,stop,throne};
}

// A separate storm sanctuary for Zeus, rendered through the existing vault
// context. The studio still owns the gun, so dragging never moves the horizon.
function olympus(environment){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.1,80);
  scene.name='zeus-olympus';
  scene.environment=environment;scene.environmentIntensity=.23;
  const clock={value:0},shade={value:0};
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{cloud:{value:vapour()},clock,shade},depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`uniform sampler2D cloud;uniform float clock,shade;varying vec2 v;
      void main(){
        vec2 q=v*vec2(1.31,1.)+vec2(clock*.004,0.);
        float n=texture2D(cloud,q).r*.62;
        n+=.26*texture2D(cloud,q*2.8+n+.005*clock).r;
        n+=.12*texture2D(cloud,q*8.-clock*.007).r;
        float horizon=exp(-abs(v.y-.43)*6.);
        float haze=smoothstep(.16,.89,n+horizon*.18);
        float light=exp(-3.7*length((v-vec2(.439,.552))*vec2(1.54,1.)));
        float shaft=pow(.5+.5*cos((v.x+.22*v.y)*36.+.32*clock),6.);
        vec3 ink=mix(vec3(.004,.011,.041),vec3(.063,.139,.30),haze);
        vec3 dawn=mix(vec3(1.,.65,.31),vec3(.21,.37,1.),shade);
        ink+=light*(.55+haze)*(.29+.71*horizon)*mix(vec3(.18,.37,.68),dawn,horizon);
        ink+=shaft*light*.092*dawn;
        gl_FragColor=vec4(ink*.61,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
  const stone=new T.MeshStandardMaterial({color:0x394967,roughness:.38,metalness:.42});
  const brass=new T.MeshStandardMaterial({color:0xe8b863,roughness:.29,metalness:.86});
  const light=new T.MeshBasicMaterial({color:0xeeb96a});
  const groups=new Map([[stone,[]],[brass,[]],[light,[]]]);
  function drum(x,y,z,r,h,mat,taper=1,n=48){
    groups.get(mat).push(new T.CylinderGeometry(r*taper,r,h,n).translate(x,y,z));
  }
  // Stepped circular podium with concentric inlaid edges and ribbed columns.
  for(let j=0;j<4;j++){
    const y=.21*j,r=4.76-.39*j;
    drum(0,y,0,r,.205,stone,1,112);
    drum(0,y+.079,0,r+.012,.026,j===3?light:brass,1,112);
  }
  for(const r of [2.58,2.62,3.24]){
    groups.get(brass).push(new T.TorusGeometry(r,.018,6,120).rotateX(Math.PI/2).translate(0,.735,0));
  }
  for(let j=0;j<5;j++)for(const sign of [-1,1]){
    const x=sign*(4.62+j*.62),z=1.45-3.1*j;
    drum(x,4.06,z,.51,7.12,stone,.85,28);
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10;
      drum(x+.468*Math.cos(a),4.06,z+.468*Math.sin(a),.063,6.38,stone,.65,8);
    }
    for(const [y,r,h,m] of [[.32,.92,.56,stone],[.65,.76,.19,brass],[.84,.64,.22,stone],
      [1,.59,.06,brass],[1.14,.58,.02,light],[7.12,.58,.12,brass],[7.3,.78,.22,stone],[7.47,.92,.1,brass]])
      drum(x,y,z,r,h,m);
  }
  for(const [mat,list] of groups)scene.add(new T.Mesh(mergeGeometries(list),mat));
  // Soft contact under the suspended display, much wider than its depth.
  const shadow=new T.Mesh(new T.PlaneGeometry(6.8,2.52),new T.MeshBasicMaterial({
    map:radial(),color:0x020613,transparent:true,depthWrite:false,opacity:.91
  }));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.749,.26);scene.add(shadow);
  const sun=new T.DirectionalLight(0xffcb82,1.34);
  sun.position.set(-3,6,-7);
  const rim=new T.PointLight(0x628cff,62,15);rim.position.set(0,3,-2);
  scene.add(sun,rim,new T.HemisphereLight(0xadc9ff,0x333860,.86));
  return function draw(renderer,t,aspect,night){
    shade.value=night;clock.value=t;
    rim.intensity=18+21*night+6*Math.cos(1.7*t);
    camera.aspect=aspect;camera.updateProjectionMatrix();
    camera.position.set(.4+.17*Math.sin(t*.23),3.68,10);
    camera.lookAt(.49,2.86,0);
    renderer.render(scene,camera);
  };
}

// A recessed lacquer shrine, with a moving solar terminator in the round
// window. This canvas renders only while the dragon is on the turntable.
function kiln(){
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,20);
  scene.name='zhulong-shrine';cam.position.z=4;
  const sun={value:new T.Vector3()},plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{sun,haze:{value:vapour()}},
    vertexShader:`varying vec2 q; void main(){q=position.xy;gl_Position=vec4(q,0.,1.);}`,
    fragmentShader:`varying vec2 q;uniform vec3 sun;uniform sampler2D haze;
    void main(){
      vec2 p=q*vec2(sun.y,1.)-vec2(0.,.11);
      float t=sun.x,n=sun.z,r=length(p),a=atan(p.y,p.x+.00001);
      float fog=texture2D(haze,p*vec2(.38,.92)+vec2(.03*t,0.)).r;
      float rim=abs(r-.634);
      float ticks=pow(.5+.5*cos(96.*a),9.)*(1.-smoothstep(.006,.029,abs(r-.67)));
      float light=1.-smoothstep(.56,.60,length(p+vec2(.16-.16*n,-.025)));
      vec3 c=mix(vec3(.035,.005,.008),vec3(.46,.074,.015),exp(-4.*rim)*(.4+fog));
      c+=vec3(1.,.46,.14)*(exp(-260.*rim)+exp(-185.*abs(r-.714))*.42+.56*ticks);
      if(r<.625)c+=vec3(.85,.24,.044)*(1.-light)*(.59+fog);
      for(int i=0;i<3;i++){
        float f=float(i),d=texture2D(haze,vec2(.39*p.x+.43*f,.6*f)).r;
        float h=p.y+.46+f*.144-.26*d;
        c=mix(c,vec3(.105,.016,.008)*(.9-.35*f)+vec3(.23,.08,.03)*exp(-abs(h)*92.),1.-smoothstep(-.005,.006,h));
      }
      gl_FragColor=vec4(c*(.88+.12*fog),1.);
      #include <colorspace_fragment>
    }`
  }));
  plane.frustumCulled=false;scene.add(plane);
  const trim=new T.MeshStandardMaterial({color:0xb26832,roughness:.36,metalness:.68});
  const bronze=new T.MeshStandardMaterial({color:0x481e15,metalness:.54});
  const lamps=new T.MeshBasicMaterial({color:0xff8f42});
  for(const side of [-1,1])for(let i=0;i<2;i++){
    const x=side*(.98+i*.35);
    function put(g,m,y){const ob=new T.Mesh(g,m);ob.position.set(x,y,.3);scene.add(ob)}
    put(new T.CylinderGeometry(.075,.109,2,20),bronze,0);
    for(const y of [-.97,-.88,-.84,.67,.76,.835])put(new T.CylinderGeometry(.134,.13,.031,24),trim,y);
    put(new T.CylinderGeometry(.11,.116,.224,12),lamps,.37-i*.23);
    for(const y of [.245,.495])put(new T.CylinderGeometry(.12,.128,.032,12),trim,y-i*.23);
  }
  const fire=new T.PointLight(0xff9955,6,6);fire.position.set(.3,.88,1.5);scene.add(fire);
  const points=new Float32Array(108*3),g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(points,3));
  const embers=new T.Points(g,new T.PointsMaterial({size:2.1,color:0xffac48,transparent:true,opacity:.71}));
  embers.frustumCulled=false;scene.add(embers);
  return (renderer,t,aspect,n)=>{
    cam.left=-aspect;cam.right=aspect;cam.updateProjectionMatrix();
    sun.value.set(t,aspect,n);
    for(let i=0;i<108;i++){
      points[3*i]=Math.sin(i*127.3)*1.51+.09*Math.sin(i+2*t);
      points[3*i+1]=((i*.672+t*(.084+.07*(i%4)))%2)-1;points[3*i+2]=.64;
    }
    g.attributes.position.needsUpdate=true;renderer.render(scene,cam);
  };
}
