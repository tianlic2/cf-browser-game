// Walkable high ambulatory surrounding the audience court. The long
// stairs open on opposite sides, making the two flank routes asymmetric.
const y=-11.52,f=-16.2,sides=[-1,1],shade=['stone',0x716b64],light=['stone',0xffeed2];
export function palaceGallery(k,m){
  const {slab,flight,block,lamp}=m;
  slab(-16,20,-9,-3.5,y);
  slab(-16,20,29,33,y);
  slab(-16,-13.1,-3.5,29,y);
  slab(-13.1,-10,-3.5,19.14,y);
  slab(-13.1,-10,28.5,29,y);
  slab(17.1,20,-3.5,29,y);
  slab(14,17.1,-3.5,7,y);
  slab(14,17.1,16.36,29,y);
  flight(2,-3.5,0,9.36,6.6,y,f,26,f-.18);
  flight(-11.55,28.5,0,-9.36,3.1,y,f,26,f-.18);
  flight(15.55,7,0,9.36,3.1,y,f,26,f-.18);
  slab(-5,9,17.8,29,f+1.08,light,1.08);
  flight(2,15.64,0,2.16,7.2,f,f+1.08,6,f-.16);
  // Stone apron below the throne terrace. A battered plinth carries
  // individual recessed panels and the projecting coping, mitred at
  // the outside corners. The existing slab remains the support.
  function apron(X,Z,dx,dz,n){
    const len=Math.hypot(dx,dz),bay=len/n;
    const p=(u,h,d)=>[X+dx*u/len+dz*d/len,f+h,Z+dz*u/len-dx*d/len];
    const shadow=['stone',0x7c7268],honed=['stone',0xe7d9bd];
    let prev;
    for(const [h,d,m] of [[.002,.058],[.113,.058,shade],[.163,.043,honed],[.181,.031,shadow],
      [.227,.043,'stone'],[.282,.017,honed],[.788,.017,shade],[.817,.035,shadow],
      [.85,.042,'bronze'],[.878,.026,shade],[.949,.064,'stone'],[1.038,.064,honed],
      [1.077,.032,light],[1.077,-.002,honed]]){
      const row=[p(-d,h,d),p(len+d,h,d)];
      if(prev)k.face([prev[0],prev[1],row[1],row[0]],m);
      prev=row;
    }
    for(let j=0;j<n;j++){
      const u=(j+.5)*bay;
      let last;
      for(const [inset,d,m] of [[.006,.019],[.04,.043,'stone'],[.073,.043,honed],[.098,.024,shadow]]){
        const a=bay*.5-inset,b=.253-inset;
        const row=[p(u-a,.535-b,d),p(u+a,.535-b,d),p(u+a,.535+b,d),p(u-a,.535+b,d)];
        if(last)for(let i=0;i<4;i++)k.face([last[i],last[(i+1)%4],row[(i+1)%4],row[i]],m);
        last=row;
      }
      k.face(last,wornApron);
    }
  }
  const wornApron=['stone',0xe1ceb0];
  apron(-5,17.8,3.41,0,2);apron(5.59,17.8,3.41,0,2);
  apron(9,17.8,0,11.2,7);apron(-5,29,0,-11.2,7);apron(9,29,-14,0,8);

  // Crosswise brackets meet a timber head on each column of the
  // ambulatory. The paired curves are cut into the carrying timber.
  const walnut=['red',0xbe9a7e],copper=['bronze',0xc08b57],darkRed=['red',0xcf9183];
  function column(x,z,top){
    k.hit(x,(f+top)/2,z,.765,top-f,.765).walkable=false;
    let previous;
    for(const [h,rad,mat] of [[0,.453],[.057,.467,shade],[.15,.467,'stone'],[.185,.423,light],
      [.217,.411,shade],[.257,.427,light],[.328,.396,'stone'],[.388,.362,'stone'],
      [.424,.346,copper],[.478,.353,'bronze'],[.506,.348,'gold'],[.546,.318,copper],
      [3.506,.293,'red'],[3.544,.317,copper],[3.59,.313,'gold'],[3.642,.314,'teal'],
      [3.74,.391,'red'],[3.779,.393,copper]]){
      if(previous){
        const [a,r]=previous;
        for(let i=0;i<12;i++){
          const point=(j,v,d)=>[x+d*Math.sin(j*Math.PI/6),f+v,z+d*Math.cos(j*Math.PI/6)];
          k.face([point(i,a,r),point(i+1,a,r),point(i+1,h,rad),point(i,h,rad)],mat);
        }
      }
      previous=[h,rad];
    }
    k.box(x,f+3.812,z,.68,.118,.68,walnut);
    for(const cross of [false,true]){
      const p=(u,h,d)=>[x+(cross?d:u),f+h,z+(cross?u:d)];
      const rise=cross?.093:0;
      for(const side of sides){
        let prev;
        for(const [u,h] of [[.22,3.654],[.395,3.661],[.495,3.691],[.587,3.793],
          [.693,3.856],[.859,3.874],[.97,3.918],[1.031,3.995]]){
          const row=[[h,-.093],[h+.038,-.141],[4.048,-.141],[4.048,.141],
            [h+.038,.141],[h,.093]].map(([v,d])=>p(u*side,v+rise,d));
          if(prev)for(let j=0;j<6;j++){
            const i=(j+1)%6;
            k.face([prev[j],prev[i],row[i],row[j]],j===0||j===4?copper:j===5?walnut:darkRed);
          }
          prev=row;
        }
        k.face(prev,walnut);
        k.box(...p(.818*side,4.087+rise,0),.303,.102,.306,walnut);
      }
      k.box(...p(0,4.162+rise,0),cross?.271:2.31,.111,cross?2.31:.271,'teal');
    }
  }
  for(const z of [-5.02,.8,6.1,17.59,23.17,29.91]){
    column(-13.56,z,y-.302);column(17.56,z,y-.302);
  }
  for(const x of [-2.87,6.87])for(const z of [-4.63,30.08])column(x,z,y-.302);
  // Exposed joists stop at the actual stair wells. A transverse girder
  // under the edge of each balcony closes the end grain.
  for(const x of [-13.56,17.56])k.box(x,y-.442,11.89,.444,.364,41.51,'red');
  for(const z of [-4.64,30.08])k.box(2,y-.442,z,35.54,.445,.421,'teal');
  for(const s of sides){
    const x=2+12*s;
    const [a,b]=s<0?[19.14,28.5]:[7,16.36];
    for(const [l,r] of [[-3.5,a],[b,29]]){
      k.box(x,y-.455,(l+r)/2,.245,.315,r-l,walnut);
    }
    for(let i=0;i<26;i++){
      const z=-2.875+1.25*i;
      const end=z>a&&z<b?15.1:12;
      k.box(2+(18+end)*s*.5,y-.387,z,18-end,.167,.136,walnut);
    }
    for(let j=0;j<23;j++){
      const x=2+(j-11)*1.55;
      if(s===-1&&Math.abs(x-2)<3.4)continue;
      k.box(x,y-.412,s<0?-6.25:31,.152,.216,s<0?5.482:3.99,walnut);
    }
  }
  // Joined limestone bays. The piers take the weight of the cap rail,
  // leaving a round openwork eye and two ogee shoulders between piers.
  const limestone=['stone',0xfff8e6],worn=['stone',0xd9cbb7],cut=['stone',0x948575];
  const shadeCut=['stone',0x786e65],edge=['stone',0xf8ead0];
  const posts=[];
  function newel([x,b,z],lit){
    if(Math.abs(z-17.8)<.001)z=17.87;
    if(posts.some(([a,h,c])=>Math.abs(a-x)<.16&&Math.abs(c-z)<.16&&Math.abs(h-b)<.02))return;
    posts.push([x,b,z]);
    // Start with a square socket, stop-chamfer the shaft, then turn the
    // upper stone into the lamp seat or the fluted bud of a terminal.
    let prev;
    function course(h,r,e,m,flute=0){
      const loop=[[-r,-e],[-r,e],[-e,r],[e,r],[r,e],[r,-e],[e,-r],[-e,-r]]
        .map(([u,v],i)=>[x+u,b+h+flute*(i%2),z+v]);
      if(prev)for(let i=0;i<8;i++){
        const j=(i+1)%8;
        k.face([prev[i],prev[j],loop[j],loop[i]],m);
      }
      else k.face([...loop].reverse(),cut);
      prev=loop;
    }
    for(const row of [[-.072,.137,.113,cut],[.127,.137,.113,cut],[.157,.129,.108,light],
      [.177,.115,.086,cut],[.222,.106,.066,worn],[.263,.097,.048,edge],
      [.861,.096,.048,worn],[.911,.111,.076,worn],[.952,.126,.101,cut],
      [.986,.135,.111,edge],[1.006,.132,.107,worn],[1.031,.106,.079,light],
      [1.048,.094,.039,cut]])course(...row);
    if(lit){
      k.face(prev,cut);
      k.pipe([x,b+1.046,z],[x,b+1.118,z],.094,'bronze',8,.072);
      lamp(x,b+1.427,z,.371);
    }else{
      // The four facets fold into each other, leaving a shallow
      // valley between neighbouring petals above the neck.
      course(1.072,.061,.025,cut);
      course(1.098,.081,.033,edge,.009);
      course(1.136,.082,.034,limestone,.012);
      course(1.171,.059,.024,limestone,.009);
      course(1.202,.012,.005,light);
      k.face(prev,light);
    }
  }
  function relief(p,span,solid){
    const half=span*.5-.084;
    // Cut both faces of the eye and the inside of the bore. The rise
    // is applied by p, including to the back arris and the reveal.
    const depth=solid?.068:.049;
    if(solid)for(const s of sides)k.face([p(-half,.163,.031*s),p(half,.163,.031*s),
      p(half,.624,.031*s),p(-half,.624,.031*s)],cut);
    const arc=(i,r,d)=>p(Math.cos(i*Math.PI/7)*r,.392+Math.sin(i*Math.PI/7)*r,d);
    const radii=[[.224,-depth+.014],[.205,-depth],[.159,-depth],[.142,-depth+.018],
      [.142,depth-.018],[.159,depth],[.205,depth],[.224,depth-.014]];
    for(let i=0;i<14;i++){
      const top=i<7;
      for(let j=0;j<8;j++){
        const start=radii[j],end=radii[(j+1)%8];
        const m=j===3?(top?shadeCut:worn):j===7?(top?light:cut):
          j===1||j===5?limestone:edge;
        k.face([arc(i,...start),arc(i+1,...start),arc(i+1,...end),arc(i,...end)],m);
      }
    }
    // Sweep the two load-bearing haunches from the post into the eye.
    // The underside rolls back rather than ending in an applied strip.
    for(const s of sides){
      let prior;
      for(const [t,lo,hi] of [[0,.204,.562],[.124,.312,.506],[.324,.381,.48],
        [.499,.349,.448],[.715,.287,.383],[.875,.303,.416],[1,.387,.493]]){
        const u=s*(half+(.174-half)*t),a=depth-.013;
        const loop=[[lo,-a],[hi-.018,-depth],[hi,-a],
          [hi,a],[hi-.018,depth],[lo,a]].map(([v,d])=>p(u,v,d));
        if(prior)for(let j=0;j<6;j++){
          const n=(j+1)%6;
          k.face([prior[j],prior[n],loop[n],loop[j]],j===5?shadeCut:j===2?light:j===0||j===4?worn:edge);
        }
        prior=loop;
      }
    }
  }
  function rail(x,z,X,Z,h=y,H=h,glow=false){
    const dx=X-x,dz=Z-z,len=Math.hypot(dx,dz),n=Math.ceil(len/1.86);
    const at=(t,b=0)=>[x+dx*t,h+(H-h)*t+b,z+dz*t];
    const sloped=h!==H;
    const count=sloped?13:1;
    for(let j=0;j<count;j++){
      const [u,v,w]=at((j+.5)/count);
      k.hit(u,v+.468,w,Math.abs(dx)/count||.213,1.106,Math.abs(dz)/count||.213).walkable=false;
    }
    // Sweep the bed, the drip and the eased handrail along the pitch.
    const q=(t,v,d)=>[x+t*dx-d*dz/len,h+(H-h)*t+v,z+t*dz+d*dx/len];
    const lo=sloped?-.191:-.006;
    for(const profile of [
      [[lo,0],[lo,.127,cut],[.107,.127,worn],[.158,.092,light],[.176,.089,'stone'],[.176,0,worn]],
      [[.607,0,shadeCut],[.607,.068,cut],[.634,.087,worn],[.653,.087,'stone'],[.681,.064,edge],[.681,0,light]],
      [[.815,0,cut],[.815,.066,cut],[.836,.087,worn],[.858,.089,'stone'],[.878,.109,light],[.916,.106,limestone],[.943,.079,edge],[.961,.038,light],[.965,0,limestone]]
    ])for(const s of sides){
      let prev;
      for(const [v,r,m] of profile){
        const row=[q(0,v,s*r),q(1,v,s*r)];
        if(prev)k.face([prev[0],prev[1],row[1],row[0]],m);
        prev=row;
      }
    }
    for(let i=0;i<=n;i++){
      newel(at(i/n),glow&&i>0&&i<n&&i%3===1);
      if(i===n)continue;
      const p=(u,v,d)=>q((i+.5)/n+u/len,v,d);
      if(len/n<.72)continue;
      relief(p,len/n,sloped&&x>-3&&x<7);
      // Inclined abaci and feet meet the handrail and apron on their
      // own pitch, with a narrower vertical waist between the two.
      for(const s of sides){
        const u=.23*s*len/n;
        let prev;
        for(const [v,r,m] of [[.679,.071],[.715,.047,light],[.754,.043,worn],[.796,.082,'stone'],[.818,.082,light]]){
          const row=[p(u-r,v,-r),p(u-r,v,r),p(u+r,v,r),p(u+r,v,-r)];
          if(prev)for(let j=0;j<4;j++){
            const n=(j+1)%4;
            k.face([prev[j],prev[n],row[n],row[j]],m);
          }
          prev=row;
        }
      }
    }
  }
  for(const s of sides){
    const x=2+s*3.3,X=2+s*12;
    rail(x,-3.5,x,5.855,y,f,true);
    rail(x,-3.5,X,-3.5,y,y,true);
    rail(2+s*3.68,15.66,2+s*3.68,17.8,f,f+1.08);
    rail(2+s*3.68,17.94,2+s*6.86,17.94,f+1.08,f+1.08,true);
  }
  rail(-10,29,14,29,y,y,true);
  for(const [x,X,start,end] of [[-10,-13.1,28.5,19.14],[14,17.1,7,16.36]]){
    const a=Math.min(start,end),b=Math.max(start,end);
    rail(x,-3.5,x,a,y,y,true);
    rail(x,b,x,29,y,y,true);
    rail(X,a,X,b,y,y,true);
    rail(x,start,x,end,y,f,true);
    rail(x,end,X,end);
  }
  for(const [x,z] of [[-8.23,-4.44],[12.23,-4.44],[-7.85,29.85],[11.85,29.85]]){
    // On the balcony, a pair of bronze lamp standards mark each turn.
    k.hit(x,y+.784,z,.72,1.569,.72).walkable=false;
    k.pipe([x,y,z],[x,y+.184,z],.431,'stone',8,.388);
    k.pipe([x,y+.184,z],[x,y+.432,z],.292,'bronze',8,.158);
    k.pipe([x,y+.432,z],[x,y+1.3,z],.13,'red',10,.082);
    k.pipe([x,y+1.23,z],[x,y+1.376,z],.128,'gold',10,.335);
    lamp(x,y+1.737,z,.488);
  }
}

