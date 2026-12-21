// Batched relief work on the secular palace furniture. All dimensions
// below are in metres. Only structural members carry movement brushes.
const sides=[-1,1],aged=['bronze',0x88c2ab],edge=['gold',0xdba75e],ink=['teal',0x529d96];
const stone=['stone',0x9fa19c],black=['bronze',0x664938];
function solid(k,...args){k.solid(...args).walkable=false;}

// Rectangular fangding with an open interior, four feet, loop handles,
// cast ribs and paired thunder patterns. The treasury holds a larger cast.
export function squareDing(k,x,y,z,s){
  const box=(u,v,w,a,b,c,m,hard=false)=>{
    const args=[x+u*s,y+v*s,z+w*s,a*s,b*s,c*s,m];
    if(hard)solid(k,...args);else k.box(...args);
  };
  box(0,.097,0,2.34,.194,2.34,stone,true);
  box(0,.24,0,2.19,.092,2.19,'stone',true);
  box(0,.87,0,1.89,.16,1.89,black,true);
  for(const a of sides)for(const b of sides){
    box(a*.74,.54,b*.74,.24,.53,.24,aged,true);
    for(const h of [.34,.72,.8])box(a*.74,h,b*.74,.293,.056,.293,'bronze');
    for(const h of [.39,.684])k.ring(x+a*.74*s,y+h*s,z+b*.74*s,.155*s,.014*s,edge,'y',12);
    box(a*.908,1.301,b*.908,.15,.94,.15,aged);
  }
  for(const a of sides){
    for(const t of sides)box(a*.752,1.955,t*.272,.154,.557,.133,aged,true);
    box(a*.752,2.216,0,.154,.12,.674,'bronze',true);
    for(const sign of sides)for(const h of [1.819,2.134]){
      box(a*.752,h,sign*.272,.169,.026,.154,edge);
    }
    box(a*.752,2.281,0,.104,.019,.6,edge);
    for(const cross of [false,true]){
      const part=(u,v,d,w,h,t,m,hard)=>cross?box(a*d,v,u,t,h,w,m,hard):box(u,v,a*d,w,h,t,m,hard);
      part(0,1.294,.88,1.89,.814,.127,aged,true);
      part(0,1.737,.92,2.03,.121,.19,'bronze',true);
      part(0,1.562,.951,1.81,.056,.052,edge);
      for(const i of sides)part(i*.814,1.25,.963,.066,.73,.075,'bronze');
      for(const t of sides){
        // A flanged seam, worn caps and a studded upper lip.
        part(t*.854,1.266,.981,.041,.797,.052,edge);
        for(const h of [.92,1.574,1.737])part(t*.878,h,.99,.181,.048,.071,'bronze');
        for(let i=0;i<5;i++){
          const u=t*(.104+i*.155);
          const pin=d=>cross?[x+a*d*s,y+1.744*s,z+u*s]:[x+u*s,y+1.744*s,z+a*d*s];
          k.pipe(pin(1.011),pin(1.042),.024*s,edge,8,.016*s);
        }
      }
    }
  }
}

