import * as THREE from 'three';

// Chart room. The west flight climbs north, then the reading gallery wraps
// around the two-storey globe to the starboard door and the aft theatre.
const west=-21.84,east=-12.17,north=-11.64,south=12;
const high=4.5,soffit=7.49,edge=-14.56,top=-8.35,aft=8.45;
const bronze=0xaf7d3d,gilt=0xe7bb72,oak=0x9e623b,walnut=0x623219,ink=0x231a18;
const jade=0x10453b,velvet=0x195643,paper=0xf1d6a6,flame=0xffcf86;
const TAU=2*Math.PI,cos=Math.cos,sin=Math.sin;
const globeX=-17.08,globeY=2.26,globeZ=0;

// An eased section for upholstery, and the identical routing tool
// turned over for recessed panels on the walls and under the mezzanine.
function profile(k,x,y,z,w,d,corner,steps,c,f,wall=false,cap=true){
  const p=[],idx=[];
  for(const [h,inset] of steps){
    const a=w/2-inset,b=d/2-inset,r=Math.min(corner,a*.8,b*.8);
    for(const [u,v] of [[a-r,b],[a,b-r],[a,r-b],[a-r,-b],[r-a,-b],[-a,r-b],[-a,b-r],[r-a,b]]){
      if(wall)p.push(x-h,y+u,z+v);
      else p.push(x+u,y+h,z+v);
    }
  }
  const end=8*(steps.length-1);
  for(let i=0;i<end;i++){
    const j=i%8===7?i-7:i+1;
    idx.push(i,j,i+8,j,j+8,i+8);
  }
  if(cap)for(let j=1;j<7;j++)idx.push(end,end+j,end+j+1);
  if(steps[1][0]<steps[0][0])idx.reverse();
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setIndex(idx);g.computeVertexNormals();k.add(g,c,f);
}

function joinery(k){
  // The landing shadow falls into a series of clipped walnut coffers.
  // Keep their centre panels high, with a small brass fillet on the lip.
  const coffer=(x,z,w,d)=>{
    profile(k,x,4.19,z,w,d,.134,[[-.003,0],[-.072,.049],[-.081,.095]],oak,'wood',false,false);
    profile(k,x,4.19,z,w,d,.134,[[-.081,.095],[-.086,.11],[-.043,.146]],bronze,'gold',false,false);
    profile(k,x,4.19,z,w,d,.134,[[-.043,.146],[-.044,.151]],0x365448,'fabric');
  };
  for(let j=0;j<8;j++)coffer(-13.36,top+(j+.5)*2.1,2.21,2.024);
  for(let j=0;j<4;j++){
    const x=west+(j+.5)*(east-west)/4;
    coffer(x,(top+north)/2,2.29,3.08);
    coffer(x,(aft+south)/2,2.29,3.35);
  }
  // Veneered dados and recessed pilaster fields under the sconces. They
  // terminate against the jamb, not across the two open archways.
  for(const s of [-1,1])for(const base of [0,high]){
    const h=base?2.59:3.85;
    const panel=(z,cy,height,width)=>{
      profile(k,east,cy,z,height,width,.091,[[.002,0],[.033,.027],[.049,.064]],oak,'wood',true,false);
      profile(k,east,cy,z,height,width,.091,[[.049,.064],[.05,.08],[.019,.096]],bronze,'gold',true,false);
      profile(k,east,cy,z,height,width,.091,[[.019,.096],[.02,.099]],walnut,'wood',true);
    };
    for(let j=0;j<5;j++){
      const z=s*(2.575+j*1.945);
      panel(z,base+.514,.655,1.839);
      panel(z,base+.98+(h-.98)/2,h-.98,1.839);
    }
    for(const [offset,r,c] of [[.146,.054,walnut],[.915,.036,oak],[.966,.012,gilt]]){
      k.pipe([east-.065,base+offset,s*1.54],[east-.065,base+offset,s*11.2],r,c,c===gilt?'gold':'wood');
    }
  }
}

