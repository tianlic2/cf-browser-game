// The surface sun and its cubemap don't penetrate the rock. Bake the
// lamps into a low-frequency field once, in metres, and keep the normal
// maps, view-dependent glints and shallow paving relief at pixel scale.
import * as T from 'three';

function irradiance(points,brushes){
  const nx=110,nz=132,ny=36,count=nx*nz*ny;
  const data=new Float32Array(count*4),ao=new Uint8Array(count).fill(255);
  function region(x0,x1,z0,z1,y0,y1,fn){
    const start=(a,k)=>Math.max(0,Math.floor((a+k)*2));
    const end=(a,k,n)=>Math.min(n,Math.ceil((a+k)*2));
    const X=end(x1,31,nx),Y=end(y1,18,ny),Z=end(z1,25,nz);
    for(let j=start(y0,18);j<Y;j++)for(let k=start(z0,25);k<Z;k++)
      for(let i=start(x0,31);i<X;i++)fn((j*nz+k)*nx+i,i*.5-30.75,j*.5-17.75,k*.5-24.75);
  }
  // Cast from each fixture to the volume, once, against the circular
  // pier footprints. A finite emitter softens the shadow across cells.
  const piers=brushes.filter(b=>b.h-b.y0>3&&b.hx>.29&&b.hx<.75&&Math.abs(b.hx-b.hz)<.001);
  for(const [x,y,z,power,r] of points){
    const casters=piers.filter(b=>Math.hypot(x-b.x,z-b.z)<r+b.hx);
    region(x-r,x+r,z-r,z+r,y-r,y+r,(i,u,v,w)=>{
      const a=x-u,b=y-v,c=z-w,d=a*a+b*b+c*c;
      if(d>=r*r)return;
      const fall=1-d/(r*r),horizontal=a*a+c*c;
      let light=power*fall*fall/(1+d);
      if(horizontal>.09)for(const post of casters){
        const dx=post.x-u,dz=post.z-w,t=(a*dx+c*dz)/horizontal;
        if(t<=0||t>=1)continue;
        const h=v+b*t;
        if(h<post.y0||h>post.h)continue;
        const dist=Math.hypot(dx-a*t,dz-c*t);
        const spread=.21+.34*t;
        light*=1-.83*T.MathUtils.smoothstep(post.hx-dist,-spread,spread);
      }
      const e=light,s=e/Math.sqrt(.4+d);
      data[i*4]+=a*s;data[i*4+1]+=b*s;data[i*4+2]+=c*s;data[i*4+3]+=e;
    });
  }
  for(const b of brushes){
    if(b.walkable||b.h-b.y0<.32)continue;
    const left=b.x-b.hx,right=b.x+b.hx,front=b.z-b.hz,back=b.z+b.hz;
    region(left-1,right+1,front-1,back+1,b.y0-.75,b.h+.6,(i,x,y,z)=>{
      const dx=Math.max(0,left-x,x-right),dz=Math.max(0,front-z,z-back);
      const d=dx*dx+dz*dz+Math.max(0,b.y0-y,y-b.h)**2;
      if(d>.83)return;
      // Leave faces exposed, darken only at the feet of piers, under
      // projecting lintels and in the shadow of the raised floor.
      const foot=Math.max(0,1-1.25*Math.abs(y-b.y0));
      const edges=dx+dz>.01?.17:0;
      const occ=1-(edges+.68*foot)*Math.exp(-3.75*d);
      ao[i]=Math.min(ao[i],255*occ);
    });
  }
  const packed=new Uint8Array(count*4);
  for(let i=0;i<packed.length;i+=4){
    const len=1/(.16+data[i+3]);
    for(let j=0;j<3;j++)packed[i+j]=Math.round(127.5+127.5*data[i+j]*len);
    packed[i+3]=Math.min(255,Math.round(100*Math.sqrt(data[i+3])));
  }
  function volume(bytes,format){
    const t=new T.Data3DTexture(bytes,nx,nz,ny);
    t.format=format;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;
    return {value:t};
  }
  return {litVault:volume(packed,T.RGBAFormat),occluded:volume(ao,T.RedFormat)};
}

