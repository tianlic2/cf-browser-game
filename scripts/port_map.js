import * as T from 'three';
import {makeKit} from './foundry_kit.js';
import {indexMasonry} from './ruins_geometry.js?v=palace-2';
import {indexStaticBrushes} from './brush_collision.js?v=ruins-1';

export const sites=[{id:'A',x:-23,y:0,z:-14},{id:'B',x:23,y:0,z:-8}];
const bounds={hw:34,hl:32};
const pi=Math.PI;
async function surfaces(){
  const out={},loader=new T.TextureLoader();
  for(const [key,color] of Object.entries({steel:0x41494c,teal:0x28646a,glass:0x17262a,
    cream:0xf8da9d,lamp:0xffce72,leaf:0x829253,rust:0x8b4329,red:0xba3f24,cloth:0xffffee})){
    out[key]=new T.MeshStandardMaterial({color,vertexColors:true,roughness:.78,metalness:key==='steel'?.62:.04,side:T.DoubleSide});
  }
  await Promise.all(Object.entries({wood:'wood',lime:'plaster',brick:'brick',asphalt:'paving'}).map(async([key,name])=>{
    const map=await loader.loadAsync(new URL('../assets/ui/field/port-'+name+'.webp',import.meta.url).href);
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.colorSpace=T.SRGBColorSpace;
    out[key]=new T.MeshStandardMaterial({map,vertexColors:true,bumpMap:map,bumpScale:key==='brick'?.023:.013,
      roughness:.91,side:T.DoubleSide});
  }));
  return out;
}
export async function buildPort(scene,report=()=>{}){
  let seed=17429;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const [mats,sky]=await Promise.all([surfaces(),new T.CubeTextureLoader().loadAsync(
    ['px','nx','py','ny','pz','nz'].map(s=>new URL('../assets/transport-materials/sky/'+s+'.webp',import.meta.url).href))]);
  mats.lamp.emissive.setHex(0xe67d21);mats.lamp.emissiveIntensity=.7;
  sky.colorSpace=T.SRGBColorSpace;report(.21);
  const root=new T.Group(),colliders=[],obstacles=[],topdown=[];
  root.name='port';const kit=makeKit(root,mats,colliders,obstacles,topdown);
  const {box,solid,beam,pipe,face,ring,sign}=kit;
  const flush=(id,physical=true)=>kit.flush(id,physical,geo=>{
    const {position:p,color:c}=geo.attributes;
    // Warm ground bounce falls off under deep cornices and at street level.
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),f=.61+.39*Math.min(1,Math.max(0,y*.72));
      c.setXYZ(i,c.getX(i)*f,c.getY(i)*f,c.getZ(i)*f);
    }
    indexMasonry(geo);
  });
  solid(0,-.18,0,69,.36,65,['asphalt',0xd7c6ae]);
  flush('quay');
  // Local facade coordinates run along the wall and point out into the street.
  function facade(x,z,span,h,yaw){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const panel=(u,y,v,w,a,d,m)=>box(x+u*c+v*s,y,z-u*s+v*c,w,a,d,m,yaw);
    const n=Math.floor(span/3.1),step=span/n;
    if(!n)return;
    const blue=rand()>.37?['teal',0x9dccd6]:['wood',0xc49d72];
    const ornate=h>6&&span>=6;
    if(ornate){
      panel(0,h-.53,.047,span,.165,.135,'teal');
      for(let u=-span/2+.24;u<span/2;u+=.48)panel(u,h-.41,.095,.126,.33,.25,'brick');
    }
    for(let i=0;i<n;i++){
      const u=step*(i+.5)-span*.5,door=i===0&&rand()>.25;
      for(let y=1.6;y<h-1.2;y+=3.05){
        const tall=door&&y<2,cy=tall?1.28:y+.28;
        const grille=!tall&&Math.sin(x+z+u*3+y*19)>.22;
        const a=tall?2.56:1.43,w=tall?1.58:1.05;
        panel(u,cy,.023,w+.27,a+.23,.104,['brick',0xd7c5ae]);
        panel(u,cy,.084,w,a,.056,'glass');
        for(const k of [-1,1]){
          if(grille){
            panel(u+k*.43,cy,.142,.084,1.44,.16,'wood');
            for(let j=0;j<3;j++)panel(u+k*(.074+j*.14),cy,.19,.032,1.41,.034,'steel');
            if(k===1)for(const dy of [-.43,.43])panel(u,cy+dy,.202,.93,.046,.048,'steel');
            continue;
          }
          panel(u+k*w*.246,cy,.129,w*.457,a-.14,.064,blue);
          if(tall){
            for(const dy of [-.82,0,.82])panel(u+k*.39,cy+dy,.17,.64,.066,.046,'steel');
            panel(u+k*.13,1.16,.207,.08,.205,.07,'cream');
          }else for(let l=0;l<8;l++)panel(u+k*.26,cy-.475+l*.134,.174,.435,.048,.035,blue);
        }
        panel(u,cy+a*.5+.142,.126,w+.42,.107,.31,'wood');
        if(!tall)panel(u,cy-a*.5-.096,.114,w+.34,.136,.34,'brick');
        if(tall&&ornate){
          panel(u,2.97,.35,w+.54,.13,.82,'teal');
          for(const k of [-1,1])panel(u+k*.83,2.77,.25,.1,.34,.49,'wood');
        }
        if(y>3&&rand()<.36){
          panel(u,y-.56,.43,2.12,.16,1,'wood');
          for(let j=-5;j<=5;j++)panel(u+j*.18,y-.04,.87,.045,.94,.052,'wood');
          panel(u,y+.44,.88,2.12,.085,.117,'wood');
          panel(u,y+1.42,.48,2.22,.1,1.08,'teal');
          for(const side of [-1,1])panel(u+side*.98,y+.5,.86,.074,1.8,.086,'wood');
        }
      }
    }
    if(span>4){
      panel(-span*.42,h*.47,.107,.085,h*.94,.086,'steel');
      for(let j=1;j<h-1;j+=1.55)panel(-span*.42,j,.117,.18,.065,.11,'rust');
    }
  }
  const pigments=[0xf5e9d4,0xd08667,0xe7b383,0xfff4ea,0xd8cec0,0xffd5ac];
  function house(x,z,w,d,h,paint=pick()){
    solid(x,h*.5,z,w,h,d,['lime',paint]);
    box(x,.31,z,w+.065,.62,d+.065,['brick',0xb99977]);
    box(x,h-.18,z,w+.36,.21,d+.36,'brick');
    box(x,h+.07,z,w+.16,.24,d+.16,['lime',paint]);
    for(const k of [-1,1]){
      facade(x,z+k*d/2,w,h,k>0?0:pi);
      facade(x+k*w/2,z,d,h,k*pi/2);
    }
    if(w>6&&d>4){
      for(let j=0;j<Math.floor(w/1.12);j++)box(x-w*.5+.46+j*1.12,h+.38,z+d*.5-.14,.58,.49,.35,['lime',paint]);
      pipe([x+.8,h,z],[x+.8,h+2.45,z],.033,'steel');
      for(let j=0;j<4;j++)pipe([x+.35,h+1.75+.19*j,z],[x+1.25,h+1.75+.19*j,z],.018,'steel');
    }
  }
  function pick(){return pigments[Math.floor(rand()*pigments.length)]}
  for(const k of [-1,1]){
    for(let i=0;i<7;i++){
      house(-30+i*10,k*34.5,10,5,5.65+rand()*5);
      if(k===-1||i!==3)house(k*36.5,-30+i*10,5,10,4.2+rand()*5);
    }
  }
  // The waterfront parapet, recessed customs court and two connected souks.
  solid(34.25,.66,0,.5,1.32,10,'brick');
  const blocks=[
    [-25,25,16,10,6.9],[-10,20,10,8,7.9],[12,21,14,9,5.75],[28,25,12,14,8.3],
    [-17,6,9,12,8.25],[-28,9,5,11,4.65],[4,10,9,7,6.8],[17,7,8,12,7.7],
    [30,7,8,10,4.8],[-6,-3,7,12,6.7],[8,-4,9,10,7.35],[-29,-3,9,5,5.42],
    [-15,-13,5,8,7.75],[-26,-25,15,6,6.6],[-9,-24,10,6,6.9],
    [1,-17,7,6,5.1],[15,-22,11,10,6.4],[28,-20,11,7,8.9],
    [15,-10,3,6,4.6],[31,-6,5,8,7]
  ];
  blocks.forEach(a=>house(...a));flush('medina');report(.49);
  function arch(x,z,r,base=2.5){
    const point=(i,R,d)=>[x+Math.cos(i*pi/18)*R,base+Math.sin(i*pi/18)*R,z+d];
    for(const s of [-1,1]){
      solid(x+s*(r+.44),base/2,z,.88,base,1.18,'brick');
      box(x+s*(r+.44),base-.1,z,1.08,.24,1.42,'brick');
    }
    // Fill the spandrels to the lintel, keeping the clear opening curved.
    const top=base+r+.92;
    for(const side of [-1,1]){
      box(x+side*(r+.44),(base+top)/2,z,.88,top-base,1.02,'lime');
      for(const y of [.21,.5,base-.38,base+.16,top-.24])
        box(x+side*(r+.44),y,z,1.03,.12,1.34,'brick');
      for(const depth of [-.61,.61]){
        box(x+side*(r+.44),1.37,z+depth,.43,1.47,.043,'teal');
        for(let j=0;j<4;j++)box(x+side*(r+.44),.86+j*.34,z+depth*1.05,.21,.21,.042,'cream');
      }
    }
    for(let i=0;i<18;i++){
      const a=i+.013,b=i+.987,w=i===8||i===9?.81:.63;
      for(const d of [-.57,.57]){
        const l=point(i,r,d*.897),u=point(i+1,r,d*.897);
        face([l,u,[u[0],top,u[2]],[l[0],top,l[2]]],['lime',0xe0bd95]);
        face([point(a,r,d),point(b,r,d),point(b,r+w,d),point(a,r+w,d)],['brick',i%2?0xffedcb:0xd5a578]);
        face([point(a,r+w,d*.96),point(b,r+w,d*.96),point(b,r+w+.125,d*.96),point(a,r+w+.125,d*.96)],'teal');
      }
      for(const R of [r,r+w])face([point(a,R,-.57),point(b,R,-.57),point(b,R,.57),point(a,R,.57)],'brick');
    }
    box(x,top,z,2*r+2,.22,1.52,'wood');
    box(x,top+.23,z,2*r+2.16,.23,1.64,'brick');
    for(const side of [-1,1]){
      box(x+side*(r+.44),top+.59,z,.72,.59,.72,'lime');
      box(x+side*(r+.44),top+.92,z,.89,.13,.89,'brick');
      const lx=x+side*(r+.44);
      for(const dz of [-1,1]){
        const lz=z+dz*.96,ly=base+.54;
        box(lx,ly+.68,z+dz*.73,.063,.08,.68,'steel');
        pipe([lx,ly+.28,lz],[lx,ly+.68,lz],.022,'steel');
        pipe([lx,ly-.21,lz],[lx,ly+.19,lz],.144,'lamp',6,.179);
        pipe([lx,ly+.19,lz],[lx,ly+.33,lz],.223,'steel',6,.035);
        pipe([lx,ly-.36,lz],[lx,ly-.21,lz],.028,'steel',6,.176);
        for(let j=0;j<6;j++)pipe([lx+.147*Math.cos(j*pi/3),ly-.21,lz+.147*Math.sin(j*pi/3)],
          [lx+.179*Math.cos(j*pi/3),ly+.2,lz+.179*Math.sin(j*pi/3)],.014,'steel',5);
      }
    }
    for(let j=-r-.55;j<=r+.55;j+=.37)box(x+j,base+r+.72,z,.155,.22,1.72,'teal');
  }
  arch(-5.7,11,2.9);arch(-17.3,-3.8,2.65);arch(23.5,.2,2.12);arch(0,-11,2.4);
  // Central timepiece and copper pavilion.
  const tx=6.5,tz=-5.4;
  box(tx,10.58,tz,4.3,6.7,4.3,'brick');
  for(const y of [8,9.15,12.9,13.84])box(tx,y,tz,4.72,.23,4.72,'lime');
  for(let i=0;i<4;i++){
    const a=i*pi/2,dx=Math.sin(a),dz=Math.cos(a),x=tx+2.17*dx,z=tz+2.17*dz;
    const at=(u,y,v)=>[x+dz*u+dx*v,y,z-dx*u+dz*v];
    pipe(at(0,11,0),at(0,11,.085),1.49,'cream',40);
    ring(...at(0,11,.096),1.47,.09,'steel',i%2?'x':'z',40);
    for(let j=0;j<12;j++){
      const u=Math.cos(j*pi/6),v=Math.sin(j*pi/6);
      beam(at(u*1.1,11+v*1.1,.11),at(u*1.34,11+v*1.34,.11),.087,.061,'steel');
    }
    for(const [u,y] of [[-.76,11.43],[.91,11.65]])beam(at(0,11,.142),at(u,y,.142),.106,.066,'steel');
    face([at(-2.59,14,.42),at(2.59,14,.42),[tx,16.9,tz]],'teal');
    pipe(at(2.59,14,.42),[tx,16.9,tz],.055,'cream');
  }
  pipe([tx,16.78,tz],[tx,18.08,tz],.072,'cream');
  pipe([tx,17.3,tz],[tx,17.54,tz],.21,'cream',12,.13);
  // A traversable stepped gallery with a second approach from the north.
  solid(-11.15,.72,-13,2.6,1.44,8,'brick');
  for(const s of [-1,1])for(let i=0;i<8;i++){
    const h=(8-i)*.18;
    solid(-11.15,h/2,-13+s*(4.19+i*.38),2.6,h,.38,'brick');
  }
  for(const z of [-15.75,-10.25])solid(-10,1.86,z,.28,.84,2.5,'brick');
  // The east arcade roofs remain well above standing head height.
  for(let i=0;i<4;i++)box(23.5,4.25,2.6+i*3.2,5.15,.27,.26,'wood');
  for(let i=0;i<16;i++)box(21+i*.326,4.46,7.4,.182,.18,10.3,'wood');
  flush('gates');
  function crate(x,z,w=1.75,h=1.72,d=1.72,y=0){
    kit.hit(x,y+h/2,z,w,h,d);
    const stain=['wood',[0xf3cc94,0xc6b099,0xffefce,0xb8c8bf][Math.abs(Math.round(x*3+z*17+y*8))%4]];
    box(x,y+h/2,z,w-.114,h-.1,d-.114,stain);
    for(const s of [-1,1])for(let j=1;j<6;j++){
      const level=y+h*j/6;
      box(x,level,z+s*(d/2-.055),w-.19,.014,.012,'glass');
      box(x+s*(w/2-.055),level,z,.012,.014,d-.2,'glass');
    }
    for(const side of [-1,1]){
      for(const k of [-1,1]){
        box(x+side*(w/2-.066),y+h/2,z+k*(d/2-.066),.132,h,.132,'wood');
        box(x+side*(w/2-.2),y+h/2,z+k*(d/2-.028),.081,h,.046,'steel');
        box(x,y+h/2+k*(h/2-.095),z+side*(d/2-.049),w,.18,.098,['wood',0xf5c795]);
        box(x+side*(w/2-.049),y+h/2+k*(h/2-.095),z,.098,.18,d,['wood',0xf5c795]);
        for(const dy of [.12,h-.12])pipe([x+side*(w/2-.2),y+dy,z+k*d/2],[x+side*(w/2-.2),y+dy,z+k*(d/2+.016)],.036,'steel',6);
      }
      beam([x-w*.36,y+.18,z+side*(d/2-.031)],[x+w*.36,y+h-.18,z+side*(d/2-.031)],.16,.065,['wood',0xd8bb93]);
    }
  }
  for(const [x,z,n=1] of [[-4,25],[8,28],[-21,16,2],[-25,15],[-24,3],[-30,-9,2],[-27,-12],[-20,-18,2],[-27,-19],[-14,14],[1,17],[11,4],[-9,7],[-1,1,2],[1,1],[-5,-14],[6,-12],[16,14,2],[24,16],[31,-1],[19,-5],[19,-7,2],[26,-12],[27.8,-12,2],[22,-17],[-2,-25],[8,-26],[22,-29],[-15,-26]])for(let i=0;i<n;i++)crate(x,z,1.75,1.64,1.75,i*1.64);
  for(const [x,z,w,d] of [[-29,1,5,1],[-20,-10,3,.8],[-5,13,3,.9],[12,13,1,4],[23,-3,3,.85],[0,-7,2,.92],[6,-20,.84,5],[-23,10,.82,4]]){
    solid(x,.54,z,w,1.08,d,'brick');box(x,1.066,z,w+.08,.09,d+.08,'lime');
  }
  flush('cargo');report(.68);
  for(const {id,x,z} of sites){
    const color=id==='A'?0xa73818:0x164d75;
    for(let i=0;i<36;i++){
      const a=i*pi/18;
      box(x+Math.sin(a)*3,.012,z+Math.cos(a)*3,.444,.018,.154,['cloth',color],a);
    }
    const g=new T.Group();root.add(g);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=384;
    const ctx=canvas.getContext('2d');ctx.font='900 350px Arial';ctx.textAlign='center';ctx.fillStyle='#'+color.toString(16);
    ctx.fillText(id,192,316);
    const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
    const m=new T.Mesh(new T.PlaneGeometry(3.9,3.9),new T.MeshStandardMaterial({map:t,transparent:true,polygonOffset:true,polygonOffsetFactor:-2,depthWrite:false}));
    m.rotation.x=-pi/2;m.position.set(x,.017,z);m.receiveShadow=true;g.add(m);
  }
  sign(-23,2.6,-21.94,6,3.35,'A',0,'#ab3517');sign(27,2.48,-16.44,6,3.35,'B',0,'#06466e');
  for(const [x,z,yaw,label] of [[-10,24.06,0,'← A'],[12,25.56,0,'B →'],[-6,3.07,0,'← A'],[8,1.07,0,'B →'],[1,-20.06,pi,'B ←    A →'],[-17,12.08,0,'A ↑'],[17,13.08,0,'B →'],[-9,-27.06,pi,'A →'],[15,-27.06,pi,'← B']]){
    sign(x,2.35,z,3.12,1.13,label,yaw,'#ffedcb',label.includes('A')?'#8d361d':'#15556a');
  }
  kit.finish();
  // Catenaries, textile awnings and hand-shaped palm fronds.
  function canopy(x,z,w,d,y,color){
    const at=(u,v)=>[x+(u-.5)*w,y-.63*Math.sin(pi*u)+.11*Math.sin(v*49)+v*.29,z+(v-.5)*d];
    for(let j=0;j<16;j++)for(let i=0;i<10;i++){
      const a=i/10,b=(i+1)/10,c=j/16,e=(j+1)/16;
      face([at(a,c),at(a,e),at(b,e),at(b,c)],['cloth',j%4===0?0xf2c186:color]);
    }
    for(const u of [0,1])pipe(at(u,0),at(u,1),.035,'wood');
    for(const v of [0,1])for(let i=0;i<20;i++){
      const a=at(i/20,v),b=at((i+1)/20,v),mid=at((i+.5)/20,v);mid[1]-=.18;
      pipe(a,b,.019,'wood',5);
      face([a,b,mid],['cloth',i%2?color:0xf2c186]);
    }
  }
  canopy(0,19,10,4.7,5.17,0xae4326);canopy(-23.5,8,4.2,5.6,4.33,0xb84a2b);
  canopy(21.5,-19,2.15,5,5.1,0xbb8a44);canopy(-14.4,-24,5.55,4,4.5,0x277679);
  for(const [x,z,X,Z,y] of [[-20,20,-5,23,6.2],[-7,16,10,13,5.6],[-30,5,-16,-9,5.8],[-22,-22,-9,-21,5.7],[16,7,27,11,5.65],[11,-7,25,-17,6.6],[-8,1,9,-4,6.7],[-19,5,-4,2,5.84]]){
    for(let n=0;n<3;n++){
      const at=u=>[x+(X-x)*u,y-(1+n*.35)*4*u*(1-u)+n*.15,z+(Z-z)*u];
      for(let i=0;i<18;i++)pipe(at(i/18),at((i+1)/18),.021,'steel',5);
    }
  }
  for(const [x,z,h] of [[-16.4,21,7.6],[19.88,19,8.5],[-26.6,-.8,8],[-30,-20,8.8],[-18,-21,7.4],[29,-15,9],[27.6,-2.8,7],[13,3,8],[-1.4,-17,7.8],[-9.6,15.3,8.2]]){
    kit.hit(x,h/2,z,.46,h,.46);
    pipe([x,0,z],[x,h,z],.26,'wood',10,.19);
    for(let j=0;j<24;j++){
      const angle=j*2.4,length=2+rand()*1.7,droop=.6+rand()*2.8;
      const at=(u,v)=>[x+length*Math.cos(angle)*u-v*Math.sin(angle),h+2.24*u-droop*u*u-Math.abs(v)*.5,z+length*Math.sin(angle)*u+v*Math.cos(angle)];
      for(let i=0;i<17;i++){
        const u=i/17,b=(i+1)/17;
        const w=Math.sin(pi*b)**.6*(.23+rand()*.24);
        for(const s of [-1,1])face([at(u,0),at(b,0),at(b+.06,w*s),at(u+.078,w*s*.85)],['leaf',j%2?0xb5bd78:0x7f9c59]);
      }
    }
  }
  // Dressed market stalls leave the full playable width of each lane clear.
  for(const [x,z,w,y] of [[-23,-21.86,7,4.7],[8,1.06,5,3.7],[27,-16.4,6,4.95],[-6,3.08,5,3.46]]){
    for(let j=0;j<16;j++){
      const l=x-w/2+w*j/16,r=l+w/16,tint=['cloth',j%2?0xe7c999:0x1d6063];
      face([[l,y,z],[r,y,z],[r,y-.55,z+1.38],[l,y-.55,z+1.38]],tint);
      face([[l,y-.55,z+1.38],[r,y-.55,z+1.38],[r,y-.79,z+1.38],[l,y-.79,z+1.38]],tint);
    }
    for(const k of [-1,1])beam([x+w*k*.46,y-1.23,z],[x+w*k*.46,y-.55,z+1.36],.057,.07,'steel');
  }
  const detail=flush('textiles');for(const m of detail.children)m.castShadow=true;
  // Beyond the port: a coastline, masts and layered low rooftops.
  box(74,-.67,0,80,.25,126,'teal');
  for(let i=0;i<50;i++){
    const a=i*2.4,r=54+rand()*18;
    const x=Math.sin(a)*r,z=Math.cos(a)*r,h=6+rand()*12;
    if(x>33&&Math.abs(z)<17){
      pipe([x,-1,z],[x,h,z],.069,'wood');face([[x,1,z],[x,h-.4,z],[x+.2,1,z+4]],'cream');
    }else box(x,h/2-1,z,10,h,11,['lime',pick()]);
  }
  flush('skyline',false);
  // Static contact falloff at the base of the walls, even in indirect light.
  const shade=document.createElement('canvas');shade.width=shade.height=1024;
  const ctx=shade.getContext('2d');ctx.filter='blur(5px)';ctx.fillStyle='rgba(40,20,9,.53)';
  for(const b of colliders)if(b.y0<.1&&b.h>.2)ctx.fillRect((34+b.x-b.hx)*15.06-3,(32+b.z-b.hz)*16-3,b.hx*30.12+6,b.hz*32+6);
  const ao=new T.Mesh(new T.PlaneGeometry(68,64),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  ao.rotation.x=-pi/2;ao.position.y=.004;root.add(ao);
  indexStaticBrushes(colliders,bounds);root.updateMatrixWorld(true);scene.add(root);report(1);
  const south=[[0,0,28],[-2,0,29],[2,0,29],[-5,0,28],[5,0,28]];
  const north=[[0,0,-28],[-3,0,-29],[3,0,-29],[-6,0,-29],[6,0,-29]];
  return {source:'port',name:'赤沙港',visuals:[root],colliders,obstacles,bounds,topdown,sites,south,north,
    spawns:{player:south,enemy:north},spawnYaws:{player:[0]},floorY:0,stepHeight:.45,
    navigationMaxHeight:1.45,navigationStep:.54,navigationLinkClimb:.54,smoothGroundTransitions:true,
    background:sky,environment:sky,fog:new T.FogExp2(0xf1d2ac,.0134),
    renderLook:{sunPosition:[-39,54,29],sunIntensity:3.19,sunColor:0xffe1bc,exposure:.98,
      hemiSky:0xc5dafa,hemiGround:0xc9a67e,hemiIntensity:1.52}};
}