// The throne faces north. Preserve the structural cores used for movement
// and grenades. The joiner's profiles below are the visible shot surfaces.
export function throne(k,{lamp}){
  const Y=-15.12,oxblood=['red',0xcac0b7],gilt=['gold',0xf3d59b];
  const core=(x,y,z,w,h,d)=>{k.hit(2+x,Y+y,z,w,h,d).walkable=false;};
  const box=(x,y,z,w,h,d,m)=>k.box(2+x,Y+y,z,w,h,d,m);
  // Eight-sided rails. Each station gives the elevation, width, depth,
  // and finish of the face rising up to it. Cut the corners before turning
  // the lip so the mitres and the sloping returns catch light separately.
  function profile(x,z,cut,rows){
    let last;
    for(const [h,w,d,m] of rows){
      const a=w/2,b=d/2,c=Math.min(cut,a*.8,b*.8);
      const loop=[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
        .map(([u,v])=>[x+2+u,Y+h,z+v]);
      if(!last)k.face(loop,m);
      else for(let i=0;i<8;i++){
        const j=(i+1)%8;
        k.face([last[i],loop[i],loop[j],last[j]],m);
      }
      last=loop;
    }
    k.face(last.reverse(),rows.at(-1)[3]);
  }
  core(0,.16,23.59,7.6,.32,4.52);
  core(0,.397,23.59,7.29,.154,4.26);
  core(0,.83,23.59,6.97,.714,3.98);
  core(0,1.282,23.59,7.35,.19,4.23);
  core(0,1.45,23.59,6.18,.16,3.28);
  profile(0,23.59,.104,[
    [0,7.5,4.44,stone],[.049,7.6,4.52,stone],[.219,7.6,4.52,'stone'],
    [.282,7.49,4.41,stone],[.313,7.48,4.4,black],[.342,7.3,4.26,'bronze'],
    [.381,7.31,4.27,edge],[.43,7.17,4.13,'bronze'],[.467,7.14,4.1,black],
    [.508,7.21,4.17,edge],[.536,6.97,3.98,oxblood],[1.121,6.97,3.98,oxblood],
    [1.151,7.08,4.1,black],[1.187,7.35,4.23,gilt],[1.371,7.35,4.23,'bronze'],
    [1.389,7.31,4.19,edge],[1.391,6.18,3.28,oxblood],[1.49,6.18,3.28,'red'],
    [1.53,6.084,3.184,oxblood]]);
  for(let i=-3;i<=3;i++){
    box(i*.968,.83,21.58,.892,.524,.071,'wood');
    box(i*.968,.83,21.543,.794,.434,.023,black);
  }
  // The side leaves flank the dragon panel. Raised stiles carry
  // overlapping cornices, with a recessed field for the bronze casts.
  for(let i=-3;i<=3;i++){
    const x=i*1.391,h=6.98-Math.abs(i)*.758;
    core(x,h*.5,25.52,1.39,h,.39);
    box(x,h*.5,25.53,1.39,h,.37,oxblood);
    box(x,h*.5,25.319,1.216,h-.37,.065,'red');
    for(const s of sides){
      box(x+s*.626,h*.5,25.262,.117,h-.094,.155,'wood');
      box(x+s*.564,h*.5,25.232,.032,h-.19,.082,gilt);
    }
    profile(x,25.5,.045,[[h-.17,1.34,.508,black],[h-.123,1.37,.576,'bronze'],
      [h-.07,1.366,.546,oxblood],[h+.021,1.38,.694,'red'],
      [h+.054,1.382,.714,gilt],[h+.124,1.36,.518,'bronze']]);
    if(Math.abs(i)===3){
      for(const y of [.89,2.4,3.91]){
        box(x,y,25.27,.981,1.238,.078,'wood');
        box(x,y,25.222,.854,1.109,.056,'teal');
        for(const s of sides)box(x,y+s*.602,25.211,1.083,.062,.11,'bronze');
      }
    }
  }
  for(const s of sides){
    const u=s*2.917;
    core(u,1.958,23.55,.45,1.18,3.64);
    profile(u,23.55,.062,[[1.368,.563,3.76,black],[1.429,.633,3.83,'bronze'],
      [1.467,.608,3.81,gilt],[1.54,.533,3.72,'red'],[1.605,.45,3.64,oxblood],
      [2.405,.45,3.64,'red'],[2.456,.51,3.74,'bronze'],[2.506,.604,3.82,oxblood],
      [2.531,.626,3.846,gilt],[2.582,.626,3.846,'red'],[2.637,.564,3.784,'red'],
      [2.662,.473,3.653,oxblood]]);
    for(const a of sides)for(let j=0;j<3;j++){
      const z=22.4+1.13*j;
      box(u+a*.224,2.01,z,.054,.722,1.027,'wood');
      box(u+a*.251,2.01,z,.02,.596,.908,black);
    }
    for(const z of [21.94,24.69]){
      const x=2+u;
      for(const [lo,hi,r,t,m] of [[2.65,2.69,.199,.144,'bronze'],[2.69,2.722,.144,.105,gilt],
        [2.722,2.783,.105,.171,'bronze'],[2.783,2.858,.171,.153,'bronze'],
        [2.858,2.926,.153,.081,gilt],[2.926,2.959,.081,.023,edge]])
        k.pipe([x,Y+lo,z],[x,Y+hi,z],r,m,12,t);
    }
    const x=s*3.61;
    core(x,.74,20.565,.442,1.48,.442);
    profile(x,20.565,.041,[[0,.585,.585,stone],[.136,.585,.585,'stone'],
      [.193,.532,.532,stone],[.218,.522,.522,'bronze'],[.245,.442,.442,gilt],
      [1.223,.442,.442,'wood'],[1.26,.49,.49,edge],[1.288,.506,.506,'bronze'],
      [1.385,.476,.476,'red'],[1.44,.608,.608,'bronze'],[1.48,.612,.612,gilt]]);
    lamp(2+x,Y+1.93,20.565,.55);
  }
  solid(k,2,Y+3.592,25.136,6.73,3.64,.174,'dragon');
  // Mitred moulding in section, with a narrow gilt sight edge.
  const rim=(u,z)=>sides.flatMap(a=>[a,-a].map(b=>[2+a*(3.355+u),Y+3.592+b*(1.81+u),z]));
  let prev=rim(0,25.061);
  for(const [d,z,m] of [[.027,24.992,gilt],[.057,24.989,'bronze'],[.079,25.021,black],
    [.146,24.961,'red'],[.171,24.956,edge],[.206,25.004,'wood'],[.206,25.311,oxblood]]){
    const next=rim(d,z);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      k.face([prev[i],prev[j],next[j],next[i]],m);
    }
    prev=next;
  }
}