const stoneLight=`
  vec3 p=palacePosition;
  vec3 coord=(p.xzy+vec3(31.,25.,18.))/vec3(55.,66.,18.);
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 R=reflect(-V,N);
  vec4 lamp=texture(litVault,coord);
  vec3 toLamp=lamp.xyz*2.-1.;
  float e=lamp.w*lamp.w*6.5;
  float cold=(1.-smoothstep(-15.,-11.6,p.x))*(1.-smoothstep(16.,21.,p.z));
  cold*=max(1.-smoothstep(-19.7,-18.,p.z),1.-smoothstep(-18.,-15.,p.x));
  cold*=smoothstep(3.4,5.5,-p.y);
  float deep=smoothstep(3.,8.,-p.y);
  float occ=texture(occluded,coord+N.xzy*vec3(.004,.003,.012)).r;
  vec3 direction=normalize(toLamp+vec3(.014,.031,-.018));
  float a=dot(N,toLamp);
  float key=.38+.12*N.y+.93*max(0.,a)+.29*min(0.,a);
  float t=palaceTime;
  float flicker=.987+(1.-cold)*(.004*sin(6.34*t+p.x*1.27)+.003*sin(9.2*t-p.z)+.002*sin(11.73*t));
  vec3 warmth=mix(vec3(1.09,.656,.357),vec3(.169,1.,1.15),cold);
  vec3 direct=warmth*e*flicker;
  float vault=smoothstep(-7.,-4.,p.y)*smoothstep(-2.,1.,p.z);
  vec3 ambient=vec3(.172,.189,.239)*(.84+.36*N.y)+vec3(.091,.248,.281)*vault;
  // The outer walls sit in deep reveals, away from the hanging lamps.
  float bays=smoothstep(13.9,17.35,abs(p.x-2.))*smoothstep(-12.,-8.,p.z)*(1.-cold);
  direct*=1.-bays*.24;
  // Raking light on the campaign frieze above the gallery rail.
  float panel=bays*smoothstep(-11.9,-10.3,p.y)*(1.-smoothstep(-6.,-4.7,p.y));
  ambient+=panel*vec3(.49,.36,.217);
  direct+=panel*vec3(.83,.532,.294);

  vec3 diffuse=diffuseColor.rgb;
  float height=abs(p.y+16.2);
  vec2 grid=abs(vec2(p.x-2.,p.z-10.));
  // Cast shadows of the two ranks of columns, in the same floor frame.
  vec2 drum=vec2(grid.x-8.,mod(p.z+8.,8.)-4.);
  float radial=length(drum);
  float shoe=smoothstep(.65,1.78,radial);
  occ*=mix(.26+.74*shoe,1.,smoothstep(.012,.36,height));
  vec3 coolBounce=vec3(.063,.109,.133)*max(0.,dot(N,vec3(.29,.68,-.54)));
  // Overhanging walks shade the flags below. The soft shadow on the
  // outboard side of each column widens away from its stone foot.
  float outboard=max(.0,drum.x);
  float shadow=1.-smoothstep(.48,.86+.19*outboard,abs(drum.y));
  shadow*=smoothstep(.0,.62,outboard)*(1.-smoothstep(1.03,4.41,outboard));
  float under=smoothstep(11.1,13.6,grid.x)*smoothstep(-7.,-3.5,p.z)*(1.-cold);
  float dais=abs(p.z-17.78)+max(0.,grid.x-6.95)+max(0.,3.74-grid.x);
  float baseShade=.39*shadow+.34*under+.61*exp(-dais*3.);
  occ*=1.-min(.73,baseShade)*(1.-smoothstep(.02,.37,height));
  float lampGloss=clamp(dot(R,direction),0.,1.);
  float spec=pow(lampGloss,mix(70.,4.,roughnessFactor));
  float fresnel=pow(1.-clamp(dot(N,V),0.,1.),4.);
  vec3 glint=direct*spec*(.16+.8*max(a,0.));
  vec3 sheen=material.specularColor;
  vec3 lit=(diffuse*(ambient+coolBounce+direct*key)+sheen*glint)*occ;
  // Four suspended lamps mark the bays. Keep their amber contribution
  // separate from the turquoise irradiance of the stone at the centre.
  float crypt=smoothstep(15.71,16.79,-p.x)*smoothstep(3.81,5.11,p.z)*(1.-smoothstep(16.,17.,p.z));
  if(crypt>0.){
    vec3 arm=vec3(-22.67+5.03*sign(p.x+22.67),-12.38,10.14+4.6*sign(p.z-10.14))-p;
    float r2=dot(arm,arm);
    vec3 flame=arm*inversesqrt(.035+r2);
    float illum=(.27+.73*max(0.,dot(N,flame)))*7.3/(.85+r2);
    float gleam=pow(max(0.,dot(flame,R)),18.);
    float falloff=1.-smoothstep(9.,20.,r2);
    float rise=smoothstep(.05,.96,height);
    lit*=mix(1.,.76+.16*rise,crypt);
    lit+=crypt*occ*((diffuse*.78+sheen*.32)*vec3(.18,.36,.372)
      +falloff*(diffuse*illum+sheen*gleam*2.24/(.43+r2*.36))*vec3(1.32,.617,.204));
    #if defined(FOIL)
      vec3 bronzeSky=mix(vec3(.116,.067,.033),vec3(1.34,.895,.437),smoothstep(.28,.8,R.y));
      lit+=crypt*sheen*occ*(bronzeSky*.625);
    #endif
  }
  #if defined(MARBLE)
    float highWalk=1.-smoothstep(.66,1.57,abs(p.y+10.94));
    float rim=1.-smoothstep(.0,.41,abs(grid.x-12.));
    float rail=max(rim,1.-smoothstep(.0,.39,abs(grid.y-13.5)))*highWalk;
    float foot=exp(-.75*pow(abs(height-1.08),2.))*(1.-smoothstep(.4,1.5,radial));
    float stepLight=exp(-.17*abs(p.z-15.84))*exp(-.23*grid.x);
    float stand=length(vec2(grid.x-3.61,p.z-20.565))-.32;
    float footShade=1.-.71*(1.-smoothstep(.0,.48,stand))*(1.-smoothstep(.02,.16,abs(height-1.08)));
    lit*=footShade;
    lit+=diffuse*(.116*deep+.54*rail+.502*foot+vec3(1.,.716,.427)*1.14*stepLight)*occ*footShade;
  #endif
  // Dark roof above the goldwork, cool side openings, low amber lamps.
  #if defined(FOIL)
    // Keep the copper throne in shadow under the drapery. Only raised
    // lips and the polished face of the rib pick up the sharp returns.
    float seat=(1.-smoothstep(4.55,4.83,grid.x))*(1.-smoothstep(2.27,2.63,abs(p.z-23.52)));
    seat*=smoothstep(-15.02,-14.78,p.y)*(1.-smoothstep(-13.6,-12.4,p.y));
    lit*=1.-.47*seat;
    float lobe=pow(max(0.,dot(R,normalize(vec3(.47,.63,-.64)))),9.);
    float band=exp(-abs(R.y+.18)*8.);
    lit+=sheen*(vec3(.165,.112,.068)+vec3(1.19,.903,.45)*(band*.7+lobe+spec*.47)
      +vec3(.18,.23,.32)*smoothstep(.15,.68,R.y))*occ*(.51+e*.55);
    lit+=sheen*vec3(1.49,1.33,1.11)*seat*(1.53*band+3.5*pow(lobe,3.))*occ;
  #endif
  #if defined(LACQUER)
    // Project wear along the post. Vertical splitting in the finish
    // reveals pale ground over dark timber, especially at hand height.
    vec2 grainUV=vec2(.846*p.x+.65*p.z,p.y);
    float loss=texture2D(pierGrain,grainUV*vec2(.61,.125)).g;
    float chips=texture2D(pierGrain,p.xy*.827-.37*p.zy).g;
    float scratches=texture2D(pierGrain,grainUV*vec2(1.94,.572)).r;
    float patina=.49*loss+.28*chips+.23*scratches+.053*exp(-abs(p.y+14.7));
    float bare=smoothstep(.332,.479,patina);
    vec3 gesso=mix(vec3(.061,.029,.018),vec3(.344,.246,.153),smoothstep(.346,.446,patina));
    lit=mix(lit,gesso*(.31+direct*key)*occ,bare);
    float sheenBand=pow(max(.0,1.-abs(R.y+.12)),8.);
    vec3 lacquerLight=vec3(.114,.093,.079)*(.25+.85*fresnel)*(.36+e*.4+sheenBand);
    lit+=lacquerLight*(1.-bare)*(.29+1.3*chips)*occ;
  #endif
  #if defined(POLISHED)
    // The inlaid pavement (separate stone, gilt and bronze inlays) shares the same
    // reflected plane as the flags. Treads and upper walks remain honed.
    bool sideRoom=p.x< -15.98&&p.z>3.99&&p.z<16.01;
    if(height<.024&&abs(N.y)>.56&&(grid.x<18.01||sideRoom)&&p.z<33.&&p.z> -9.){
      vec2 grainUV=vec2(p.x,-p.z);
      vec2 pores=texture2D(wornNormal,grainUV*.702).xy*2.-1.;
      float stone=texture2D(pierGrain,grainUV*.379).g;
      float polish=smoothstep(.07,.53,stone+.38*texture2D(pierGrain,grainUV*.091).r);
      float intact=1.;
      #if defined(FLAGS)
        // The dark joints in the actual paving map interrupt the clear coat.
        intact=smoothstep(.032,.163,texture2D(map,vMapUv).g);
        lit*=vec3(.66,.723,.875);
      #elif defined(FOIL)
        lit+=diffuse*(.39+direct*.51);
      #endif
      vec2 slope=N.xz*.107+pores*.033;
      float edge=pow(1.-clamp(V.y,0.,1.),3.);
      float weight=(.057+.116*edge)*(.16+.84*intact)*(.56+.49*polish);
      vec3 wash=vec3(.115,.124,.135);
      if(floorGain>.0){
        vec4 proj=floorProjection*vec4(p.x,-16.2,p.z,1.);
        vec2 uv=proj.xy/max(.001,proj.w);
        vec2 border=min(uv,1.-uv);
        float mask=smoothstep(.0,.055,min(border.x,border.y));
        vec2 perturb=mat2(viewMatrix[0].xy,viewMatrix[2].xy)*slope;
        uv+=vec2(.51,.95)*perturb+vec2(.0,.003)*pores.y;
        float level=max(1.7,2.16+1.57*(1.-polish)+roughnessFactor*.96+log2(float(textureSize(floorMap,0).x)/720.));
        vec2 blur=vec2(0.,.012+.022*(1.-polish)+.018*edge);
        vec3 mirror=textureLod(floorMap,uv,level).rgb*.39;
        mirror+=.214*(textureLod(floorMap,uv+blur,level+.64).rgb+textureLod(floorMap,uv-blur,level+.64).rgb);
        mirror+=.091*(textureLod(floorMap,uv+2.33*blur,level+1.).rgb+textureLod(floorMap,uv-2.33*blur,level+1.).rgb);
        wash=mix(wash,mirror*1.21/(1.+mirror*.23),mask*floorGain);
      }
      // Broader skirts under point-like flames survive the coarse levels
      // of the reflection. Their half-vector follows the player's eye.
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      float fire=0.;
      for(int i=0;i<2;i++){
        float side=float(i)*2.-1.;
        vec3 standard=normalize(vec3(2.+side*3.61,-13.32,20.565)-p);
        vec3 lantern=normalize(vec3(2.+side*5.95,-7.94,12.)-p);
        fire+=1.21*pow(max(0.,dot(n,normalize(V+standard))),319.);
        fire+=.45*pow(max(0.,dot(n,normalize(V+lantern))),230.);
      }
      vec3 topLight=normalize(vec3(2.,-4.,10.)-p);
      fire+=.64*pow(max(0.,dot(n,normalize(V+topLight))),172.);
      wash+=vec3(1.,.568,.223)*fire*(.53+polish);
      if(sideRoom){
        vec2 q=abs(p.xz-vec2(-21.8,13.19));
        float contact=smoothstep(1.56,1.93,max(q.x,q.y));
        lit*=mix(.25,1.,contact);
        weight*=mix(.71,1.25,polish)*contact;
      }
      lit=lit*(1.-.57*weight)+wash*weight*occ;
    }
  #endif
  lit+=.014*fresnel*vec3(1.,.83,.56);
  float path=length(vViewPosition);
  float haze=1.-exp(-.00038*path*path);
  lit=mix(lit,mix(vec3(.128,.093,.066),vec3(.033,.094,.104),cold),haze);
  reflectedLight.directDiffuse=vec3(0.);reflectedLight.directSpecular=vec3(0.);
  reflectedLight.indirectDiffuse=lit;reflectedLight.indirectSpecular=vec3(0.);
`;