function shape(k){
  function slab(x0,x1,z0,z1,lo,hi,c,finish='wood',walkable=false){
    k.box((x0+x1)/2,(lo+hi)/2,(z0+z1)/2,x1-x0,hi-lo,z1-z0,c,false,finish);
    k.collide(x0,x1,lo,hi,z0,z1,walkable,c);
  }
  function turn(x,y,z,profile,c=gilt,finish='gold',n=20){
    const path=profile.map(([r,h])=>new THREE.Vector2(r,h));
    k.add(new THREE.LatheGeometry(path,n).translate(x,y,z),c,finish);
  }
  function ring(x,y,z,r,w,c=gilt){
    k.add(new THREE.RingGeometry(r-w,r,64).rotateX(-Math.PI/2).translate(x,y,z),c,'gold');
  }
  return {slab,turn,ring};
}

function shell(k,{slab}){
  slab(-22,west,-11.8,south,0,soffit,walnut);
  slab(west,east,-11.8,north,0,soffit,walnut);
  slab(-22,east,-11.8,south,soffit,soffit+.18,jade,'fabric');
  slab(-22,east,-11.8,south,-.19,0,oak,'wood',true);
  for(const [a,b] of [[-22,-18.5],[-15.5,-12]])slab(a,b,12,12.17,0,soffit,walnut);
  for(const [lo,hi] of [[3.45,high],[7.27,soffit]])slab(-18.5,-15.5,12,12.17,lo,hi,walnut);
  for(const [x0,x1,z0,z1] of [[west,east,north,top],[edge,east,top,aft],[west,east,aft,south]]){
    slab(x0,x1,z0,z1,4.19,high,oak,'wood',true);
    k.box((x0+x1)/2,4.179,(z0+z1)/2,x1-x0,.022,z1-z0,walnut,false,'wood');
  }
  // A woven border of small stepped lozenges follows the long runner.
  for(const y of [0,high]){
    const rug=(x,z,w,d)=>{
      k.box(x,y+.003,z,w,.006,d,jade,false,'rug');
      for(const s of [-1,1]){
        if(w<d){
          const seam=x+s*(w/2-.103);
          k.box(seam,y+.007,z,.143,.002,d,0x362f2b,false,'rug');
          for(const sign of [-1,1])k.box(seam+sign*.072,y+.009,z,.009,.002,d,0xc4a572,false,'rug');
          for(const [r,c,dy] of [[.057,0xb59156,.009],[.038,velvet,.01]]){
            const p=[];
            for(let i=0;i<48;i++){
              const zz=z+d*((i+.5)/48-.5);
              for(const [u,v] of [[0,3],[1,0],[-1,0],[-1,0],[1,0],[0,-3]])p.push(seam+r*u,y+dy,zz+r*v);
            }
            const g=new THREE.BufferGeometry();
            g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
            k.add(g,c,'rug');
          }
        }else k.box(x,y+.007,z+s*(d/2-.056),w,.002,.012,0xc4a572,false,'rug');
      }
    };
    rug(-13.35,0,1.5,19.36);
    rug(-16.12,10.48,7.05,1.6);
    rug(-17,11.64,1.51,.72);
    rug(-16.12,-10.48,7.05,1.6);
    for(const s of [-1,1]){
      const x=-17+s*1.54,z=s*1.456;
      const h=y===0?3.45:2.77;
      for(const [w,d,c,f] of [[.18,.18,oak,'wood'],[.094,.205,gilt,'gold']]){
        k.box(x,y+h*.5,12-d/2,w,h,d,c,false,f);
        k.box(east-d/2,y+h*.5,z,d,h,w,c,false,f);
      }
      if(s>0){
        k.box(-17,y+h+.02,11.902,3.28,.127,.2,oak,false,'wood');
        k.box(east-.1,y+h+.02,0,.199,.127,3.1,oak,false,'wood');
        k.box(-17,y+h+.022,11.79,3.24,.043,.032,bronze,false,'gold');
        k.box(east-.211,y+h+.022,0,.03,.043,3.05,bronze,false,'gold');
      }
    }
  }
  // Coffered ceiling with alternating warm plaster and bottle-green inset.
  for(let i=0;i<8;i++){
    const z=-10.32+2.97*i;
    for(let j=0;j<3;j++){
      const x=-20.23+3.21*j;
      k.box(x,7.481,z,2.98,.016,2.73,paper,false,'porcelain');
      k.box(x,7.452,z,2.74,.046,2.49,jade,false,'fabric');
      k.box(x,7.419,z,2.68,.029,2.43,bronze,false,'gold');
      k.box(x,7.394,z,2.624,.026,2.378,0x204f42,false,'fabric');
    }
    k.box(-17.005,7.381,z+1.39,9.67,.181,.163,walnut,false,'wood');
  }
  for(let j=0;j<4;j++)k.box(-21.79+j*3.18,7.352,.18,.136,.237,23.64,oak,false,'wood');
}

