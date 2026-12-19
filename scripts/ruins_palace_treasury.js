// West treasury, with cut-stone fretwork and four suspended lamps.
import {squareDing} from './ruins_regalia.js?v=palace-1';
const x=-21.8,z=13.19,floor=-16.2;
const {sin,cos,PI}=Math,turn=2*PI,step=PI/4;
const brass=['gold',0xc09064],gold=['gold',0xffefc8],ink=['teal',0x48636e],
  bronze=['bronze',0x91805f],stone=['stone',0xada7a4],
  soot=['stone',0x4a5253];
const place=(a,r,h)=>[x+r*sin(a),floor+h,z+r*cos(a)];
const corner=(i,r,h)=>place((i+.5)*step,r,h);
const sides=[-1,1],celadon=['stone',0x8ebcab],old=['bronze',0xb58252],
  patina=['bronze',0x518c82],lacquer=['teal',0x743329],lapis=['stone',0x355355],
  ochre=['gold',0xd7a56b],rim=['gold',0xffedbf];

function turning(k,p,n,rows){
  let previous;
  for(const [h,r,m] of rows){
    const ring=Array.from({length:n},(_,i)=>p(h,r*sin(i*turn/n),r*cos(i*turn/n)));
    if(previous)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      k.face([previous[i],previous[j],ring[j],ring[i]],m);
    }
    previous=ring;
  }
}

function bay(k,X,Z,nx,nz){
  const p=(u,h,d)=>[X-nz*u+nx*d,floor+h,Z+nx*u+nz*d];
  const box=(u,h,d,w,b,t,m)=>k.box(...p(u,h,d),nx?t:w,b,nx?w:t,m);
  function surround(y,w,h,rows){
    let last;
    for(const [inset,d,m] of rows){
      const a=w*.5-inset,b=h*.5-inset;
      const ring=[p(-a,y-b,d),p(a,y-b,d),p(a,y+b,d),p(-a,y+b,d)];
      if(last)for(let i=0;i<4;i++){
        const j=(i+1)%4;
        k.face([last[i],last[j],ring[j],ring[i]],m);
      }
      last=ring;
    }
  }
  return {p,box,surround};
}

