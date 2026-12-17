// West bell court. Distances in metres. The ringing chamber has no closed
// walls. The upper storey is a timber lantern with slatted vents.
const X=-18, Z=1, PI=Math.PI, tau=2*PI, dirs=[-1,1];
const bark=['wood',0xb49881], rot=['wood',0x776456], patina=['bronze',0x8dbeab];
const soot=['wood',0x67594c], pale=['stone',0xe7d7ba], stain=['stone',0x989983];
const point=(x,y,z)=>[X+x,y,Z+z];
function side(i){
  const c=[1,0,-1,0][i],s=[0,1,0,-1][i];
  return (u,y,r)=>point(u*c+r*s,y,r*c-u*s);
}
function fixed(k,...p){const b=k.hit(...p); b.walkable=false;return b;}
function drum(k,x,z,lo,hi,r,n=12){
  const b=fixed(k,x,(lo+hi)/2,z,r*2,hi-lo,r*2);
  b.roundedFootprint=false;
  b.planes=[[0,1,0,hi],[0,-1,0,-lo]];
  for(let i=0;i<n;i++){
    const t=(i+.5)*tau/n,dx=Math.cos(t),dz=Math.sin(t);
    b.planes.push([dx,0,dz,x*dx+z*dz+r*Math.cos(PI/n)]);
  }
}
// Consecutive rings share the same section. The last two components allow
// scalloped cast rims or a chipped cap on a stone spire.
function lathe(k,x,z,section,n=12){
  const ring=([r,y,,wave=0,phase=0])=>Array.from({length:n},(_,i)=>{
    const a=i*tau/n;
    return [x+r*Math.cos(a),y+wave*Math.cos(a*8+phase),z+r*Math.sin(a)];
  });
  let last=ring(section[0]);
  for(let i=1;i<section.length;i++){
    const next=ring(section[i]);
    for(let j=0;j<n;j++){
      const t=(j+1)%n;
      k.face([last[j],next[j],next[t],last[t]],section[i][2]);
    }
    last=next;
  }
}
function greatBell(k,close){
  // Real return at the mouth. Oxidised channels run between the polished
  // ridges. Eight shallow lobes on the lip die out above the lower bead.
  const edge=['gold',0xc0a680],aged=['bronze',0xebd4ad],inside=['bronze',0x756355];
  lathe(k,X,Z,[
    [0,3.25],[.63,3.19,inside],[.9,2.89,inside],[.98,1.49,inside],
    [1.146,.887,inside,.032],[1.22,.708,inside,.057],[1.306,.687,edge,.057],
    [1.342,.724,edge,.057],[1.342,.764,aged,.056],[1.298,.805,edge,.048],
    [1.238,.898,'bronze',.025],[1.19,1.066,patina],[1.212,1.081,aged],
    [1.211,1.124,edge],[1.177,1.136,aged],[1.116,1.52,'bronze'],
    [1.143,1.54,aged],[1.143,1.584,edge],[1.108,1.609,aged],
    [1.058,2.365,'bronze'],[1.079,2.377,aged],[1.079,2.416,edge],
    [1.05,2.428,aged],[1.044,2.521,patina],[1.066,2.53,aged],[1.066,2.561,edge],
    [1.036,2.575,'bronze'],[1.016,2.9,'bronze'],[.975,3.078,patina],[.887,3.191,aged],
    [.811,3.24,'bronze'],[.803,3.286,edge],[.58,3.342,aged],[.23,3.369,patina],[0,3.37,aged]
  ],48);
  drum(k,X,Z,.64,1.14,1.324,24);
  drum(k,X,Z,1.14,3.26,1.108,24);
  // A drum of lotus petals above the wave band. Lift the vein over the
  // skin of the bell, but bury the petal edges in the bronze.
  for(let j=0;j<32;j++){
    const angle=j*tau/32;
    const p=(r,y,d=0)=>point(Math.cos(angle+d)*r,y,Math.sin(angle+d)*r);
    const tip=p(1.125,1.479),root=p(1.185,1.137),crest=p(1.215,1.237);
    for(const s of dirs){
      const flank=p(1.158,1.217,s*.085);
      k.face([root,flank,crest],aged);
      k.face([tip,crest,flank],s===1?edge:patina);
    }
    // Cast studs around the shoulder, worn flat at the apex.
    for(let i=0;i<2;i++){
      const y=2.659+.145*i,r=1.029-.009*i;
      k.pipe(p(r-.018,y,i*.094),p(r+.046,y,i*.094),.054,aged,6,.031);
    }
    if(j%4)continue;
    for(const s of dirs)k.beam(p(1.111,1.601,s*.036),p(1.06,2.38,s*.036),.026,.026,aged);
    if(j%8)continue;
    // Lotus medallions at the four striking positions.
    const c=p(1.09,1.97);
    k.pipe(p(.992,1.97),p(1.121,1.97),.224,aged,20,.195);
    k.pipe(p(1.114,1.97),p(1.149,1.97),.12,edge,16,.092);
    k.ring(...p(1.126,1.97),.165,.018,patina,j%16?'z':'x',16);
    const petal=(a,r,d)=>[c[0]-Math.sin(angle)*Math.cos(a)*r+Math.cos(angle)*d,
      c[1]+Math.sin(a)*r,c[2]+Math.cos(angle)*Math.cos(a)*r+Math.sin(angle)*d];
    for(let v=0;v<16;v++){
      const a=v*tau/16;
      const u=petal(a,.204,.012),t=petal(a,.33,-.009),b=petal(a,.26,.022);
      for(const s of dirs)k.face([u,petal(a+s*.162,.245,-.011),t,b],s<0?aged:edge);
    }
  }
  close('bell-casting');
  // Twin cast loops clamp over the timber carrier, with iron suspension straps.
  for(const d of dirs){
    k.ring(X,3.522,Z+d*.129,.219,.072,aged,'z',16);
    k.pipe(point(d*.17,3.32,.13),point(d*.46,3.321,.13),.081,patina,8,.048);
    k.box(X+d*.123,3.815,Z,.078,.46,.29,'bronze');
    for(const q of dirs)k.box(X+d*.123,4.286,Z+q*.258,.078,.576,.048,'bronze');
  }
  k.pipe(point(-.229,3.615,0),point(.229,3.615,0),.068,aged,12);
  k.beam(point(-3.58,4.281,0),point(3.58,4.281,0),.482,.518,bark);
  k.box(X,3.995,Z,.436,.064,.561,'bronze');
  k.box(X,4.57,Z,.437,.064,.561,'bronze');
  for(const d of dirs){
    k.beam(point(d*3.373,4.21,-3.59),point(d*3.373,4.21,3.59),.44,.423,'red');
    fixed(k,X+d*3.373,4.21,Z,.44,.423,7.18);
  }
  fixed(k,X,4.28,Z,7.16,.518,.482);
  fixed(k,X,3.65,Z,.43,.82,.36);
}
function lowerCourt(k){
  // Narrow open joints, a slight arris at the edges and one continuous
  // support at y=.12 for both approaches.
  k.hit(X,.057,Z,8,.126,8);
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const x=X+i-3.5,z=Z+j-3.5;
    const mat=[pale,'paving','paving',stain,'paving','stone'][(i*17+j*31+i*j)%6];
    k.box(x,.047,z,.993,.115,.993,mat);
    const corners=(r,h)=>[[-r,-r],[-r,r],[r,r],[r,-r]].map(([u,v])=>[x+u,h,z+v]);
    const a=corners(.4965,.1045),b=corners(.48,.12);
    k.face(b,mat);
    for(let m=0;m<4;m++)k.face([a[m],a[(m+1)%4],b[(m+1)%4],b[m]],mat);
  }
  for(const sx of dirs)for(const sz of dirs){
    const x=X+sx*3.37,z=Z+sz*3.37;
    k.box(x,.222,z,1.05,.204,1.05,stain);
    lathe(k,x,z,[[.538,.321],[.518,.388,pale],[.417,.409,'stone'],[.39,.484,stain],
      [.404,.521,'stone'],[.486,.587,'stone'],[.495,.648,stain],[.452,.701,pale],[.326,.72,stain]],12);
    k.pipe([x,.677,z],[x,4.906,z],.347,'red',18,.309);
    fixed(k,x,.364,z,1.02,.49,1.02);
    drum(k,x,z,.591,4.896,.367);
    for(const y of [.756,.991,3.658,3.777]){
      const r=y>2?.342:.36;
      k.pipe([x,y-.038,z],[x,y+.033,z],r,'bronze',16);
      for(const s of dirs){
        k.pipe([x+r*s,y,z],[x+(r+.037)*s,y,z],.029,'bronze',6);
        k.pipe([x,y,z+r*s],[x,y,z+(r+.037)*s],.029,'bronze',6);
      }
    }
    // Long fissures in the old lacquer running down the grain.
    for(let i=0;i<6;i++){
      const a=2.4*i+sx+sz,t=1.12+.29*i;
      const crack=(y,w)=>[x+(.348-.009*(y-.68))*Math.cos(a+w),y,z+(.348-.009*(y-.68))*Math.sin(a+w)];
      k.face([crack(t-.37,0),crack(t,.029),crack(t+.12,0),crack(t,-.027)],rot);
    }
  }
}
function framing(k,upper){
  const w=upper?2.435:3.37,h=upper?8.89:4.03;
  for(let i=0;i<4;i++){
    const p=side(i);
    const run=(a,b,y,r,d,j,m)=>k.beam(p(a,y,r),p(b,y,r),d,j,m);
    if(upper){
      k.pipe(p(w,5.36,w),p(w,9.71,w),.221,'red',10,.179);
      run(-w,w,7.351,w,.259,.235,bark);
      run(-w,w,8.477,w,.259,.189,'red');
      // Breathing screens behind the parapet. A few frames are torn open.
      for(let j=-6;j<=6;j++){
        const x=j*.343;
        if((i===0&&j>2)||(i===1&&j===-4))continue;
        k.beam(p(x,7.43,w),p(x+(i===0&&j===2?.093:0),8.43,w),.052,.075,j%3?'wood':rot);
        if(j%2)k.beam(p(x-.157,7.74,w),p(x+.157,8.11,w),.047,.056,'wood');
      }
    }
    run(-w-.39,w+.39,h,w,.355,.387,i===2?'wood':'red');
    run(-w-.42,w+.42,h+.286,w,.413,.157,bark);
    run(-w-.37,w+.37,h+.422,w,.307,.119,'teal');
    run(-w-.744,w+.744,h+1,w+.58,.24,.223,bark);
    for(const s of dirs){
      // Knee braces transmit the load into the post. The stepped ends
      // of the cantilevers meet a continuous outer purlin.
      k.beam(p(s*(w-.067),h-.91,w),p(s*(w-1.117),h-.163,w),.17,.181,'wood');
      k.beam(p(s*(w-.14),h-.65,w),p(s*(w-.555),h-.171,w),.093,.168,'red');
      k.beam(p(s*(w-.42),h-.177,w),p(s*(w-1.44),h-.177,w),.222,.148,'red');
      k.pipe(p(s*(w-.373),h-.548,w-.112),p(s*(w-.373),h-.548,w+.113),.046,'bronze',8);
    }
    for(const u of [-w,0,w]){
      run(u-.296,u+.296,h+.562,w,.446,.168,'red');
      run(u-.539,u+.539,h+.68,w,.285,.127,'wood');
      for(const d of dirs){
        const a=u+d*.324;
        k.beam(p(a,h+.809,w-.244),p(a,h+.809,w+.806),.193,.181,'teal');
        run(a-.114,a+.114,h+.93,w+.624,.212,.092,'red');
        k.beam(p(a,h+.973,w+.529),p(a,h+1.311,w+1.213),.14,.156,'wood');
      }
    }
  }
  if(!upper){
    // The timber floor sits wholly under the lantern frame.
    k.box(X,5.446,Z,5.12,.222,5.12,soot);
    fixed(k,X,5.446,Z,5.12,.222,5.12);
    for(let i=-3;i<=3;i++)k.box(X+i*.766,5.208,Z,.124,.271,6.99,bark);
  }
}