export function palaceLight(materials){
  const clock={value:0},palette={},uniforms={palaceTime:clock,pierGrain:{value:materials.stone.map},
    wornNormal:{value:materials.stone.normalMap}};
  for(const key of ['stone','rock','paving','brick','dark','wood','teal','red','gold','bronze']){
    const m=materials[key].clone();
    const foil=key==='gold'||key==='bronze';
    m.fog=false;
    if(foil){m.defines.FOIL=1;m.metalness=.63;m.color.multiplyScalar(key==='gold'?1.21:1.13);}
    if(['paving','stone','gold','bronze'].includes(key))m.defines.POLISHED=1;
    if(key==='paving'){m.defines.FLAGS=1;m.normalScale.setScalar(.129);m.roughness=.51;}
    if(key==='stone')m.defines.MARBLE=1;
    if(key==='red'){m.defines.LACQUER=1;m.color.setRGB(1.09,1.34,1.19);}
    m.customProgramCacheKey=()=> 'ruins-lamplit-3';
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms);
      s.vertexShader='varying vec3 palacePosition;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\npalacePosition=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader='varying vec3 palacePosition; uniform highp sampler3D litVault,occluded; uniform float palaceTime; uniform sampler2D pierGrain,wornNormal,floorMap; uniform mat4 floorProjection; uniform float floorGain;\n'+
        s.fragmentShader.replace('#include <aomap_fragment>',stoneLight);
    };
    palette[key]=m;
  }
  for(const key of ['lamp','jade']){
    const m=new T.MeshBasicMaterial({name:key,side:T.DoubleSide,vertexColors:true,fog:false});
    if(key==='lamp')m.color.setRGB(3.97,1.61,.369);
    else{m.color.setRGB(.44,3.2,3.06);}
    palette[key]=m;
  }
  return {palette,uniforms,finish(group,fixtures,brushes){
    const points=fixtures.map(([x,y,z,r])=>[x,y,z,r*8,r*14]);
    points.push([-10.42,-1.3,-11.42,1.68,2.47],[-11.48,-4.09,-21.84,3.41,3.75]);
    for(const x of [-3.95,7.95])for(const z of [-4,12,20])points.push([x,z===12?-8.33:-7.79,z,18,11]);
    for(const x of [-1.61,5.61])points.push([x,-13.32,20.565,5.4,8]);
    for(const x of [-14.42,18.42])for(let i=0;i<7;i++){
      const z=-5.65+i*5.88;
      points.push([x,-8.69,z,8.13,7],[x,-14.42,z,3.85,5.5]);
    }
    points.push([2,-6.35,22.29,14,12],[2,-9.1,20.9,11,13],[2,-13.12,18.03,7.05,8],
      [2,-5.02,10,22,13],[2,-13.3,10,4.79,7],[2,-10.2,30.34,15,11],
      [-21.8,-8.04,13.19,22,10],[-22.62,-12.38,10.17,6,5],[-28,-13.54,7,5,5],
      [-28,-13.54,13,5,5],[-25.4,-13.55,15.48,5,5],[2,-14.54,35.75,5,6]);
    for(let j=0;j<4;j++)for(const sign of [-1,1]){
      points.push([2+sign*(2.54+1.844*j),-14.23,37.43,4.22,5]);
    }
    // Spill from the lamp brackets across the side gallery and approach.
    for(const s of [-1,1]){
      for(const z of [-4,4,12,20,28])points.push([2+s*10.38,-10.42,z,5.13,7],[2+s*8.85,-14.56,z,2.34,5]);
      points.push([2+s*2.96,-11.16,-1.14,4.92,6],[2+s*3.3,-14.1,5.16,3.15,5]);
    }
    const mist=atmosphere(group,fixtures,clock);
    Object.assign(uniforms,irradiance(points,brushes));
    return (t,active)=>{clock.value=t;mist.visible=active;};
  }};
}

