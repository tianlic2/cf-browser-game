// Walkable high ambulatory surrounding the offering court. The long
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
  for(const [h,w,mat] of [[.147,.288,shade],[.323,.056,light],[.38,.051,'bronze'],[.876,.061,'gold'],[.983,.152,light]]){
    for(const s of sides){
      k.box(2+s*6.992,f+h,23.4,.084,w,11.23,mat);
      k.box(2+s*5.285,f+h,17.8,3.41,w,.073,mat);
    }
    k.box(2,f+h,29,14,w,.084,mat);
  }
  // Stone drums carry the outer row of columns down to the lower hall.
  function column(x,z,top){
    const r=.318;
    k.hit(x,(f+top)/2,z,.765,top-f,.765).walkable=false;
    let prior;
    for(const [h,rad,mat] of [[0,.467],[.16,.467,shade],[.23,.412,light],[.28,.441,light],
      [.39,.376,'stone'],[.49,.352,'bronze'],[.548,r,'gold'],[3.81,r*.93,'red'],[3.862,r,'gold'],
      [3.98,r,'teal'],[4.135,.497,'red'],[4.3,.497,'red'],[4.43,.59,'bronze']]){
      if(prior)k.pipe([x,f+prior[0],z],[x,f+h,z],prior[1],mat,12,rad);
      prior=[h,rad];
    }
    for(const s of sides)k.beam([x,f+3.46,z],[x,f+4.255,z+s*1.07],.18,.25,'red');
  }
  for(const z of [-5.02,.8,6.1,17.59,23.17,29.91]){
    column(-13.56,z,y-.302);column(17.56,z,y-.302);
  }
  for(const x of [-2.87,6.87])for(const z of [-4.63,30.08])column(x,z,y-.302);
  for(const x of [-13.56,17.56])k.box(x,y-.442,11.89,.444,.364,41.51,'red');
  for(const z of [-4.64,30.08])k.box(2,y-.442,z,35.54,.445,.421,'teal');

  // Shared corner newels have a flared shoe and a square neck. The
  // folded leaves open away from the tip, exposing the inner lotus bud.
  const limestone=['stone',0xfff8e6],worn=['stone',0xc9bca5],cut=['stone',0x9e9589];
  const posts=[];
  function newel([x,b,z],lit){
    // The last inclined panel and the terrace return share a landing pier.
    if(Math.abs(z-17.8)<.001)z=17.87;
    if(posts.some(([a,h,c])=>Math.abs(a-x)<.16&&Math.abs(c-z)<.16&&Math.abs(h-b)<.02))return;
    posts.push([x,b,z]);
    const chamfer=Math.abs(x-2)<7&&z<20||Math.abs(z+3.5)<.01;
    let prev;
    for(const [h,r,m] of [[-.08,.134],[.173,.134,worn],[.22,.098,limestone],
      [.946,.098,'stone'],[.989,.132,cut],[1.028,.132,limestone],[1.052,.104,light]]){
      const e=r-.018;
      const corners=chamfer?[[-r,-e],[-r,e],[-e,r],[e,r],[r,e],[r,-e],[e,-r],[-e,-r]]:
        [[-r,-r],[-r,r],[r,r],[r,-r]];
      const next=corners.map(([u,v])=>[x+u,b+h,z+v]);
      if(prev)for(let j=0;j<next.length;j++){
        const n=(j+1)%next.length;
        k.face([prev[j],prev[n],next[n],next[j]],m);
      }
      else k.face(next.slice().reverse(),cut);
      prev=next;
    }
    k.face(prev,light);
    if(lit){
      k.pipe([x,b+1.048,z],[x,b+1.119,z],.094,'bronze',8,.072);
      lamp(x,b+1.427,z,.371);
      return;
    }
    // A turned lotus finial. Flutes deepen at the shoulder and die
    // into a rounded crown. Use more facets along the entrance stair.
    const lobes=chamfer?6:4,segments=lobes*(chamfer?4:2);
    const profile=chamfer?
      [[1.05,.073,0],[1.072,.081,0,cut],[1.09,.074,0,worn],[1.124,.109,.011,light],
       [1.151,.121,.015,limestone],[1.184,.113,.022,light],[1.208,.081,.016,limestone],
       [1.236,.049,.006,worn],[1.249,.021,.001,limestone],[1.251,0,0,light]]:
      [[1.05,.062,0],[1.092,.082,.014,worn],[1.145,.122,.026,limestone],
       [1.193,.104,.03,light],[1.234,.049,.011,worn],[1.246,0,0,limestone]];
    let last;
    for(const [h,r,cutDepth,material] of profile){
      const row=Array.from({length:segments},(_,j)=>{
        const a=j*Math.PI*2/segments;
        const indent=cutDepth*(.5+.5*Math.cos(lobes*a))**2;
        return [x+Math.cos(a)*(r-indent),b+h-indent*.59,z+Math.sin(a)*(r-indent)];
      });
      if(last)for(let j=0;j<segments;j++){
        const n=(j+1)%segments;
        k.face(r?[last[j],row[j],row[n],last[n]]:[last[j],row[j],last[n]],material);
      }
      last=row;
    }
  }
  // Centre blossom and two stems carved in one stone. On the main
  // flight a recessed backing remains behind the relief. The gallery
  // carving is pierced so the lower hall is visible through the leaves.
  function relief(p,span,solid){
    const half=span*.5-.093;
    const pos=(u,v,d)=>p(u*half,v,d);
    if(solid){
      for(const s of sides)k.face([pos(-1,.167,.034*s),pos(1,.167,.034*s),
        pos(1,.624,.034*s),pos(-1,.624,.034*s)],cut);
    }
    const rad=Math.min(half*.41,.252);
    const flower=(t,r,d)=>p(Math.cos(t*Math.PI/4)*rad*r,.393+.234*Math.sin(t*Math.PI/4)*r,d);
    const depth=solid?.035:0;
    for(let j=0;j<8;j++){
      const a=flower(j-.5,.52,0),b=flower(j+.5,.52,0),tip=flower(j,1,0);
      for(const s of sides){
        const ridge=flower(j,.596,s*(depth+.05)),heart=flower(0,0,s*(depth+.057));
        k.face([a,tip,ridge],light);k.face([ridge,tip,b],limestone);
        k.face([a,ridge,heart],worn);k.face([heart,ridge,b],light);
      }
    }
    for(const s of sides){
      // The section is lenticular. A shared edge closes each side,
      // keeping the scroll readable from the hall and from the gallery.
      const stem=(path,tip=false)=>{
        let last;
        for(const [u,v,w,d] of path){
          const ring=[pos(s*u,v-w,0),pos(s*u,v,d),pos(s*u,v+w,0),pos(s*u,v,-d)];
          if(last)for(let j=0;j<4;j++){
            const n=(j+1)%4;
            k.face([last[j],ring[j],ring[n],last[n]],j===1||j===2?light:worn);
          }
          last=ring;
        }
        if(tip)k.face(last,worn);
      };
      stem([[.15,.41,.066,.06],[.39,.277,.071,.07],[.599,.22,.076,.077],
        [.827,.338,.071,.069],[1,.333,.057,.049]]);
      stem([[.508,.263,.047,.057],[.519,.481,.077,.075],[.725,.563,.074,.072],
        [.804,.449,.016,.037]],true);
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
      [[.607,0,worn],[.607,.082,worn],[.659,.082,'stone'],[.681,.071,light],[.681,0,light]],
      [[.815,0,cut],[.815,.079,cut],[.844,.109,light],[.928,.109,limestone],[.951,.077,light],[.951,0,limestone]]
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

// Bronze cloisonné following the ceiling's eight-fold lotus, flush with
// the paving. A second ring of fine stems is set into the outer band.
export function inlay(k){
  const gold=['gold',0xe1bc78],dark=['stone',0x3b5555];
  const at=(a,r,h)=>[2+Math.cos(a)*r,f+h,10+Math.sin(a)*r];
  function annulus(r,R,h,mat,n=112){
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;
      k.face([at(a,r,h),at(a,R,h),at(b,R,h),at(b,r,h)],mat);
    }
  }
  annulus(0,3.16,.004,dark);
  for(const [r,R] of [[.06,.39],[.49,.53],[2.435,2.481],[2.512,2.57],[3.03,3.072],[3.11,3.163]])annulus(r,R,.009,gold);
  function lotus(count,inner,outer,width,phase,h){
    for(let i=0;i<count;i++){
      const center=(i+phase)*2*Math.PI/count;
      const profile=(s,u,t)=>at(center+s*width*Math.sin(Math.PI*u)**.72*t,inner+(outer-inner)*u,h+.001*t);
      for(const s of sides)for(let j=0;j<9;j++){
        const a=j/9,b=(j+1)/9;
        for(const [m,n,mat] of [[0,.077,gold],[.077,.874,'bronze'],[.874,1,gold]]){
          k.face([profile(s,a,m),profile(s,b,m),profile(s,b,n),profile(s,a,n)],mat);
        }
      }
    }
  }
  lotus(16,1.12,2.39,.179,.5,.008);lotus(8,.58,1.917,.33,0,.014);
  lotus(48,2.625,2.981,.055,.5,.009);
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

// The rear niche houses a vertical turning scripture cabinet in a
// fixed yoke. Its circular collision stays valid through the full turn.
export function sutraVault(k,{lamp},flush){
  const z=37.36;
  for(const side of sides){
    for(let j=0;j<4;j++){
      const x=2+side*(2.54+1.844*j);
      k.box(x,f+2.37,38.26,1.79,4.7,.45,'dark');
      k.box(x,f+2.3,37.975,1.63,4.41,.183,'teal');
      for(let i=0;i<6;i++){
        const h=f+.426+.703*i;
        k.box(x,h,37.841,1.73,.087,.374,'red');
        for(let m=-1;m<=1;m++){
          const u=x+.48*m;
          k.pipe([u,h+.052,37.837],[u,h+.173,37.837],.073,'gold',8,.128);
          k.pipe([u,h+.175,37.837],[u,h+.256,37.837],.128,'bronze',8,.089);
          k.pipe([u,h+.26,37.837],[u,h+.377,37.837],.033,'lamp',6,.009);
        }
      }
      k.hit(x,f+2.348,38.073,1.78,4.693,.798).walkable=false;
      k.box(x,f+4.789,38.012,1.84,.29,.92,'bronze');
      if(j%2===0){
        const d=x+side*.91;
        k.pipe([d,f,37.7],[d,f+5.7,37.7],.15,'red',12);
        lamp(d,f+1.75,37.52,.38);
      }
    }
    const x=2+side*1.351;
    k.box(x,f+2.41,z,.326,4.82,.423,'red');
    k.hit(x,f+2.41,z,.326,4.82,.423).walkable=false;
    for(const u of [.14,.46,3.47,3.71,4.339])k.box(x,f+u,z,.42,.136,.527,'bronze');
    lamp(x,f+2.083,z-.446,.402);
    k.box(x,f+1.69,z-.313,.279,.113,.531,'gold');
  }
  k.box(2,f+4.071,z,3.682,.369,.504,'teal');
  k.pipe([2,f,z],[2,f+4.05,z],.132,'bronze',12);
  for(const h of [.18,3.781])k.pipe([2,f+h-.108,z],[2,f+h+.12,z],.632,'stone',12,.57);
  for(let i=0;i<9;i++){
    const x=-6.796+i*2.2;
    k.box(x,f+5.38,35.76,.228,.42,5.42,'wood');
    for(const t of sides)k.beam([x,f+4.19,35.76+t*2.62],[x,f+5.303,35.76+t*1.55],.191,.14,'red');
  }
  k.hit(2,f+1.99,z,1.672,3.98,1.672).walkable=false;
  flush('lamps');
  const drum=(a,b,r,m,t=r)=>k.pipe([0,a,0],[0,b,0],r,m,32,t);
  drum(-1.578,1.578,.746,'red');
  for(const s of sides){
    for(const [u,h,r,mat] of [[1.51,.083,.821,'gold'],[1.354,.166,.786,'bronze'],
      [1.203,.07,.756,'gold'],[.829,.063,.78,'bronze'],[.721,.026,.765,'gold']])
      drum(s*u-h/2,s*u+h/2,r,mat);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      const p=(v,h,r)=>[r*Math.cos(a+v),s*h,r*Math.sin(a+v)];
      const heart=p(0,1.14,.803);
      for(const t of sides)k.face([heart,p(0,.897,.745),p(.152*t,1.097,.767),p(0,1.33,.749)],t>0?'gold':'bronze');
    }
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,q=(u,h,r=.762)=>[r*Math.cos(a+u),h,r*Math.sin(a+u)];
    for(let j=0;j<8;j++){
      const b=j*Math.PI/4,c=(j+1)*Math.PI/4;
      const points=(t,r)=>q(Math.cos(t)*r,Math.sin(t)*r*.93,.787);
      k.beam(points(b,.322),points(c,.322),.038,.041,'gold');
      k.beam(points(b,.068),points(b,.295),.033,.033,'bronze');
    }
    k.pipe(q(0,0,.721),q(0,0,.83),.086,'gold',10,.059);
    k.pipe(q(.389,-.63),q(.389,.63),.018,'gold',5);
  }
  const wheel=flush('sutra-wheel');
  wheel.position.set(2,f+1.988,z);
  return wheel;
}