// Square key-fret border set flush in the polished flags.
export function inlay(k){
  for(const side of sides)for(const across of [false,true]){
    const point=(u,d)=>across?[2+side*d,f+.007,10+u]:[2+u,f+.007,10+side*d];
    for(const r of [2.493,2.575,3.055,3.146])
      k.beam(point(-r,r),point(r,r),.031,.012,'gold');
    for(let i=-4;i<=4;i++){
      const at=(u,d)=>point(i*.541+u,2.644+d);
      const run=[[-.264,.009],[.242,.009],[.242,.333],[-.213,.333],[-.213,.131],[.082,.131],[.082,.213]];
      for(let j=1;j<run.length;j++)k.beam(at(...run[j-1]),at(...run[j]),.034,.012,'bronze');
    }
  }
  for(const s of sides){
    k.box(2+s*3.32,f+.004,10.64,.054,.008,9.32,'bronze');
    k.box(2+s*3.485,f+.004,10.64,.016,.007,9.32,'gold');
  }
}

export function returnGate(k,{lamp}){
  // Interior face of the processional gate. The flanking screens sit
  // behind the balcony, with a narrow view back down the stone passage.
  for(const s of sides){
    for(const a of [2.04,5.64,9.54,13.42,17.33]){
      const x=2+s*a;
      k.pipe([x,y,-8.76],[x,-4.371,-8.76],.244,'red',12,.204);
      for(const h of [.21,.54,5.32,5.47,6.42])k.pipe([x,y+h,-8.76],[x,y+h+.118,-8.76],.262,'gold',12,.261);
    }
    for(let i=0;i<4;i++){
      const x=2+s*(3.77+i*3.891);
      k.box(x,y+2.755,-8.94,3.45,4.967,.117,'teal');
      for(const t of sides){
        k.box(x+t*1.536,y+2.787,-8.829,.107,4.658,.124,'red');
        k.box(x,y+2.787+t*2.251,-8.825,3.117,.119,.123,'bronze');
      }
      for(let j=-4;j<=4;j++)k.box(x+j*.321,y+2.787,-8.849,.051,4.433,.082,'dark');
      for(const t of sides){
        k.beam([x-1.425,y+2.785,-8.766],[x,y+2.785+t*2,-8.766],.062,.057,'bronze');
        k.beam([x+1.425,y+2.785,-8.766],[x,y+2.785+t*2,-8.766],.062,.057,'bronze');
      }
      lamp(x,y+2.635,-8.592,.52);
      k.box(x,y+2.116,-8.685,.46,.17,.489,'gold');
    }
  }
  for(const [h,b,d,mat] of [[5.57,.28,.43,'red'],[5.76,.1,.48,'gold'],[6.11,.57,.49,'teal'],[6.48,.135,.63,'bronze']])
    k.box(2,y+h,-8.673,35.94,b,d,mat);
}

