import * as THREE from 'three';

// The backlit glass is a shallow paraboloid within the deckhead. Its colour
// and clouds belong to the glass, not to the outside sky or the ocean plane.
const TAU=2*Math.PI, R=6.5, CY=7.54;
const brass=0xd19848, edge=0xffda86, bronze=0x79431e, ivory=0xffd296;
const polar=(r,y,a)=>[r*Math.sin(a),y,r*Math.cos(a)];
const surface=r=>11.29-.655*(r/R)**2;
const translation=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
const finishPixel=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function ornamentalMesh(k,name,geometry,options) {
  const material=new THREE.ShaderMaterial(options);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='xuanhai-'+name;
  mesh.userData.decorative=true;
  k.group.add(mesh);
}

function profile(points,n=96) {
  return new THREE.LatheGeometry(points.map(([x,y])=>new THREE.Vector2(x,y)),n);
}

function skylight(k,clock) {
  const shell=profile(Array.from({length:15},(_,i)=>{
    const r=i*R/14;
    return [r,surface(r)];
  }));
  ornamentalMesh(k,'daylight-lantern',shell,{
    uniforms:{clock},side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 pane;
      void main(){
        pane=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float clock;
      varying vec2 pane;
      float hash(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float vapour(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float billow(vec2 p){
        // Rotate successive octaves to break up the square lattice.
        mat2 turn=mat2(1.64,1.31,-1.31,1.64);
        float v=.47*vapour(p);
        p=turn*p+3.47;
        v+=.26*vapour(p);
        p=turn*p+5.31;
        v+=.14*vapour(p);
        p=turn*p;
        return v+.08*vapour(p)+.05*vapour(turn*p);
      }
      void main() {
        float r=length(pane)/6.5;
        vec2 p=pane*vec2(.65,.96)+vec2(clock*.012,0.);
        p+=.36*vec2(vapour(p*2.),vapour(p*2.+5.07));
        vec2 toSun=vec2(-4.35,2.4)-pane;
        float n=billow(p),d=length(toSun);
        float highlight=clamp(.27+(n-billow(p+toSun*(.20/(.2+d))))*4.,0.,1.);
        float sun=exp(-d*.55);
        vec3 c=mix(vec3(.045,.16,.40),vec3(.21,.40,.71),r*r);
        vec3 cloud=mix(vec3(.31,.42,.63),vec3(1.12,1.15,1.16),highlight);
        cloud+=vec3(1.92,.92,.21)*min(1.,sun*2.)*(.4+highlight);
        c=mix(c,cloud,smoothstep(.46,.616,n+.025*r));
        c+=vec3(2.25,1.33,.46)*(sun*sun*4.+sun*.28);
        // Fresnel grey-blue and warm refraction at the edge of each pane.
        float sector=abs(fract(atan(pane.y,pane.x+.00001)*7.639437)-.5)*2.;
        float rim=smoothstep(.82,.97,sector);
        c=mix(c,c*.58+vec3(.16,.094,.035),rim);
        c+=vec3(1.,.65,.32)*(.6*rim+.38)*smoothstep(.7,.8,n)*sun;
        gl_FragColor=vec4(c,1.);
        ${finishPixel}
      }
    `
  });

  // Navy reveal, turned stepped bronze rim and a recessed amber light.
  k.add(profile([[6.25,10.66],[6.25,10.54],[6.30,10.48],[6.44,10.48],
    [6.49,10.53],[6.64,10.53],[6.64,10.63],[6.25,10.66]]),0x544334,'metal');
  k.add(profile([[6.235,10.625],[6.235,10.535],[6.31,10.465],[6.35,10.465],
    [6.35,10.485],[6.31,10.485],[6.25,10.54],[6.25,10.625]]),edge,'gold');
  k.add(profile([[6.36,10.475],[6.45,10.475],[6.51,10.525]]),ivory,'glow');
  k.add(profile([[6.55,10.525],[6.57,10.503],[6.59,10.525]]),brass,'gold');

  // Nested sectors meet at the same radii, avoiding a dense knot of
  // overlapping struts at the suspension hub.
  for(let i=0;i<48;i++){
    const a=i*TAU/48, w=i%4===0?.036:.021;
    const section=[];
    for(let j=0;j<=10;j++) {
      const u=.36+(.595*j),v=surface(u);
      section.push(new THREE.Vector3(...polar(u,v-w*.7,a)));
    }
    k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(section),10,w,6,false),
      i%4===0?brass:0xad7337,'gold');
    if(i%2===0){
      k.pipe(polar(6.10,10.59,a),polar(6.10,10.72,a),.061,brass,'gold');
      k.pipe(polar(6.10,10.56,a),polar(6.10,10.59,a),.042,ivory,'glow');
    }
  }
  for(const [r,w] of [[1.23,.023],[2.08,.018],[3.67,.045],[5.25,.019]]) {
    const y=surface(r);
    k.add(profile([[r-w,y],[r-w,y-.085],[r+w,y-.085],[r+w,y]]),brass,'gold');
    if(w>.03)k.add(profile([[r-w*.75,y-.09],[r+w*.75,y-.09]]),edge,'glow');
  }
  k.add(profile([[.02,10.71],[.24,10.85],[.28,11.00],[.47,11.06],
    [.47,11.13],[.65,11.22],[.65,11.27],[.02,11.27]],48),brass,'gold');
  k.add(profile([[.28,10.98],[.41,11.015],[.48,11.09]],48),ivory,'glow');
}

function ribbon(k,radius,tilt,slope,width,count,outer) {
  const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(slope,0,tilt,'ZXY'));
  m.setPosition(0,CY,0);
  const point=(a,r=radius,y=0)=>new THREE.Vector3(...polar(r,y,a)).applyMatrix4(m).toArray();
  const h=width*.5;
  k.add(profile([[radius-.08,-h],[radius,-h],[radius,h],
    [radius-.08,h],[radius-.08,-h]],144),outer?0xd99f51:0xb87a35,'gold',m);
  for(const s of [-1,1]) {
    const y=s*h;
    k.add(profile([[radius-.09,y-s*.029],[radius-.09,y],[radius-.08,y+s*.015],
      [radius+.009,y+s*.015],[radius+.021,y],[radius+.021,y-s*.022],
      [radius,y-s*.029]],144),edge,'gold',m);
    k.add(profile([[radius+.003,y*.63],[radius+.003,y*.72]],144),bronze,'metal',m);
  }

  // Inlaid compass lozenges and paired crests. Each ribbon follows the
  // cylindrical face rather than a tangent plane, even at the sector joins.
  const marks=[],inlay=[],underside=[];
  const mark=(dst,f,j0,j1,steps,t,w,r)=>{
    for(let j=0;j<steps;j++){
      const a=j0+(j1-j0)*j/steps,b=j0+(j1-j0)*(j+1)/steps;
      const p=(v,s)=>polar(radius+r,(f(v)+s*w)*h,(v+t)*TAU/count);
      dst.push(...p(a,-1),...p(b,-1),...p(a,1),...p(b,-1),...p(b,1),...p(a,1));
    }
  };
  for(let i=0;i<count;i++){
    for(const s of [-1,1]){
      const crest=x=>s*.26*Math.sin((x-.16)*TAU*1.47);
      mark(marks,crest,.16,.84,12,i,.092,.004);
      mark(inlay,x=>crest(x)+s*.13,.16,.84,12,i,.041,.006);
      mark(marks,x=>s*(.42-Math.abs(x)*3.35),-.125,.125,2,i,.098,.004);
    }
    // The underside is the most visible plane from the entry lobby. Flush
    // enamel keys catch the reflected light between the two rolled rims.
    for(let j=0;j<10;j++){
      const angle=(i+j/10)*TAU/count;
      const w=j%5===0?.018:.008, reach=j%5===0?.070:.05;
      const key=(r,d)=>polar(radius-r,-h-.018,angle+d/radius);
      underside.push(...key(reach,-w),...key(.014,-w),...key(.014,w),
        ...key(.014,w),...key(reach,w),...key(reach,-w));
    }
    const c=i*TAU/count;
    k.pipe(point(c,radius-.009),point(c,radius+.027),width*.088,edge,'gold',8);
  }
  for(const [positions,tint,kind] of [[marks,0x613616,'metal'],[inlay,edge,'gold'],[underside,0x44250f,'metal']]){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.computeVertexNormals();
    k.add(g,tint,kind,m);
  }
  // Four flanged pivots secured by tension wires to the central rosette.
  for(let i=0;i<4;i++){
    const a=i*TAU/4;
    k.pipe(point(a,radius-.19),point(a,radius+.06),.103,brass,'gold',16);
    k.pipe(point(a,radius-.12),point(a,radius-.074),.134,bronze,'gold',16);
    k.pipe(point(a,radius+.06),point(a,radius+.095),.064,edge,'gold',16);
    if(outer)k.pipe(point(a,radius,.09),[0,10.94,0],.009,edge,'gold',6);
    else k.pipe(point(a,radius-.13),[0,9.77,0],.01,brass,'gold',6);
  }
}

function jewels(k,clock) {
  const faces=[],lights=[];
  const tri=(u,v,w)=>faces.push(...u,...v,...w);
  const lamp=(p,size)=>lights.push([...p,size]);
  // The signature rose presents its facets towards a standing visitor.
  const cant=-.195,ca=Math.cos(cant),sa=Math.sin(cant);
  const spoke=(a,r,d)=>[Math.sin(a)*r,CY+ca*Math.cos(a)*r-sa*d,sa*Math.cos(a)*r+ca*d];
  const centre=[0,CY,0];
  for(let i=0;i<8;i++) {
    const a=i*TAU/8,len=i%2?1.31:(i%4===0?1.51:1.82);
    const tip=spoke(a,len,0);
    lamp(tip,.33);
    for(const side of [1,-1]){
      const seam=spoke(a,.63,side*.33),hub=spoke(a,0,side*.50);
      k.pipe(hub,seam,.016,edge,'gold');
      k.pipe(seam,tip,.015,brass,'gold');
      for(const s of [-1,1]){
        const base=spoke(a+s*TAU/16,.522,0);
        const flute=spoke(a+s*.068,.77,side*.18);
        tri(base,hub,seam);
        tri(base,seam,flute);tri(flute,tip,seam);tri(flute,tip,base);
        if(side===1)k.pipe(base,tip,.028,0xd49c49,'gold');
      }
    }
  }
  // Smaller perpendicular rose keeps the signature silhouette in the side
  // galleries and from directly below, where the main star is foreshortened.
  for(const s of [-1,1]) {
    const apex=spoke(0,0,s*.79);
    for(let i=0;i<8;i++){
      const a=TAU*i/8;
      const p=spoke(a,.315,s*.3),q=spoke(a+TAU/8,.315,s*.3);
      tri(p,q,apex);
      tri(p,q,centre);
      if(i%2===0)k.pipe(p,apex,.011,edge,'gold');
    }
    lamp(apex,.42);
  }

  function drop(x,z,top,bottom,w) {
    const len=top-bottom,middle=bottom+len*.34;
    const p=[x,top,z],q=[x,bottom,z];
    // Brilliant-cut drops have an alternating angled crown and pavilion.
    // The bead-sized connectors keep their simpler silhouette.
    const cut=w>.04,phase=x*3.05+z*4.3;
    const ring=(j,height,r)=>[x+w*r*Math.sin(TAU*j/6+phase),bottom+len*height,z+w*r*Math.cos(TAU*j/6+phase)];
    for(let i=0;i<6;i++){
      const a=ring(i,.39,1),b=ring(i+1,.39,1),c=ring(i,.30,1),d=ring(i+1,.30,1);
      if(cut){
        const e=ring(i+.5,.64,.69),f=ring(i+1.5,.64,.69);
        const u=ring(i+.5,.161,.71),v=ring(i+1.5,.161,.71);
        tri(a,e,b);tri(e,f,b);tri(e,p,f);
        tri(c,d,u);tri(u,d,v);tri(u,v,q);
      }else{
        tri(a,p,b);tri(c,d,q);
      }
      tri(a,b,c);tri(b,d,c);
      if(i%3===0)k.pipe(a,c,.005,edge,'gold',5);
    }
    lamp([x,middle,z],w*3.);
  }

  // Tiered chains cascade to a single pendant above the floor medallion.
  const bead=new THREE.OctahedronGeometry(1);
  const stud=(x,y,z,w)=>k.add(bead,ivory,'glow',
    new THREE.Matrix4().makeScale(w,w*1.56,w).setPosition(x,y,z));
  for(const [r,n,base] of [[0,1,3.86],[.37,6,4.23],[.77,10,4.67],[1.18,15,5.0],[1.55,20,5.42]]){
    for(let i=0;i<n;i++){
      const a=TAU*i/n+r*2;
      const [x,,z]=polar(r,0,a);
      const y=base+(i%2)*.2+.047*Math.sin(5*a),h=.8-r*.29;
      const top=y+h;
      k.pipe([x,top,z],[x,6.11,z],.0065,brass,'gold',5);
      stud(x,top,z,.027);
      for(let by=top+.15;by<6.04;by+=.19) {
        stud(x,by,z,.019);
        if(by+.15<6.04)drop(x,z,by+.13,by+.025,.022);
      }
      drop(x,z,top,y,.103-.027*r);
    }
  }

  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(faces,3));
  const barycentric=new Uint8Array(faces.length);
  for(let j=0;j<faces.length;j+=9)barycentric[j]=barycentric[j+4]=barycentric[j+8]=1;
  g.setAttribute('corner',new THREE.BufferAttribute(barycentric,3));
  g.computeVertexNormals();
  ornamentalMesh(k,'opal-wind-rose',g,{
    uniforms:{clock},side:THREE.DoubleSide,
    vertexShader:`
      attribute vec3 corner;
      varying vec3 view,facet,p,bary;
      void main() {
        vec4 world=modelMatrix*vec4(position,1.);
        view=cameraPosition-world.xyz;
        bary=corner;
        facet=mat3(modelMatrix)*normal;
        p=position;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:`
      uniform float clock;
      varying vec3 view,facet,p,bary;
      // Split a refracted ray across neighbouring optical indices. The
      // blue dome, warm window bays and tungsten light ribbons are evaluated
      // in angular space, so a facet flashes only as its sight line moves.
      vec3 chamber(vec3 ray){
        float arch=abs(fract(atan(ray.z,ray.x)*1.91+.13)-.5);
        float ceilBand=1.-smoothstep(.013,.055,abs(ray.y-.34));
        float light=1.-smoothstep(.02,.065,arch);
        vec3 dusk=mix(vec3(.032,.064,.122),vec3(.23,.40,.72),smoothstep(-.36,.84,ray.y));
        return dusk+vec3(1.,.63,.247)*(ceilBand*2.04+light*1.29)+
          vec3(.74,.92,1.14)*smoothstep(.50,.76,ray.y);
      }
      void main() {
        vec3 v=normalize(view),n=normalize(facet);
        if(dot(v,n)<0.)n=-n;
        vec3 r=reflect(-v,n),t=refract(-v,n,.641);
        vec3 dispersion=vec3(chamber(refract(-v,n,.651)).r,chamber(t).g,
          chamber(refract(-v,n,.628)).b);
        float facing=clamp(dot(v,n),0.,1.);
        float fres=.08+.92*pow(1.-facing,4.);
        vec3 opal=mix(dispersion,chamber(r),.37+fres*.48)*.46;
        // White edge polish fades on subpixel cuts to avoid glitter noise.
        vec3 coverage=bary/max(fwidth(bary),vec3(.0001));
        float width=min(min(coverage.x,coverage.y),coverage.z);
        float bevel=1.-smoothstep(.0,.82,width);
        float size=1.-smoothstep(.22,1.21,length(fwidth(bary)));
        vec3 fire=chamber(reflect(t,normalize(n+vec3(.29,-.14,.23))));
        float filament=pow(max(0.,1.-abs(dot(r,vec3(.21,-.48,.85))+.07)),14.);
        float core=1.-smoothstep(.06,.53,length(p.xy-vec2(0.,7.54)));
        opal+=.19*fire+vec3(1.,.75,.38)*(.68*filament+core);
        opal+=vec3(.56,.41,.18)*bevel*size;
        gl_FragColor=vec4(opal,1.);
        ${finishPixel}
      }
    `
  });

  // Single depth-tested batch of small highlights, no full-screen bloom.
  const positions=[],corners=[],indices=[];
  for(const [i,[x,y,z,w]] of lights.entries()){
    const b=positions.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      positions.push(x,y,z);
      corners.push(u,v,w,i*2.407);
    }
    indices.push(b,b+1,b+2,b,b+2,b+3);
  }
  const stars=new THREE.BufferGeometry();
  stars.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  stars.setAttribute('corner',new THREE.Float32BufferAttribute(corners,4));
  stars.setIndex(indices);
  ornamentalMesh(k,'crystal-caustics',stars,{
    uniforms:{clock},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec4 corner;
      uniform float clock;
      varying vec2 st;
      varying float power;
      void main() {
        st=corner.xy;
        vec4 v=modelViewMatrix*vec4(position,1.);
        vec3 ray=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz);
        float angle=dot(ray,vec3(10.7,-6.5,3.7))+corner.w+.21*sin(clock*.94+corner.w);
        power=.009+.37*pow(.5+.5*cos(angle),16.);
        v.xy+=st*corner.z;
        v.z+=corner.z*.42;
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader:`
      varying vec2 st;
      varying float power;
      void main() {
        vec2 p=abs(st);
        float s=exp(-7.*length(p))+exp(-min(p.x,p.y)*42.)*pow(1.-max(p.x,p.y),2.);
        s+=.49*exp(-abs(p.x-p.y)*65.)*exp(-length(p)*6.);
        gl_FragColor=vec4(vec3(1.,.87,.62),power*s);
        ${finishPixel}
      }
    `
  });
}

export function buildCrown(k) {
  const clock={value:0};
  skylight(k,clock);
  ribbon(k,2.81,.43,.242,.334,20,true);
  ribbon(k,2.51,-.49,.299,.263,18,false);
  k.pipe([0,8.95,0],[0,10.94,0],.043,brass,'gold',18);
  for(const [y,w] of [[9,.094],[9.77,.21],[10.15,.122],[10.55,.145]]){
    k.add(profile([[.04,-.11],[w*.58,-.058],[w,-.046],[w,.046],[w*.57,.058],[.04,.11]],24),
      brass,'gold',translation(0,y,0));
    k.pipe([0,y-.012,0],[0,y+.012,0],w+.004,edge,'glow',24);
  }
  for(const r of [.37,.77,1.18,1.55]){
    k.add(profile([[r-.01,6.125],[r-.01,6.095],[r+.01,6.095],
      [r+.01,6.125],[r-.01,6.125]],64),brass,'gold');
  }
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    k.pipe(polar(.03,6.12,a),polar(1.55,6.12,a),.013,brass,'gold');
    k.pipe(polar(1.55,6.12,a),[0,10.15,0],.008,brass,'gold',6);
  }
  jewels(k,clock);
  return t=>{clock.value=t;};
}