// Recessed leather bindings. Small groups share a stamp, but individual
// books have varying widths, foil rules, endpapers and shelf shadows.
function shelves(k,{slab}){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=1024;
  const c=canvas.getContext('2d');
  const palette=['#693426','#87542c','#3a5155','#902d24','#2b5041','#b3894e','#793f27','#313e5b','#4e2c29','#805136','#305342'];
  for(let i=0;i<64;i++){
    const x=i%16*64,y=Math.floor(i/16)*256;
    c.save();c.translate(x,y);
    c.fillStyle='#1e130e';c.fillRect(0,0,64,256);
    c.fillStyle=palette[(i*5+Math.floor(i/3))%palette.length];c.fillRect(2,4,60,251);
    for(let j=0;j<8;j++){
      c.fillStyle='rgba(0,0,0,'+(.32-j*.038)+')';
      c.fillRect(j+1,4,1,250);c.fillRect(62-j,4,1,250);
      c.fillRect(2,4+j*2,60,2);c.fillRect(2,253-j*3,60,3);
    }
    const gloss=c.createLinearGradient(0,0,64,0);
    for(const [t,rgba] of [[0,'#100907a8'],[.17,'#10090722'],[.47,'#ffd39432'],[.73,'#fdd39808'],[1,'#1009079b']])
      gloss.addColorStop(t,rgba);
    c.fillStyle=gloss;c.fillRect(1,4,62,251);
    // Foil-stamped rosettes with raised bands, no lettering.
    c.strokeStyle='#dcb77c';c.lineWidth=1.6;
    for(const b of i%3?[23,62,192,224]:[26,88,165,212]){
      c.fillStyle='#2b110f91';c.fillRect(4,b,56,8);
      c.fillStyle='#dbab67';c.fillRect(6,b,52,2);
      c.fillStyle='#fdd995';c.fillRect(8,b+5,48,1);
    }
    c.translate(32,129);
    c.beginPath();
    for(let j=0;j<16;j++){
      const a=TAU*j/16,r=j%2?.39:1;
      c.lineTo(cos(a)*r*17,sin(a)*r*(25+i%4*3));
    }
    c.closePath();c.stroke();
    if(i%2)c.strokeRect(-20,-48,40,96);
    c.restore();
  }
  const xyz=[],uv=[];
  function row(x,z,w,dir,height,n,seed){
    const alongWest=x===null;
    const slot=(w-.15)/n;
    for(let i=0;i<n;i++){
      const id=(seed*17+Math.floor(i/4)*7+i%4)%64;
      const h=.278+.076*(.5+.5*sin((seed+i)*1.82));
      const d=.015+.03*(.5+.5*cos(i*1.33+seed));
      const offset=-w*.5+.075+i*slot;
      const spine=(j,t)=>j&&j<n?slot*(.138*sin(j*.79+seed)+t*.136*cos(seed+j*.57)):0;
      for(const [s,t] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]]){
        const along=(offset+s*slot+spine(i+s,t))*dir;
        if(alongWest)xyz.push(west+.387+d,height+h*t,z-along);
        else xyz.push(x+along,height+h*t,z+d*dir);
        uv.push((id%16*64+1+s*62)/1024,1-(Math.floor(id/16)*256+1+(1-t)*254)/1024);
      }
    }
  }
  function bay(x,z,w,dir,base,rows,seed){
    const low=base+.412,depth=.45;
    const furniture=(u,y,p,span,h,d,col=oak,f='wood')=>{
      if(x===null)k.box(west+p,y,z-u,d,h,span,col,false,f);
      else k.box(x+u*dir,y,z+(p-.387)*dir,span,h,d,col,false,f);
    };
    furniture(0,low*.5+base*.5,.243,w,.412,.48,walnut);
    furniture(0,low+rows*.407/2,.09,w,rows*.407,.18,ink);
    for(const u of [-1,1]){
      furniture(u*(w/2-.041),low+rows*.407/2,.251,.082,.407*rows,.48);
      furniture(u*(w/2-.041),low+rows*.407/2,.496,.017,.407*rows,.014,bronze,'gold');
      furniture(u*w/4,base+.215,.491,w*.5-.114,.241,.047,oak);
      furniture(u*w/4,base+.231,.525,.115,.026,.037,gilt,'gold');
    }
    for(let i=0;i<=rows;i++){
      const y=low+i*.407;
      furniture(0,y,.29,w,.048,depth);
      if(i<rows)row(x,z,w,dir,y+.025,Math.floor(w/.098),seed*11+i);
    }
    furniture(0,low+rows*.407+.066,.29,w,.092,.54,walnut);
    furniture(0,low+rows*.407+.102,.565,w,.019,.018,gilt,'gold');
    furniture(0,low+rows*.407-.035,.422,w-.21,.018,.028,gilt,'gold');
  }
  // One continuous book wall behind the stair, with pilasters proud of
  // the shelves. At the landings the second rank restarts at floor height.
  for(let i=0;i<8;i++){
    const z=-10.141+2.944*i;
    for(const [base,n] of [[0,8],[4.5,5]])bay(null,z,2.93,1,base,n,i);
    k.box(west+.265,4.225,z,.524,.386,2.944,jade,false,'fabric');
    k.box(west+.533,4.225,z,.024,.047,2.944,bronze,false,'gold');
  }
  k.collide(west,west+.537,0,7.38,north,south,false,oak);
  for(const [base,n] of [[0,8],[4.5,5]]){
    for(let i=0;i<3;i++)bay(-19.785+i*3.028,north+.387,3.017,1,base,n,11+i);
    for(const s of [-1,1])bay(-17+s*3.023,11.613,2.799,-1,base,n,s+21);
  }
  k.collide(west,east,0,7.38,north,north+.537,false,oak);
  for(const [x0,x1] of [[west,-18.62],[-15.38,east]])k.collide(x0,x1,0,7.38,11.463,12,false,oak);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,color:0xb69774}));
  mesh.name='xuanhai-leather-bindings';mesh.userData.decorative=true;k.group.add(mesh);
}