// The rear niche houses a vertical rotating archive in a
// fixed yoke. Its circular collision stays valid through the full turn.
export function recordVault(k,{lamp},flush){
  const z=37.36;
  for(const side of sides){
    for(let j=0;j<4;j++){
      const x=2+side*(2.54+1.844*j);
      // Framed cases with mortised shelves. The back is set behind
      // the drawer fronts. Two open pigeonholes hold tied paper folios.
      k.box(x,f+2.37,38.26,1.79,4.7,.45,'dark');
      for(const a of sides){
        k.box(x+a*.808,f+2.343,37.847,.102,4.59,.461,'wood');
        k.box(x+a*.808,f+.244,37.833,.133,.264,.486,'bronze');
      }
      k.box(x,f+.24,37.872,1.56,.283,.357,'wood');
      k.box(x,f+4.616,37.838,1.731,.11,.476,'wood');
      for(let i=0;i<6;i++){
        const h=f+.426+.703*i;
        k.box(x,h,37.841,1.73,.087,.412,'red');
        if(i===2+j%2||i===4+j%2){
          for(let m=-1;m<=1;m++){
            const u=x+.483*m,count=1+((i+2*j+side*m+8)%3);
            for(let n=0;n<count;n++){
              const z=37.835+.026*Math.sin(j*7+i*4+m*9+n*3);
              const y=h+.121+.163*n;
              k.box(u,y,z,.412,.128,.305,['stone',0xf1c992]);
              k.box(u,y+.072,z,.43,.017,.317,(i+n+j)%2?'teal':'wood');
              for(const a of sides)k.box(u+a*.128,y,z-.152,.021,.151,.023,'dark');
            }
          }
          continue;
        }
        for(let m=-1;m<=1;m++){
          const u=x+.497*m,y=h+.337;
          const z=37.638+.022*Math.sin(j*16+i*4+m);
          k.box(u,y,z+.158,.482,.557,.321,(j+i)%3?'wood':'red');
          k.box(u,y,z,.412,.476,.023,['wood',0xc2ac8e]);
          k.box(u,y+.022,z-.024,.174,.119,.031,'bronze');
          k.pipe([u,y+.026,z-.038],[u,y+.026,z-.085],.026,'bronze',6,.034);
          k.ring(u,y-.024,z-.067,.055,.01,['gold',0xd9b16e],'z',8);
        }
      }
      k.hit(x,f+2.348,38.073,1.78,4.693,.798).walkable=false;
      k.box(x,f+4.745,38.012,1.839,.156,.824,'red');
      k.box(x,f+4.848,38.012,1.839,.061,.916,'bronze');
      if(j%2===0){
        const d=x+side*.91;
        k.pipe([d,f,37.7],[d,f+5.7,37.7],.15,'red',12);
        lamp(d,f+1.75,37.52,.38);
        k.box(d,f+1.389,37.573,.32,.073,.449,'bronze');
        k.beam([d,f+1.117,37.666],[d,f+1.374,37.406],.073,.084,'wood');
      }
    }
    const x=2+side*1.351;
    k.box(x,f+2.41,z,.326,4.82,.423,'red');
    k.hit(x,f+2.41,z,.326,4.82,.423).walkable=false;
    for(const u of [.14,.46,3.47,3.71,4.339])k.box(x,f+u,z,.42,.136,.527,'bronze');
    lamp(x,f+2.083,z-.446,.402);
    k.box(x,f+1.69,z-.313,.279,.113,.531,'gold');
  }
  // Capped spindle bearing seated in a mortised crosshead.
  k.box(2,f+4.071,z,3.682,.302,.476,'wood');
  k.box(2,f+4.236,z,3.57,.066,.534,'bronze');
  for(const s of sides){
    k.beam([2+s*1.34,f+3.51,z],[2+s*.867,f+3.967,z],.126,.23,'red');
    k.box(2+s*1.35,f+3.878,z,.637,.144,.553,'wood');
  }
  k.pipe([2,f+3.853,z],[2,f+3.928,z],.276,'bronze',12,.36);
  k.pipe([2,f,z],[2,f+4.05,z],.132,'bronze',12);
  for(const h of [.18,3.781])k.pipe([2,f+h-.108,z],[2,f+h+.12,z],.632,'stone',12,.57);
  for(let i=0;i<9;i++){
    const x=-6.796+i*2.2;
    k.box(x,f+5.38,35.76,.228,.42,5.42,'wood');
    for(const t of sides)k.beam([x,f+4.19,35.76+t*2.62],[x,f+5.303,35.76+t*1.55],.191,.14,'red');
  }
  k.hit(2,f+1.99,z,1.672,3.98,1.672).walkable=false;
  flush('lamps');
  // Eight columns of file drawers rotate on the original spindle.
  k.pipe([0,-1.578,0],[0,1.578,0],.729,'dark',8);
  for(let j=0;j<8;j++){
    const a=(j+.5)*Math.PI/4;
    const box=(y,r,w,h,d,m)=>k.box(Math.sin(a)*r,y,Math.cos(a)*r,w,h,d,m,a);
    for(let i=-3;i<=3;i++){
      const y=i*.43;
      box(y,.699,.542,.404,.104,'dark');
      box(y,.753,.485,.302,.013,(i+j)%2?'teal':'red');
      box(y,.761,.226,.126,.036,'bronze');
      box(y+.018,.794,.132,.048,.037,'gold');
      for(const s of sides)box(y+s*.171,.762,.513,.016,.018,'bronze');
      // A hinged bail hanging free below each label.
      const point=t=>{
        const u=.081*Math.cos(t),r=.811;
        return [r*Math.sin(a)+u*Math.cos(a),y-.052-.072*Math.sin(t),r*Math.cos(a)-u*Math.sin(a)];
      };
      for(let n=0;n<6;n++)k.pipe(point(n*Math.PI/6),point((n+1)*Math.PI/6),.009,'gold',5);
    }
  }
  for(const s of sides)k.pipe([0,s*1.5,0],[0,s*1.591,0],.827,'bronze',16);
  const wheel=flush('archive-drum');
  wheel.position.set(2,f+1.988,z);
  return wheel;
}
