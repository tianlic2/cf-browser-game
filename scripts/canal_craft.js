// The merchant gallery runs round the corner; the aisle below stays open.
// All pieces are merged into the existing house batches by the town builder.
const lacquer=['wood',0xc69977],bronze=['brass',0xc59e6e];
export function gallery(k,at,trim,half,depth,bays){
  const y=3.57,d=depth-.07,bay=2*half/bays;
  const rail=['wood',0xd0b091];
  const bar=(l,h,r,g,w=.047,offset=0,mat=rail)=>
    k.beam(at(l,h,d+offset),at(r,g,d+offset),w,w,mat);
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
    const h=12.47-Math.abs(j)*1.31,along=z+j*2.2;
    k.box(x,(h+6)/2,along,.294,h-6,2.205,'plaster');
    for(const [off,w,t,m] of [[-.23,.384,.1,'brick'],[-.12,.462,.12,'stone'],[0,.6,.136,'roof']])
      k.box(x,h+off,along,w,t,2.41,m);
    k.box(x+s*.246,h-.299,along,.044,.086,2.19,'roof');
    for(const end of [-1,1])k.beam([x,h+.038,along+end*.79],[x,h+.196,along+end*1.26],.31,.097,'roof');
    for(let i=-5;i<=5;i++){
      const u=along+i*.212;
      k.pipe([x-s*.316,h+.019,u],[x+s*.316,h+.019,u],.074,'roof',7);
    }
  }
}

// Compound eave: lifted corner, concave pan, barrel tile, end button, then
// an exposed rafter. All dimensions are measured in facade-local coordinates.
export function sweptEave(k,at,trim,half,y){
  const span=half+.48;
  const point=(u,v,off=0)=>{
    const turn=Math.pow(Math.abs(u/span),6);
    return at(u,y-.78*v+.27*v*v+.38*turn*v*v+off,.1+v*(2.42+.27*turn));
  };
  const n=54;
  for(let j=0;j<n;j++){
    const l=span*(2*j/n-1),r=l+2*span/n;
    for(let i=0;i<3;i++){
      const a=i/3,b=(i+1)/3;
      k.face([point(l,a),point(r,a),point(r,b),point(l,b)],['roof',j%3?0xc9d5e4:0xa8b6c5]);
      k.pipe(point(l,a,.025),point(l,b,.025),.068,'roof',6);
    }
    k.pipe(point(l,1,.025),point(l,1.038,.025),.083,'roof',9);
    k.pipe(point(l,1.038,.025),point(l,1.043,.025),.049,['stone',0x8192a4],7);
    k.beam(point(l,1,-.075),point(r,1,-.075),.114,.152,'wood');
    k.beam(point(l,1,-.15),point(r,1,-.15),.104,.021,bronze);
    k.beam(point(l,.66,-.109),point(l,1,-.146),.088,.103,lacquer);
  }
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const a=i/6,b=(i+1)/6;
      k.beam(point(s*span,a,.046),point(s*span,b,.046),.173,.17,'roof');
      k.beam(point(s*span,a,-.116),point(s*span,b,-.116),.147,.145,'red');
    }
    k.beam(point(s*span,.85,.068),point(s*span,1.06,.225),.146,.147,'roof');
    k.beam(at(s*(half-.12),y-1.13,1.88),point(s*span,.98,-.167),.128,.131,'wood');
  }
  trim(0,y-.824,1.89,half*2,.243,.27,'wood');
}

// Narrow lacquer and gold fretwork under each beam. Diagonal spandrels
// stay above head height and leave the opening completely clear.
export function spandrel(k,at,trim,l,y,depth,w){
  const beam=(x,a,r,b,width,mat)=>k.beam(at(l+x,y+a,depth),at(l+r,y+b,depth),width,width,mat);
  trim(l,y,depth-.024,w,.175,.15,'dark');
  for(const s of [-1,1]){
    trim(l,y+.079*s,depth+.059,w,.018,.025,bronze);
    const edge=w*.5-.13;
    beam(s*edge,-.63,s*(edge-.68),-.079,.078,lacquer);
    beam(s*edge,-.53,s*(edge-.54),-.08,.024,bronze);
    for(let i=0;i<4;i++){
      const u=s*(edge-.079-.125*i),len=.42-.097*i;
      trim(l+u,y-.081-len/2,depth,.038,len,.05,lacquer);
    }
  }
  for(let j=-2;j<=2;j++){
    const mid=l+j*.31;
    for(const s of [-1,1]){
      k.beam(at(mid-.15,y,depth+.062),at(mid,y+s*.072,depth+.062),.017,.019,bronze);
      k.beam(at(mid+.15,y,depth+.062),at(mid,y+s*.072,depth+.062),.017,.019,bronze);
    }
  }
}

export function silkRack(k,at,l,palette,index){
  const rod=(a,b,y,d,r,mat)=>k.pipe(at(l+a,y,d),at(l+b,y,d),r,mat,9);
  rod(-.51,.51,1.94,.29,.048,'wood');
  for(const s of [-1,1]){
    rod(s*.465,s*.52,1.94,.29,.063,'brass');
    k.pipe(at(l+s*.45,.02,.28),at(l+s*.45,2.07,.28),.04,'dark',8);
    k.beam(at(l+s*.45,.05,.04),at(l+s*.45,.05,.42),.07,.075,'wood');
  }
  for(let i=0;i<3;i++){
    const center=l+(i-1)*.287,mat=['silk',palette[(index+i)%4]];
    const pt=(u,v)=>{
      const angle=Math.min(1,v*8)*Math.PI;
      const drop=Math.max(0,v-.125);
      return at(center+.14*u,1.94+.084*Math.sin(angle)-drop*(1.69+.113*Math.sin(i*7))+.014*Math.cos(u*5),
        .29-.085*Math.cos(angle)+.021*Math.sin(u*6+i)+.07*drop**4);
    };
    for(let j=0;j<12;j++){
      const a=j/6-1,b=a+1/6;
      for(const [v,t] of [[0,.04],[.04,.09],[.09,.125],[.125,.79],[.79,1]])
        k.face([pt(a,v),pt(b,v),pt(b,t),pt(a,t)],mat);
    }
  }
}