// Each of the four roof faces meets its neighbour on the same diagonal.
// The corner kick decays into the hip and the courses converge towards it.
function eaves(k,upper){
  const n=upper?22:30,steps=6;
  const w=upper?3.988:5.24,inner=upper?.106:2.446;
  const base=upper?10.257:5.413,rise=upper?3.614:1.984;
  const cap=['ridge',0xd1c2a9],mildew=['roof',0xabb097];
  for(let i=0;i<4;i++){
    const p=side(i);
    const pt=(u,v,h=0)=>{
      const bend=Math.abs(u)**3.4*(1-v)**2.85;
      const r=w+(inner-w)*v+.153*bend;
      return p(u*r,base+rise*(v*.339+v*v*.661)+.935*bend+h,r);
    };
    // Damage follows a single set of failed battens. Do not scatter holes
    // randomly through undamaged spans or delete the underlying truss.
    const lost=(j,m)=>!upper&&i===0&&j>=19+m&&j<27-m&&m<4 ||
      !upper&&i===1&&m===0&&j>=2&&j<=4 ||
      upper&&i===2&&m<2&&j>4+m&&j<11-m;
    const u=j=>-1+j*2/n,v=m=>m/steps;
    for(let j=0;j<n;j++){
      const a=u(j),b=u(j+1);
      for(let m=0;m<steps;m++){
        const lo=v(m),hi=v(m+1),gap=lost(j,m);
        if(j%2===0&&!(gap&&m<2&&j%4===0)){
          k.beam(pt(a,lo,-.183),pt(a,hi,-.183),upper?.095:.125,.132,rot);
        }
        if(gap)continue;
        const underside=-.133;
        k.face([pt(a,lo),pt(b,lo),pt(b,hi),pt(a,hi)],(j*7+m+i)%13===4?mildew:'roof');
        k.face([pt(a,lo,underside),pt(a,hi,underside),pt(b,hi,underside),pt(b,lo,underside)],
          m%2?'wood':bark);
        if(!m||lost(j,m-1)){
          k.face([pt(a,lo),pt(a,lo,underside),pt(b,lo,underside),pt(b,lo)],'ridge');
          if(!m)k.beam(pt(a,lo,-.183),pt(b,lo,-.183),.145,.187,'red');
        }
        for(const d of dirs)if(lost(j+d,m)){
          const cc=d===1?b:a;
          k.face([pt(cc,lo),pt(cc,hi),pt(cc,hi,underside),pt(cc,lo,underside)],'wood');
        }
        if(j===0)continue;
        // Barrel tile caps run up the pitch with real flanks. Narrow the
        // upper courses, and leave the clay edge visible where a run broke.
        const ridge=(q,t)=>pt(a+q*.43/n,t,.009+.078*(1-Math.abs(q))*(1-.7*t));
        for(const end of dirs)
          k.face([ridge(end,lo),ridge(0,lo),ridge(0,hi),ridge(end,hi)],end<0?cap:'ridge');
        if(m===0&&((i*11+j)%9)!==2){
          const c=pt(a,0,-.013);
          k.pipe(p(a*w,c[1],w+.153*Math.abs(a)**3.4+.047),pt(a,.041,-.007),.082,cap,7);
        }
      }
    }
    // Ridge beam follows the rising corners. A short stepped horn finishes
    // the projecting end. Chain lengths vary where a pendant has fallen off.
    for(let m=0;m<steps;m++){
      const lo=v(m),hi=v(m+1);
      k.beam(pt(1,lo,.063),pt(1,hi,.063),.251,.233,'ridge');
      k.beam(pt(1,lo,.209),pt(1,hi,.209),.139,.114,cap);
      k.beam(pt(1,lo,-.199),pt(1,hi,-.199),.22,.257,'wood');
    }
    const corner=w+.153,cy=base+.935;
    const spur=(dx,y)=>p(corner+dx,cy+y,corner+dx);
    k.beam(spur(-.39,-.159),spur(.072,.208),.25,.337,'ridge');
    k.pipe(spur(.016,.124),spur(.091,.47),.165,'ridge',7,.084);
    k.pipe(spur(.091,.47),spur(.064,.709),.087,cap,7,.029);
    k.pipe(spur(.044,.217),spur(-.263,.323),.124,'ridge',7,.037);
    const [cx,top,cz]=spur(-.078,-.183),broken=(i===1&&!upper)||(i===3&&upper);
    const len=broken?3:6;
    for(let h=0;h<len;h++)k.ring(cx,top-h*.066,cz,.043,.009,'bronze',h%2?'x':'z',6);
    if(!broken){
      const y=top-.35;
      k.pipe([cx,y,cz],[cx,y-.274,cz],.06,patina,8,.128);
      k.pipe([cx,y-.24,cz],[cx,y-.285,cz],.133,'bronze',8,.144);
      k.pipe([cx,y-.27,cz],[cx,y-.453,cz],.012,'bronze',5);
      for(const d of dirs)k.face([[cx,y-.451,cz],[cx+.078*d,y-.547,cz-.043*d],
        [cx,y-.677,cz],[cx-.078*d,y-.547,cz+.043*d]],patina);
    }
  }
  if(upper){
    const y=base+rise;
    lathe(k,X,Z,[[.418,y-.379],[.287,y-.052,'ridge'],[.313,y,'ridge'],
      [.321,y+.141,'bronze'],[.175,y+.232,patina],[.118,y+.397,'bronze'],
      [.331,y+.546,patina],[.363,y+.687,patina],[.268,y+.866,'bronze'],
      [.112,y+.934,'bronze'],[.187,y+1.068,patina],[.142,y+1.201,patina],
      [.041,y+1.338,'bronze'],[0,y+1.686,'bronze']],12);
  }
}

