// Reliquary on the west side of the crypt. The square ceiling bay and
// the octagonal shrine share the same vertical axis through the crystal.
import * as T from 'three';
import {votive} from './ruins_palace_walls.js';

const x=-21.8,z=13.19,floor=-16.2;
const {sin,cos,PI}=Math,turn=2*PI,step=PI/4;
const brass=['gold',0xc09064],gold=['gold',0xffefc8],ink=['teal',0x48636e],
  jade=['teal',0x82e1ce],bronze=['bronze',0x91805f],stone=['stone',0xada7a4],
  pearl=['stone',0xe1fff3],light=['jade',0x71e3cd],soot=['stone',0x4a5253];
const place=(a,r,h)=>[x+r*sin(a),floor+h,z+r*cos(a)];
const corner=(i,r,h)=>place((i+.5)*step,r,h);
const sides=[-1,1],celadon=['stone',0x8ebcab],old=['bronze',0xb58252],
  patina=['bronze',0x518c82],lacquer=['teal',0x743329],lapis=['stone',0x355355],
  ochre=['gold',0xd7a56b],rim=['gold',0xffedbf],glass=['jade',0x47aba2];

// Curved relief, sampled with a shared normal at every interior vertex.
// Keep the central vein in the same surface so it cannot shimmer over it.
function carving(k,n,m,at,mat){
  const g=new T.BufferGeometry(),positions=[],indices=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const a=positions.length/3,b=a+n+1;
    positions.push(...at(i*2/n-1,j/m));
    if(i<n&&j<m)indices.push(a,a+1,b,b,a+1,b+1);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(indices);g.computeVertexNormals();
  k.add(g,mat);g.dispose();
}
function leaf(u,t){
  const bend=sin(PI*t),half=(bend+.003)**.65*(.79+.66*t);
  return [half*u,bend*(.74-.54*u*u+.24*Math.exp(-21*u*u))];
}
// Sections are joined at their rims with no coincident internal caps.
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

// Sections can flare at the eight hip rafters without turning each side
// into a flat triangle. The same function turns the crystal and its base.
function section(k,n,profile){
  for(let i=0;i<n;i++){
    function pos(j,[h,r,,curl=0,twist=0]){
      const a=turn*j/n+step/2+twist;
      const hip=(.5-.5*cos(8*a))**2;
      return place(a,r+.264*curl*hip,h+curl*hip);
    }
    for(let j=1;j<profile.length;j++){
      const a=profile[j-1],b=profile[j];
      const aa=pos(i,a),ab=pos(i+1,a),ba=pos(i,b),bb=pos(i+1,b);
      if(b[4]||a[4]){
        k.face([aa,ab,ba],b[2]);k.face([ba,ab,bb],i%3?light:'jade');
      }else k.face([aa,ab,bb,ba],b[2]);
    }
  }
}
function octagon(k,base,top,r){
  const b=k.hit(x,floor+(base+top)/2,z,2*r,top-base,2*r);
  b.walkable=false;
  b.planes=[[0,1,0,floor+top],[0,-1,0,-floor-base]];
  for(let i=0;i<8;i++){
    const a=i*step,n=sin(a),m=cos(a);
    b.planes.push([n,0,m,x*n+z*m+r*cos(step/2)]);
  }
}
function roof(k,y,r,tier){
  const edge=.22*r;
  section(k,32,[[y-.209,.498*r],[y-.166,.697*r,bronze],[y-.156,.765*r,gold],
    [y-.145,.83*r,ink,.44*edge],[y-.058,.982*r,'teal',edge],
    [y,r,gold,edge],[y+.066,.966*r,brass,edge],
    [y+.149,.762*r,ink,.39*edge],[y+.271,.558*r,'teal',.12*edge],
    [y+.509,.334*r,jade],[y+.55,0,bronze]]);
  for(let i=0;i<8;i++){
    const p=(d,h)=>corner(i,d*r,y+h);
    const tip=p(1.109,edge+.221),foot=p(1.034,edge+.021);
    const rib=[p(.293,.58),p(.556,.378),p(.804,.168+edge*.41),foot,tip];
    for(let j=1;j<rib.length;j++)k.pipe(rib[j-1],rib[j],.039,gold,5,j===4?.002:.035);
    const q=p(1.01,edge-.061);
    const end=p(1.01,edge-.303);
    k.pipe(q,end,.014,'bronze',5);
    k.pipe(end,p(1.01,edge-.37),.047,brass,6,.057);
    k.pipe(p(1.01,edge-.37),p(1.01,edge-.429),.057,gold,6,.097);
    k.pipe(p(1.01,edge-.429),p(1.01,edge-.562),.021,tier===0?light:jade,5,.008);
    // Short projecting corbels sit over the end grain of each post.
    k.beam(p(.419,-.338),p(.803,-.11+edge*.31),.121,.127,brass);
    k.beam(p(.586,-.28),p(.852,-.086+edge*.41),.09,.096,jade);
    // Curved tile runs follow the same upswept hips as the canopy.
    // The rounded drip ends project beyond the shadow line of the eave.
    const count=[5,4,3][tier];
    for(let j=0;j<count;j++){
      const a=(i+(j+.5)/count-.5)*step,curl=edge*(.5-.5*cos(8*a))**2;
      const q=(d,h,f)=>place(a,d*r+.264*curl*f,y+h+curl*f);
      const upper=q(.526,.302,.112),lower=q(.77,.163,.38),lip=q(1.007,.058,1);
      k.pipe(upper,lower,.021,patina,5,.033);
      k.pipe(lower,lip,.033,patina,5,.038);
      k.pipe(lip,q(1.028,.054,1),.041,ochre,7,.032);
    }
  }
}