function stairs(k,{slab,turn}){
  function rail(a,b,level=false){
    const point=(t,h)=>a.map((v,i)=>v+(b[i]-v)*t+(i===1?h:0));
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.36);
    for(const [height,r,c,f] of [[1.03,.061,oak,'wood'],[.945,.023,gilt,'gold'],[.102,.031,bronze,'gold']])
      k.pipe(point(0,height),point(1,height),r,c,f);
    for(let i=0;i<=n;i++){
      const post=i%5===0;
      k.pipe(point(i/n,.071),point(i/n,1.012),post?.047:.019,post?walnut:bronze,post?'wood':'gold',5);
      if(post){
        const [x,y,z]=point(i/n,0);
        turn(x,y,z,[[.047,.706],[.068,.743],[.052,.816],[.069,.869],[.049,.917]],bronze,'gold',7);
      }
    }
    if(level)k.collide(Math.min(a[0],b[0])-.05,Math.max(a[0],b[0])+.05,high,high+1.07,
      Math.min(a[2],b[2])-.05,Math.max(a[2],b[2])+.05,false,gilt);
  }
  const x=-20.35,z=.29,count=27,depth=(z-top)/count;
  for(let i=0;i<count;i++){
    const end=z-i*depth,y=high*(i+1)/count,mid=end-depth*.5;
    slab(-21.29,-19.41,end-depth,end,0,y,walnut,'wood',true);
    k.box(x,y-.04,mid,1.88,.08,depth+.035,oak,false,'wood');
    k.box(x,y-.011,end+.011,1.87,.022,.014,bronze,false,'gold');
    k.box(x,y+.002,mid,1.421,.004,depth+.006,jade,false,'rug');
    k.box(x,y-.06,end+.022,1.416,.125,.006,jade,false,'rug');
    for(const s of [-1,1])k.box(x+s*.65,y+.005,mid,.018,.002,depth,paper,false,'rug');
  }
  const railX=-19.451;
  rail([railX,0,z],[railX,high,top]);
  for(let i=0;i<count;i+=3)k.collide(railX-.061,railX+.061,i*high/count,(i+3)*high/count+1.04,z-depth*(i+3),z-depth*i,false,gilt);
  k.pipe([-21.218,.92,z],[-21.218,high+.92,top],.052,gilt,'gold');
  // Fix the rising rail back to the shelf uprights and trace the stringer.
  for(let i=0;i<=3;i++){
    const t=.028+.313*i,h=.92+t*high,p=z+(top-z)*t;
    k.pipe([west+.17,h,p],[-21.218,h,p],.023,bronze,'gold',6);
  }
  for(const [h,r,c,f] of [[-.14,.048,oak,'wood'],[-.21,.014,bronze,'gold']])
    k.pipe([-19.404,high*.075+h,z+(top-z)*.075],[-19.404,high+h,top],r,c,f);
  rail([railX,high,top],[edge,high,top],true);
  rail([edge,high,top],[edge,high,aft],true);
  rail([edge,high,aft],[west+.54,high,aft],true);
  for(const [a,b] of [[railX,edge],[west+.53,edge]]){
    const p=a===railX?top:aft;
    k.box((a+b)/2,4.344,p,b-a,.271,.088,jade,false,'fabric');
    for(const y of [4.212,4.476])k.box((a+b)/2,y,p,b-a,.027,.101,gilt,false,'gold');
  }
  k.box(edge,4.341,.05,.105,.272,aft-top,jade,false,'fabric');
  for(const y of [4.212,4.476])k.box(edge, y,.05,.123,.026,aft-top,gilt,false,'gold');
}

