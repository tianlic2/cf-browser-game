import * as T from 'three';

// Trailing ivy in wet eave joints. One atlas, one cutout mesh. The stems
// use the opaque centre of the atlas so even a thin tip stays attached.
function atlas(rand){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const g=canvas.getContext('2d');
  g.fillStyle='#fff';g.fillRect(256,256,256,256);
  for(let i=0;i<3;i++){
    g.save();g.translate(i%2*256,Math.floor(i/2)*256);
    const vein=(x,y,d,w,c)=>{
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(128,d);g.lineTo(x,y);g.stroke();
    };
    vein(128,174,248,6,'#beb374');
    g.beginPath();g.moveTo(128,179);
    const wings=i===1?[[81,221],[86,165],[33,139],[69,95],[128,14]]:
      [[43,213],[62,161],[16,99],[88,110],[128,12]];
    for(const side of [1,-1]){
      const pts=side===1?wings:[...wings].reverse().slice(1).concat([[128,179]]);
      for(const [x,y] of pts){
        const u=128+(x-128)*side;
        g.quadraticCurveTo((u+128)*.5,(y+134)*.58,u,y);
      }
    }
    g.closePath();
    const grad=g.createLinearGradient(0,178,0,24);
    grad.addColorStop(0,'#687461');grad.addColorStop(1,'#ede8b5');
    g.fillStyle=grad;g.fill();
    g.clip();
    for(let j=0;j<340;j++){
      g.fillStyle=j%4?'#4b4a3026':'#f9e47763';
      g.fillRect(rand(0,256),rand(0,256),rand(1,12),rand(1,7));
    }
    for(const [x,y] of wings)for(const side of [1,-1])
      vein(128+(x-128)*side,y,179,2.8,'#e6df909c');
    for(let j=0;j<6;j++)for(const s of [1,-1])vein(128+s*69,97-j*24,151-j*22,1.73,'#eeedb06e');
    g.restore();
  }
  // Group the small leaves on the wall into branching fans. Keep the
  // individual folded leaves on the leading edge and on the free runners.
  const source=document.createElement('canvas');
  source.width=source.height=512;
  source.getContext('2d').drawImage(canvas,0,0);
  for(let id=8;id<16;id++){
    g.save();
    g.translate(id%4*256,Math.floor(id/4)*256);
    g.beginPath();g.rect(5,5,246,246);g.clip();
    for(let i=0;i<10;i++){
      const a=rand(-1.32,1.32),d=rand(110,203)/(1+.47*Math.abs(a));
      const dx=d*Math.sin(a),dy=-d*Math.cos(a);
      g.lineWidth=2.3;g.strokeStyle='#806141';
      g.beginPath();g.moveTo(128,247);g.lineTo(128+dx,247+dy);g.stroke();
      for(let j=1;j<=9;j++){
        const t=j/9,l=rand(34,61),n=Math.floor(rand(0,3));
        g.save();
        g.translate(128+dx*t,247+dy*t);
        g.rotate(a+(j%2?1:-1)*rand(-.38,1.76));
        g.drawImage(source,n%2*256,Math.floor(n/2)*256,256,256,-l*.5,-l,l,l);
        g.restore();
      }
    }
    g.restore();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.name='ruins-ivy-leaves';texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

export function overgrowth(root){
  let seed=421116;
  const rand=(a=0,b=1)=>{
    seed=Math.imul(seed,1664525)+1013904223>>>0;
    return a+(b-a)*seed/4294967296;
  };
  const pos=[],normals=[],colors=[],uv=[],index=[];
  const up=new T.Vector3(0,1,0),bark=new T.Color(0x54452c);
  const palette=[0x718734,0x798737,0xb79939,0x4f7331,0x687f2d,0x8d993d].map(h=>new T.Color(h));
  function vertex(p,n,u,v,color,fan=false){
    pos.push(p.x,Math.max(0,p.y),p.z);normals.push(n.x,n.y,n.z);
    colors.push(color.r,color.g,color.b);
    if(fan)uv.push(u,v);else uv.push(u*.5,.5+v*.5);
  }
  function strip(a,b,dir,w){
    const j=pos.length/3;
    for(const [p,t] of [[a,-w],[a,w],[b,w],[b,-w]])
      vertex(p.clone().addScaledVector(dir,t),up,.74,.23,bark);
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  function shoot(start,across,out,reach,side,h){
    const leaf=rand()<.42?1:rand()<.5?0:2;
    const u=leaf%2*.5+.011,v=leaf===2?.012:.512;
    const tint=palette[Math.floor(rand(0,palette.length))].clone().multiplyScalar(rand(.83,1.42));
    const d=across.clone().multiplyScalar(side*rand(.19,.98)).addScaledVector(out,rand(.06,.73)).addScaledVector(up,h).normalize();
    const normal=out.clone().addScaledVector(up,.53).addScaledVector(across,rand(-.71,.71)).normalize();
    const width=d.clone().cross(normal).normalize().multiplyScalar(reach*rand(.4,.61));
    const a=start,b=start.clone().addScaledVector(d,reach);
    const j=pos.length/3;
    for(const s of [-1,0,1]){
      const shift=width.clone().multiplyScalar(s).addScaledVector(out,s===0?reach*.099:0);
      const n=normal.clone().addScaledVector(width,s*3.94).normalize();
      vertex(a.clone().addScaledVector(width,s),n,u+.239*(1+s),v,tint);
      vertex(b.clone().add(shift),n,u+.239*(1+s),v+.478,tint);
    }
    for(const k of [j,j+2])index.push(k,k+1,k+3,k,k+3,k+2);
  }
  function crown(x,y,z,turn,sign,width,height,stems,wall=false){
    const rootPoint=new T.Vector3(x,y,z);
    const across=turn?new T.Vector3(0,0,1):new T.Vector3(1,0,0);
    const out=turn?new T.Vector3(sign,0,0):new T.Vector3(0,0,sign);
    const at=(u,h,d)=>rootPoint.clone().addScaledVector(across,u).addScaledVector(up,h).addScaledVector(out,d);
    // Every runner starts in the same crevice. It traverses a short length
    // of drip tile before turning over the lip and hanging under its weight.
    for(let j=0;j<stems;j++){
      const lateral=j===0?0:(j%2?-1:1)*rand(.09,.96)*width;
      const drop=height*(j===0?1:rand(.21,.83))*(1-.36*Math.abs(lateral)/width);
      const phase=rand(0,6.28),flutter=rand(.023,.091),drift=rand(-.14,.13);
      const length=Math.ceil(drop/.09),run=Math.ceil(Math.abs(lateral)/.14)+2;
      let prev=rootPoint;
      for(let step=-run;step<=length;step++){
        const t=step/length,q=(step+run)/run,dy=Math.max(0,t)*drop;
        const tip=step<0?at(lateral*q,.035*Math.sin(Math.PI*q),q*.226):
          at(lateral+flutter*Math.sin(7*t+phase)*Math.min(1,t*5)+drift*t,
            -dy,.226+(wall?-.13*Math.min(1,dy*2.43):.045*t)+.03*Math.sin(8*t+phase));
        const radius=.0077*(1-.57*Math.max(t,0));
        if(step!==-run){
          strip(prev,tip,across,radius);
          strip(prev,tip,step<0?up:out,radius);
        }
        if(step<=0||rand()>.16){
          const size=rand(.139,.243)*(1-.45*Math.max(0,t));
          const sign=step%2?1:-1;
          shoot(tip,across,out,size,sign,step<0?rand(.03,.7):rand(-.88,.11));
          if(step<2||rand()<.45)shoot(tip,across,out,size*.86,-sign,rand(-.84,.22));
        }
        prev=tip;
      }
    }
  }
  // The angle is in the tangent plane of the supporting wall. The outer
  // edge leans away from the surface so that the leaf mass has real depth.
  const tints=[0x5a7b30,0x49702a,0x698637,0x9caa3e,0x879f36,0x69973a,0xb48935,0x9d4123];
  function fan(base,normal,bearing,size,autumn=0){
    const j=pos.length/3,leaf=Math.floor(rand(8,16));
    if(base.y<.71){
      bearing*=.43;
      size=Math.min(size,Math.max(.12,base.y*1.86));
    }
    const u=leaf%4*.25+.004,v=.75-Math.floor(leaf/4)*.25+.004;
    const lateral=up.clone().cross(normal);
    const spread=lateral.clone().multiplyScalar(Math.cos(bearing)).addScaledVector(up,-Math.sin(bearing));
    const climb=lateral.clone().multiplyScalar(Math.sin(bearing)).addScaledVector(up,Math.cos(bearing));
    const dir=climb.addScaledVector(normal,rand(.08,.27));
    const shade=rand()<autumn?7:Math.floor(rand(0,7));
    const tint=new T.Color(tints[shade]).multiplyScalar(rand(1.16,2.35));
    const dark=tint.clone().multiplyScalar(.48);
    const n=normal.clone().addScaledVector(up,.68).addScaledVector(lateral,rand(-.46,.46)).normalize();
    const reach=base.clone().addScaledVector(dir,size);
    const width=size*rand(.46,.72);
    for(const side of [-1,1]){
      const du=side===1?.242:0;
      const foot=base.clone().addScaledVector(spread,side*width);
      const end=reach.clone().addScaledVector(spread,side*width);
      foot.y=Math.max(.008,foot.y);end.y=Math.max(.011,end.y);
      vertex(foot,n,u+du,v,dark,true);
      vertex(end,n,u+du,v+.242,tint,true);
    }
    index.push(j,j+1,j+3,j,j+3,j+2);
  }
  const flat=(x,z,turn,sign,depth)=>(u,y)=>{
    const d=depth(u,y);
    return [new T.Vector3(turn?x+sign*d:x+u,y,turn?z+u:z+sign*d),
      new T.Vector3(turn?sign:0,0,turn?0:sign)];
  };

  // A woody main stem and its daughter shoots share a contact function.
  // Lateral branches fork off existing nodes rather than starting in air.
  function stem(surface,waypoints,scale=1,spurs=true,autumn=.065){
    let [prev]=surface(...waypoints[0]);
    const phase=rand(0,6.28);
    let serial=0;
    for(let j=1;j<waypoints.length;j++){
      const [x,y]=waypoints[j-1],[endX,endY]=waypoints[j];
      const ux=endX-x,uy=endY-y,dist=Math.hypot(ux,uy);
      const count=Math.ceil(dist/(spurs?.145:.177));
      for(let i=1;i<=count;i++){
        const t=i/count,f=(j-1+t)/(waypoints.length-1);
        const twist=Math.sin(t*Math.PI)*Math.sin(i*1.4+phase+j)*.047;
        const a=x+ux*t+uy/dist*twist,b=y+uy*t-ux/dist*twist;
        const [q,n]=surface(a,b);
        const lateral=up.clone().cross(n);
        const side=q.clone().sub(prev).cross(n).normalize();
        const radius=(spurs?.035:.013)*(.34+1-f)*scale;
        strip(prev,q,side,radius);
        if(spurs)strip(prev,q,n,radius*.76);
        const sign=(serial++%2?1:-1);
        if(rand()>.13)fan(q,n,sign*rand(.23,2.51),rand(.48,.94)*scale*(spurs?1:.81),autumn);
        if(spurs&&rand()<.78)fan(q,n,-sign*rand(.49,2.84),rand(.4,.93)*scale,autumn);
        if(spurs&&rand()<.57)shoot(q,lateral,n,rand(.22,.35),sign,q.y<.34?.74:rand(-.9,.21));
        prev=q;
      }
    }
  }
  function coil(x,z,base,top,r,turn,scale=1){
    const skin=(a,y)=>{
      const taper=r*(1-.12*(y-base)/(top-base))+.023;
      const n=new T.Vector3(Math.sin(a),0,Math.cos(a));
      return [n.clone().multiplyScalar(taper).add(new T.Vector3(x,y,z)),n];
    };
    const delta=top-base;
    const axis=Array.from({length:7},(_,j)=>[turn*(j*.51+Math.sin(j*1.06)*.8)-.82,base+j*delta/6]);
    stem(skin,axis,scale,true,.08);
    for(const j of [1,3,5]){
      const [a,y]=axis[j];
      stem(skin,[[a,y],[a-turn*.8,y+.43],[a-turn*1.22,y+.56]],scale*.82,false);
    }
  }
  // Climbers rooted in the limestone joints. Place the branching structure
  // on one face only. Depth follows the proud base course and the coping.
  const wallSkin=(u,y)=>y<.62?.34:.257;
  function carpet(skin,u,lo,width,height,lean=1,scale=1){
    const base=rand(-.3,.19),crownHeight=rand(.65,.89),split=rand(.29,.59);
    const pt=(q,t)=>[u+width*lean*q,lo+height*t];
    const main=[pt(base,0),pt(base+rand(-.081,.124),split*.53),
      pt(base-.052,split),pt(rand(-.062,.147),crownHeight),pt(.39,rand(.72,.99))];
    const red=rand(.035,.178);
    stem(skin,main,scale,true,red);
    stem(skin,[main[1],pt(.12,split),pt(.32,rand(.41,.64)),pt(.41,rand(.23,.75))],scale,false,red);
    stem(skin,[main[2],pt(-.225,crownHeight),pt(-.393,rand(.7,.95)),pt(-.45,rand(.43,.9))],scale,false,red);
    if(rand()>.2)stem(skin,[main[3],pt(-.015,.97),pt(-.27,.99)],scale,false,red);
    if(width>2.6){
      stem(skin,[main[0],pt(base-.05,.24),pt(-.31,.35),pt(-.427,.57)],scale*.92,false,red);
      stem(skin,[main[3],pt(.26,.7),pt(.395,.72),pt(.447,.43)],scale*.97,false,red);
    }
  }

  // Leave the collapsed western roof and the collapsed southern covered walk
  // entirely bare. Retain hanging runners only on intact timbers and tiles.
  crown(2.04,5.684,27.779,false,1,.34,.87,5);
  crown(5.53,5.684,27.779,false,1,.58,1.57,7);
  crown(3.77,5.684,20.221,false,-1,.78,1.26,6);
  crown(15.79,3.695,-6.66,true,-1,.93,1.42,7);
  crown(23.21,3.695,-10.43,true,1,.57,1.12,5);
  crown(22.18,3.236,1.24,true,-1,.69,.82,6);

  // Gate pillars, the inside return walls and the surviving lintel.
  coil(6.46,26.32,.96,4.64,.323,-1,.94);
  coil(2.52,26.32,.96,4.48,.323,1,.79);
  coil(-2.52,21.68,.96,4.35,.323,-1,.69);
  const gateFace=flat(0,26.32,false,1,()=>.219);
  stem(gateFace,[[2.5,4.47],[3.47,4.63],[4.22,4.4],[5.66,4.47],[6.44,4.52]],.88);
  stem(gateFace,[[2.5,4.45],[1.94,4.38],[1.02,4.54]],.73,false);
  for(const s of [-1,1]){
    if(s>0){
      const side=flat(6.46,24,true,-1,(u,y)=>y<1.09?.319:y>3.54?.283:.241);
      carpet(side,.16,.48,3.25,3.19,1,1);
      carpet(flat(6.46,24,true,1,()=>.254),-.17,.52,3.01,3.16,-1,.92);
    }else{
      // Only the northern 2.08 m of plaster survive at the west pier.
      for(const sign of [-1,1]){
        const remnant=flat(-6.46,22.66,true,sign,(u,y)=>y<.9?.303:.253);
        carpet(remnant,0,.48,1.62,2.83,-1,.82);
      }
    }
    // The west connection is a broken wall, so keep growth below its gaps.
    const short=flat(s*8.65,24,false,1,wallSkin);
    carpet(short,.02,0,3.32,s===1?2.54:1.68,-s,1.07);
    carpet(flat(s*8.65,24,false,-1,wallSkin),.11,0,2.93,s===1?2.49:1.69,s,.93);
  }

  // The intact east face of the main hall. Track the plinth, the upper
  // wooden sill and finally the shallow lattice beyond the line of posts.
  const front=flat(0,-7.88,false,1,(x,y)=>
    y<1.69?.232:y<2.29?.196:y<2.473?.25:y>4.89?.252:.094);
  const base=flat(0,-7,false,1,(x,y)=>
    y<.26?.019:y<.927?-.05:y<1.31?.033:y>1.54&&y<1.86?-.063:.027);
  carpet(base,6.67,.01,4.1,1.87,1,.97);
  carpet(base,9.86,.01,2.71,1.83,-1,1.05);
  coil(3.95,-7.88,1.75,5.14,.284,1,.52);
  coil(7.3,-7.88,1.75,5.14,.284,-1,.68);
  coil(10.6,-7.88,1.75,5.14,.284,1,.87);
  carpet(front,5.75,1.28,2.49,3.28,1,.61);
  carpet(front,8.94,1.28,2.79,3.68,-1,.81);
  stem(front,[[10.64,5.05],[9.21,5.1],[8.17,4.99],[7.38,5.21],[5.72,5.1],[4,5.08]],.74);
  crown(7.94,5.95,-6.55,false,1,1.27,1.49,8);
  crown(4.69,5.92,-6.55,false,1,.56,.87,6);

  // Split each moon-wall patch around the open grille instead of crossing
  // the void. The slate ring and the path through its centre stay clear.
  for(const s of [-1,1])for(const sign of [-1,1]){
    const h=s<0?2.97:2.62;
    const skin=flat(0,-28.21,false,sign,(u,y)=>y<.42?.324:Math.abs(u)<3.6?.322:.247);
    const at=(u,y)=>[s*u,y];
    const top=[at(3.77,0),at(4.12,.72),at(3.99,1.29),at(4.3,2.11),at(4.98,h-.12),at(6.27,h)];
    stem(skin,top,s<0?1.02:.91,true,.23);
    stem(skin,[top[1],at(4.77,.82),at(5.58,.63)],.86,false);
    stem(skin,[top[3],at(3.59,2.43),at(3.62,3.08),at(3.25,3.59),at(2.84,3.81)],.91,false);
    stem(skin,[at(7.36,.03),at(6.99,.72),at(7.12,1.77),at(6.73,h-.13),at(6.26,h)],s>0?1.01:.78);
    if(sign===-1)crown(s*5.46,h+.196,-28.75,false,-1,.74,1.04,4);
  }

  // Select intact bays on the long walls. The seed and joints agree with
  // walls() in ruins_court. Asymmetrical fans break up the perimeter.
  function wall(side,i){
    const y=2.82+.22*Math.cos(i*1.29+side+2);
    const z=-39+(i+.5)*78/17;
    carpet(flat(27.68*side,z,true,-side,wallSkin),rand(-.19,.19),0,rand(3.35,4.2),y-.16,
      i%3?1:-1,rand(.96,1.22));
    if(i%2===0)crown(27.26*side,y-.021,z,true,-side,rand(.49,1.09),rand(1.13,1.72),4,true);
  }
  for(const i of [3,8,11,14])wall(-1,i);
  for(const i of [3,4,7,8,9,10,12,13,15])wall(1,i);
  for(const s of [-1,1])for(const i of [2,6,9]){
    const seed=s+6+i;
    const h=seed%6===2?1.66:2.61+.22*Math.cos(i*1.29+s+6);
    carpet(flat(-27.525+(i+.5)*55.05/12,38.69*s,false,-s,wallSkin),0,0,3.69,h,-s,.93);
  }
  for(const i of [6,8,10]){
    const z=(i-8)*78/17;
    carpet(flat(27.68,z,true,1,wallSkin),-.25,.02,3.53,i===8?1.62:2.35,i===6?-1:1,.95);
  }
  const geometry=new T.BufferGeometry();
  for(const [key,data,size] of [['position',pos,3],['normal',normals,3],['uv',uv,2],['color',colors,3]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(data,size));
  geometry.setIndex(index);geometry.computeBoundingSphere();
  const mat=new T.MeshLambertMaterial({map:atlas(rand),side:T.DoubleSide,vertexColors:true,alphaTest:.38});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;');
  };
  const ivy=new T.Mesh(geometry,mat);
  ivy.name='ruins-trailing-ivy';ivy.receiveShadow=true;ivy.castShadow=true;
  root.add(ivy);
}

export {atlas as ivyAtlas};