// One depth-tested additive batch. The GPU clips a point as soon as its
// centre leaves the frame, even when most of the halo is still on screen.
// Project the four corners instead, keeping the centre's occlusion depth.
function atmosphere(root,fixtures,clock){
  const vertices=[],props=[],corners=[],indices=[];
  function add(x,y,z,r,power,mode=0){
    const start=vertices.length/3,phase=(start/4+1)*2.15628;
    for(let i=0;i<4;i++){
      vertices.push(x,y,z);
      props.push(r,power,mode,phase);
    }
    corners.push(-1,-1,1,-1,1,1,-1,1);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  for(const [x,y,z,r,blue] of fixtures)if(y< -5.5)add(x,y,z,r*4,.32,blue?1:0);
  for(const x of [-3.95,7.95])for(const z of [-4,12,20])add(x,z===12?-8.33:-7.79,z,4.8,.214);
  for(const x of [-27.7,-17.64])for(const z of [5.54,14.74])add(x,-12.38,z,2.78,.207);
  add(2,-2.989,10,6.6,.23);
  for(let i=0;i<238;i++)add(2+Math.sin(83.371*i)*10.3,-14+(i*.671)%9,-4+(i*1.411)%28,.022,.32,3);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('par',new T.Float32BufferAttribute(props,4));
  geo.setAttribute('corner',new T.Float32BufferAttribute(corners,2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=10; // largest half-width plus drift
  const mat=new T.ShaderMaterial({
    name:'ruins-lamplight',uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 par; attribute vec2 corner; uniform float clock;
      varying vec3 tint; varying vec2 disc;
      void main(){
        vec3 p=position;
        float d=par.x;
        tint=par.y*vec3(1.,.57,.222);
        if(par.z==1.)tint=vec3(.29,1.,.95)*par.y;
        if(par.z==3.){
          p+=vec3(.24*sin(par.w+clock*.39),.51*cos(clock*.42+par.w),.35*sin(clock*.44-par.w));
          tint*=1.+.64*sin(clock*1.43+par.w);
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        float distanceToEye=-view.z;
        // Pull the halo just in front of its wick, then fade it before
        // the near plane crosses it. Cap coverage in screen-height units.
        view.z+=min(.48,d*.145);
        float limit=par.z==3. ? .009 : mix(.49,.72,smoothstep(5.,13.,d));
        float radius=clamp(.56*projectionMatrix[1][1]*d/max(.28,-view.z),.0019,limit);
        tint*=smoothstep(.29+.173*d,.94+.548*d,distanceToEye);
        disc=corner;
        gl_Position=projectionMatrix*view;
        vec2 aspect=vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.);
        gl_Position.xy+=corner*aspect*radius*gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 tint; varying vec2 disc;
      void main(){
        float d=dot(disc,disc);
        float alpha=(exp(-4.43*d)+.52*exp(-27.*d))*max(0.,1.-d);
        gl_FragColor=vec4(tint,alpha);
      }`
  });
  const mist=new T.Mesh(geo,mat);
  mist.name='ruins-lamplight';mist.renderOrder=3;root.add(mist);return mist;
}