function reliquary(k){
  // The aperture around the relic remains open between eight columns.
  octagon(k,0,1.716,1.736);
  section(k,8,[[0,1.68],[.063,1.735,soot],[.244,1.735,stone],[.323,1.66,pearl],
    [.329,1.498,stone],[.412,1.491,bronze],[.465,1.443,brass],[.486,1.316,soot],
    [.912,1.316,lapis],[.958,1.408,bronze],[.994,1.429,gold],[1.041,1.417,patina],[1.081,1.435,brass],
    [1.109,1.21,bronze],[1.37,1.177,'bronze'],[1.528,1.392,jade],[1.567,1.442,gold],
    [1.612,1.431,brass],[1.686,1.275,ink],[1.716,1.261,gold],[1.716,0,soot]]);
  for(let i=0;i<8;i++){
    for(let j=0;j<6;j++){
      const a=i*step+j*step/6,inner=j%2;
      carving(k,8,8,(u,t)=>{
        const [w,d]=leaf(u,t);
        return place(a+w*.095,1.128+.243*t+d*(inner?.139:.264),1.087+.479*t);
      },inner?old:ochre);
    }
    const point=(u,h,d)=>place(i*step+Math.atan2(u,d),Math.hypot(u,d),h);
    for(let j=0;j<8;j++){
      const a=j*step,b=(j+1)*step;
      const petal=(t,r,d)=>point(r*cos(t)*1.34,.696+r*sin(t),d);
      k.face([petal(a,.066,1.269),petal(a+.206,.141,1.249),petal((a+b)*.5,.217,1.23),
        petal(b-.206,.141,1.249)],j%2?gold:ochre);
    }
    k.pipe(point(0,.696,1.208),point(0,.696,1.293),.106,brass,12,.063);
    for(const s of sides){
      const q=t=>point(s*(.319+.116*cos(t)),.704+.129*sin(t),1.235);
      for(let j=0;j<9;j++)k.pipe(q(j*.62),q((j+1)*.62),.019,ochre,5);
    }
    const col=h=>corner(i,1.063,h);
    turning(k,(h,u,v)=>{const a=col(h);return [a[0]+u,a[1],a[2]+v];},12,[
      [1.69,.151],[1.772,.151,bronze],[1.862,.089,ochre],[1.944,.084,gold],
      [2.106,.073,bronze],[2.202,.069,ochre],[3.49,.064,old],[3.688,.084,brass],
      [3.758,.093,gold],[3.878,.131,patina],[3.94,.144,brass],[4.01,.114,bronze]]);
    for(const h of [1.762,1.909,3.751,3.924]){
      k.pipe(col(h),col(h+.074),.108,brass,8,.119);
      k.pipe(col(h+.074),col(h+.11),.119,gold,8,.09);
    }
    // Cusped vaultlets between the posts point to the centre stone.
    for(const side of [-1,1]){
      const a=(i+.5)*step,b=a+side*step/2;
      const q=(t,h)=>place(a+(b-a)*t,1.063-.078*t,h);
      k.beam(q(0,3.569),q(.367,3.814),.056,.049,'gold');
      k.beam(q(.367,3.814),q(1,3.912),.056,.049,'gold');
      k.face([q(0,3.76),q(.33,3.899),q(1,3.939),q(1,4.04),q(0,4.04)],jade);
    }
  }
  // A suspended, cut rock crystal with a bright seed inside its cage.
  // The alternating triangular facets read separately from the jade light.
  section(k,16,[[1.716,.625],[1.767,.645,brass],[1.824,.569,gold],[1.879,.506,'teal'],
    [2.029,.334,bronze],[2.105,.364,'gold'],[2.145,.497,'bronze'],[2.238,.52,gold],
    [2.262,.503,jade],[2.262,0,ink]]);
  section(k,10,[[2.351,0],[2.57,.29,light,.0,.19],[2.814,.346,'jade'],
    [3.014,.275,light,0,.19],[3.384,0,'jade']]);
  for(let i=0;i<8;i++){
    const a=i*step;
    const p=(r,h)=>place(a,r,h);
    carving(k,8,7,(u,t)=>{
      const [w,d]=leaf(u,t);
      return place(a+.319*w,.389+.063*d-.137*t*t,2.235+.28*t);
    },gold);
    k.pipe(p(.31,3.995),p(.209,3.717),.025,'gold',5);
    k.pipe(p(.209,3.717),p(.082,3.56),.021,'bronze',5);
    k.pipe(p(.082,3.56),p(.016,3.333),.014,gold,5);
  }
  roof(k,4.104,1.723,0);
  for(let i=0;i<2;i++){
    const y=4.513+i*1.007,r=i?.544:.755;
    section(k,8,[[y-.163,r],[y-.081,r*1.131,'bronze'],[y-.017,r*1.123,'gold'],
      [y+.002,r,ink],[y+.358,r,i?jade:ink],[y+.474,r*1.169,gold],[y+.584,r*1.256,'bronze']]);
    for(let j=0;j<8;j++){
      const a=j*step;
      const p=(u,h)=>place(a+u,r*.965,y+h);
      for(const side of [-1,1]){
        k.face([p(0,.02),p(side*.114,.186),p(0,.373)],light);
        k.beam(p(side*.282,.069),p(0,.361),.045,.035,brass);
      }
      k.pipe(corner(j,r,y-.024),corner(j,r,y+.49),.063,'gold',6);
    }
    roof(k,y+.6,i?.962:1.329,i+1);
  }
  section(k,12,[[6.516,.353],[6.674,.396,brass],[6.717,.39,gold],[6.788,.246,'teal'],
    [6.913,.289,'gold'],[7.002,.261,bronze],[7.085,.156,'gold'],[7.171,.166,light],
    [7.251,.241,'jade'],[7.45,.133,light],[7.572,.043,'jade'],[7.848,0,gold]]);
  octagon(k,1.716,3.977,1.148);
  octagon(k,3.977,4.532,1.733);
  octagon(k,4.532,5.574,1.258);
  octagon(k,5.574,6.554,.911);
  octagon(k,6.554,7.722,.269);
}

