import * as THREE from 'three';

// Coordinates are in metres, in the compass room's frame. Keep every solid on
// the four islands, leaving the crossing to the suite and both aisles clear.
const PI=Math.PI, TAU=2*PI, sin=Math.sin, cos=Math.cos;
const brass=0xeec074, bronze=0xad7135, ivory=0xf2dec0, peacock=0x146074;
const ink=0x101c30, ebony=0x13171d, piping=0xd9b575;
const rugTop=.012, tableTop=.493;

export function buildSalon(k) {
  const {add,box,pipe,shadow,collide}=k;
  const radial=(x,z,a,r,y)=>[x+cos(a)*r,y,z+sin(a)*r];
  const block=(x,z,w,d,h,color,walkable=true)=>collide(x-w*.5,x+w*.5,0,h,z-d*.5,z+d*.5,walkable,color);

  // Smooth swept sections. A closed sweep welds its first and last columns,
  // so the continuous highlight on a brass rim has no dark vertical seam.
  function skin(n,m,sample,color,finish,closed=false) {
    const p=[],index=[],w=closed?n:n+1;
    for(let j=0;j<=m;j++)for(let i=0;i<w;i++){
      p.push(...sample(i/n,j/m,j,i));
      if(i<n&&j<m){
        const a=j*w+i,b=j*w+(i+1)%w;
        index.push(a,a+w,b,b,a+w,b+w);
      }
    }
    const g=new THREE.BufferGeometry().setIndex(index);
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.computeVertexNormals();
    add(g,color,finish);
  }
  function turn(x,y,z,profile,color=brass,finish='gold',n=24){
    skin(n,profile.length-1,(u,v,j)=>radial(x,z,u*TAU,profile[j][0],y+profile[j][1]),color,finish,true);
  }
  function band(x,y,z,r,h,color=brass,finish='gold',n=24){
    turn(x,y,z,[[r,0],[r,h]],color,finish,n);
  }
  function disc(x,y,z,r,color,finish='gold',n=24) {
    add(new THREE.CircleGeometry(r,n).rotateX(-PI/2).translate(x,y,z),color,finish);
  }
  function arc(x,y,z,r0,r1,a0,a1,n,color,finish='rug'){
    skin(n,1,(u,v)=>radial(x,z,a0+(a1-a0)*u,r1-v*(r1-r0),y),color,finish);
  }

  // Champagne-thread shell motifs echo the compass rose without duplicating it.
  function carpet(x,z,r) {
    disc(x,rugTop,z,r,0x152947,'rug',80);
    band(x,.001,z,r,.011,bronze,'rug',80);
    for(const [t,w,c] of [[.997,.013,0xdab467],[.974,.005,0x926d3e],[.932,.005,0xc5a169],[.63,.022,0x2f4866]])
      arc(x,.014,z,(t-w)*r,t*r,0,TAU,80,c);
    for(let i=0;i<16;i++){
      const a=i*PI/8;
      const [cx,,cz]=radial(x,z,a,.687*r,0);
      for(let j=0;j<3;j++){
        const span=.53+j*.04, radius=r*(.23-j*.039);
        arc(cx,.0145,cz,radius-.008,radius,a-span,a+span,10,j===1?0xab884f:0x6c604d);
      }
      for(const sign of [-1,1])skin(1,1,(u,v)=>
        radial(x,z,a+sign*((1-u)*.194+.005*v),(.53+u*.388)*r,.014),0xb39866,'rug');
      skin(1,1,(u,v)=>radial(x,z,a+(u-v)*.024,r*(.924+.028*(u+v)),.0148),0xd4ae6c,'rug');
    }
  }

  // A soft superellipsoid with a pinched hem and a little fabric gathering.
  function cushion(x,y,z,w,h,d,yaw,lean,roll,color) {
    const rotation=new THREE.Euler(lean,yaw,roll,'YXZ'),point=new THREE.Vector3(),offset=new THREE.Vector3(x,y,z);
    const signed=(t,p)=>Math.sign(t)*Math.abs(t)**p;
    skin(24,14,(u,v)=>{
      const a=u*TAU,b=(v-.5)*PI;
      const X=signed(cos(a)*cos(b),.54), Y=signed(sin(b),.54);
      const t=Math.abs(X*Y);
      const Z=signed(sin(a)*cos(b),.8)*(1-.18*t+.08*(sin(19*X)+sin(17*Y))*t);
      return point.set(X*w*.5,Y*h*.5,Z*d*.5).applyEuler(rotation).add(offset).toArray();
    },color,'fabric',true);
  }

  function sofa(s,x,z,color,welt) {
    const orient=s===1?0:PI, half=1.04;
    const at=(a,r,y)=>radial(x,z,orient+a,r,y);
    function sweep(profile,tint,finish,a=-half,b=half,n=42) {
      skin(n,profile.length-1,(u,v,j)=>at(a+u*(b-a),...profile[j]),tint,finish);
      const points=profile.map(([r,y])=>new THREE.Vector2(r,y));
      const triangles=THREE.ShapeUtils.triangulateShape(points,[]);
      if(!triangles.length)return;
      for(const end of [a,b]){
        const geom=new THREE.BufferGeometry().setIndex(triangles.flat());
        geom.setFromPoints(points.map(p=>new THREE.Vector3(...at(end,p.x,p.y))));
        geom.computeVertexNormals();
        add(geom,tint,finish);
      }
    }
    // Recessed metal plinth, loose seat pads, and rounded channel arms.
    sweep([[1.12,.018],[1.95,.018],[1.96,.04],[1.96,.138],[1.11,.138],[1.11,.04]],brass,'gold');
    sweep([[1.07,.126],[2,.126],[2.035,.17],[2.03,.29],[1.07,.29],[1.035,.27],[1.035,.16]],color,'fabric');
    sweep([[1.029,.255],[1.036,.247],[1.041,.266]],welt,'fabric');
    for(let i=0;i<3;i++){
      const a=(i-1.5)*.633,b=(i-.5)*.633;
      sweep([[1.04,.275],[1.82,.275],[1.82,.44],[1.71,.465],[1.44,.478],[1.12,.47],[1.04,.452],[1.015,.42],[1.015,.322]],color,'fabric',a+.003,b-.003,18);
      sweep([[1.013,.411],[1.008,.42],[1.015,.429]],welt,'fabric',a+.003,b-.003,15);
    }
    // Actual depressions across the curved inside of the back, not a print.
    const high=a=>1.045-.183*(a/half)**4;
    const tuft=(u,v)=>.5+.5*cos(u*TAU*16)*cos(v*TAU*1.5);
    skin(112,24,(u,v)=>{
      const a=(u*2-1)*half;
      const r=1.811-.159*sin(v*PI)+.045*tuft(u,v)**4;
      return at(a,r,high(a)-v*(high(a)-.347));
    },color,'fabric');
    const back=[[1.81,0],[1.9,.004],[1.98,-.024],[2.037,-.089],[2.061,-.167],[2.067,0],[2.043,0],[2.02,0]];
    skin(48,7,(u,v,j)=>{
      const a=(u*2-1)*half;
      return at(a,back[j][0],j>=5?[.44,.31,.22][j-5]:high(a)+back[j][1]);
    },color,'fabric');
    skin(48,2,(u,v,j)=>{
      const a=(u*2-1)*half;
      return at(a,[1.94,1.955,1.965][j],high(a)-.015*v+.001);
    },welt,'fabric');
    for(let row=1;row<=2;row++)for(let i=0;i<15;i++){
      const a=((i+.5*row)/16*2-1)*half;
      const p=at(a,1.691,high(a)-(high(a)-.347)*row/3),q=at(a,1.735,p[1]);
      pipe(p,q,.014,welt,'fabric',6);
    }
    for(const sign of [-1,1]){
      const a=sign*half;
      sweep([[1.06,.24],[2.03,.24],[2.03,.78],[1.99,.854],[1.845,.887],[1.76,.835],[1.58,.718],[1.13,.672],[1.048,.636],[1.026,.57]],
        color,'fabric',a-.091,a+.091,6);
      const [px,py,pz]=at(sign*.652,1.53,.693);
      cushion(px,py,pz,.5,.48,.21,-orient-sign*.66-PI/2,-.21,sign*.16,sign<0?peacock:ink);
    }
    const [cx,cy,cz]=at(.38,1.445,.61);
    cushion(cx,cy,cz,.43,.29,.164,-orient-.42-PI/2,-.3,-.23,0xecc58a);
    for(let i=-2;i<=2;i++){
      const [sx,,sz]=at(i*.415,1.54,0);
      shadow(sx,.016,sz,.91,.84,.62);
    }
    // Segmenting the two radii preserves the crescent-shaped walkable seat.
    for(const side of [-1,1]){
      block(x+s*1.108,z+side*.986, .995,.95,.465,color);
      block(x+s*1.384,z+side*1.355,.72,.73,.897,color);
      block(x+s*1.785,z+side*.812,.55,.724,.994,color);
    }
    block(x+s*1.393,z,.73,1.21,.475,color);
    block(x+s*1.863,z,.405,1.145,1.04,color);
  }

  function pouf(x,z,r,color) {
    turn(x,0,z,[[r-.048,.016],[r-.027,.034],[r-.026,.142],[r-.043,.148]]);
    turn(x,0,z,[[r-.04,.119],[r-.006,.146],[r+.003,.201],[r+.005,.351],[r-.004,.405],
      [r-.02,.427],[r-.05,.442],[r*.6,.452],[.002,.457]],color,'fabric',32);
    band(x,.385,z,r+.003,.008,piping,'fabric',32);
    shadow(x,.016,z,r*1.6,r*1.6,.8);
    block(x,z,r*1.76,r*1.76,.45,color);
  }

  function table(x,z,r) {
    shadow(x,.016,z,r*1.58,r*1.58,.5);
    turn(x,0,z,[[r*.72,.017],[r*.758,.019],[r*.769,.044],[r*.735,.06],[r*.63,.06],[r*.63,.025]]);
    for(let i=0;i<4;i++){
      const [tx,,tz]=radial(x,z,(i+.5)*PI*.5,r*.677,0);
      turn(tx,0,tz,[[.049,.057],[.049,.086],[.036,.099],[.036,.355],[.049,.37],[.049,.421]],brass,'gold',10);
      band(tx,.115,tz,.0368,.207,ink,'metal',10);
    }
    turn(x,0,z,[[.001,.405],[r-.026,.405],[r-.004,.41],[r,.422],[r,.465],[r-.008,.474],[r-.022,.474]],brass,'gold',48);
    band(x,.421,z,r+.001,.008,bronze,'gold',48);
    turn(x,0,z,[[r-.013,.468],[r-.013,.484],[r-.022,tableTop],[r-.04,tableTop]],0xf6eadb,'stone',48);
    disc(x,tableTop,z,r-.033,0xf6eadb,'stone',48);
    arc(x,tableTop+.001,z,r-.083,r-.079,0,TAU,48,0xb88b49,'gold');
    block(x,z,r*1.765,r*1.765,tableTop,ivory);
  }

  function palm(x,z,angle,base=0) {
    turn(x,base,z,[[.227,.003],[.258,.012],[.272,.049],[.28,.126],[.325,.27],[.386,.574],
      [.397,.712],[.396,.812],[.39,.839],[.37,.85],[.347,.843],[.345,.69]],0xe6b86a,'gold',36);
    band(x,base+.057,z,.276,.02,bronze);
    band(x,base+.756,z,.398,.023,bronze,'gold',36);
    band(x,base+.788,z,.399,.007,ink,'metal',36);
    disc(x,base+.793,z,.35,0x30251d,'wood');
    shadow(x,base+(base?.002:.016),z,.66,.62,.8);
    collide(x-.299,x+.299,base,base+.833,z-.299,z+.299,false,brass);
    // Overlapping ranks of arched leaves. The width and droop of each half
    // change separately, opening irregular splits out to the leaf tips.
    const greens=[0x206346,0x426830,0x567b38,0x376841,0x184b35,0x6d853c];
    for(let i=0;i<13;i++) {
      const a=angle+i*2.39996, f=i/12;
      const h=(.92+1.31*f+.15*cos(i*2.1))*(base?.58:1);
      const r=(1.08-.62*f+.12*cos(i*4.2))*(base?.54:1);
      const A=cos(a),B=sin(a);
      function leaf(t,w,j) {
        const wave=sin(PI*t),lateral=.113*wave*sin(1.3*i);
        const split=j>3&&j<19&&(j+i*(w<0?2:3))%5===0;
        const edge=split?1-.8*Math.abs(w)**3:1;
        const side=(.18+.028*sin(i))*(.03+wave**.69)*w*edge;
        const s=r*(.305+.69*t)+Math.abs(side)*.36;
        const y=base+.79+h*(.404+.595*t)+(.89-.51*f)*wave*(base?.53:1);
        return [x+A*s-B*(lateral+side),y-.55*Math.abs(side)+side*.44*sin(5*t+i),z+B*s+A*(lateral+side)];
      }
      pipe(radial(x,z,a,.103,base+.759),leaf(0,0,0),.013,0x688339,'leaf',5);
      skin(base?3:4,base?12:20,(u,v,j)=>leaf(v,2*u-1,j),greens[i%greens.length],'leaf');
      skin(1,10,(u,v)=>{
        const p=leaf(v,.065*(2*u-1),0);
        p[1]+=.009;
        return p;
      },0x849a4b,'leaf');
    }
  }

  function floorLamp(x,z) {
    turn(x,0,z,[[.226,.015],[.243,.024],[.243,.053],[.23,.069],[.1,.075],[.081,.087],[.078,.14],
      [.055,.161],[.042,.252],[.037,1.239],[.052,1.287],[.084,1.367],[.084,1.44]]);
    band(x,.312,z,.038,.862,ink,'metal');
    turn(x,0,z,[[.059,1.234],[.08,1.28],[.086,1.385],[.103,1.414]],0xe0a254);
    // Pleated opaline silk, overlaid with a sparse brass shade frame.
    const glass=[[.299,1.411],[.29,1.523],[.258,1.619],[.19,1.683],[.124,1.71],[.031,1.724]];
    skin(64,glass.length-1,(u,v,j,i)=>radial(x,z,TAU*u,glass[j][0]-.008*(i%2),glass[j][1]),0xffda94,'glow',true);
    disc(x,1.418,z,.297,0xffe8ad,'glow',32);
    for(let i=0;i<8;i++)skin(2,glass.length-1,(u,v,j)=>radial(x,z,PI*.25*i+.024*(u-.5),glass[j][0]+.003,glass[j][1]),bronze,'gold');
    band(x,1.408,z,.301,.021,brass,'gold',32);
    turn(x,0,z,[[.046,1.72],[.046,1.747],[.016,1.752],[.015,1.794],[.002,1.801]],brass,'gold',12);
    shadow(x,.016,z,.42,.41,.76);
    block(x,z,.267,.267,1.62,brass,false);
    k.light(x,1.47,z,0xffc276,2.44,1.27);
  }

  function bouquet(x,z,phase) {
    const y=tableTop;
    shadow(x,y,z,.167,.158,.52);
    turn(x,y,z,[[.077,0],[.097,.014],[.102,.081],[.091,.135],[.045,.175],[.051,.204]],0x1e5760,'porcelain',20);
    band(x,y+.197,z,.054,.012);
    band(x,y+.022,z,.1,.012);
    for(let i=0;i<9;i++){
      const a=phase+i*2.4,t=i/8,b=i<6?.186:.075;
      const [X,Y,Z]=radial(x,z,a,b,y+.314+.165*t);
      pipe([x,y+.195,z],[X,Y,Z],.004,0x45603b,'leaf',4);
      const dx=cos(a),dz=sin(a);
      skin(2,5,(u,v)=>{
        const d=(u-.5)*(.027+sin(PI*v))*.094,s=v*(b+.093);
        return [x+s*dx-d*dz,y+.194+.092*sin(v*PI)+.045*v-.49*Math.abs(d),z+s*dz+d*dx];
      },i%2?0x497441:0x2e603a,'leaf');
      for(let j=0;j<6;j++)skin(2,4,(u,v)=>{
        const l=a+j*PI/3,w=(u-.5)*(.027+sin(PI*v))*.084,r=.008+.067*v;
        const x0=r*cos(l)-w*sin(l),z0=r*sin(l)+w*cos(l);
        return [X+x0,Y+.061*sin(v*1.8)+.77*Math.abs(w)-.63*(x0*dx+z0*dz),Z+z0];
      },i%3?0xfff3dc:0xf8cd97,'porcelain');
      pipe([X,Y+.025,Z],[X,Y+.064,Z],.012,0xf2b247,'gold',6);
    }
  }

  function tea(x,z,sign) {
    const y=tableTop+.001;
    shadow(x,y,z,.132,.125,.52);
    turn(x,y,z,[[.041,0],[.081,.006],[.092,.019],[.081,.018],[.044,.011]],ivory,'porcelain',16);
    turn(x,y,z,[[.031,.008],[.033,.018],[.049,.039],[.055,.084],[.051,.087],[.047,.059]],0xfff3dc,'porcelain',20);
    band(x,y+.08,z,.055,.006,brass,'gold',20);
    disc(x,y+.075,z,.05,0x452516,'porcelain',20);
    add(new THREE.TorusGeometry(.021,.005,5,12).translate(x+sign*.057,y+.057,z),brass,'gold');
  }

  // Concert grand. The raised lid, gilt rim, case and soundboard all use one
  // asymmetric bentwood outline, including the waist and rounded tail.
  function grand(x,z){
    const perimeter=new THREE.Shape()
      .moveTo(-.777,.226).lineTo(.777,.226).lineTo(.777,.718)
      .bezierCurveTo(.777,1.309,.18,1.216,.115,1.848)
      .bezierCurveTo(.036,2.431,-.777,2.375,-.777,1.892).closePath();
    const scale=(p,inset)=>[p.x*(1-inset),p.y*(1-inset)+1.143*inset];
    const outline=perimeter.getPoints(14).slice(0,-1);
    const tilt=.623,A=cos(tilt),B=sin(tilt);
    function point(u,h,v,raised=false){
      return raised?[x-.777+(u+.777)*A-(h-1.06)*B,1.06+(u+.777)*B+(h-1.06)*A,z+v]:[x+u,h,z+v];
    }
    function trim(profile,color,finish,raised=false) {
      skin(outline.length,profile.length-1,(s,t,j,i)=>{
        const [h,inset]=profile[j], [u,v]=scale(outline[i],inset);
        return point(u,h,v,raised);
      },color,finish,true);
    }
    function plate(h,inset,color,finish,raised=false) {
      const p=outline.map(o=>new THREE.Vector2(...scale(o,inset)));
      const g=new THREE.BufferGeometry().setIndex(THREE.ShapeUtils.triangulateShape(p,[]).flat());
      g.setFromPoints(p.map(({x,y})=>new THREE.Vector3(...point(x,h,y,raised))));
      g.computeVertexNormals();
      add(g,color,finish);
    }
    function panel(u,h,v,w,b,d,color,finish='metal'){
      box(x+u,h,z+v,w,b,d,color,false,finish);
    }
    function line(a,b,r=.006,color=brass,n=6){
      pipe(point(...a),point(...b),r,color,'gold',n);
    }

    // Tapered, carved legs ending in twin rollers and polished ferrules.
    for(const [u,v] of [[-.655,.03],[.655,.03],[-.383,2.04]]){
      const X=x+u,Z=z+v;
      shadow(X,.016,Z,.196,.206,.94);
      for(const w of [-1,1]){
        pipe([X+w*.012,.057,Z],[X+w*.038,.057,Z],.041,bronze,'gold',12);
        panel(u+w*.04,.089,v,.013,.1,.032,brass,'gold');
      }
      turn(X,0,Z,[[.045,.106],[.048,.123],[.052,.192],[.073,.471],[.09,.501],[.083,.535],[.11,.56],[.11,.652]],ebony,'metal',14);
      turn(X,0,Z,[[.041,.087],[.054,.105],[.054,.171],[.051,.186]],brass,'gold',14);
      band(X,.503,Z,.091,.014,brass,'gold',14);
      for(let i=0;i<8;i++){
        const a=TAU*i/8;
        pipe(radial(X,Z,a,.054,.222),radial(X,Z,a,.074,.474),.0023,bronze,'gold',4);
      }
    }
    shadow(x-.04,.016,z+.576,1.11,1.18,.62);
    shadow(x-.332,.016,z+1.651,.723,.958,.51);
    plate(.617,0,ebony,'metal');
    trim([[.616,.001],[.645,-.004],[.663,-.004],[.675,0],[1.025,0],[1.04,.012],[1.04,.072],[1.023,.082],[.765,.082]],ebony,'metal');
    trim([[.662,-.007],[.674,-.007]],brass,'gold');
    trim([[1.017,-.0017],[1.024,-.0017],[1.042,.01],[1.042,.071]],brass,'gold');
    trim([[.802,.085],[1.02,.085]],0x573424,'wood');
    plate(.805,.079,0x90562c,'wood');
    plate(.819,.146,0xda9d4c,'gold');
    trim([[.819,.146],[.826,.184]],0x96551b,'gold');
    // Fanned strings on the tapered plate, two bridges and cross braces.
    const end=t=>2.014-1.235*t*t-.218*Math.exp(-53*(t-.749)**2);
    for(let i=0;i<67;i++){
      const t=i/66, u=-.62+1.232*t;
      line([u,.873,.432],[-.492+.95*t,.879,end(t)],.0021,i<17?0xe9b070:0xfbe1a9,4);
      pipe(point(u,.821,.434),point(u,.897,.434),.006,0x634325,'gold',5);
    }
    for(let i=0;i<13;i++){
      const t=i/13,T=(i+1)/13;
      line([-.492+.95*t,.86,end(t)],[-.492+.95*T,.86,end(T)],.024,0x7e512b,8);
    }
    for(const t of [.016,.33,.63,.893]){
      line([-.613+1.232*t,.917,.419],[-.499+.95*t,.917,end(t)-.02],.023,brass,10);
    }
    panel(0,.851,.446,1.318,.048,.062,brass,'gold');
    // Hinged top with lacquered bevels and a recessed band on its underside.
    plate(1.064,-.015,ebony,'metal',true);
    plate(1.113,-.015,ebony,'metal',true);
    trim([[1.064,-.015],[1.072,-.026],[1.101,-.026],[1.113,-.015]],ebony,'metal',true);
    trim([[1.061,.025],[1.061,.04]],brass,'gold',true);
    trim([[1.114,.03],[1.114,.037]],brass,'gold',true);
    trim([[1.092,-.028],[1.101,-.028]],brass,'gold',true);
    for(const v of [.352,.957,1.737])line([-.783,1.045,v],[-.783,1.045,v+.13],.023,brass,10);
    const foot=point(.72,1.025,.721),joint=point(.577,1.064,.781,true);
    pipe(foot,joint,.021,ebony,'metal',10);
    pipe(joint,point(.583,1.064,.714,true),.036,brass,'gold',12);

    // Keyboard from A0 to C8, brass cheek details, fallboard and name badge.
    panel(0,.656,.016,1.554,.084,.479,ebony);
    panel(0,.638,-.225,1.55,.008,.007,brass,'gold');
    panel(0,.709,-.074,1.303,.024,.284,0x100f0f);
    panel(0,.841,.122,1.395,.244,.164,ebony);
    panel(0,.949,.038,1.318,.022,.034,brass,'gold');
    panel(0,.963,.134,1.47,.034,.216,ebony);
    for(const s of [-1,1]){
      panel(s*.71,.741,.015,.135,.091,.463,ebony);
      panel(s*.71,.794,.079,.133,.091,.333,ebony);
      panel(s*.71,.745,-.218,.104,.009,.004,brass,'gold');
      panel(s*.713,.853,.172,.126,.164,.15,ebony);
      panel(s*.066,.234,.103,.066,.325,.075,ebony);
      panel(s*.066,.383,.102,.053,.024,.065,brass,'gold');
      line([s*.066,.115,.118],[s*.163,.616,.637],.012,bronze);
    }
    panel(0,.095,.056,.259,.08,.153,ebony);
    panel(0,.119,-.023,.251,.01,.006,brass,'gold');
    for(const u of [-.068,0,.068]){
      line([u,.104,.037],[u,.628,.037],.008);
      line([u,.086,.007],[u,.066,-.12],.017,brass,8);
    }
    const key=1.29/52;
    for(let i=0;i<52;i++){
      const u=(i-25.5)*key;
      panel(u,.738,-.075,key-.0015,.043,.232,0xfff9e9,'porcelain');
      if(i!==51&&![1,4].includes(i%7))
        panel(u+key*.5,.77,-.029,.0144,.043,.138,0x07080b,'metal');
    }
    add(new THREE.TorusGeometry(.027,.003,4,20).translate(x,.867,z+.038),brass,'gold');
    for(let j=0;j<4;j++)line([-.026*cos(j*PI/4),.867-.026*sin(j*PI/4),.036],
      [.026*cos(j*PI/4),.867+.026*sin(j*PI/4),.036],.0028);

    // Bound score on a sloped music desk. Both pages curve into the spine.
    panel(0,.987,.162,.66,.034,.138,ebony);
    panel(0,1.004,.122,.667,.007,.025,brass,'gold');
    add(new THREE.BoxGeometry(.636,.333,.022).rotateX(.22).translate(x,1.151,z+.202),ebony,'metal');
    const paper=(u,v,w)=>[x+u,1.009+v,z+.143+.224*v-.014*sin(Math.abs(u)*12)-w];
    for(const sign of [-1,1]){
      skin(12,2,(u,v)=>paper(sign*(.002+.253*u),.305*v,0),0xffedcd,'porcelain');
      for(let row=0;row<4;row++){
        for(let j=0;j<5;j++)skin(7,1,(u,v)=>paper(sign*(.02+.216*u),.026+.069*row+j*.007+.0014*v,.0015),0x544536,'fabric');
        for(let i=0;i<11;i++){
          const u=(.029+i*.019)*sign,v=.026+.069*row+((i*7+row*5)%11)*.0028;
          skin(1,1,(a,b)=>paper(u+.005*a,v+.0035*b,.002),0x262329,'fabric');
          skin(1,1,(a,b)=>paper(u+.004+.001*a,v+.018*b,.0022),0x262329,'fabric');
        }
      }
    }

    // Loose upholstered bench in front of the keyboard.
    const bench=z-.648;
    shadow(x,.016,bench,.674,.389,.76);
    for(const s of [-1,1])for(const t of [-1,1]){
      const X=x+.345*s,Z=bench+.134*t;
      turn(X,0,Z,[[.023,.015],[.025,.165],[.035,.343],[.043,.376]],ebony,'metal',10);
      band(X,.016,Z,.027,.068,brass,'gold',10);
    }
    box(x,.361,bench,.83,.091,.381,ebony);
    box(x,.397,bench,.84,.012,.393,brass,false,'gold');
    cushion(x,.433,bench,.981,.166,.504,0,0,0,ink);
    for(const u of [-.275,-.138,0,.138,.275]){
      for(const v of [-.071,.071])disc(x+u,.517-.022*Math.abs(u),bench+v,.01,0x3c2d1f,'fabric',8);
    }
    block(x,z+.507,1.54,1.436,1.035,ebony);
    block(x-.284,z+1.658,.947,1.186,1.039,ebony);
    block(x,bench,.884,.401,.501,ebony);
  }


  for(const s of [-1,1]){
    carpet(s*7.5,-4.68,2.075);
    sofa(s,s*6.61,-4.68,s===1?ivory:peacock,s===1?0xc49f6b:0x6baca7);
    pouf(s*6.21,-5.61,.374,s===1?ink:ivory);
    table(s*6.87,-4.46,.586);
    bouquet(s*6.96,-4.58,s*1.05);
    tea(s*6.58,-4.3,-s);
    palm(s*8.935,-6.12,s*.47);
    for(const t of [-1,1])palm(s*11.37,t*4.82,t*.67+s*.41,4.5);
    floorLamp(s*8.975,-3.34);
  }
  carpet(-7.407,4.04,1.626);
  palm(-8.97,4.885,.73);
  floorLamp(-5.99,4.91);
  carpet(7.45,4.042,1.635);
  palm(8.958,4.93,-.92);
  floorLamp(8.935,2.924);
  table(7.415,4,.574);
  bouquet(7.415,4,2);
  for(const s of [-1,1]){
    tea(7.415+s*.317,4+s*.15,s);
    pouf(7.415+s*1.21,4,.441,s===1?peacock:ink);
  }

  grand(-7.242,3.296);
}
