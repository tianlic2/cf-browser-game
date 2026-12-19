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

// The throne faces north. Stepped lacquer panels frame the carved backrest.
export function throne(k,{lamp}){
  const Y=-15.12;
  const box=(x,h,z,w,b,d,m,hard=false)=>{
    const args=[2+x,Y+h,z,w,b,d,m];
    if(hard)solid(k,...args);else k.box(...args);
  };
  for(const [y,h,w,d,m] of [[.16,.32,7.6,4.52,stone],[.397,.154,7.29,4.26,'gold'],
    [.83,.714,6.97,3.98,'dark'],[1.282,.19,7.35,4.23,edge],[1.45,.16,6.18,3.28,'red']])
    box(0,y,23.59,w,h,d,m,true);
  for(let j=-7;j<=7;j++){
    box(j*.45,.83,21.579,.363,.513,.046,'red');
    box(j*.45,.83,21.543,.228,.323,.031,'bronze');
    box(j*.45,.83,21.521,.131,.196,.019,'gold');
  }
  for(let i=-3;i<=3;i++){
    const h=6.98-Math.abs(i)*.758;
    box(i*1.391,h*.5,25.52,1.39,h,.39,'red',true);
    box(i*1.391,h*.5,25.306,1.216,h-.37,.055,i%2?ink:'dark');
    for(const s of sides)box(i*1.391+s*.633,h*.5,25.26,.059,h-.152,.091,'gold');
    box(i*1.391,h,25.5,1.476,.154,.52,'bronze');
    box(i*1.391,h+.096,25.5,1.424,.062,.502,'gold');
  }
  for(const s of sides){
    box(s*2.917,1.958,23.55,.45,1.18,3.64,'red',true);
    for(const h of [1.57,2.55])box(s*2.917,h,23.55,.674,.151,3.87,'gold');
    for(let i=0;i<8;i++)box(s*2.917,2.069,21.958+i*.434,.497,.859,.113,'bronze');
    for(const z of [21.94,24.69]){
      const a=2+s*2.917;
      for(const [lo,hi,r,t,m] of [[2.614,2.685,.215,.144,'bronze'],[2.685,2.81,.128,.182,ink],
        [2.81,2.918,.182,.097,ink],[2.918,2.959,.102,.023,edge]])
        k.pipe([a,Y+lo,z],[a,Y+hi,z],r,m,12,t);
      k.ring(a,Y+2.789,z,.175,.014,edge);
    }
    const x=2+s*3.61;
    solid(k,x,Y+.74,20.565,.442,1.48,.442,'bronze');
    for(const h of [.16,1.31,1.484])k.box(x,Y+h,20.565,.65,.11,.65,edge);
    lamp(x,Y+1.93,20.565,.55);
  }
  // A carved red lacquer insert tenoned into the seven-panel back.
  box(0,3.592,25.136,6.73,3.64,.174,'dragon',true);
  for(const side of sides){
    box(side*3.417,3.592,25.118,.109,3.858,.231,'gold');
    box(0,3.592+side*1.874,25.118,6.725,.111,.231,'gold');
    box(0,3.592+side*1.963,25.235,7.052,.074,.31,'bronze');
  }
}