// The inner faces of the masonry set the depth datum. Keep the returns
// behind the player's radius and clear of both doors.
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

// Annular sections, carved greenstone petals, a rolled gilt lip and
// a recessed seed head. The small light openings are behind the carving.
function windowRelief(k,frame,h,r){
  const {p}=frame;
  const point=(a,t,d)=>p(t*r*cos(a),h+t*r*sin(a),d);
  const rings=[[0,.158],[.103,.151,glass],[.132,.143,brass],[.164,.126,rim],
    [.176,.094,bronze],[.674,.094,lapis],[.718,.12,celadon],[.747,.14,bronze],
    [.771,.172,gold],[.799,.168,brass],[.836,.149,ink],[.958,.148,patina],
    [.974,.16,old],[.99,.188,rim],[1.04,.181,bronze],[1.082,.116,stone],[1.09,.019,soot]];
  for(let i=0;i<48;i++){
    const a=i*turn/48,b=(i+1)*turn/48;
    for(let j=1;j<rings.length;j++){
      const [t,d,m]=rings[j],[v,u]=rings[j-1];
      k.face([point(a,v,u),point(b,v,u),point(b,t,d),point(a,t,d)],m);
    }
    const c=a+.5*turn/48;
    k.face([point(a,.889,.151),point(c,.948,.159),point(b,.889,.151),point(c,.845,.164)],i%2?brass:old);
  }
  for(let j=0;j<24;j++){
    const a=j*turn/24,inner=j%2===0;
    carving(k,6,7,(u,t)=>{
      const [w,d]=leaf(u,t);
      return point(a+w*(inner?.181:.215),.13+t*(inner?.447:.567),.122+d*(inner?.164:.072));
    },inner?celadon:ochre);
    if(!inner){
      const foot=point(a,.711,.132);
      k.pipe(foot,point(a,.711,.177),.051,brass,7,.032);
    }
  }
}