function lining(k){
  function pier(X,Z,nx,nz){
    const {p,box}=bay(k,X,Z,nx,nz);
    const shaft=(h,u,v)=>p(u,h,.024+v);
    turning(k,shaft,10,[[0,.218],[.159,.218,soot],[.21,.19,stone],[.343,.186,celadon],
      [.407,.212,bronze],[.475,.162,ochre],[.585,.146,old],[4.836,.128,lacquer],
      [4.918,.138,bronze],[4.959,.159,gold],[5.127,.196,patina],[5.225,.201,old],
      [5.36,.145,ochre],[8.07,.129,lacquer],[8.21,.171,gold],[8.49,.24,bronze]]);
    for(const level of [4.955,7.963]){
      for(const s of sides){
        k.beam(p(.062*s,level,.107),p(.53*s,level+.382,.244),.098,.133,old);
        k.beam(p(.033*s,level+.148,.181),p(.35*s,level+.455,.543),.108,.122,brass);
      }
      box(0,level+.339,.22,1.197,.134,.272,ink);
      box(0,level+.397,.352,.202,.146,.687,old);
      box(0,level+.499,.485,.837,.089,.174,gold);
    }
  }
  function screen(X,Z,nx,nz,w){
    const frame=bay(k,X,Z,nx,nz),{box,p,surround}=frame;
    const y=2.744;
    box(0,y,.021,w-.22,3.906,.062,ink);
    surround(y,w-.121,4.073,[[0,.008],[.081,.079,old],[.116,.107,ochre],
      [.187,.094,bronze],[.215,.119,brass],[.241,.057,patina]]);
    for(const s of sides){
      const d=w*.5-.376;
      for(const sy of sides){
        const v=y+sy*1.632;
        k.beam(p(s*d,v,.075),p(s*(d-.518),v,.075),.05,.039,brass);
        k.beam(p(s*d,v,.082),p(s*d,v-sy*.651,.082),.048,.042,brass);
        k.beam(p(s*d,v-sy*.39,.088),p(s*(d-.39),v,.088),.041,.046,old);
      }
    }
    // Nested square spirals cut into the stone on both sides of the joint.
    for(const sign of sides){
      const width=(w-.824)/2;
      const at=(u,v)=>p(sign*(.076+u*width),y+v,.107);
      const path=[[0,-1.39],[.94,-1.39],[.94,1.37],[.09,1.37],[.09,-.971],
        [.731,-.971],[.731,.95],[.31,.95],[.31,-.55],[.522,-.55],[.522,.43]];
      for(let i=1;i<path.length;i++)
        k.beam(at(...path[i-1]),at(...path[i]),.09,.079,i%2?celadon:brass);
    }
    // The upper transoms have a deep reveal and a staggered lattice.
    const transom=6.886,span=w-.567,count=Math.max(4,Math.round(span/.442));
    box(0,transom,.019,w-.27,2.455,.076,soot);
    surround(transom,w-.137,2.504,[[0,.021],[.113,.174,old],[.15,.182,brass],[.217,.064,ink]]);
    for(let i=0;i<count;i++){
      const t=span*((i+.5)/count-.5),half=span*.5/count;
      for(let j=0;j<3;j++){
        const h=transom+(j-1)*.67;
        for(const s of sides){
          const join=p(t+s*half,h,.106);
          k.beam(p(t,h-.339,.106),join,.044,.058,old);
          k.beam(join,p(t,h+.339,.106),.044,.058,old);
        }
        if((i+j)%2===0)k.pipe(p(t,h,.032),p(t,h,.102),.055,brass,7,.036);
      }
    }
  }
  // West aisle and the two returns framing the canopy.
  for(const q of [4.54,10,15.46])pier(-29,q,1,0);
  for(const q of [7.238,12.762])screen(-29,q,1,0,5.111);
  for(const q of [-28.49,-23.38,-20.17,-16.84])pier(q,16,0,-1);
  screen(-25.921,16,0,-1,4.799);
  screen(-18.503,16,0,-1,3.074);
  screen(-21.776,16,0,-1,2.929);
  for(const q of [-23.315,-19.983,-16.836])pier(q,4,0,1);
  screen(-21.657,4,0,1,3.019);
  screen(-18.405,4,0,1,2.846);
  for(const q of [4.526,7.447,12.553,15.474])pier(-16.34,q,-1,0);
  for(const q of [5.984,14.016])screen(-16.34,q,-1,0,2.726);
  // Stepped sills, lintels and cornices. End the courses at the jambs.
  function cornice(frame,w,lintel=false){
    const {box}=frame;
    for(const [h,b,d,m] of [[.111,.222,.206,soot],[.283,.125,.186,stone],
      [.411,.132,.139,lapis],[.547,.128,.175,bronze],[.642,.05,.184,brass],
      [5.202,.164,.258,ink],[5.324,.065,.309,ochre],[5.492,.253,.406,lacquer],
      [5.638,.038,.433,gold],[8.373,.156,.342,old],[8.536,.155,.519,ink],
      [8.66,.085,.571,ochre],[8.997,.581,.73,lacquer],[9.37,.16,.809,brass],
      [9.688,.449,.928,ink]]){
      if(lintel&&h<4)continue;
      box(0,h,d/2-.016,w,b,d,m);
    }
  }
  cornice(bay(k,-29,10,1,0),11.956);
  cornice(bay(k,-22.67,16,0,-1),12.618);
  cornice(bay(k,-20.07,4,0,1),7.418);
  cornice(bay(k,-28.013,4,0,1),1.95);
  cornice(bay(k,-25.4,4,0,1),3.196,true);
  for(const a of [6,14])cornice(bay(k,-16.34,a,-1,0),3.946);
  cornice(bay(k,-16.34,10,-1,0),3.998,true);
  // Return the arch voussoirs onto the chamber face of each door.
  for(const [frame,r,h] of [[bay(k,-16.34,10,-1,0),2,3.9],[bay(k,-25.4,4,0,1),1.6,3.68]]){
    const {p,box}=frame,spring=h-r*.63;
    for(const s of sides){
      box(s*(r+.182),spring*.5-.006,.052,.361,spring-.012,.166,stone);
      box(s*(r+.051),spring*.5,.113,.077,spring,.129,old);
      box(s*(r+.201),spring-.173,.103,.439,.172,.196,ochre);
    }
    for(let j=0;j<24;j++){
      const a=PI*j/24,b=PI*(j+1)/24;
      const pt=(t,q,d)=>p((r+q)*cos(t),spring+(r*.63+q)*sin(t),d);
      for(const [v,w,d,m] of [[0,.096,.165,brass],[.096,.287,.134,j%2?stone:celadon],[.287,.364,.119,old]]){
        k.face([pt(a,v,d),pt(b,v,d),pt(b,w,d),pt(a,w,d)],m);
        k.face([pt(a,w,d),pt(b,w,d),pt(b,w,-.007),pt(a,w,-.007)],bronze);
      }
    }
  }
}

