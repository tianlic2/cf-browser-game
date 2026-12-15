import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Xuanhai | Horizon Suite. All dimensions are metres relative to the atrium.
// Keep the salon and bedroom in one continuous space, with a second passage
// behind the library. The ship's real ocean remains above this deck.
const PI=Math.PI, TAU=PI*2;
const brass=0xe6b35e, bronze=0x926035, walnut=0x77432a, rosewood=0x472619;
const ivory=0xf8e6c9, champagne=0xd3b17e, teal=0x165964, navy=0x112b39, lamp=0xffca86;

function panel(cols,rows,sample) {
  const g=new THREE.PlaneGeometry(1,1,cols,rows);
  const p=g.attributes.position;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)
    p.setXYZ(j*(cols+1)+i,...sample(i/cols,j/rows));
  g.computeVertexNormals();
  return g;
}

function detail(k,name,geometry,material,x,y,z) {
  const m=new THREE.Mesh(geometry,material);
  m.name='xuanhai-suite-'+name;
  m.position.set(x,y,z);
  m.userData.decorative=true;
  k.group.add(m);
  return m;
}

const noise=`
  float hash21(vec2 p) {
    vec3 s=fract(p.xyx*vec3(.1031,.11369,.13787));
    s+=dot(s,s.yzx+19.19);
    return fract((s.x+s.y)*s.z);
  }
  float wave(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
               mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),f.x),f.y);
  }
`;