// Small stone stupas. The basal drum, carved tower and finial share one
// section; a broken tower ends with the actual fracture of the last stage.
function stupa(k,x,z,scale,levels,scar,mat){
  const q=[[.982,0]];
  const step=(r,y,m)=>q.push([r*scale,y*scale,m]);
  q[0][0]*=scale;
  step(.978,.169,stain);step(.911,.223,mat);step(.805,.235,'stone');
  step(.765,.316,pale);step(.753,.422,stain);step(.591,.518,mat);
  step(.6,.641,stain);step(.756,.702,pale);step(.824,.779,mat);
  step(.801,.855,stain);step(.584,.887,pale);step(.541,.982,mat);
  const extent=.982*scale;
  let y=1.47;
  step(.544,1.473,mat);
  for(let i=0;i<levels;i++){
    const a=1-i*.099;
    step(.578*a,y+.066*a,stain);step(.636*a,y+.143*a,'stone');
    step(.914*a,y+.218*a,mat);step(.922*a,y+.273*a,pale);
    step(.848*a,y+.354*a,i===1?'moss':stain);step(.524*a,y+.464*a,'stone');
    step(.447*a,y+.515*a,mat);step(.45*a,y+.726*a,mat);
    for(let j=0;j<8;j++){
      const t=j*PI/4,dx=Math.cos(t),dz=Math.sin(t);
      k.pipe([x+.901*a*scale*dx,(y+.235*a)*scale,z+.901*a*scale*dz],
        [x+.971*a*scale*dx,(y+.395*a)*scale,z+.971*a*scale*dz],
        .062*a*scale,stain,5,.019*a*scale);
    }
    y+=.726*a;
  }
  if(scar){
    step(.418,y+.134,stain);step(.31,y+.153,mat);
    step(.052,y+.306,stain);step(0,y+.284,'stone');y+=.306;
  }else{
    const a=1-levels*.088;
    step(.483*a,y+.074,stain);step(.537*a,y+.147,pale);step(.508*a,y+.222,mat);
    step(.211*a,y+.402,mat);step(.305*a,y+.49,stain);step(.343*a,y+.588,'stone');
    step(.256*a,y+.692,mat);step(.092*a,y+.764,stain);step(0,y+.967,'stone');y+=.967;
  }
  lathe(k,x,z,q,8);
  drum(k,x,z,0,.86*scale,extent,8);
  drum(k,x,z,.853*scale,y*scale,.554*scale,8);
  // On the surviving shrines the recessed niches sit at the centre of a
  // facet, never at its corner. Their stone hoods turn away rain.
  for(let j=0;j<8;j++){
    if(scar&&j%3===0)continue;
    const a=(j+.5)*PI/4;
    const at=(u,h,r)=>[x+scale*(Math.cos(a)*r-Math.sin(a)*u),h*scale,
      z+scale*(Math.sin(a)*r+Math.cos(a)*u)];
    k.face([at(-.099,1.039,.504),at(.099,1.039,.504),at(.099,1.299,.504),
      at(0,1.416,.504),at(-.099,1.299,.504)],'dark');
    for(const d of dirs){
      k.beam(at(d*.113,1.021,.509),at(d*.113,1.3,.509),.038*scale,.044*scale,mat);
      k.beam(at(d*.146,1.283,.513),at(0,1.423,.513),.07*scale,.044*scale,stain);
    }
    k.beam(at(-.16,1.026,.514),at(.16,1.026,.514),.08*scale,.052*scale,stain);
  }
}
function reliquaries(k){
  for(const [x,z,s,n,broken] of [
    [-15.66,11.806,1.097,3,false],[-19.342,13.543,.636,1,true]
  ])stupa(k,x,z,s,n,broken,broken?stain:'stone');
  // Detached eaves and the cap of an overturned spire, all at ground level.
  for(const [x,z,r] of [[-15.912,13.873,.718]]){
    lathe(k,x,z,[[r,0],[r,.169,stain],[r*.895,.226,'stone'],
      [r*.471,.391,stain],[r*.28,.556,stain],[0,.581,pale]],8);
    drum(k,x,z,0,.527,r,8);
  }
}

export function buildBelfry(k,close=()=>{}){
  greatBell(k,close);
  lowerCourt(k);
  framing(k,false);framing(k,true);
  eaves(k,false);eaves(k,true);
  reliquaries(k);
}