// There are open bays around the two entrances and three screened
// windows. The overhanging timber is supported by stepped bracket arms.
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
  function screen(X,Z,nx,nz,w,rosette=true){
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
    if(rosette)windowRelief(k,frame,y,Math.min(1.47,(w-.609)*.449));
    else votive({k,p:(u,h,d)=>p(u,h,.059+d*.59)},0,1.592,2.228,true,.65);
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
  screen(-21.776,16,0,-1,2.929,false);
  for(const q of [-23.315,-19.983,-16.836])pier(q,4,0,1);
  screen(-21.657,4,0,1,3.019);
  screen(-18.405,4,0,1,2.846,false);
  for(const q of [4.526,7.447,12.553,15.474])pier(-16.34,q,-1,0);
  for(const q of [5.984,14.016])screen(-16.34,q,-1,0,2.726,false);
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
  // Principal beams either side of the inverted lotus. Seat the four
  // pendants beneath them and trim the central bay into an octagon.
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
    for(let j=0;j<3;j++){
      const t=step*(i+(j-1)/3);
      carving(k,6,7,(u,v)=>{
        const [w,d]=leaf(u,v);
        return place(t+.126*w,.482+1.26*v,9.39+.281*v-.221*d);
      },j===1?gold:brass);
    }
  }
}

export function palaceRelic(k){
  reliquary(k);
  lining(k);
  lanterns(k);
  coffer(k);
  // The inverted lotus above the finial follows the corner ribs of
  // the roof, recessed into the stone ceiling.
  section(k,16,[[9.896,2.287],[9.721,2.232,'bronze'],[9.622,2.161,gold],
    [9.616,1.959,jade],[9.668,1.919,brass],[9.779,1.605,ink],[9.746,1.503,'gold'],
    [9.615,1.368,'bronze'],[9.351,.722,'teal'],[9.348,.549,'gold'],
    [9.271,.431,'bronze'],[9.258,.279,jade],[9.054,0,'jade']]);
  for(let i=0;i<8;i++){
    k.beam(corner(i,1.382,9.529),corner(i,1.964,9.551),.126,.156,brass);
  }
}