// A panoramic screen behind the actual three-dimensional veranda rail. The
// vanishing point is derived from the viewing ray so the horizon stays level
// as the player walks up to the glazing, turns or crouches.
function horizon(k,clock) {
  const material=new THREE.ShaderMaterial({
    uniforms:{clock},
    vertexShader:`
      varying vec3 ray;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        ray=p.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec3 ray;
      uniform float clock;
      ${noise}
      float bank(vec2 p){
        float n=.55*wave(p);
        n+=.28*wave(p*2.12+5.);
        n+=.14*wave(p*4.65-13.);
        n+=.07*wave(p*9.8);
        return n;
      }
      void main(){
        vec3 r=normalize(ray);
        float az=atan(r.z,r.x), h=r.y+.008;
        vec2 sun=vec2(.22,.087);
        float d=distance(vec2(az,h),sun);
        float g=exp(-abs(az-sun.x)*2.2);
        vec3 sunset=mix(vec3(.72,.49,.35),vec3(1.94,.78,.21),g);
        vec3 color=mix(sunset,vec3(.053,.176,.46),smoothstep(.014,.235,h));
        if(h>=0.) {
          vec2 p=vec2(az*4.88-clock*.008,2.53*log(.058+h));
          float n=bank(p);
          float edge=clamp((n-bank(p+vec2(.025,-.105)))*8.,0.,1.);
          vec3 cloud=mix(vec3(.059,.074,.157),vec3(1.29,.68,.273),.075+.73*edge+.13*g);
          float vapour=smoothstep(.432,.648,n)*smoothstep(.014,.082,h);
          color=mix(color,cloud,vapour*.86);
          color+=vec3(1.,.49,.113)*(.028/(d+.017)+1.5*exp(-16.*d));
          color+=vec3(.31,.132,.05)*exp(-abs(h-.025)*29.);
          color+=vec3(6.,4.,2.5)*(1.-smoothstep(.016,.018,d));
        } else {
          vec2 p=r.xz/max(-h,.001);
          float aa=1.-smoothstep(.001,.053,-h);
          vec2 q=vec2(p.y*1.83,p.x*8.6);
          float n=wave(q+vec2(-.33,.53)*clock);
          n+=.56*wave(q*2.11+vec2(.67,-.71)*clock);
          n+=.24*wave(q*5.55+clock*.92);
          vec3 water=mix(vec3(.018,.049,.074),vec3(.165,.269,.433),smoothstep(.54,1.41,n));
          water+=sunset*(.035+.141*g*g)*smoothstep(.46,1.28,n);
          color=mix(water,vec3(.152,.143,.184)+sunset*.194,aa);
          float glitter=exp(-abs(az-sun.x+(n-.95)*.11)/(0.039-h*.26));
          float fleck=mix(smoothstep(.88,1.23,n),.42,aa);
          color+=vec3(4.9,1.86,.42)*glitter*(.046+fleck)*exp(h*2.63);
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  detail(k,'horizon',new THREE.PlaneGeometry(15.8,4.2),material,22.295,2.12,0).rotation.y=-PI/2;
}

// A single woven fan repeat and eight-point compass border for the two rugs.
// Light through the balcony mullions breaks up the field at the window end.
function carpets(k) {
  const c=document.createElement('canvas'), ctx=c.getContext('2d');
  c.width=1536;c.height=1280;
  ctx.fillStyle='#16273b';ctx.fillRect(0,0,c.width,c.height);
  ctx.save();ctx.beginPath();ctx.rect(59,59,1418,1162);ctx.clip();
  for(let row=0;row<15;row++)for(let col=-1;col<9;col++){
    ctx.save();ctx.translate(67+col*176+(row%2)*88,54+row*88);
    ctx.beginPath();ctx.arc(0,0,120,-3*PI/4,-PI/4);
    ctx.lineTo(0,0);ctx.closePath();ctx.fillStyle=row%2?'#244155':'#233953';ctx.fill();
    for(const radius of [110,115,120]){
      ctx.beginPath();ctx.arc(0,0,radius,-3*PI/4,-PI/4);
      ctx.lineWidth=radius===120?3:1.25;ctx.strokeStyle='#e1bc79';ctx.stroke();
    }
    for(let j=-9;j<=9;j++){
      const a=PI*j/36;
      ctx.beginPath();ctx.moveTo(0,0);
      ctx.lineTo(107*Math.sin(a-.024),-107*Math.cos(a-.024));
      ctx.lineTo(107*Math.sin(a+.024),-107*Math.cos(a+.024));
      ctx.closePath();ctx.fillStyle=j%3===0?'#e6c178':'#99866e';ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  for(const inset of [5,11,49,57]){
    ctx.strokeStyle='#ecc887';ctx.lineWidth=inset===57?5:2;
    ctx.strokeRect(inset,inset,c.width-2*inset,c.height-2*inset);
  }
  for(let side=0;side<4;side++){
    const count=side%2?11:13;
    for(let j=0;j<count;j++){
      const t=(j+.5)/count;
      ctx.save();ctx.translate(side%2===0?c.width*t:side===1?30:c.width-30,
        side%2===1?c.height*t:side===0?30:c.height-30);
      ctx.beginPath();
      for(let m=0;m<16;m++){
        const r=m%2===1?3:m%4===0?13:7;
        ctx.lineTo(Math.cos(m*PI/8)*r,Math.sin(m*PI/8)*r);
      }
      ctx.closePath();ctx.fillStyle='#e8c894';ctx.fill();ctx.restore();
    }
  }
  const tex=new THREE.CanvasTexture(c);
  tex.anisotropy=4;tex.colorSpace=THREE.SRGBColorSpace;
  const material=k.shadeFloor(tex);
  for(const [x,z,w,d] of [[16.25,-2.13,6.45,5.24],[17.03,4.75,6.43,5.08]]){
    k.box(x,.009,z,w,.018,d,navy,false,'fabric');
    detail(k,'fan-silk',new THREE.PlaneGeometry(w,d),material,x,.019,z).rotation.x=-PI/2;
    k.shadow(x,.001,z,w*.64,d*.66,.35);
  }
}

function atelier(k) {
  const add=(g,x,y,z,c,m,rx=0,ry=0,rz=0)=>{
    k.add(g,c,m,new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)).setPosition(x,y,z));
  };
  const round=(x,y,z,rx,ry,rz,c,m,segments=14,angle=0)=>
    add(new THREE.SphereGeometry(1,segments,Math.ceil(segments*.55)).scale(rx,ry,rz),x,y,z,c,m,angle);
  const turn=(x,y,z,profile,c,m='gold',steps=16)=>
    add(new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),steps),x,y,z,c,m);
  const hoop=(x,y,z,radius,tube,c,segments=24)=>
    add(new THREE.TorusGeometry(radius,tube,5,segments),x,y,z,c,'gold',PI/2);

  // Continuous rounded bevels on upholstery and honed stone, with a common
  // tessellation profile for both the long edges and the end caps.
  function pad(x,y,z,w,h,d,r,c,m='fabric',rx=0,ry=0,rz=0) {
    const g=new THREE.BoxGeometry(w,h,d,5,5,5);
    const p=g.attributes.position,n=g.attributes.normal;
    const a=new THREE.Vector3(),b=new THREE.Vector3();
    const axis=(s,t)=>Math.sign(s)*(Math.abs(s)<t*.4?t*.5-r:t*.5);
    for(let i=0;i<p.count;i++) {
      a.fromBufferAttribute(p,i);
      b.set(axis(a.x,w),axis(a.y,h),axis(a.z,d));
      a.set((Math.abs(a.x)>w*.45?1:Math.abs(a.x)>w*.24?.5:0)*Math.sign(a.x),
        (Math.abs(a.y)>h*.45?1:Math.abs(a.y)>h*.24?.5:0)*Math.sign(a.y),
        (Math.abs(a.z)>d*.45?1:Math.abs(a.z)>d*.24?.5:0)*Math.sign(a.z)).normalize();
      b.set(Math.sign(b.x)*(w*.5-r),Math.sign(b.y)*(h*.5-r),Math.sign(b.z)*(d*.5-r)).addScaledVector(a,r);
      p.setXYZ(i,b.x,b.y,b.z);n.setXYZ(i,a.x,a.y,a.z);
    }
    add(g,x,y,z,c,m,rx,ry,rz);
  }

  function cushion(x,y,z,w,h,d,c,tilt,turnY,slant) {
    const soft=(v,e)=>Math.sign(v)*Math.abs(v)**e;
    const cover=panel(26,14,(u,v)=>{
      const a=TAU*u,b=PI*(.5-v),t=Math.cos(b);
      const s=soft(t*Math.cos(a),.47), f=soft(t*Math.sin(a),.64), l=soft(Math.sin(b),.5);
      const crease=Math.sin(s*13+l)*Math.exp(-5*(1-Math.abs(l)))+.5*Math.sin(l*13+s);
      return [w*s*(.49+.035*l*l),h*l*(.49+.06*s*s),d*f*(.52+.036*crease-.022*Math.cos(s*7))];
    });
    add(cover,x,y,z,c,'fabric',tilt,turnY,slant);
    // Follow the actual triangles of the fabric, including the pinched
    // corners. This keeps the braid in contact with the cushion on both axes.
    const side=z<0?1:-1;
    const point=(i,j)=>new THREE.Vector3().fromBufferAttribute(cover.attributes.position,i+27*j);
    const border=[];
    for(let j=0;j<14;j++)border.push(point(0,j));
    for(let j=14;j>0;j--)border.push(point(13,j));
    const cord=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(border,true),40,.006,4,true);
    add(cord,x,y,z,c===ivory?champagne:0xf5cf91,'fabric',tilt,turnY,slant);
    if(c!==teal&&c!==navy&&c!==champagne)return;
    const stitch=(u,v)=>{
      const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j;
      const a=point(i+1,j),b=point(i,j+1);
      const p=s+t<1?point(i,j).multiplyScalar(1-s-t).addScaledVector(a,s).addScaledVector(b,t)
        :point(i+1,j+1).multiplyScalar(s+t-1).addScaledVector(a,1-t).addScaledVector(b,1-s);
      p.z+=side*.003;
      return p.toArray();
    };
    const start=side>0?1:14;
    for(const slope of [-1,1])for(let i=-3;i<=3;i++){
      const offset=i*3,lo=Math.max(-5,-5-offset),hi=Math.min(5,5-offset);
      const ribbon=panel(1,(hi-lo)*2,(u,v)=>{
        const step=lo+(hi-lo)*v;
        return stitch(start+5.5+step+offset+(u-.5)*.109,7+slope*step);
      });
      add(ribbon,x,y,z,c===champagne?0x654529:0xdcae67,'fabric',tilt,turnY,slant);
    }
  }

  function pendant(x,z,r,y) {
    turn(x,y,z,[[0,-.036],[r,-.036],[r,.07],[r*.82,.1],[r*.82,.17],[0,.17]],brass,'gold',32);
    turn(x,y,z,[[0,-.38],[r*.45,-.36],[r*.84,-.24],[r*.96,-.10],[r*.96,0]],lamp,'glow',32);
    for(let i=0;i<34;i++){
      const a=i*TAU/34, at=(s,h)=>[x+Math.cos(a)*r*s,y+h,z+Math.sin(a)*r*s];
      k.pipe(at(1,0),at(.87,-.245),.011,brass,'gold',5);
      k.pipe(at(.87,-.245),at(.42,-.379),.009,brass,'gold',5);
    }
    hoop(x,y-.245,z,r*.875,.017,brass,36);
    hoop(x,y-.37,z,r*.43,.014,brass);
    turn(x,y,z,[[0,-.52],[.045,-.45],[.115,-.40],[.115,-.373],[0,-.373]],brass);
  }
  return {add,round,turn,hoop,pad,cushion,pendant};
}

function structure(k,a,clock) {
  // One continuous, solid floor. The plank seams and bound rugs do not
  // introduce steps, thin nav islands or discontinuities at the door.
  k.box(17.18,-.1,0,10.36,.2,16,rosewood,true,'wood');
  const planks=[0xae7650,0xb88457,0xb78054,0xa46b44,0xb98052,0xad7851];
  for(let j=0;j<58;j++) {
    let x=12;
    const w=16/58;
    for(let i=0;x<22.36;i++){
      const span=Math.min(22.36-x,i===0?.64+(j%4)*.55:2.71);
      k.box(x+span*.5,-.01,-8+w*(j+.5),span-.005,.022,w-.005,planks[(i+j*5+j%5)%6],false,'wood');
      x+=span;
    }
  }
  k.box(17.2,4.38,0,10.4,.16,16,ivory,true,'porcelain');
  k.box(22.34,2.15,0,.08,4.3,16,navy,true,'metal');
  k.collide(21.97,22.3,0,4.3,-7.97,7.97,false,navy);
  for(const side of [-1,1]){
    const z=7.92*side;
    k.box(17.2,2.15,z,10.4,4.3,.16,rosewood,true,'wood');
    k.box(12.145,2.15,side*4.75,.085,4.3,6.15,walnut,false,'wood');
    for(let i=0;i<7;i++){
      const x=12.9+i*1.34;
      k.box(x,2.07,side*7.79,1.31,4.12,.094,i%2?walnut:0x68391f,false,'wood');
      k.box(x-.656,2.07,side*7.735,.015,4.12,.01,brass,false,'gold');
      for(const y of [.24,3.75])k.box(x,y,side*7.73,1.18,.018,.02,brass,false,'gold');
    }
    for(let i=0;i<5;i++){
      const v=(2.32+i*1.22)*side;
      k.box(12.191,2.1,v,.016,4.2,1.194,i%2?0x754227:0x66331b,false,'wood');
      for(const sign of [-1,1])k.box(12.212,2.06,v+sign*.528,.02,3.45,.012,brass,false,'gold');
      for(const y of [.34,3.78])k.box(12.212,y,v,.02,.013,1.066,brass,false,'gold');
    }
    for(const [y,w,m,c] of [[.14,.22,'wood',rosewood],[.26,.032,'gold',brass],[4,.27,'wood',walnut],[3.85,.037,'gold',brass],[4.138,.038,'glow',lamp]]){
      k.box(17.17,y,7.67*side,10.12,w,.16,c,false,m);
      k.box(12.26,y,4.65*side,.126,w,5.96,c,false,m);
    }
  }
  // A matte plaster soffit lit by the cove and both pendant shades.
  // Light pools use the fixture positions, independent of the moving sea.
  const plaster=new THREE.ShaderMaterial({
    vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 st;
      ${noise}
      void main(){
        vec2 p=(st-.5)*vec2(8.78,13.96)+vec2(17.12,0.);
        vec2 border=min(st,1.-st)*vec2(8.78,13.96);
        float cove=exp(-min(border.x,border.y)*5.3);
        vec2 d=p-vec2(16.82,p.y<.875?-2.65:4.4);
        float lamp=1./(1.+dot(d,d)*2.1);
        float daylight=smoothstep(16.9,22.1,p.x);
        float plasterGrain=.97+.041*wave(p*2.1)+.018*wave(p*18.);
        vec3 c=vec3(.196,.158,.123)+vec3(.122,.135,.144)*daylight;
        c+=vec3(.75,.413,.169)*(.87*cove+.69*lamp);
        gl_FragColor=vec4(c*plasterGrain,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  detail(k,'soffit',new THREE.PlaneGeometry(8.78,13.96),plaster,17.12,4.294,0).rotation.x=PI/2;
  for(const sign of [-1,1]){
    k.box(17.12+4.41*sign,4.242,0,.085,.115,14.22,brass,false,'gold');
    k.box(17.12,4.242,sign*7.03,8.83,.115,.085,brass,false,'gold');
    k.box(17.12+4.5*sign,4.269,0,.043,.055,14.18,lamp,false,'glow');
    k.box(17.12,4.269,sign*7.12,9.05,.055,.043,lamp,false,'glow');
  }
  for(const z of [-2.65,4.4]) {
    a.pendant(16.82,z,.55,4.121);
    k.light(16.82,3.47,z,0xffce96,5.15,1.6);
  }
  horizon(k,clock);
  for(const z of [-7.54,-5.27,-2.62,0.93,3.61,6.61,7.56]){
    k.box(22,2,z,.12,4.01,.105,navy,false,'metal');
    k.box(21.935,2,z,.016,4,.025,brass,false,'gold');
  }
  k.box(22,3.98,0,.29,.27,15.7,rosewood,false,'wood');
  for(const level of [.107,3.849])k.box(22,level,0,.22,.11,15.7,bronze,false,'gold');
  for(const level of [.47,.75,1.06])k.pipe([22.22,level,-7.78],[22.22,level,7.78],level===1.06?.043:.013,level===1.06?brass:champagne,'gold');
  for(let i=-5;i<=5;i++)k.pipe([22.205,.09,i*1.35],[22.205,1.06,i*1.35],.027,champagne,'gold');
  k.pipe([21.58,3.76,-7.8],[21.58,3.76,7.8],.038,brass,'gold');
  // Each pair gathers at a mullion. The translucent voile hangs loose,
  // carrying the colours of the sunset behind the heavy silk swags.
  const voile=[];
  for(const [center,dir] of [[-7.59,1],[-2.62,-1],[-2.62,1],[3.61,-1],[3.61,1],[7.61,-1]]){
    const end=Math.abs(center)>7;
    const width=end?1.26:.718;
    const silk=(u,v,trim=0)=>{
      const waist=Math.sin(v*PI*.77)**4;
      const r=TAU*(u*4.3+.11*v+.042*Math.sin(6*v+11*u));
      const pleat=Math.cos(r)*(.084-.046*waist);
      const x=21.49-.123*waist-.061*Math.sin(2.1*u+PI*v)-pleat;
      const z=center+dir*(u*width*(1-.58*waist)+.026*waist);
      return [x-trim,3.8-v*3.753+.018*v**6*Math.cos(r)+.054*waist*u,z];
    };
    k.add(panel(38,18,silk),0x144454,'fabric');
    k.add(panel(2,18,(u,v)=>silk(.94+u*.044,v,.005)),champagne,'fabric');
    const radius=width*.21;
    const z=center+dir*(radius+.026);
    for(let i=0;i<3;i++){
      const loop=new THREE.TorusGeometry(1,.016/radius,4,24).scale(radius,.145,radius);
      a.add(loop,21.365,1.37+.029*i,z,brass,'gold',PI/2,0,.087);
    }
    k.pipe([21.206,1.392,z],[21.195,1.133,z+dir*.068],.012,champagne,'fabric',6);
    a.turn(21.195,1.133,z+dir*.068,[[.049,-.168],[.024,-.063],[.036,-.031],[.024,0],[0,.011]],brass,'gold',10);
    voile.push(panel(36,9,(u,v)=>{
      const r=TAU*(5.45*u+.056*Math.sin(u*26+v*6));
      return [21.76-.064*Math.cos(r)-.05*Math.sin(v*PI),3.834-v*3.779+.018*Math.sin(r)*v**8,
        center+dir*u*(end?1.96:1.032)*(1-.221*Math.sin(v*PI*.84)**3)];
    }));
  }
  detail(k,'silk-voile',mergeGeometries(voile),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 st;
      varying float fold;
      void main(){
        st=uv;
        fold=abs(normal.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float fold;
      void main(){
        float hem=1.-smoothstep(.007,.014,min(abs(st.y-.044),abs(st.x-.969)));
        float c=smoothstep(.27,.93,fold);
        vec3 tint=mix(vec3(.49,.29,.17),vec3(1.72,1.21,.793),c);
        tint*=.76+.24*smoothstep(.01,.4,st.y);
        gl_FragColor=vec4(tint,.49+.29*(1.-c)+.18*hem);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }),0,0,0);
  k.light(21.8,1.53,-.08,0xffcd8f,6.65,2.12);
  carpets(k);
}

function bouquet(k,a,x,y,z) {
  a.turn(x,y,z,[[.094,0],[.13,.03],[.115,.213],[.079,.255],[.083,.266]],champagne,'crystal');
  a.hoop(x,y+.26,z,.087,.009,brass,12);
  for(let j=0;j<9;j++){
    const r=Math.sqrt(j)*.06, t=j*2.4;
    const xx=x+r*Math.cos(t), zz=z+r*Math.sin(t), yy=y+.54-r*.83;
    k.pipe([x,y+.14,z],[xx,yy,zz],.0045,0x486936,'leaf',4);
    a.round(xx,yy,zz,.085,.072,.09,j%3?ivory:0xebb898,'fabric',8);
    for(let i=0;i<5;i++)a.round(xx+.052*Math.cos(i*1.257),yy+.032,zz+.052*Math.sin(i*1.257),
      .046,.04,.044,i%2?ivory:0xffefd7,'fabric',5);
  }
}

function palm(k,a,x,z) {
  a.turn(x,0,z,[[.215,0],[.245,.035],[.32,.57],[.321,.636],[.303,.651],[.295,.62],[0,.62]],brass);
  a.hoop(x,.60,z,.319,.017,bronze);
  // The two halves of a frond fold around a raised midrib. Break the
  // regular outline of the older leaves with a split or a curled tip.
  for(let i=0;i<18;i++){
    const t=i*2.4+x, l=.32+.59*i/18+.076*Math.cos(7*i);
    const cos=Math.cos(t),sin=Math.sin(t),h=2.39-i*.065+.157*Math.sin(5.3*i);
    const point=(u,v)=>{
      const q=u*2-1,bend=Math.sin(PI*v);
      const notch=Math.abs(v-(5+i%6)/12)<.002&&i%3&&q>.9?.26:1;
      const s=q*(.126+.032*Math.cos(i))*bend**.73*notch;
      const roll=.74*Math.cos(t+4.3*v);
      const y=.616+v*(h+(1-v)*(1.87+i*.044))-.113*v**6+roll*s-.27*Math.abs(s);
      const r=.053+l*v+.052*Math.cos(6*v+t)*bend+.46*Math.abs(s);
      return [x+r*cos-s*sin,y,z+r*sin+s*cos];
    };
    k.add(panel(6,12,point),[0x1e4629,0x3e652f,0x446c34,0x2a5932][i%4],'leaf');
    k.add(panel(1,12,(u,v)=>{
      const p=point(.5+(u-.5)*(.039-.03*v),v);
      p[1]+=.004;
      return p;
    }),0x85924e,'leaf');
  }
  k.collide(x-.26,x+.26,0,.8,z-.26,z+.26,false,bronze);
  k.shadow(x,.002,z,.62,.62,.56);
}

function library(k,a) {
  // Freestanding cabinet, behind the chaise, with a clear cross-passage.
  k.box(16.20,2.15,-5.06,4.59,4.3,.47,rosewood,true,'wood');
  for(const x of [13.95,18.45]){
    k.box(x,2.15,-5,.19,4.3,1.04,walnut,false,'wood');
    k.pipe([x,0,-4.47],[x,4.26,-4.47],.067,brass,'gold');
    k.pipe([x,0,-5.53],[x,4.26,-5.53],.067,brass,'gold');
  }
  for(let i=0;i<51;i++){
    const x=14.04+i*.0865;
    k.box(x,2.15,-4.811,.043,4.29,.046,i%2?walnut:0x6e3925,false,'wood');
  }
  for(const level of [1.23,1.94,3.34,3.98]){
    k.box(16.2,level,-4.633,4.42,.09,.434,walnut,false,'wood');
    k.box(16.2,level,-4.412,4.39,.021,.016,brass,false,'gold');
    k.box(16.2,level-.053,-4.49,4.17,.014,.016,lamp,false,'glow');
  }
  for(const [x0,level,n] of [[14.22,1.28,14],[17.1,1.28,12],[16.5,3.39,8],[14.22,1.99,7]]) {
    for(let i=0;i<n;i++){
      const h=.315+((i+1)*13%11)*.019, x=x0+i*.084;
      k.box(x,level+h*.5,-4.61,.081,h,.25,[0x74352d,0xc9a363,0x123345,0x263e3d,0x45291b][i%5],false,'fabric');
      for(const y of [level+.065,level+h-.05])k.box(x,y,-4.482,.075,.017,.009,brass,false,'gold');
    }
  }
  // A small woodcut of the liner, made of inlaid silhouettes.
  k.box(16.2,2.66,-4.733,2,.99,.074,brass,false,'gold');
  k.box(16.2,2.66,-4.689,1.94,.924,.03,rosewood,false,'wood');
  k.box(16.2,2.66,-4.669,1.89,.896,.017,0xf3d6a4,false,'fabric');
  for(let i=0;i<7;i++){
    k.box(16.2,2.25+i*.029,-4.654,1.75,.012,.012,0x805335,false,'wood');
    k.box(16.2,2.466+i*.021,-4.65,1.43+.03*i,.024,.012,navy,false,'fabric');
  }
  for(let i=0;i<3;i++){
    k.box(16.2,2.616+i*.054,-4.65,1.26-i*.223,.053,.012,0x9c7250,false,'wood');
    k.box(15.98+i*.22,2.834,-4.65,.107,.145,.012,rosewood,false,'wood');
  }
  for(const x of [15.62,16.78])k.box(x,2.796,-4.65,.012,.374,.012,rosewood,false,'wood');
  for(let i=0;i<19;i++)k.box(15.66+i*.06,2.623,-4.64,.038,.021,.012,navy,false,'fabric');
  for(const [x,h] of [[16.2,1.28],[15.2,3.39],[17.72,2.0]]){
    a.turn(x,h,-4.587,[[.106,0],[.15,.035],[.19,.196],[.19,.25],[.12,.33],[.104,.416],[.11,.423],[.08,.4]],brass);
  }
  k.light(16.2,2.95,-4.18,0xffb164,2.65,1.84);
  // Bar cabinet against the outer bulkhead.
  k.box(16.45,.565,-7.28,6.43,1.13,.82,walnut,true,'wood');
  k.box(16.45,1.13,-7.28,6.56,.083,.97,ivory,false,'stone');
  for(let i=0;i<9;i++){
    const x=13.58+i*.718;
    k.box(x,.55,-6.851,.689,1.04,.049,rosewood,false,'wood');
    k.pipe([x-.114,.84,-6.77],[x+.114,.84,-6.77],.023,brass,'gold');
  }
  for(const y of [1.85,2.54,3.23]){
    k.box(16.45,y,-7.52,6.51,.054,.39,walnut,false,'wood');
    k.box(16.45,y-.027,-7.32,6.48,.021,.023,lamp,false,'glow');
  }
  for(let i=0;i<19;i++){
    const x=13.88+(i%10)*.557,y=i>=10?2.566:1.878;
    a.turn(x,y,-7.47,[[.093,0],[.115,.024],[.105,.295],[.051,.37],[.046,.48],[0,.48]],
      [0x1a5656,0x683226,0x64260d,0x294324][i%4],'porcelain',9);
    a.turn(x,y,-7.47,[[.115,.118],[.115,.234]],champagne,'fabric',9);
    a.turn(x,y,-7.47,[[.049,.413],[.049,.48],[0,.48]],brass,'gold',9);
  }
  k.light(16.32,2.35,-6.62,0xffb76a,3.41,1.23);
}

function lounge(k,a) {
  const x=16.2;
  a.pad(x,.115,-3.69,4.42,.18,1.32,.079,brass,'gold');
  a.pad(x,.308,-3.68,4.53,.34,1.36,.144,0x153839);
  for(let i=0;i<3;i++)a.pad(x+(i-1)*1.38,.533,-3.52,1.374,.244,1.12,.111,teal);
  for(let i=0;i<18;i++)a.pad(x+(i-8.5)*.23,.848,-4.081,.241,.93,.37,.117,
    i%2?0x175764:0x144f59,'fabric',-.151);
  for(const s of [-1,1]) {
    const xx=x+2.108*s;
    a.pad(xx,.643,-3.647,.396,.74,1.52,.189,0x134555,'fabric',-.128,-s*.107);
    a.cushion(x+1.43*s,1.015,-3.70,.81,.78,.33,ivory,-.32,-s*.26,-s*.14);
    a.cushion(x+1.071*s,.925,-3.403,.723,.61,.34,s===-1?champagne:navy,-.35,-s*.32,s*.136);
  }
  a.cushion(x-.34,.91,-3.709,.91,.479,.33,0x146672,-.21,-.05,.05);
  // A fringed shawl over the armrest and chaise. The same folds run
  // through both the woven stripes and the free ends of the threads.
  const shawl=(u,v)=>{
    const arm=1-THREE.MathUtils.smoothstep(u,.18,.52);
    const edge=Math.max(0,(v-.29)/.71);
    const wave=Math.sin(31*u+1.38*v)+.43*Math.cos(60*u-3*v);
    const height=.696+.034*wave+arm*(.375-.084*v);
    return [14.077+u*1.023-.041*Math.sin(v*4+u*3),height-(.494+.336*arm)*edge**1.6,
      -3.375+.36*Math.min(1,v/.29)+.174*(1-(1-edge)**4)+.028*wave*edge];
  };
  for(const [v0,v1,n,c] of [[0,.71,15,0xe9d1a8],[.71,.742,1,champagne],[.742,.766,1,navy],
    [.766,.824,2,0xe9d1a8],[.824,.88,2,teal],[.88,1,3,0xe9d1a8]]){
    k.add(panel(34,n,(u,v)=>shawl(u,v0+(v1-v0)*v)),c,'fabric');
  }
  for(let i=0;i<44;i++){
    const [px,py,pz]=shawl((i+.5)/44,1);
    k.pipe([px,py+.005,pz],[px+.008*Math.sin(i*4),py-.086-.014*Math.cos(i),pz+.004],.0065,ivory,'fabric',4);
  }
  k.shadow(x,.02,-3.74,3.49,1.59,.79);
  k.collide(13.91,18.49,.01,.65,-4.47,-2.96,true,teal);
  k.collide(13.92,18.48,.18,1.29,-4.53,-3.855,true,teal);

  // Honed limestone table and tea service.
  const z=-1.56;
  for(const side of [-1,1]){
    a.pad(x+.594*side,.262,z,.515,.47,.772,.157,0xc6a684,'stone');
    k.shadow(x+.594*side,.019,z,.69,.82,.72);
  }
  a.pad(x,.536,z,2.28,.115,1.047,.056,ivory,'stone');
  k.collide(x-1.11,x+1.11,.016,.593,z-.497,z+.497,true,champagne);
  k.shadow(x,.019,z,1.87,1.13,.38);
  a.turn(x-.1,.595,z,[[0,0],[.294,0],[.319,.039],[.31,.043],[.302,.008],[0,.008]],brass,'gold',28);
  bouquet(k,a,x-.047,.606,z);
  for(let i=0;i<3;i++){
    const xx=x+.673, y=.623+i*.055;
    a.add(new THREE.BoxGeometry(.484,.054,.33),xx,y,z,[navy,ivory,walnut][i],'fabric',0,i*.132);
  }
  for(const dz of [-.18,.18]){
    const xx=x-.736,zz=z+dz;
    a.turn(xx,.596,zz,[[0,0],[.086,0],[.155,.022],[.141,.034],[.071,.019],[.059,.043],[.091,.151],[.086,.151],[.079,.137],[0,.137]],ivory,'porcelain');
    a.hoop(xx,.744,zz,.09,.004,brass);
    a.turn(xx,.735,zz,[[0,0],[.081,0]],rosewood,'wood');
    a.add(new THREE.TorusGeometry(.048,.01,5,12),xx-.093,.684,zz,ivory,'porcelain');
    k.shadow(xx,.593,zz,.23,.179,.47);
  }

  // Cantilever reading light at the chaise.
  const lx=13.581;
  a.turn(lx,0,-3.71,[[0,0],[.25,0],[.25,.05],[.09,.1],[.028,.13],[.028,1.87]],brass);
  a.add(new THREE.TorusGeometry(.352,.021,6,16,PI),lx+.352,1.87,-3.71,brass,'gold');
  a.turn(lx+.704,1.658,-3.71,[[.263,0],[.235,.146],[.142,.227],[.033,.26],[0,.26]],brass);
  a.round(lx+.704,1.655,-3.71,.245,.056,.245,lamp,'glow');
  k.light(lx+.706,1.61,-3.69,0xffbc77,1.98,1.44);
  palm(k,a,19.7,-4.664);
}

function bedroom(k,a) {
  // A quarter-round reeded privacy screen. Collision follows the curve in
  // four short intervals instead of sealing the open foot of the bed.
  const at=(t,r=1.27)=>[12.776+r*Math.sin(t),3.38-r*Math.cos(t)];
  for(const [r,lo,hi,c,m] of [[1.269,.0,.86,walnut,'wood'],[1.269,.88,3.9,ivory,'glass'],
    [1.269,3.9,4.3,walnut,'wood'],[1.301,.012,.12,brass,'gold'],[1.301,.793,.894,brass,'gold'],
    [1.301,3.8,3.92,brass,'gold'],[1.301,4.14,4.19,brass,'gold']]){
    k.add(panel(31,1,(u,v)=>{
      const [x,z]=at(u*PI*.5,r);return [x,lo+(hi-lo)*v,z];
    }),c,m);
    k.box(12.456,(lo+hi)*.5,3.38-r,.645,hi-lo,.048,c,false,m);
  }
  for(let i=0;i<=36;i++){
    const [x,z]=at(i*PI/72);
    const post=i%12===0;
    k.pipe([x,post?0:.864,z],[x,post?4.3:3.87,z],post?.046:.023,post?brass:ivory,post?'gold':'glass',6);
  }
  k.collide(12.12,12.79,0,4.3,2.075,2.146,false,brass);
  for(let i=0;i<4;i++){
    const [x,z]=at(i*PI/8),[x1,z1]=at((i+1)*PI/8);
    k.collide(x-.028,x1+.028,0,4.3,z-.028,z1+.028,false,brass);
  }
  // Upholstered headboard, padded bed deck and hand-shaped draped duvet.
  const x=17.15;
  k.box(x,2.1,7.453,6.35,4.19,.54,walnut,true,'wood');
  for(let i=0;i<=50;i++)k.box(x+(i-25)*.124,2.057,7.169,.048,4.107,.073,
    i%2?0x7c492f:rosewood,false,'wood');
  for(const s of [-1,1]) {
    k.box(x+3.141*s,2.102,7.126,.06,4.2,.124,brass,false,'gold');
    k.box(x+3.058*s,2.102,7.136,.038,4.2,.061,lamp,false,'glow');
  }
  a.pad(x,1.231,7.015,4.175,2.357,.196,.083,brass,'gold');
  for(let j=0;j<15;j++)a.pad(x+(j-7)*.271,1.204,6.902,.273,2.312,.175,.083,navy);
  k.collide(x-2.09,x+2.09,0,2.36,6.833,7.19,false,navy);
  a.pad(x,.148,5.408,3.627,.229,2.862,.099,brass,'gold');
  a.pad(x,.387,5.388,3.836,.443,3.033,.185,navy);
  a.pad(x,.677,5.362,3.817,.354,3.057,.159,ivory);
  k.collide(x-1.92,x+1.92,.015,.969,3.8,6.838,true,ivory);
  k.shadow(x,.02,5.4,3.33,2.656,.82);
  // Soft radius at the mattress edge, then let the cloth hang under
  // gravity. The corner gussets extend sideways instead of dropping twice.
  const cover=(u,v,runner=0)=>{
    const edge=Math.abs(2*u-1);
    const fold=Math.max(0,(edge-.75)*4);
    const end=Math.max(0,1-v*5);
    const corner=fold*end;
    const wave=Math.sin(54*u+v*2.6)+.38*Math.cos(103*u+v*5);
    const tuck=Math.sin(43*v+u*2.9)+.26*Math.sin(98*v);
    const w=Math.min(edge/.75,1)*1.734+.275*(1-(1-fold)**3)
      +.027*tuck*fold+.043*corner+runner*fold;
    const h=1.032-.799*(1-(1-fold*fold)*(1-end*end))
      +.016*Math.sin(28*u+v*4)+.014*Math.cos(19*v+u*11)
      +.019*wave*(.29+end*.66)+.028*tuck*fold+.021*Math.sin(37*u+v*4)*end+.009*Math.cos(71*u+v)*end
      +.082*Math.exp(-((v-.856)**2)*460)+runner*(1-fold);
    const z=3.686+.251*(1-end)**3+3.17*Math.max(0,v-.2)
      +.03*wave*end-.052*corner;
    return [x+Math.sign(u-.5)*w,h,z];
  };
  k.add(panel(64,40,cover),ivory,'fabric');
  for(const [v0,v1] of [[.018,.0205],[.025,.031]]){
    k.add(panel(64,1,(u,v)=>{
      const p=cover(u,v0+(v1-v0)*v);
      p[2]-=.009;
      return p;
    }),champagne,'fabric');
  }
  // A bound silk runner sits on the duvet and wraps only at the sides.
  // The gold border bands share the exact subdivided surface at the seams.
  for(const [v0,v1,n,tint] of [[0,.045,1,navy],[.045,.064,1,champagne],[.064,.12,1,teal],
    [.12,.134,1,champagne],[.134,.866,10,0xc8a370],[.866,.88,1,champagne],
    [.88,.936,1,teal],[.936,.955,1,champagne],[.955,1,1,navy]]){
    k.add(panel(64,n,(u,v)=>cover(u,.332+.274*(v0+(v1-v0)*v),.039)),tint,'fabric');
  }
  k.add(panel(64,2,(u,v)=>cover(u,.817+.008*v,.004)),champagne,'fabric');
  for(const s of [-1,1]){
    a.cushion(x+s*.903,1.289,6.546,1.632,.935,.482,ivory,.227,s*.048,-s*.061);
    a.cushion(x+s*.762,1.194,6.112,1.414,.63,.47,0xfff3df,.299,s*.063,s*.038);
    a.cushion(x+s*.69,1.201,5.771,.712,.622,.26,teal,.245,s*.063,s*.052);
    const xx=x+s*2.576;
    a.pad(xx,.431,6.517,.996,.802,.915,.127,walnut,'wood');
    a.pad(xx,.877,6.517,1.055,.102,.97,.046,ivory,'stone');
    k.collide(xx-.508,xx+.508,.01,.927,6.056,6.994,true,walnut);
    k.shadow(xx,.019,6.5,.965,.89,.69);
    for(const level of [.296,.654]){
      k.box(xx,level,6.031,.812,.284,.069,rosewood,false,'wood');
      k.pipe([xx-.116,level,5.98],[xx+.116,level,5.98],.019,brass,'gold');
    }
    k.pipe([xx,2.056,7.15],[xx,2.056,6.664],.028,brass,'gold');
    a.turn(xx,1.717,6.664,[[.227,0],[.169,.293],[0,.338]],lamp,'glow',24);
    a.hoop(xx,1.726,6.664,.227,.023,brass);
    a.hoop(xx,2.01,6.664,.172,.018,brass);
    k.light(xx,1.706,6.585,0xffba6d,2.566,1.599);
  }
  bouquet(k,a,x-2.576,.931,6.517);
  // Vanity console and oval mirror, across the foot passage.
  k.box(12.599,.78,5.691,.811,.222,2.474,walnut,false,'wood');
  k.box(12.599,.936,5.691,.859,.101,2.543,ivory,false,'stone');
  k.collide(12.184,13.009,0,.98,4.45,6.914,true,walnut);
  for(const z of [4.587,6.795]){
    for(const xx of [12.347,12.871])k.pipe([xx,0,z],[xx,.7,z],.04,brass,'gold');
    k.shadow(12.589,.001,z,.72,.46,.57);
  }
  const mirror=detail(k,'mirror',new THREE.CircleGeometry(1,64),
    new THREE.MeshBasicMaterial({color:0xe5dacc}),12.272,2.062,5.691);
  mirror.scale.set(.831,1.05,1);
  mirror.rotation.y=PI*.5;
  a.add(new THREE.TorusGeometry(1,.043,6,40).scale(.831,1.05,1),12.266,2.062,5.691,brass,'gold',0,PI*.5);
  // Pair of brass opal sconces, a lacquer tray and cut glass perfume
  // bottles. Keep all the small fittings within the console footprint.
  for(const side of [-1,1]){
    const z=5.691+side*1.056;
    k.box(12.269,2.058,z,.08,.54,.126,brass,false,'gold');
    k.pipe([12.3,1.974,z],[12.506,1.974,z],.024,brass,'gold');
    a.turn(12.496,1.788,z,[[.008,0],[.082,.045],[.09,.073],[.09,.47],[.086,.5],[.01,.539]],lamp,'glow');
    for(const y of [1.82,2.26])a.turn(12.496,y,z,[[.019,0],[.093,.013],[.096,.043],[.08,.05]],brass);
    k.light(12.58,2.04,z,0xffbc74,1.97,1.07);
  }
  a.turn(12.646,.991,5.133,[[0,0],[.265,.003],[.264,.041],[.249,.043],[.247,.02],[0,.02]],brass,'gold',24);
  k.shadow(12.646,.989,5.133,.39,.389,.72);
  for(const [cx,z,b,c] of [[12.55,5.067,.22,0xe18e42],[12.709,5.088,.14,0x49a0aa],[12.657,5.256,.178,0xe8ba74]]){
    a.turn(cx,1.012,z,[[.05,0],[.069,.018],[.072,b*.58],[.054,b*.84],[.024,b*.91],[.024,b]],c,'crystal',10);
    a.turn(cx,1.012+b,z,[[.029,0],[.034,.011],[.031,.029],[.021,.031]],brass,'gold',10);
    a.add(new THREE.OctahedronGeometry(.043),cx,1.07+b,z,ivory,'crystal');
  }
  k.box(12.59,1.064,6.409,.381,.147,.532,navy,false,'wood');
  k.box(12.59,1.15,6.409,.385,.038,.536,brass,false,'gold');
  k.box(12.59,1.18,6.409,.372,.034,.521,teal,false,'stone');
  k.box(12.79,1.12,6.409,.021,.066,.062,brass,false,'gold');
  k.shadow(12.59,.988,6.409,.38,.444,.72);
  palm(k,a,20.969,5.544);
}

export function buildSuite(k) {
  const a=atelier(k), clock={value:0};
  structure(k,a,clock);
  library(k,a);
  lounge(k,a);
  bedroom(k,a);
  return t=>{clock.value=t;};
}
