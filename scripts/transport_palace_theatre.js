import * as THREE from 'three';

// Tide Theatre. All dimensions share the atrium origin. An independent
// concert stage sits beyond a double-height parquet floor and two boxes.
const brass=0xe2b266, pale=0xffdf9e, walnut=0x784023, dark=0x49221d;
const wine=0x982339, velvet=0x77162d, ivory=0xe7d2b2, ink=0x122239;
const opal=0xffcd85, pi=Math.PI, tau=2*pi, {sin,cos}=Math;

// Parametric surfaces use one indexed grid each before the kit merges
// them, including the pleats, inlays, curved fittings and layered swags.
function grid(k,n,m,at,colour,finish='gold'){
  const g=new THREE.PlaneGeometry(1,1,n,m),p=g.attributes.position;
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)p.setXYZ(j*(n+1)+i,...at(i/n,j/m));
  g.computeVertexNormals();k.add(g,colour,finish);
}

function panel(k,name,g,clock,shader){
  const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:{clock},
    vertexShader:`
      varying vec3 ray;
      varying vec2 st;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        ray=world.xyz-cameraPosition;
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec3 ray;
      varying vec2 st;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1157,.131,.119));
        q+=dot(q,q.yzx+31.7);
        return fract((q.x+q.z)*q.y);
      }
      float noise2(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        ${shader}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mesh.name='xuanhai-theatre-'+name;
  mesh.userData.decorative=true;
  k.group.add(mesh);
}

// The large animated backdrop is a painted theatre scrim. Copper organ
// pipes in front of it and the flying eight-point star have actual depth.
function backdrop(k,clock){
  panel(k,'silk-sea',new THREE.PlaneGeometry(17.6,8.24).translate(0,5.03,30.815),clock,`
    vec2 uv=st;
    float t=clock*.29;
    vec3 c=mix(vec3(.008,.123,.167),vec3(.004,.011,.041),uv.y);
    c+=vec3(.013,.065,.102)*noise2(vec2(uv.x*71.+t*.22,1.))*(.2+.8*uv.y);
    vec2 p=uv*vec2(88.,43.);
    float seed=hash(floor(p));
    float star=1.-smoothstep(.012,.074,length(fract(p)-.5));
    c+=vec3(.98,.822,.55)*star*step(.82,seed)*(.74+.22*sin(t*3.+seed*200.));
    for(int i=0;i<3;i++){
      float a=float(i);
      float y=uv.y-.49-.17*sin(uv.x*6.6+t*.33+a*.68)-.056*cos(uv.x*16.+a*1.52-t*.51);
      float w=.014+.078*abs(sin(uv.x*9.7+a+t*.27));
      float d=abs(y)-w;
      vec3 sea=mix(vec3(.013,.25,.41),vec3(.132,.706,.733),a*.45);
      c+=sea*(.15*exp(-abs(y)*9.)+.44*exp(-abs(d)*121.)
        +(.17+.156*sin(39.*y/w+uv.x*18.))*(1.-smoothstep(-.015,.0,d)));
    }
    c+=vec3(.52,.73,.92)*exp(-abs(uv.y-.035)*22.);
  `);
  const {pipe}=k;
  for(let i=-25;i<=25;i++){
    const x=i*.295,h=1.18+4.3*(i/25)**2,a=Math.abs(i);
    const y=h+.9;
    // Rolled lips and inset mouths follow the curvature of the pipes.
    pipe([x,.9,30.40],[x,y,30.40],.13,a%3?brass:pale,'gold',12);
    const arc=(r,angle,h)=>[x+r*sin(angle),h,30.4-r*cos(angle)];
    grid(k,10,1,(u,v)=>arc(.14,(u-.5)*pi,y-.056+v*.05),pale);
    grid(k,6,1,(u,v)=>arc(.132,(u-.5)*1.54,y-.36+.14*v+.084*v*sin(pi*u)),ink,'metal');
    grid(k,6,1,(u,v)=>arc(.134+.014*v,(u-.5)*1.67,y-.398+.046*v),brass);
  }
  pipe([0,6.87,29.95],[0,10.4,29.95],.012,pale,'gold');
  for(let j=0;j<8;j++)for(const s of [-1,1]){
    const a=j*pi/4,r=j%2?.915:1.36;
    const p=[r*sin(a),5.61+r*cos(a),29.93],q=[.346*sin(a+s*pi/8),5.61+.346*cos(a+s*pi/8),29.93];
    grid(k,1,1,(u,v)=>p.map((value,i)=>(value*u+q[i]*(1-u))*v+[0,5.61,29.58][i]*(1-v)),s===1?pale:brass);
    pipe(p,q,.014,opal,'glow',4);
  }
}

// All twenty-four apertures share one draw. Each arch is cut in the
// window material rather than projecting a flat square on the panelling.
function seascape(k,clock){
  const positions=[],uv=[],indices=[];
  const {box}=k;
  function window(x,y,z,side=0){
    const pos=(u,v,d)=>side?[x-side*d,y+v,z+u]:[x+u,y+v,z-d];
    const rect=(u,v,w,h,d,c,m)=>box(...pos(u,v,d),side?.082:w,h,side?w:.082,c,false,m);
    const id=positions.length/3;
    for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
      positions.push(...pos(u*1.665,v*1.676,.061));uv.push(u,v);
    }
    indices.push(id,id+1,id+2,id,id+2,id+3);
    for(const [r,w,d,c] of [[1.475,.123,.072,brass],[1.612,.036,.105,pale],[1.416,.052,.124,pale]]){
      grid(k,24,1,(u,v)=>pos((r+v*w)*cos(pi*u),.021+(r+v*w)*sin(pi*u),d+v*.029),c);
      for(const s of [-1,1])rect((r+w*.5)*s,-.786,w,1.62,d,c,'gold');
    }
    rect(0,-1.58,3.30,.13,.12,brass,'gold');
    rect(0,-1.66,3.43,.072,.166,walnut,'wood');
    rect(0,.02,2.92,.042,.116,brass,'gold');
    rect(0,-.784,.037,1.52,.112,brass,'gold');
    for(let i=1;i<=5;i++){
      const a=i*pi/6;
      k.pipe(pos(0,.018,.104),pos(1.42*cos(a),.018+1.42*sin(a),.104),.017,brass,'gold',5);
    }
  }
  for(const s of [-1,1])for(const y of [2.14,6.86]) {
    for(const z of [14.19,18.28,22.35,26.04])window(s*22,y,z,s);
    for(const x of [12.96,17.45])window(s*x,y,31);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
  panel(k,'sunset',g,clock,`
    if(length(vec2(st.x,max(st.y-.012,0.)))>.92||st.y<-.96)discard;
    vec3 v=normalize(ray);
    float az=atan(v.x,v.z),h=v.y+.012;
    float light=exp(-abs(az+.28)*1.81);
    vec3 gold=vec3(1.,.53,.198);
    vec3 edge=vec3(.493,.464,.468)+gold*light*.47;
    vec2 air=vec2(az*5.-clock*.008,log(.08+max(h,0.))*3.52);
    float cloud=.58*noise2(air)+.25*noise2(air*2.04)+.17*noise2(air*4.271);
    vec3 c=mix(edge,vec3(.055,.152,.33),smoothstep(.02,.356,h));
    c=mix(c,vec3(.123,.123,.205)+gold*(.23+light*.74),smoothstep(.43,.727,cloud)*smoothstep(.0,.09,h));
    float d=length(vec2(az+.28,h-.053));
    c+=gold*(exp(-d*11.)+3.15*(1.-smoothstep(.013,.018,d)));
    vec2 water=v.xz*vec2(1.43,7.7)/max(-h,.012);
    float wave=.67*noise2(water+clock*.39)+.33*noise2(water*2.29-clock*.52);
    float detail=1.-smoothstep(.11,2.,length(fwidth(water)));
    wave=mix(.52,wave,detail);
    vec3 sea=mix(vec3(.013,.052,.092),vec3(.17,.363,.464),smoothstep(.26,.82,wave));
    sea+=gold*exp(-abs(az+.28+(wave-.5)*.24)*9.)*(.12+1.73*smoothstep(.48,.77,wave));
    c=mix(c,sea,smoothstep(.0,.12,-h));
  `);
}

function stage(k){
  const {box,pipe,collide}=k;
  box(0,.45,28.435,21.1,.9,5.13,ink,true,'stone');
  for(const [y,h,c,m] of [[.083,.132,dark,'wood'],[.162,.044,brass,'gold'],[.717,.068,brass,'gold'],[.828,.12,walnut,'wood'],[.889,.022,pale,'gold']])
    box(0,y,25.838,21.11,h,.084,c,false,m);
  for(let i=-60;i<=60;i++)if(Math.abs(i)>10)
    grid(k,3,1,(u,v)=>[i*.173+.024*cos(pi*u),.176+.513*v,25.87-.048*sin(pi*u)],
      i%2?brass:walnut,i%2?'gold':'wood');
  for(let j=0;j<5;j++){
    const y=.18*(j+1),z=24.295+.35*j,w=4.24-j*.18;
    box(0,y/2,z,w,y,.35,walnut,true,'wood');
    box(0,y+.005,z,2.93,.009,.35,velvet,false,'rug');
    box(0,y-.024,z-.175,w+.02,.041,.036,brass,false,'gold');
  }
  for(const side of [-1,1]){
    const x=side*9.78;
    box(x,5.23,26.237,1.26,8.66,.71,walnut,false,'wood');
    collide(x-.63,x+.63,.9,9.56,25.87,26.6,false,walnut);
    for(const offset of [-.561,-.441,.441,.561])box(x+offset,5.2,25.85,.072,8.61,.16,brass,false,'gold');
    for(let j=0;j<8;j++){
      const y=1.49+j*1.044;
      for(const s of [-1,1])for(const t of [-1,1]){
        grid(k,1,1,(u,v)=>[x+.412*s*u*(.79+.21*v),y+.514*t*(1-u)*(.79+.21*v),25.778+.059*v],s===t?pale:brass);
      }
    }
    // Curtain folds converge into the tassel, then fan out to the foot.
    const pleat=(u,v)=>{
      const spread=.33+1.19*(v-.32)**2;
      return [side*(8.54+spread*(2*u-1)-1.64*Math.max(0,v-.36)**2*2.6),
        .916+v*8.644+.024*cos(u*34),26.696+.181*sin(44*u)+.043*sin(82*u)+.06*sin(14*v+u*6)];
    };
    grid(k,52,12,pleat,wine,'fabric');
    grid(k,52,1,(u,v)=>{const p=pleat(u,.311+.029*v);p[2]-=.048;return p;},brass);
    pipe([side*8.20,3.72,26.49],[side*8.20,3.05,26.49],.034,pale,'gold');
    k.add(new THREE.ConeGeometry(.116,.43,10).translate(side*8.2,2.91,26.49),brass,'gold');
    // A full stage return behind each tied curtain, including the face
    // visible from the wings. Deep pleats cast into the organ backdrop.
    for(const edge of [-1,1])grid(k,44,3,(u,v)=>[
      side*(9.20+edge*(1.062+.091*cos(u*22*pi+.63*v)+.021*sin(u*12*pi+v))),
      .90+8.65*v,26.67+4.33*u],edge<0?velvet:0x591526,'fabric');
    grid(k,28,3,(u,v)=>[side*(8.03+2.34*u),.9+8.65*v,26.713+.116*sin(17*pi*u+.32*v)],velvet,'fabric');
    collide(side*9.2-1.15,side*9.2+1.15,.9,9.55,26.6,31,false,velvet);
    for(let i=0;i<3;i++){
      const span=3.05;
      const swag=(u,v)=>{
        const drape=sin(pi*u)*(.59+i*.213);
        return [side*(i+u)*span,9.58-i*.255-drape-.83*v-.16*drape*v,26.109+.117*cos(v*21)-.066*drape];
      };
      grid(k,16,16,swag,i%2?velvet:wine,'fabric');
      grid(k,16,1,(u,v)=>{const p=swag(u,1);p[1]-=.096*v;return p;},brass);
    }
  }
  // The deep pelmet behind the swags masks the pale auditorium ceiling.
  grid(k,104,3,(u,v)=>[(u-.5)*18.2,8.253+1.756*v+.13*cos(12*pi*u),
    26.49+.083*cos(58*pi*u+.2*v)],0x531528,'fabric');
  // Swept proscenium with a ribbed, gilded fan over the central keystone.
  for(const [offset,height,c,m] of [[-.04,.62,walnut,'wood'],[-.071,.038,pale,'gold'],[.04,.047,brass,'gold'],[.45,.12,brass,'gold']]){
    grid(k,50,1,(u,v)=>[(u-.5)*19.55,8.53+sin(pi*u)*1.06+offset+v*height,25.761-.134*offset],c,m);
  }
  grid(k,48,1,(u,v)=>[(u-.5)*19.55,(8.99+sin(pi*u)*1.06)*(1-v)+v*10.4,25.89],dark,'wood');
  for(let j=-8;j<=8;j++)pipe([0,9.56,25.56],[j*.344,10.121-.014*Math.abs(j),25.56],.024,brass,'gold',5);
  for(let i=-18;i<=18;i++)if(Math.abs(i)>4){
    const x=i*.53;
    grid(k,8,1,(u,v)=>[x+.116*cos(pi*u),.9+.082*sin(pi*u),25.946+.13*v],dark,'wood');
    grid(k,8,1,(u,v)=>[x+.104*cos(pi*u),.9+.073*sin(pi*u),25.942-.034*v],brass);
    grid(k,8,1,(u,v)=>[x+.083*cos(pi*u)*v,.9+.062*sin(pi*u)*v,25.912],0xffcf91,'glow');
  }
  // A low stage stop spans the organ pipe feet.
  box(0,1.123,30.423,16.22,.446,.604,ink,false,'stone');
  collide(-8.11,8.11,.9,7.04,30.122,31,false,ink);
  box(0,1.334,30.116,16.21,.03,.03,brass,false,'gold');
}

function house(k){
  const {box,collide,pipe}=k;
  const slab=(x0,x1,y,z0,z1,h,c,material,walk=false)=>{
    box((x0+x1)/2,y-h/2,(z0+z1)/2,x1-x0,h,z1-z0,c,false,material);
    collide(x0,x1,y-h,y,z0,z1,walk,c);
  };
  // The last three metres step inboard to clear the stern sheer.
  for(const [z0,z1,w] of [[12.17,27.86,22],[27.86,31,20]]){
    slab(-w,w,0,z0,z1,.19,dark,'wood',true);
    slab(-w,w,10.58,z0,z1,.18,ivory,'porcelain');
    for(const s of [-1,1]){
      const x=s*(w+.08);
      slab(x-.08,x+.08,10.4,z0,z1,10.4,walnut,'wood');
      for(const h of [.13,4.58,8.85,9.92]){
        box(w*s,h,(z0+z1)/2,.25,.196,z1-z0,dark,false,'wood');
        box(w*s,h+.111,(z0+z1)/2,.28,.037,z1-z0,brass,false,'gold');
      }
    }
  }
  slab(-20.16,20.16,10.4,31,31.16,10.4,dark,'wood');
  slab(12,22.16,10.4,12,12.17,10.4,walnut,'wood');
  for(const s of [-1,1])slab(s*21.08-1.08,s*21.08+1.08,10.4,27.86,28.02,10.4,dark,'wood');

  // Matched timber strips are flush with the underlying walking surface.
  const boards=[0x9e6040,0x855033,0xa36c47,0x8f5435,0x99603c];
  for(let j=0;j<46;j++){
    const z=12.17+j*.404;
    const w=j>=38?19.96:21.96;
    let x=-w;
    for(let i=0;x<w;i++){
      const end=Math.min(w,x+(i===0?.88+j%5*.74:4.1));
      if(end-x>.007)grid(k,1,1,(u,v)=>[x+u*(end-x-.007),.002,z+.397*v],boards[(i*3+2*j+Math.floor(j/3))%5],'wood');
      x=end;
    }
  }
  for(const s of [-1,1]){
    for(const d of [-1,1]){
      box(8.8*s+d*1.31,.007,19.015,.033,.008,13.68,brass,false,'gold');
      box(8.8*s+d*1.24,.007,19.015,.038,.008,13.68,pale,false,'gold');
    }
    box(8.8*s,.005,19.015,2.72,.005,13.68,velvet,false,'rug');
  }
  // An elliptical arabesque surrounds the dance floor. Brass inlay sits
  // just proud of the timber; no extra step or obstacle along the pattern.
  for(const [r,w,c] of [[1,.023,brass],[.943,.054,dark],[.928,.012,pale],[.901,.013,brass]])
    grid(k,96,1,(u,v)=>[4.18*(r+v*w)*cos(u*tau),.009,19.73+3.57*(r+v*w)*sin(u*tau)],c,c===dark?'wood':'gold');
  for(const s of [-1,1])grid(k,240,1,(u,v)=>{
    const a=u*tau,r=.801+.093*sin(10*a+s*.74)+v*.009;
    return [4.18*r*cos(a),.01,19.73+3.57*r*sin(a)];
  },brass);

  // Multiple fluted casing layers connect the high windows and the boxes.
  for(const s of [-1,1]){
    for(const z of [16.2,20.31,24.28,27.678]){
      box(s*21.81,5.2,z,.34,10.4,.453,dark,false,'wood');
      for(const offset of [-.174,0,.174])box(s*21.617,5.2,z+offset,.069,10.4,.028,brass,false,'gold');
      for(const y of [2.18,6.7]){
        grid(k,10,1,(u,v)=>{
          const r=.094+.013*cos(10*pi*u);
          return [s*(21.607-r*sin(pi*u)),y+.86*(v-.5),z+r*cos(pi*u)];
        },opal,'glow');
        for(const h of [-.472,.472])box(s*21.56,y+h,z,.217,.086,.281,brass,false,'gold');
      }
      collide(s*21.79-.21,s*21.79+.21,0,10.4,z-.224,z+.224,false,walnut);
    }
    for(const x of [10.79,15.18,19.67]){
      box(s*x,5.2,30.83,.55,10.4,.341,walnut,false,'wood');
      for(const t of [-1,1])box(s*x+t*.218,5.2,30.64,.04,10.4,.042,brass,false,'gold');
      collide(s*x-.275,s*x+.275,0,10.4,30.63,31,false,walnut);
    }
    for(const y of [.23,4.27,4.62,8.81,9.93]){
      box(s*15.38,y,30.922,9.14,.125,.186,walnut,false,'wood');
      box(s*15.38,y+.073,30.92,9.16,.038,.212,brass,false,'gold');
    }
    for(const z of [16.2,20.31,24.28,27.678]){
      const x=s*17.68;
      box(x,2.08,z,.51,4.16,.51,walnut,false,'wood');
      collide(x-.255,x+.255,0,4.16,z-.255,z+.255,false,walnut);
      for(const t of [-1,1])box(x-s*.257,2.08,z+.201*t,.043,4.16,.033,brass,false,'gold');
      for(const h of [.17,3.947])box(x,h,z,.682,.24,.682,brass,false,'gold');
    }
  }
  // A raised cross-gallery and two galleries over the flanking aisles.
  slab(-22,22,4.5,12.17,16,.398,walnut,'wood',true);
  for(const s of [-1,1])slab(s*19.7-2.3,s*19.7+2.3,4.5,16,27.86,.398,walnut,'wood',true);
  box(0,4.506,14.035,43.07,.01,2.24,velvet,false,'rug');
  for(const s of [-1,1]){
    for(const z of [13.023,15.058])box(0,4.513,z,43.04,.008,.034,pale,false,'gold');
    box(s*19.67,4.506,21.745,2.27,.01,11.49,velvet,false,'rug');
    for(const x of [18.631,20.711])box(s*x,4.513,21.745,.038,.008,11.46,pale,false,'gold');
  }
  // A low-contrast chain of woven diamonds follows each carpet border.
  // Each strip shares its vertices for the entire run.
  function runner(x,y,z,width,length,cross=false){
    const repeats=Math.round(length/1.54);
    for(const sign of [-1,1]){
      const path=(u,d,rise=0)=>{
        const a=sign*(width-.227+d),b=(u-.5)*length;
        return cross?[x+b,y+rise,z+a]:[x+a,y+rise,z+b];
      };
      grid(k,1,1,(u,v)=>path(u,.083*(2*v-1)),0x4f0e20,'rug');
      for(const side of [-1,1])grid(k,repeats*2,1,(u,v)=>
        path(u,side*.058*cos(u*repeats*tau)+.016*(v-.5),.0017),0xce864a,'rug');
    }
  }
  runner(0,4.515,14.035,1.12,43.02,true);
  for(const s of [-1,1]){
    runner(8.8*s,.011,19.015,1.36,13.66);
    runner(s*19.67,4.515,21.745,1.135,11.46);
  }
  // Chamfered coffered soffits terminate the veneers where each arch
  // springs. The inset centre and raked rim share one closed perimeter.
  function coffer(x,z,w,d){
    loft(k,plinth,[[.985,4.108],[.961,4.022,dark,'wood'],[.936,4.017,brass,'gold'],
      [.876,4.067,walnut,'wood'],[.854,4.061,pale,'gold'],[0,4.074,0x865039,'wood']],
      (u,v,h)=>[x+u*w,h,z+v*d]);
    for(const [r,y,h,c,m] of [[.338,4.052,.054,brass,'gold'],[.212,4.002,.089,0xf5c88d,'porcelain']]){
      grid(k,14,1,(u,v)=>[x+r*cos(tau*u)*v,y-.028+h*v,z+r*sin(tau*u)*v],c,m);
    }
  }
  for(let i=0;i<12;i++)coffer((i-5.5)*44/12,14.071,22/12,1.895);
  for(const s of [-1,1])for(let i=0;i<3;i++)coffer(s*19.7,17.976+i*3.952,2.218,1.969);
  function rail(x0,z0,x1,z1){
    const dx=x1-x0,dz=z1-z0,n=Math.ceil(Math.hypot(dx,dz)/.85);
    const point=(u,h)=>[x0+dx*u,h,z0+dz*u];
    const line=(h,t,d,c,m)=>box((x0+x1)/2,h,(z0+z1)/2,Math.abs(dx)||d,t,Math.abs(dz)||d,c,false,m);
    line(4.28,.44,.16,dark,'wood');
    line(4.081,.039,.21,0xb58049,'gold');
    line(4.142,.045,.24,brass,'gold');
    line(4.438,.067,.21,brass,'gold');
    line(4.661,.31,.16,wine,'fabric');
    line(4.823,.033,.205,pale,'gold');
    line(5.38,.04,.086,brass,'gold');
    const hand=(u,v,r=1)=>[x0+dx*v+(dz?.074*r*cos(tau*u):0),5.46+.053*r*sin(tau*u),
      z0+dz*v+(dx?.074*r*cos(tau*u):0)];
    grid(k,10,1,(u,v)=>hand(u,v),walnut,'wood');
    for(const end of [0,1])grid(k,10,1,(u,r)=>hand(u,end,r),brass);
    for(let i=0;i<=n;i++){
      pipe(point(i/n,4.77),point(i/n,5.436),.027,brass,'gold',5);
      if(i<n){
        grid(k,10,1,(u,v)=>point((i+.5+(.403+.022*v)*cos(tau*u))/n,5.105+(.25+.015*v)*sin(tau*u)),brass);
        for(const t of [-1,1])grid(k,8,1,(u,v)=>{
          const p=point((i+u)/n,4.28+t*.081*sin(tau*u)+v*.018);
          // Keep the filigree outside the wooden gallery fascia.
          if(dz)p[0]-=Math.sign(x0)*.083;
          else p[2]+=z0>20?-.083:.083;
          return p;
        },brass);
      }
    }
    collide(Math.min(x0,x1)-.081,Math.max(x0,x1)+.081,4.075,5.51,Math.min(z0,z1)-.081,Math.max(z0,z1)+.081,false,brass);
  }
  rail(-17.4,15.92,13.968,15.92);rail(16.832,15.92,17.4,15.92);
  for(const s of [-1,1]){
    rail(s*17.47,16,s*17.47,27.795);
    rail(s*17.47,27.795,s*21.958,27.795);
  }
  // Align tread height with the existing 21 cm grounded snap.
  const count=26,run=8/count,rise=4.5/count;
  for(let i=0;i<count;i++){
    const y=4.5-i*rise,z=16+(i+.5)*run;
    box(15.4,y-.155,z,2.868,.31,run,walnut,true,'wood');
    box(15.4,y+.004,z,2.137,.008,run,velvet,false,'rug');
    box(15.4,y-.013,z+run*.5,2.91,.037,.041,brass,false,'gold');
  }
  grid(k,1,1,(u,v)=>[13.968+2.864*u,4.205*(1-v),16+7.49*v],dark,'wood');
  for(const x of [14.023,16.777]){
    for(const h of [.09,.205,.91,1.022])
      pipe([x,4.5+h,16],[x,h,24],h>1?.057:.028,h>1?walnut:brass,h>1?'wood':'gold',8);
    for(let j=0;j<=13;j++)pipe([x,4.5-2*j*rise+.122,16+2*j*run],[x,4.5-2*j*rise+1.009,16+2*j*run],.033,pale,'gold',6);
    for(let j=0;j<13;j++)collide(x-.059,x+.059,4.5-2*(j+1)*rise,5.544-2*j*rise,16+j*2*run,16+(j+1)*2*run,false,brass);
  }
}

export function buildTheatre(k){
  const clock={value:0};
  house(k);stage(k);backdrop(k,clock);seascape(k,clock);
  chandeliers(k);concertGrand(k);seating(k);
  return t=>{clock.value=t;};
}

// Pendant cylinders use fluted silk inserts in four nested brass drums.
// Their ovoid ceiling wells echo the brass dance-floor arabesque.
function chandeliers(k){
  for(const x of [-6.08,6.08]){
    const z=20.78;
    const ring=(r,y,w,h,c=brass,m='gold',stretch=1,n=48)=>grid(k,n,1,(u,v)=>
      [x+stretch*(r+v*w)*cos(tau*u),y+v*h,z+(r+v*w)*sin(tau*u)],c,m);
    for(const [r,h,w,c,m] of [[4.24,.24,.21,walnut,'wood'],[4.17,.313,.099,pale,'gold'],
      [4.08,.216,.097,opal,'glow'],[3.87,.175,.211,ivory,'porcelain'],[3.71,.19,.17,brass,'gold'],
      [2.18,.069,.045,brass,'gold'],[1.19,.128,.99,walnut,'wood'],[1.06,.173,.137,pale,'gold']]){
      ring(r,10.4-h,w,0,c,m,1.29,84);
      if(h>.1)ring(r,10.4-h,0,h,c,m,1.29,84);
    }
    k.pipe([x,6.42,z],[x,10.33,z],.093,brass,'gold',12);
    for(let i=0;i<4;i++){
      const r=1.61-i*.348,y=8.045-i*.52,n=40-6*i;
      ring(0,y,r,0,0xffdfb3,'glow',1,n);
      ring(r-.042,y+.014,0,.52,opal,'glow',1,n);
      for(const h of [0,.435]){
        ring(r+.077,y+h,0,.089,brass,'gold',1,n);
        ring(r-.047,y+h,.125,0,pale,'gold',1,n);
      }
      grid(k,n*3,1,(u,v)=>{
        const a=tau*u,w=r+.064*cos(n*a);
        return [x+w*cos(a),y+.525*v,z+w*sin(a)];
      },0xffe2a7,'crystal');
      for(let j=0;j<n;j++){
        const a=tau*j/n;
        grid(k,1,1,(u,v)=>[x+(r+.069)*cos(a+u*.018),y+.494*v,z+(r+.069)*sin(a+u*.018)],brass);
      }
    }
    for(let j=0;j<6;j++){
      const a=j*pi/3;
      k.pipe([x+1.56*cos(a),8.501,z+1.56*sin(a)],[x+.396*cos(a),10.256,z+.396*sin(a)],.018,brass,'gold',6);
    }
    k.add(new THREE.OctahedronGeometry(.32).scale(.87,1.54,.87).translate(x,6.37,z),pale,'crystal');
    k.light(x,6.6,z,0xffcd91,9,3.16);
    k.light(x,2.783,15.508,0xffd5a1,6.43,2.11);
  }
}

// The grand faces across the stage so the open soundboard, keyboard
// and case are visible from both aisles and the royal box.
function concertGrand(k){
  const {box,pipe}=k;
  const darkPiano=0x15131a;
  const pts=new THREE.Shape().moveTo(-.86,.07).lineTo(.86,.07).lineTo(.86,.944)
    .bezierCurveTo(.86,1.64,.21,1.393,.158,2.18)
    .bezierCurveTo(.138,2.854,-.86,2.657,-.86,2.094).closePath().getPoints(9).slice(0,-1);
  const point=(x,y,z,t=false)=>[z-1.1,.9+y+(t?(.86+x)*.602:0),27.738-x+(t?(.86+x)*.192:0)];
  const panel=(x,y,z,w,h,d,c,m='metal')=>box(...point(x,y,z),d,h,w,c,false,m);
  const plate=(y,c,m,t=false)=>{
    const g=new THREE.BufferGeometry().setIndex(THREE.ShapeUtils.triangulateShape(pts,[]).flat());
    g.setFromPoints(pts.map(({x,y:z})=>new THREE.Vector3(...point(x,y,z,t))));
    g.computeVertexNormals();k.add(g,c,m);
  };
  const skirt=(y,h,c,m,t=false)=>grid(k,pts.length,1,(u,v)=>{
    const p=pts[Math.round(u*pts.length)%pts.length];
    return point(p.x,y+h*v,p.y,t);
  },c,m);
  for(const [x,z] of [[.721,.08],[-.721,.08],[-.42,2.21]]){
    pipe(point(x,.02,z),point(x,.643,z),.067,darkPiano,'metal',8);
    for(const y of [.032,.511])pipe(point(x,y,z),point(x,y+.072,z),.089,brass,'gold',8);
  }
  plate(.615,darkPiano,'metal');skirt(.615,.445,darkPiano,'metal');
  skirt(1.061,.061,brass,'gold');plate(.923,walnut,'wood');
  for(let i=-10;i<=10;i++)
    pipe(point(i*.063,.958,.392),point(i*.038-.24,.958,1.82-i*.053),.007,brass,'gold',4);
  plate(1.175,darkPiano,'metal',true);plate(1.255,darkPiano,'metal',true);
  skirt(1.175,.08,darkPiano,'metal',true);skirt(1.142,.032,brass,'gold',true);
  pipe(point(.77,.945,.663),point(.58,1.194,1.11,true),.027,brass,'gold',8);
  panel(0,.711,-.064,1.7,.184,.422,darkPiano);
  for(let i=0;i<52;i++){
    const u=(i-25.5)*.029;
    panel(u,.828,-.122,.027,.041,.289,ivory,'porcelain');
    if(![1,4].includes(i%7)&&i<51)panel(u+.014,.867,-.06,.017,.046,.16,darkPiano);
  }
  loft(k,softRect,[[0,.42],[.97,.429,darkPiano,'metal'],[1,.462,darkPiano,'metal'],
    [.99,.478,brass,'gold'],[.96,.526,0x261a23,'fabric'],[.86,.552,0x261a23,'fabric'],
    [0,.562,0x21161c,'fabric']],(u,v,h)=>point(.446*u,h,-.762+.233*v));
  for(const x of [-.364,.364])for(const z of [-.926,-.597])panel(x,.223,z,.064,.447,.064,darkPiano);
  k.shadow(.139,.9,27.688,1.931,1.063,.63);
  k.collide(-1.36,1.512,.9,2.08,26.878,28.598,false,ink);
  k.collide(-2.094,-1.627,.9,1.462,27.292,28.185,true,darkPiano);
}

// Loft a closed cushion through a set of cross sections. The piping and the
// upholstered face share normals, so seams follow the rolled edge in raking
// light. Split only the material bands before appending to the room batch.
function loft(k,outline,profile,at){
  const p=[],idx=[],bands=[],n=outline.length;
  let last=0;
  for(let j=0;j<profile.length;j++){
    const [r,h,c,m]=profile[j],start=p.length/3;
    for(const [x,y] of outline){
      p.push(...at(x*r,y*r,h));
      if(!r)break;
    }
    if(j){
      const prev=profile[j-1][0];
      if(!bands.length||bands.at(-1).c!==c||bands.at(-1).m!==m)
        bands.push({c,m,base:last,offset:idx.length});
      for(let i=0;i<n;i++){
        const next=(i+1)%n;
        if(prev)idx.push(last+i,last+next,r?start+i:start);
        if(r)idx.push(prev?last+next:last,start+next,start+i);
      }
      bands.at(-1).end=p.length;
      bands.at(-1).count=idx.length;
    }
    last=start;
  }
  const g=new THREE.BufferGeometry().setIndex(idx);
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.computeVertexNormals();
  for(const {c,m,base,offset,end,count} of bands){
    const part=new THREE.BufferGeometry().setIndex(idx.slice(offset,count).map(i=>i-base));
    for(const name of ['position','normal'])
      part.setAttribute(name,new THREE.BufferAttribute(g.attributes[name].array.subarray(base*3,end),3));
    k.add(part,c,m);
  }
}
const softRect=[[-1,-.72],[-.92,-.92],[-.72,-1],[.72,-1],[.92,-.92],[1,-.72],
  [1,.72],[.92,.92],[.72,1],[-.72,1],[-.92,.92],[-1,.72]];
const crownBack=[[-1,-.77],[-.94,-.95],[-.75,-1],[.75,-1],[.94,-.95],[1,-.77],
  [1,.50],[.96,.68],[.81,.83],[.59,.929],[.31,.98],[0,1],[-.31,.98],[-.59,.929],[-.81,.83],[-.96,.68],[-1,.50]];
const plinth=[[-1,-.63],[-.77,-1],[.77,-1],[1,-.63],[1,.63],[.77,1],[-.77,1],[-1,.63]];
function chair(k,x,y,z,dir,wide){
  const w=wide?.693:.363,depth=wide?.347:.358;
  const at=(u,v,h)=>[x+w*u,y+h,z+dir*depth*v];
  // A recessed toe kick, turned base and narrow brass shoe.
  loft(k,plinth,[[.82,-.008],[.84,.07,dark,'wood'],[.85,.091,brass,'gold'],
    [.69,.38,walnut,'wood'],[.95,.466,dark,'wood']],(u,v,h)=>at(u,v-.08,h));
  loft(k,softRect,[[0,.409],[.87,.427,dark,'wood'],[.977,.452,velvet,'fabric'],
    [1,.503,velvet,'fabric'],[1,.516,0xcf6860,'fabric'],[.972,.573,wine,'fabric'],
    [.843,.607,wine,'fabric'],[0,.591,wine,'fabric']],at);
  // The back rolls over a bowed walnut shell with a flush brass bead.
  const back=(u,v,d)=>[x+w*u*(.964+.03*v),y+.793+.386*v,
    z+dir*(-.303-.036*v+.049*u*u+d)];
  loft(k,wide?softRect:crownBack,[[0,-.101],[.787,-.096,velvet,'fabric'],
    [.827,-.093,brass,'gold'],[.953,-.082,dark,'wood'],[.995,-.05,walnut,'wood'],
    [1,-.024,brass,'gold'],[.976,.045,velvet,'fabric'],[.90,.092,wine,'fabric'],
    [.784,.104,wine,'fabric'],[0,.119,wine,'fabric']],back);
  // Small inset fan of marquetry on the back, visible down the entry aisle.
  for(let i=-2;i<=2;i++){
    grid(k,1,1,(u,v)=>back((.161*i+.033*(2*v-1))*u,-.075+u*(.45-.054*Math.abs(i)),-.106),brass);
  }
}
function armrest(k,x,z){
  loft(k,plinth,[[.98,0],[1,.083,brass,'gold'],[.56,.325,walnut,'wood'],
    [.78,.633,walnut,'wood'],[.98,.715,brass,'gold']],
    (u,v,h)=>[x+.062*u,h,z-.077+.216*v]);
  loft(k,plinth,[[0,.689],[.94,.706,dark,'wood'],[1,.736,brass,'gold'],
    [.99,.775,velvet,'fabric'],[.78,.803,wine,'fabric'],[0,.807,wine,'fabric']],
    (u,v,h)=>[x+.067*u,h,z-.043+.338*v]);
}
function seating(k){
  const {pipe,shadow,collide}=k;
  for(const s of [-1,1]){
    for(const z of [16.71,19.36,22.01]){
      const x=s*5.571;
      collide(x-1.726,x+1.726,0,1.18,z-.444,z+.407,false,velvet);
      shadow(x,.005,z,2.721,.91,.73);
      for(let i=0;i<4;i++)chair(k,x+(i-1.5)*.844,0,z,1,false);
      for(let i=-2;i<=2;i++)armrest(k,x+i*.829,z);
    }
    // Booths are set back from the aisle to leave both decks continuous.
    for(const [x,y,centres] of [[s*12.021,0,[18.64,22.38]],[s*18.283,4.5,[18.44,22.07,25.68]]]){
      for(const z of centres){
        for(const t of [-1,1])chair(k,x,y+.006,z+t*.863,-t,true);
        for(const [a,b,r,c,m] of [[0,.082,.24,brass,'gold'],[.06,.68,.073,dark,'wood'],
          [.672,.726,.481,brass,'gold'],[.726,.776,.471,ivory,'stone'],
          [.776,.867,.084,brass,'gold'],[.84,1.05,.062,opal,'glow']])
          pipe([x,y+a,z],[x,y+b,z],r,c,m,12);
        grid(k,12,1,(u,v)=>[x+(.137-.068*v)*cos(tau*u),y+.919+.131*v,
          z+(.137-.068*v)*sin(tau*u)],0xf3c585,'porcelain');
        shadow(x,y+.014,z,1.11,1.81,.64);
        collide(x-.694,x+.694,y,y+1.18,z-1.304,z+1.304,false,velvet);
      }
    }
    k.light(18.88*s,7.283,21.69,0xffc889,8.9,3.27);
    k.light(15.06*s,2.991,26.733,0xffce95,8.2,2.67);
    k.light(5.26*s,4.62,26.01,0xffcf99,8.48,3.53);
  }
}