function lanterns(k){
  for(const X of [-27.7,-17.64])for(const Z of [5.54,14.74]){
    const p=(h,u,v)=>[X+u,floor+h,Z+v];
    turning(k,p,8,[[3.002,.008],[3.163,.068,ochre],[3.246,.103,bronze],[3.312,.163,old],
      [3.363,.326,brass],[3.411,.317,rim],[3.446,.287,bronze],
      [3.521,.304,['lamp',0xc58b53]],[3.803,.361,['lamp',0xffdf91]],
      [4.149,.314,['lamp',0xffebc2]],[4.234,.277,['lamp',0xbd7e4a]],
      [4.273,.354,old],[4.326,.403,ochre],[4.478,.16,bronze],[4.559,.082,rim],
      [4.669,.036,old],[8.657,.023,bronze],[8.797,.177,brass]]);
    for(let i=0;i<8;i++){
      const a=i*step,q=(h,r)=>p(h,r*sin(a),r*cos(a));
      k.pipe(q(3.427,.303),q(3.801,.369),.024,old,5);
      k.pipe(q(3.801,.369),q(4.268,.303),.024,old,5);
      k.pipe(q(4.296,.374),q(4.581,.073),.027,brass,5);
    }
    for(const [h,r] of [[3.54,.313],[4.118,.326]])k.ring(X,floor+h,Z,r,.018,old,'y',8);
  }
}

function coffer(k){
  for(const X of [-27.7,-24.29,-19.31,-17.64]){
    k.box(X,floor+9.258,10,.346,.797,11.227,ink);
    k.box(X,floor+8.878,10,.387,.106,11.325,brass);
  }
  for(const Z of [5.54,8.012,10.68,15.6]){
    k.box(-22.67,floor+9.413,Z,11.56,.672,.351,lacquer);
    k.box(-22.67,floor+9.041,Z,11.76,.083,.295,gold);
  }
  for(let i=0;i<8;i++){
    const a=corner(i,2.68,9.338),b=corner(i+1,2.68,9.338);
    k.beam(a,b,.30,.29,bronze);
    k.beam(corner(i,2.668,9.194),corner(i+1,2.668,9.194),.282,.081,brass);
    k.beam(corner(i,2.413,9.427),corner(i,2.097,9.741),.102,.113,old);
  }
}


export function treasury(k){
  lining(k);lanterns(k);coffer(k);
  squareDing(k,x,floor,z,1.32);
}
