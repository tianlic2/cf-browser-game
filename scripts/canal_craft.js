// The merchant gallery runs round the corner; the aisle below stays open.
// All pieces are merged into the existing house batches by the town builder.
const lacquer=['wood',0xc69977],bronze=['brass',0xc59e6e];
export function gallery(k,at,trim,half,depth,bays){
  const y=3.57,d=depth-.07,bay=2*half/bays;
  const bar=(l,h,r,g,w=.047,offset=0,mat=mirrored)=>
    k.beam(at(l,h,d+offset),at(r,g,d+offset),w,w,mat);
  const mirrored=['wood',0xd0b091];
  for(const [height,h,t,mat] of [[.03,.09,.24,'wood'],[.19,.106,.16,'dark'],[.79,.087,.127,'wood'],
    [.88,.08,.17,'red'],[.94,.064,.196,lacquer],[.99,.019,.17,bronze]]){
    trim(0,y+height,d,half*2+.12,h,t,mat);
  }
  const knot=(l,h,r,q,w,mat)=>{
    for(const s of [-1,1]){
      bar(l-r,h,l,h+q*s,w,0,mat);
      bar(l+r,h,l,h+q*s,w,0,mat);
    }
  };
  for(let i=0;i<=bays;i++){
    const l=-half+i*bay;
    trim(l,y+.56,d,.135,1.13,.147,'wood');
    trim(l,y+1.08,d,.16,.048,.17,bronze);
    trim(l,y+1.14,d,.124,.08,.128,'dark');
    if(i===bays)break;
    const mid=l+bay/2;
    knot(mid,4.06,.278,.279,.067,lacquer);
    knot(mid,4.06,.15,.152,.038,bronze);
    for(const s of [-1,1]){
      const end=mid+s*(bay*.5-.18);
      trim(end,4.06,d,.047,.56,.063,'wood');
      const a=mid+s*.3,b=mid+s*(bay*.5-.26);
      bar(a,4.06,b,4.06);
      for(const v of [-1,1]){
        const h=4.06+v*.174;
        bar(a,h,b,h);
        bar(a,h,a,h+v*.11);
        bar(b,h,b,h-v*.174);
        bar(b-s*.146,h,b-s*.146,h-v*.084,.037,.007,bronze);
      }
    }
  }
}

export function bracket(k,at,trim,l,y,depth){
  // Stacked bearing blocks and stepped arms beneath each purlin.
  for(const [dy,w,h,t,m] of [[-.48,.32,.075,.325,'wood'],[-.4,.36,.036,.343,bronze],
    [-.33,.4,.102,.38,lacquer],[-.23,.47,.097,.53,'dark'],[-.134,.86,.082,.32,'red'],
    [-.046,1.19,.089,.295,'wood']])trim(l,y+dy,depth,w,h,t,m);
  for(const s of [-1,1]){
    const pt=(x,h,d)=>at(l+s*x,y+h,depth+d);
    k.beam(pt(.15,-.39,0),pt(.68,-.077,0),.126,.16,lacquer);
    k.beam(pt(.19,-.399,.087),pt(.663,-.103,.087),.018,.017,bronze);
    for(const a of [.36,.56])trim(l+a*s,y-.138,depth,.096,.16,.19,lacquer);
    k.pipe(pt(.55,-.063,.14),pt(.55,-.063,.169),.036,'brass',8);
  }
}

export function horsehead(k,x,z,s){
  // Raised firebreak behind the eaves. The stepped ridge reads above the riverfront.
  for(let j=-2;j<=2;j++){
    const h=10.87-Math.abs(j)*.99,along=z+j*2.2;
    k.box(x,(h+6)/2,along,.294,h-6,2.205,'plaster');
    for(const [off,w,t,m] of [[-.23,.384,.1,'brick'],[-.12,.462,.12,'stone'],[0,.6,.136,'roof']])
      k.box(x,h+off,along,w,t,2.41,m);
    for(let i=-5;i<=5;i++){
      const u=along+i*.212;
      k.pipe([x-s*.316,h+.019,u],[x+s*.316,h+.019,u],.074,'roof',7);
    }
  }
}