// Original hand-plotted coastlines on a muted copperplate projection. The
// globe is a separate textured sphere so no bitmap is needed in the bundle.
function atlas(){
  const canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=768;
  const c=canvas.getContext('2d');
  c.fillStyle='#164949';c.fillRect(0,0,1536,768);
  const path=points=>{c.beginPath();for(const [i,[x,y]] of points.entries()){
    const u=(x+180)*1536/360,v=(90-y)*768/180;
    if(i===0)c.moveTo(u,v);else c.lineTo(u,v);
  }};
  const land=[
    [[-168,66],[-158,71],[-135,69],[-121,73],[-103,72],[-83,74],[-87,60],[-80,54],[-74,63],[-56,52],[-61,46],[-74,41],[-81,32],[-80,25],[-85,30],[-96,28],[-98,21],[-92,18],[-87,21],[-88,16],[-78,8],[-82,7],[-95,16],[-108,22],[-115,31],[-124,38],[-124,50],[-137,58],[-150,62]],
    [[-76,8],[-69,12],[-58,8],[-49,1],[-35,-6],[-39,-17],[-49,-29],[-57,-36],[-63,-40],[-66,-52],[-69,-55],[-75,-48],[-71,-32],[-70,-18],[-78,-9],[-81,-5]],
    [[-12,35],[10,38],[20,32],[31,31],[43,12],[51,11],[43,-2],[39,-8],[37,-17],[31,-29],[22,-35],[17,-34],[12,-17],[9,-5],[8,5],[-5,4],[-17,14],[-16,23]],
    [[-9,37],[-9,44],[-2,47],[-6,49],[5,52],[10,56],[6,60],[15,68],[27,71],[38,66],[58,69],[68,72],[79,73],[101,78],[119,72],[130,71],[143,73],[166,69],[180,65],[173,62],[159,60],[157,52],[140,55],[140,45],[127,40],[119,27],[109,21],[106,10],[101,13],[103,2],[96,15],[88,23],[80,8],[72,19],[67,25],[56,26],[50,29],[56,20],[44,13],[34,29],[35,36],[23,39],[17,45],[15,38],[9,45],[6,43],[-1,42]],
    [[113,-23],[120,-17],[132,-12],[140,-17],[143,-11],[153,-27],[148,-37],[136,-34],[130,-31],[117,-35]],
    [[-52,60],[-62,68],[-67,77],[-50,83],[-22,83],[-15,70]],[[49,-12],[50,-21],[45,-25],[44,-19]],
    [[-6,50],[-4,56],[-6,58],[-1,57],[1,51]],[[131,32],[138,37],[142,43],[141,36]],
    [[95,5],[100,3],[106,-5],[103,-6]],[[108,1],[116,7],[118,1],[115,-4],[109,-3]],
    [[132,-2],[140,-2],[151,-7],[145,-9]],[[167,-46],[174,-37],[177,-39],[169,-47]]
  ];
  for(const coast of land){
    const rough=[];
    for(let j=0;j<coast.length;j++){
      const [x,y]=coast[j],[a,b]=coast[(j+1)%coast.length];
      const n=Math.ceil(Math.hypot(a-x,b-y)*2);
      for(let i=0;i<n;i++)rough.push([x+(a-x)*i/n+.46*sin(14*i+j),y+(b-y)*i/n+.44*cos(i*7-j)]);
    }
    path(rough);c.closePath();c.lineWidth=7;c.strokeStyle='#366464';c.stroke();
    c.fillStyle='#bb884f';c.fill();c.lineWidth=2;c.strokeStyle='#ffe4a3';c.stroke();
  }
  c.lineWidth=.8;c.strokeStyle='rgba(255,233,175,.36)';
  for(let i=-180;i<180;i+=10){path([[i,-90],[i,90]]);c.stroke();}
  for(let i=-80;i<90;i+=10){path([[-180,i],[180,i]]);c.stroke();}
  for(const i of [-23,0,23]){path([[-180,i],[180,i]]);c.lineWidth=1.9;c.stroke();}
  // Engraved trade routes and compass roses in the open water.
  c.strokeStyle='#f7d798';c.lineWidth=1.3;c.setLineDash([4,5]);
  for(const ports of [[[-79,29],[-49,36],[-9,38]],[[-40,-23],[-31,-14],[-8,2],[7,5]],[[18,-35],[41,-39],[88,-29],[105,-5]]]){
    path(ports);c.stroke();
  }
  c.setLineDash([]);
  for(const [x,y] of [[-36,16],[78,-14],[-136,-7]]){
    c.save();c.translate((x+180)*1536/360,(90-y)*768/180);
    c.beginPath();c.arc(0,0,19,0,TAU);c.stroke();
    for(let j=0;j<8;j++){
      c.rotate(TAU/8);c.beginPath();c.moveTo(0,0);c.lineTo(0,j%2?21:30);c.lineTo(5,7);c.closePath();
      c.fillStyle='#e1c487';c.fill();c.stroke();
    }
    c.restore();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

function globe(k,{turn,ring}){
  const x=globeX,z=globeZ,y=globeY;
  turn(x,0,z,[[0,.002],[1.31,.002],[1.31,.096],[1.25,.14],[1.2,.148],[1.19,.34],[1.25,.39],[0,.396]],walnut,'wood',36);
  turn(x,0,z,[[1.31,.067],[1.315,.091],[1.248,.147],[1.195,.161]],bronze,'gold',36);
  turn(x,0,z,[[1.222,.37],[1.26,.387],[1.26,.424],[1.24,.452],[0,.452]],jade,'stone',36);
  ring(x,.456,z,1.202,.031);
  turn(x,.45,z,[[.61,0],[.62,.061],[.43,.103],[.18,.27],[.16,.443],[.29,.475],[.29,.516],[.063,.56]],gilt);
  for(const [r,w] of [[1.536,.011],[1.613,.051],[1.696,.008],[1.973,.027]])ring(x,.01,z,r,w,bronze);
  for(const [angle,tilt] of [[0,.029],[1.22,.021]]){
    const ring=new THREE.TorusGeometry(1.29,tilt,6,52).rotateX(angle).rotateY(.46).rotateZ(.32);
    k.add(ring.translate(x,y,z),gilt,'gold');
  }
  // A broad equatorial band with indexed degree marks.
  turn(x,y,z,[[1.316,-.057],[1.371,-.042],[1.371,.035],[1.303,.046]],bronze,'gold',48);
  for(let i=0;i<48;i++){
    const a=i*TAU/48;
    k.box(x+1.336*cos(a),y+.046,z+1.336*sin(a),i%4?.016:.04,.012,i%4?.016:.04,paper);
  }
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1.212,48,24),new THREE.ShaderMaterial({
    uniforms:{chart:{value:atlas()}},
    vertexShader:`
      varying vec3 N,V;
      varying vec2 st;
      void main(){
        st=uv;
        N=mat3(modelMatrix)*normal;
        vec4 world=modelMatrix*vec4(position,1.);
        V=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform sampler2D chart;
      varying vec3 N,V;
      varying vec2 st;
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        vec3 l=normalize(vec3(.55,.84,.42));
        float beam=max(dot(n,l),0.);
        vec3 light=vec3(.49,.46,.408)+vec3(1.55,1.18,.78)*beam+
          vec3(.31,.45,.52)*max(0.,-n.z);
        vec3 color=texture2D(chart,st).rgb*light;
        color+=vec3(.117,.073,.027)*pow(max(dot(n,normalize(v+l)),0.),31.);
        color+=vec3(.081,.106,.11)*pow(1.-clamp(dot(v,n),0.,1.),4.);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mesh.name='xuanhai-chart-globe';mesh.userData.decorative=true;
  mesh.position.set(x,y,z);mesh.rotation.set(0,.42,.32,'ZYX');k.group.add(mesh);
  k.shadow(x,.01,z,1.92,1.92,.87);
  k.collide(x-1.3,x+1.3,0,3.54,z-1.3,z+1.3,false,bronze);
}

function reading(k,{turn}){
  // Deep green leather reading benches and brass task lights.
  for(const [x,y,z,s] of [[-17.4,0,-8.81,1],[-19.41,0,8.76,-1],[-19.74,high,10.96,-1]]){
    const width=y?2.02:3.15;
    k.collide(x-width/2,x+width/2,y,y+.53,z-.448,z+.448,true,velvet);
    profile(k,x,y,z,width,.896,.071,[[.005,.053],[.083,.053],[.125,.015],[.304,.015]],walnut,'wood');
    profile(k,x,y,z,width,.896,.076,[[.286,.01],[.305,0],[.321,.012]],bronze,'gold');
    const seats=y?2:3,pad=(width-.388)/seats;
    for(let j=0;j<seats;j++)profile(k,x+pad*(j-(seats-1)/2),y,z+s*.084,pad-.009,.71,.064,
      [[.307,.047],[.347,.012],[.441,0],[.492,.023],[.53,.088]],velvet,'fabric');
    const back=z-s*.384;
    k.collide(x-width/2,x+width/2,y+.53,y+1.114,back-.081,back+.081,false,jade);
    profile(k,x,y,back,width,.162,.044,[[.3,.012],[1.06,0],[1.114,.036]],jade,'fabric');
    for(const side of [-1,1]){
      const arm=x+side*(width/2-.092);
      profile(k,arm,y,z,.184,.894,.042,[[.315,.005],[.661,.003],[.728,.006],[.769,.031],[.784,.061]],velvet,'fabric');
      k.pipe([arm,y+.725,z-.34],[arm,y+.725,z+.398],.068,walnut,'wood',10);
    }
    for(let j=0;j<10;j++){
      const u=(j-4.5)*(width-.32)/10;
      profile(k,x+u,y,back+s*.067,(width-.38)/10,.226,.056,
        [[.488,.018],[.622,0],[1.014,.01],[1.074,.029],[1.108,.069]],velvet,'fabric');
      k.pipe([x+u,y+.808,back+s*.161],[x+u,y+.808,back+s*.186],.016,bronze,'gold',7);
    }
    const desk=z+s*(y?1.02:1.534);
    k.collide(x-width*.375,x+width*.375,y,y+.777,desk-.298,desk+.298,true,walnut);
    // Twin pedestals and recessed modesty screen, with a bevelled writing pad.
    for(const side of [-1,1]){
      const leg=x+side*(width*.375-.221);
      profile(k,leg,y,desk,.435,.58,.062,[[0,.01],[.082,0],[.129,.035],[.647,.035],[.75,.005]],walnut,'wood');
      profile(k,leg,y,desk,.427,.58,.055,[[.094,.001],[.117,.023]],bronze,'gold');
      for(let j=0;j<3;j++){
        k.box(leg,y+.229+.154*j,desk-s*.254,.304,.141,.033,oak,false,'wood');
        k.pipe([leg-.038,y+.236+.154*j,desk-s*.283],[leg+.038,y+.236+.154*j,desk-s*.283],.014,gilt,'gold',6);
      }
    }
    k.box(x,y+.467,desk+s*.154,width*.75-.51,.536,.046,walnut,false,'wood');
    profile(k,x,y,desk,width*.77,.624,.051,[[.719,.029],[.746,0],[.786,0],[.814,.019]],oak,'wood');
    profile(k,x,y,desk,width*.699,.511,.04,[[.815,0],[.822,.002]],bronze,'gold');
    profile(k,x,y,desk,width*.687,.472,.03,[[.821,0],[.824,.001]],jade,'fabric');
    k.shadow(x,y+.01,z,width*.84,.92,.67);
    k.shadow(x,y+.01,desk,width*.65,.58,.68);
    const u=x-.33;
    turn(u,y+.825,desk,[[.151,0],[.144,.025],[.062,.045],[.017,.085],[.014,.391],[.066,.427]],bronze,'gold',10);
    k.pipe([u-.225,y+1.273,desk],[u+.225,y+1.273,desk],.089,0x0e6d45,'porcelain',16);
    k.pipe([u-.198,y+1.191,desk],[u+.198,y+1.191,desk],.029,flame,'glow',10);
    for(const sign of [-1,1])
      k.pipe([u+.21*sign,y+1.273,desk],[u+.228*sign,y+1.273,desk],.092,bronze,'gold',16);
    for(let j=0;j<3;j++){
      const xx=x+.331+.022*j;
      k.box(xx,y+.846+.059*j,desk,.363,.048,.284,paper,false,'fabric');
      k.box(xx,y+.872+.059*j,desk,.374,.009,.289,j%2?walnut:jade,false,'fabric');
    }
    k.light(u,y+1.168,desk,0xffd691,2.27,1.46);
  }
}

function lights(k,{turn}){
  for(const z of [-6.2,.1,6.2]){
    const x=globeX,y=z===.1?5.57:5.08;
    k.pipe([x,y+.38,z],[x,7.41,z],.036,bronze,'gold');
    turn(x,y,z,[[.024,-.137],[.068,-.057],[.48,.021],[.648,.154],[.675,.313],[.612,.367],[.059,.51]],flame,'glow');
    turn(x,y,z,[[.64,.118],[.694,.145],[.701,.179],[.692,.203]],gilt);
    turn(x,y,z,[[.66,.295],[.708,.322],[.709,.366],[.616,.385],[.041,.56]],bronze);
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      k.pipe([x,y-.079,z],[x+.656*cos(a),y+.135,z+.656*sin(a)],.016,bronze,'gold',5);
    }
    k.light(x,y-.25,z,0xffda9e,6.1,2.86);
  }
  for(const s of [-1,1]){
    for(const y of [2.11,6.14]){
      const x=-12.41,z=s*3.66;
      profile(k,east,y,z,.948,.417,.113,[[.002,0],[.076,.024],[.102,.068]],bronze,'gold',true);
      k.pipe([east-.092,y,z],[x-.113,y,z],.063,walnut,'wood',10);
      turn(x-.071,y,z,[[.069,-.307],[.123,-.244],[.137,-.051],[.125,.226],[.082,.284]],flame,'glow',14);
      for(const dir of [-1,1]){
        const cap=[[.135,.211],[.144,.236],[.14,.266],[.057,.333],[.046,.372],[0,.391]];
        turn(x-.071,y,z,dir>0?cap:cap.reverse().map(([r,h])=>[r,-h]),gilt,'gold',14);
      }
      for(let j=-1;j<=1;j++){
        const a=j*1.05;
        k.pipe([x-.071-.134*cos(a),y-.246,z+.134*sin(a)],[x-.071-.134*cos(a),y+.246,z+.134*sin(a)],.009,bronze,'gold',5);
      }
      k.light(x-.41,y,z,0xffc47a,4.54,1.63);
    }
  }
}

export function buildLibrary(k){
  const parts=shape(k);
  shell(k,parts);joinery(k);shelves(k,parts);stairs(k,parts);
  globe(k,parts);reading(k,parts);lights(k,parts);
}
